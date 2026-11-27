package com.catolicifra.app

import android.app.Application
import android.net.Uri
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateListOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.lifecycle.AndroidViewModel
import androidx.lifecycle.viewModelScope
import com.catolicifra.app.data.Song
import com.catolicifra.app.data.SongRepository
import com.catolicifra.app.importer.FetchedCifra
import com.catolicifra.app.importer.ImportException
import com.catolicifra.app.importer.PdfImporter
import com.catolicifra.app.importer.VideoInfo
import com.catolicifra.app.importer.WebCifraImporter
import kotlinx.coroutines.Job
import kotlinx.coroutines.launch

sealed interface Screen {
    data object Library : Screen
    data class View(val id: String) : Screen
    data class Edit(val id: String?) : Screen
}

/** Estado do assistente "colar link do YouTube". */
data class YouTubeImportState(
    val link: String = "",
    val step: Step = Step.LINK,
    val video: VideoInfo? = null,
    val artist: String = "",
    val song: String = "",
    val error: String? = null,
) {
    enum class Step { LINK, IDENTIFYING, CONFIRM, SEARCHING }
}

class AppViewModel(app: Application) : AndroidViewModel(app) {
    val repo = SongRepository(app)
    val songs = repo.songs

    private val backStack = mutableStateListOf<Screen>(Screen.Library)
    val screen: Screen get() = backStack.last()

    var message by mutableStateOf<String?>(null)
    var busy by mutableStateOf<String?>(null)
        private set
    var youTube by mutableStateOf<YouTubeImportState?>(null)
        private set
    private var job: Job? = null

    init {
        viewModelScope.launch { repo.load() }
    }

    fun navigate(s: Screen) { backStack += s }
    fun back(): Boolean {
        if (backStack.size <= 1) return false
        backStack.removeAt(backStack.lastIndex)
        return true
    }
    private fun replaceTop(s: Screen) {
        backStack[backStack.lastIndex] = s
    }

    fun save(song: Song, openAfter: Boolean = false) {
        viewModelScope.launch {
            val saved = repo.save(song)
            if (openAfter) {
                if (screen is Screen.Edit) {
                    val prev = backStack.getOrNull(backStack.size - 2)
                    if (prev == Screen.View(saved.id)) back() else replaceTop(Screen.View(saved.id))
                } else navigate(Screen.View(saved.id))
            }
        }
    }

    fun delete(id: String) {
        viewModelScope.launch {
            repo.delete(id)
            while (screen != Screen.Library && back()) Unit
            message = "Cifra apagada"
        }
    }

    // ------------------------------------------------------------ YouTube

    fun openYouTube(link: String = "") {
        youTube = YouTubeImportState(link = link)
        if (link.isNotBlank()) identify(link)
    }

    fun closeYouTube() {
        job?.cancel()
        youTube = null
    }

    fun updateYouTube(s: YouTubeImportState) { youTube = s }

    fun identify(input: String) {
        val url = WebCifraImporter.extractUrl(input) ?: input.trim()
        val st = youTube ?: YouTubeImportState()
        if (WebCifraImporter.isCifraUrl(url)) {
            youTube = st.copy(link = input, step = YouTubeImportState.Step.SEARCHING, error = null)
            job = viewModelScope.launch {
                runImport { WebCifraImporter.fetchCifraPage(url) }
            }
            return
        }
        if (!WebCifraImporter.isYouTubeUrl(url)) {
            // texto livre: trata como "artista - música"
            val (a, s) = WebCifraImporter.guessArtistAndSong(input, "")
            youTube = st.copy(link = input, step = YouTubeImportState.Step.CONFIRM, artist = a, song = s, error = null)
            return
        }
        youTube = st.copy(link = input, step = YouTubeImportState.Step.IDENTIFYING, error = null)
        job = viewModelScope.launch {
            try {
                val info = WebCifraImporter.videoInfo(url)
                youTube = youTube?.copy(step = YouTubeImportState.Step.CONFIRM, video = info, artist = info.artist, song = info.song)
                // já busca a cifra direto; o usuário só corrige se não achar
                searchCifra()
            } catch (e: Exception) {
                youTube = youTube?.copy(step = YouTubeImportState.Step.LINK, error = e.message ?: "Erro ao ler o link.")
            }
        }
    }

    fun searchCifra() {
        val st = youTube ?: return
        youTube = st.copy(step = YouTubeImportState.Step.SEARCHING, error = null)
        job = viewModelScope.launch {
            runImport { WebCifraImporter.findCifra(st.artist.trim(), st.song.trim()) }
        }
    }

    private suspend fun runImport(block: suspend () -> FetchedCifra) {
        try {
            val c = block()
            val video = youTube?.video
            val song = Song(
                title = c.title.ifBlank { youTube?.song.orEmpty() }.ifBlank { "Sem título" },
                artist = c.artist.ifBlank { youTube?.artist.orEmpty() },
                originalKey = c.key,
                content = c.content,
                source = if (video != null) "youtube" else "web",
                sourceUrl = c.url,
                videoUrl = video?.url,
            )
            val saved = repo.save(song)
            youTube = null
            navigate(Screen.View(saved.id))
            message = "Cifra criada" + (c.key?.let { " — tom original: $it" } ?: "")
        } catch (e: kotlinx.coroutines.CancellationException) {
            throw e
        } catch (e: Exception) {
            val msg = if (e is ImportException) e.message else "Falha na busca: ${e.message ?: e.javaClass.simpleName}"
            youTube = youTube?.copy(step = YouTubeImportState.Step.CONFIRM, error = msg)
        }
    }

    // ------------------------------------------------------------ PDF

    fun importPdf(uri: Uri) {
        if (busy != null) return
        busy = "Lendo PDF…"
        viewModelScope.launch {
            try {
                val sheet = PdfImporter.import(getApplication(), uri)
                val saved = repo.save(
                    Song(
                        title = sheet.title,
                        artist = sheet.artist,
                        originalKey = sheet.key,
                        content = sheet.content,
                        source = "pdf",
                    ),
                )
                navigate(Screen.View(saved.id))
                message = "PDF importado para a biblioteca" + if (sheet.usedOcr) " (via OCR — confira o alinhamento)" else ""
            } catch (e: Exception) {
                message = e.message ?: "Não foi possível importar o PDF."
            } finally {
                busy = null
            }
        }
    }
}

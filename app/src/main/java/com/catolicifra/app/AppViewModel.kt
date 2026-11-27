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
import com.catolicifra.app.transcribe.AudioDecoder
import com.catolicifra.app.transcribe.MicRecorder
import com.catolicifra.app.transcribe.RecordingService
import com.catolicifra.app.transcribe.Transcriber
import com.catolicifra.app.transcribe.WhisperModel
import kotlinx.coroutines.Job
import kotlinx.coroutines.launch

sealed interface Screen {
    data object Library : Screen
    data class View(val id: String) : Screen
    data class Edit(val id: String?) : Screen
    data class Transcribe(val videoUrl: String?) : Screen
}

/** Estado da tela "Tirar cifra de ouvido". */
data class TranscribeState(
    val videoUrl: String? = null,
    val phase: Phase = Phase.IDLE,
    val model: WhisperModel = WhisperModel.FAST,
    val title: String = "",
    val artist: String = "",
    val stage: String = "",
    val progress: Float = 0f,
    val error: String? = null,
) {
    enum class Phase { IDLE, RECORDING, DECODING, PROCESSING }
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

    // ------------------------------------------------------------ tirar cifra de ouvido

    var transcribe by mutableStateOf(TranscribeState())
        private set
    val recorder = MicRecorder()
    private val transcriber by lazy { Transcriber(getApplication()) }
    private var transcribeJob: Job? = null

    fun openTranscribe(videoUrl: String?) {
        val prev = youTube
        youTube = null
        job?.cancel()
        transcribe = TranscribeState(
            videoUrl = videoUrl?.let { WebCifraImporter.extractUrl(it) ?: it }?.takeIf { WebCifraImporter.isYouTubeUrl(it) },
            title = prev?.song.orEmpty(),
            artist = prev?.artist.orEmpty(),
        )
        navigate(Screen.Transcribe(transcribe.videoUrl))
        val url = transcribe.videoUrl
        if (url != null && transcribe.title.isBlank()) viewModelScope.launch {
            runCatching { WebCifraImporter.videoInfo(url) }.getOrNull()?.let { info ->
                if (transcribe.title.isBlank()) transcribe = transcribe.copy(title = info.song, artist = info.artist)
            }
        }
    }

    fun updateTranscribe(s: TranscribeState) { transcribe = s }

    fun startRecording() {
        try {
            RecordingService.start(getApplication())
            recorder.start()
            transcribe = transcribe.copy(phase = TranscribeState.Phase.RECORDING, error = null)
        } catch (e: Exception) {
            RecordingService.stop(getApplication())
            transcribe = transcribe.copy(error = e.message ?: "Erro ao gravar.")
        }
    }

    fun stopRecordingAndProcess() {
        val audio = recorder.stop()
        RecordingService.stop(getApplication())
        if (audio.size < 16000 * 5) {
            transcribe = transcribe.copy(phase = TranscribeState.Phase.IDLE, error = "Gravação muito curta. Grave pelo menos uns 20 segundos.")
            return
        }
        process(audio)
    }

    fun transcribeFile(uri: Uri) {
        transcribe = transcribe.copy(phase = TranscribeState.Phase.DECODING, stage = "Lendo o áudio…", progress = 0f, error = null)
        transcribeJob = viewModelScope.launch {
            try {
                val audio = AudioDecoder.decode(getApplication(), uri) { f ->
                    transcribe = transcribe.copy(progress = f)
                }
                process(audio)
            } catch (e: kotlinx.coroutines.CancellationException) {
                throw e
            } catch (e: Exception) {
                transcribe = transcribe.copy(phase = TranscribeState.Phase.IDLE, error = e.message ?: "Não consegui ler esse arquivo.")
            }
        }
    }

    private fun process(audio: FloatArray) {
        transcribe = transcribe.copy(phase = TranscribeState.Phase.PROCESSING, stage = "Preparando…", progress = 0f, error = null)
        transcribeJob = viewModelScope.launch {
            try {
                val r = transcriber.run(audio, transcribe.model) { stage, f ->
                    transcribe = transcribe.copy(stage = stage, progress = f)
                }
                if (r.content.isBlank()) throw IllegalStateException("Não reconheci letra nem acordes nesse áudio.")
                val st = transcribe
                val saved = repo.save(
                    Song(
                        title = st.title.ifBlank { r.firstLine?.trim()?.take(40) ?: "Música tirada de ouvido" },
                        artist = st.artist.trim(),
                        originalKey = r.key,
                        content = r.content,
                        source = "ouvido",
                        videoUrl = st.videoUrl,
                    ),
                )
                transcribe = TranscribeState()
                if (screen is Screen.Transcribe) replaceTop(Screen.View(saved.id)) else navigate(Screen.View(saved.id))
                message = "Rascunho criado" + (r.key?.let { " no tom de $it" } ?: "") + ". Revise a letra e os acordes no editor."
            } catch (e: kotlinx.coroutines.CancellationException) {
                transcribe = transcribe.copy(phase = TranscribeState.Phase.IDLE, error = "Cancelado.")
            } catch (e: Throwable) {
                transcribe = transcribe.copy(phase = TranscribeState.Phase.IDLE, error = e.message ?: "Falha ao transcrever.")
            }
        }
    }

    fun cancelTranscription() {
        if (recorder.isRecording) {
            recorder.stop()
            RecordingService.stop(getApplication())
        }
        transcriber.cancel()
        transcribeJob?.cancel()
        transcribe = transcribe.copy(phase = TranscribeState.Phase.IDLE)
    }

    override fun onCleared() {
        if (recorder.isRecording) recorder.stop()
        RecordingService.stop(getApplication())
        transcriber.cancel()
    }
}

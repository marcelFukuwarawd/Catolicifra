package com.catolicifra.app

import android.app.Application
import android.net.Uri
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateListOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.lifecycle.AndroidViewModel
import androidx.lifecycle.viewModelScope
import com.catolicifra.app.data.DriveFolder
import com.catolicifra.app.data.Prefs
import com.catolicifra.app.data.Song
import com.catolicifra.app.data.ThemeMode
import com.catolicifra.app.importer.DocumentImporter
import com.catolicifra.app.importer.DriveFolderImporter
import com.catolicifra.app.importer.ImportedSheet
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
    data object Settings : Screen
}

/** Progresso de uma importação de vários arquivos (pasta do Drive, pasta do celular...). */
data class BulkImport(
    val title: String,
    val total: Int = 0,
    val done: Int = 0,
    val current: String = "",
    val imported: Int = 0,
    val skipped: Int = 0,
    val failed: List<String> = emptyList(),
    val finished: Boolean = false,
    val error: String? = null,
)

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

    val prefs = Prefs(app)
    var themeMode by mutableStateOf(prefs.themeMode)
        private set
    var driveFolders by mutableStateOf(prefs.driveFolders)
        private set
    var bulk by mutableStateOf<BulkImport?>(null)
        private set
    private var bulkJob: Job? = null

    init {
        viewModelScope.launch {
            repo.load()
            syncAllDriveFolders(silent = true)
        }
    }

    fun updateThemeMode(m: ThemeMode) {
        themeMode = m
        prefs.themeMode = m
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

    // ------------------------------------------------------------ arquivos (PDF, DOC, TXT...)

    private fun songFrom(sheet: ImportedSheet, source: String, sourceUrl: String? = null) = Song(
        title = sheet.title, artist = sheet.artist, originalKey = sheet.key, content = sheet.content,
        source = source, sourceUrl = sourceUrl,
    )

    private fun isDuplicate(sheet: ImportedSheet): Boolean =
        songs.value.any { it.title.equals(sheet.title, ignoreCase = true) && it.content.trim() == sheet.content.trim() }

    /** Um arquivo abre direto na cifra; vários vão para a biblioteca com um resumo. */
    fun importFiles(uris: List<Uri>) {
        if (uris.isEmpty()) return
        if (uris.size == 1) {
            if (busy != null) return
            busy = "Importando…"
            viewModelScope.launch {
                try {
                    val sheet = DocumentImporter.importUri(getApplication(), uris[0])
                    val saved = repo.save(songFrom(sheet, "arquivo"))
                    navigate(Screen.View(saved.id))
                    message = "Importado para a biblioteca" + if (sheet.usedOcr) " (via OCR — confira o alinhamento)" else ""
                } catch (e: Exception) {
                    message = e.message ?: "Não foi possível importar o arquivo."
                } finally {
                    busy = null
                }
            }
            return
        }
        runBulk("Importando arquivos") {
            val files = uris.map { it to (com.catolicifra.app.importer.PdfImporter.displayName(getApplication(), it) ?: "arquivo") }
            importAll(files.map { (uri, name) -> name to suspend { DocumentImporter.importUri(getApplication(), uri, name) } }, "arquivo") { null }
        }
    }

    fun importTree(treeUri: Uri) {
        runBulk("Importando pasta") {
            bulk = bulk?.copy(current = "Procurando arquivos…")
            val files = DocumentImporter.listTree(getApplication(), treeUri)
            if (files.isEmpty()) throw ImportException("Nenhum PDF ou documento encontrado nessa pasta.")
            importAll(files.map { (uri, name) -> name to suspend { DocumentImporter.importUri(getApplication(), uri, name) } }, "arquivo") { null }
        }
    }

    private fun runBulk(title: String, block: suspend () -> Unit) {
        if (bulk?.finished == false) return
        bulk = BulkImport(title)
        bulkJob = viewModelScope.launch {
            try {
                block()
                bulk = bulk?.copy(finished = true, current = "")
            } catch (e: kotlinx.coroutines.CancellationException) {
                bulk = bulk?.copy(finished = true, current = "", error = "Cancelado.")
            } catch (e: Exception) {
                bulk = bulk?.copy(finished = true, current = "", error = e.message ?: "Falha na importação.")
            }
        }
    }

    fun cancelBulk() { bulkJob?.cancel() }
    fun dismissBulk() { bulk = null }

    private suspend fun importAll(
        items: List<Pair<String, suspend () -> ImportedSheet>>,
        source: String,
        sourceUrlOf: (Int) -> String?,
    ) {
        bulk = bulk?.copy(total = items.size)
        for ((i, item) in items.withIndex()) {
            val (name, load) = item
            bulk = bulk?.copy(current = name, done = i)
            try {
                val sheet = load()
                if (isDuplicate(sheet)) bulk = bulk?.copy(skipped = bulk!!.skipped + 1)
                else {
                    repo.save(songFrom(sheet, source, sourceUrlOf(i)))
                    bulk = bulk?.copy(imported = bulk!!.imported + 1)
                }
            } catch (e: kotlinx.coroutines.CancellationException) {
                throw e
            } catch (e: Exception) {
                bulk = bulk?.copy(failed = bulk!!.failed + "$name — ${e.message ?: "erro"}")
            }
        }
        bulk = bulk?.copy(done = items.size)
    }

    // ------------------------------------------------------------ Google Drive

    /** Vincula uma pasta do Drive (compartilhada por link) e importa tudo o que houver nela. */
    fun addDriveFolder(link: String) {
        val id = DriveFolderImporter.folderId(link)
        if (id == null) {
            message = "Link de pasta do Google Drive inválido."
            return
        }
        runBulk("Google Drive") { syncDriveFolder(id, link, silent = false) }
    }

    fun syncDrive(folder: DriveFolder) = runBulk("Google Drive") { syncDriveFolder(folder.id, folder.link, silent = false) }

    fun removeDriveFolder(folder: DriveFolder) {
        driveFolders = driveFolders.filter { it.id != folder.id }
        prefs.driveFolders = driveFolders
    }

    private suspend fun syncDriveFolder(id: String, link: String, silent: Boolean): Int {
        if (!silent) bulk = bulk?.copy(current = "Lendo a pasta…")
        val (title, entries) = DriveFolderImporter.walk(id) { folder -> if (!silent) bulk = bulk?.copy(current = "Lendo subpasta $folder…") }
        val known = songs.value.mapNotNull { it.sourceUrl }.toSet()
        val fresh = entries.filter { "drive:${it.id}" !in known }
        if (!silent) bulk = bulk?.copy(title = "Google Drive — ${title.ifBlank { "pasta" }}", skipped = entries.size - fresh.size)
        var imported = 0
        if (silent) {
            for (e in fresh) runCatching {
                val sheet = DocumentImporter.importBytes(getApplication(), DriveFolderImporter.download(e), e.name, e.kind!!)
                repo.save(songFrom(sheet, "drive", "drive:${e.id}"))
                imported++
            }
        } else {
            importAll(
                fresh.map { e -> (e.path + e.name) to suspend { DocumentImporter.importBytes(getApplication(), DriveFolderImporter.download(e), e.name, e.kind!!) } },
                "drive",
            ) { "drive:${fresh[it].id}" }
            imported = bulk?.imported ?: 0
        }
        val folder = DriveFolder(id, title.ifBlank { "Pasta do Drive" }, link, System.currentTimeMillis(), entries.size)
        driveFolders = driveFolders.filter { it.id != id } + folder
        prefs.driveFolders = driveFolders
        return imported
    }

    private suspend fun syncAllDriveFolders(silent: Boolean) {
        var total = 0
        for (f in driveFolders) total += runCatching { syncDriveFolder(f.id, f.link, silent) }.getOrDefault(0)
        if (total > 0) message = "$total cifra(s) nova(s) do Google Drive"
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

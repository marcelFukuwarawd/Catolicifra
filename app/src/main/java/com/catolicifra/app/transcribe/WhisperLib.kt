package com.catolicifra.app.transcribe

import android.content.Context
import android.content.res.AssetManager
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.sync.Mutex
import kotlinx.coroutines.sync.withLock
import kotlinx.coroutines.withContext

fun interface WhisperProgress {
    fun onProgress(percent: Int)
}

/** Palavra reconhecida, com tempos em segundos. */
data class Word(val segment: Int, val start: Double, val end: Double, val text: String)

enum class WhisperModel(val asset: String, val label: String, val description: String) {
    FAST("whisper/ggml-base-q5_1.bin", "Rápido", "modelo base — mais ligeiro"),
    ACCURATE("whisper/ggml-small-q5_1.bin", "Preciso", "modelo small — letra melhor, demora mais"),
}

object WhisperLib {
    @Volatile var loaded = false
        private set

    @JvmStatic external fun loadBackends(dir: String)
    @JvmStatic external fun systemInfo(): String
    @JvmStatic external fun initFromAsset(assets: AssetManager, path: String): Long
    @JvmStatic external fun free(ctx: Long)
    @JvmStatic external fun abort()
    @JvmStatic external fun transcribe(
        ctx: Long, audio: FloatArray, language: String, prompt: String?, threads: Int, listener: WhisperProgress?,
    ): ByteArray?

    fun ensureLoaded(context: Context) {
        if (loaded) return
        System.loadLibrary("catolicifra_whisper")
        loadBackends(context.applicationInfo.nativeLibraryDir)
        loaded = true
    }
}

/** Mantém um modelo carregado (carregar leva alguns segundos) e serializa o uso. */
class WhisperEngine(private val context: Context) {
    private val mutex = Mutex()
    private var ctx = 0L
    private var model: WhisperModel? = null

    suspend fun transcribe(
        audio16k: FloatArray, which: WhisperModel, onProgress: (Int) -> Unit,
    ): List<Word> = withContext(Dispatchers.Default) {
        mutex.withLock {
            WhisperLib.ensureLoaded(context)
            if (model != which || ctx == 0L) {
                if (ctx != 0L) WhisperLib.free(ctx)
                ctx = WhisperLib.initFromAsset(context.assets, which.asset)
                model = which
                if (ctx == 0L) throw IllegalStateException("Não consegui carregar o modelo de voz.")
            }
            val threads = Runtime.getRuntime().availableProcessors().coerceIn(2, 6)
            val bytes = WhisperLib.transcribe(
                ctx, audio16k, "pt", "Letra de música católica em português, cantada.", threads,
            ) { onProgress(it) } ?: throw kotlinx.coroutines.CancellationException("Transcrição cancelada")
            parse(String(bytes, Charsets.UTF_8))
        }
    }

    fun cancel() {
        if (WhisperLib.loaded) WhisperLib.abort()
    }

    fun release() {
        if (ctx != 0L) WhisperLib.free(ctx)
        ctx = 0L
        model = null
    }

    companion object {
        fun parse(raw: String): List<Word> = raw.lineSequence().mapNotNull { line ->
            val p = line.split('\t', limit = 4)
            if (p.size < 4) return@mapNotNull null
            val text = p[3].trim()
            if (text.isEmpty()) return@mapNotNull null
            Word(p[0].toInt(), p[1].toLong() / 100.0, p[2].toLong() / 100.0, text)
        }.toList()
    }
}

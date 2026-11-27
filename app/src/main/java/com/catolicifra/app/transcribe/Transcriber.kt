package com.catolicifra.app.transcribe

import android.content.Context
import com.catolicifra.app.music.Chords
import com.catolicifra.app.music.SongText
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.async
import kotlinx.coroutines.coroutineScope
import kotlinx.coroutines.withContext

data class TranscriptionResult(val content: String, val key: String?, val firstLine: String?)

/** Áudio → (acordes + letra em paralelo) → cifra. */
class Transcriber(context: Context) {
    private val engine = WhisperEngine(context.applicationContext)

    suspend fun run(
        audio: FloatArray,
        model: WhisperModel,
        onProgress: (stage: String, fraction: Float) -> Unit,
    ): TranscriptionResult = coroutineScope {
        val x = withContext(Dispatchers.Default) { AudioDecoder.normalize(audio) }
        var chordP = 0f
        var voiceP = 0f
        fun report() = onProgress(
            if (voiceP == 0f) "Identificando acordes e carregando o modelo de voz…" else "Transcrevendo a letra… ${(voiceP * 100).toInt()}%",
            0.15f * chordP + 0.85f * voiceP,
        )
        val chords = async(Dispatchers.Default) {
            ChordDetector.analyze(x) { chordP = it; report() }.also { chordP = 1f; report() }
        }
        val words = async(Dispatchers.Default) {
            engine.transcribe(x, model) { voiceP = it / 100f; report() }
        }
        val analysis = chords.await()
        val w = words.await()
        val key = analysis.key?.let { Chords.keyName(it) }
        val content = SheetBuilder.build(w, analysis.segments, Chords.usesFlats(key))
        val firstLyric = SongText.parse(content).firstOrNull { it.type == com.catolicifra.app.music.LineType.LYRICS }?.text
        TranscriptionResult(content, key ?: Chords.detectKey(content), firstLyric)
    }

    fun cancel() = engine.cancel()
    fun release() = engine.release()
}

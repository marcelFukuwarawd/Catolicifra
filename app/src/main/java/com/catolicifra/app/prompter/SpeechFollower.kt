package com.catolicifra.app.prompter

import android.content.Context
import android.content.Intent
import android.media.AudioManager
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.speech.RecognitionListener
import android.speech.RecognizerIntent
import android.speech.SpeechRecognizer

/**
 * Escuta o microfone continuamente (reinicia o reconhecedor a cada pausa)
 * e entrega as últimas palavras ouvidas. Deve ser usado na thread principal.
 */
class SpeechFollower(
    private val context: Context,
    private val language: String = "pt-BR",
    private val onWords: (List<String>) -> Unit,
    private val onStatus: (Status) -> Unit,
) {
    enum class Status { LISTENING, RESTARTING, UNAVAILABLE, NO_PERMISSION, STOPPED }

    private val handler = Handler(Looper.getMainLooper())
    private val audio = context.getSystemService(Context.AUDIO_SERVICE) as AudioManager
    private var recognizer: SpeechRecognizer? = null
    private var running = false
    private var muted = false
    private val history = ArrayList<String>()

    fun start() {
        if (running) return
        if (!SpeechRecognizer.isRecognitionAvailable(context)) {
            onStatus(Status.UNAVAILABLE)
            return
        }
        running = true
        history.clear()
        muteBeeps(true)
        listen(recreate = true)
    }

    fun stop() {
        running = false
        handler.removeCallbacksAndMessages(null)
        recognizer?.run {
            try { cancel() } catch (_: Exception) {}
            destroy()
        }
        recognizer = null
        muteBeeps(false)
        onStatus(Status.STOPPED)
    }

    private fun intent() = Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH).apply {
        putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM)
        putExtra(RecognizerIntent.EXTRA_LANGUAGE, language)
        putExtra(RecognizerIntent.EXTRA_PARTIAL_RESULTS, true)
        putExtra(RecognizerIntent.EXTRA_MAX_RESULTS, 1)
        putExtra(RecognizerIntent.EXTRA_SPEECH_INPUT_COMPLETE_SILENCE_LENGTH_MILLIS, 4000L)
        putExtra(RecognizerIntent.EXTRA_SPEECH_INPUT_POSSIBLY_COMPLETE_SILENCE_LENGTH_MILLIS, 4000L)
        putExtra(RecognizerIntent.EXTRA_SPEECH_INPUT_MINIMUM_LENGTH_MILLIS, 20000L)
        putExtra(RecognizerIntent.EXTRA_CALLING_PACKAGE, context.packageName)
    }

    private fun listen(recreate: Boolean) {
        if (!running) return
        if (recreate || recognizer == null) {
            recognizer?.destroy()
            recognizer = SpeechRecognizer.createSpeechRecognizer(context).also { it.setRecognitionListener(listener) }
        }
        try {
            recognizer?.startListening(intent())
        } catch (e: Exception) {
            scheduleRestart(recreate = true, delay = 600)
        }
    }

    private fun scheduleRestart(recreate: Boolean, delay: Long = 150) {
        if (!running) return
        onStatus(Status.RESTARTING)
        handler.removeCallbacksAndMessages(null)
        handler.postDelayed({ listen(recreate) }, delay)
    }

    private fun emit(partial: List<String>) {
        val words = (history.takeLast(8) + partial)
        if (words.isNotEmpty()) onWords(words)
    }

    private fun wordsOf(b: Bundle?): List<String> =
        b?.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION)?.firstOrNull()
            ?.split(Regex("\\s+"))?.filter { it.isNotBlank() } ?: emptyList()

    private val listener = object : RecognitionListener {
        override fun onReadyForSpeech(params: Bundle?) = onStatus(Status.LISTENING)
        override fun onBeginningOfSpeech() {}
        override fun onRmsChanged(rmsdB: Float) {}
        override fun onBufferReceived(buffer: ByteArray?) {}
        override fun onEndOfSpeech() {}
        override fun onEvent(eventType: Int, params: Bundle?) {}

        override fun onPartialResults(partialResults: Bundle?) = emit(wordsOf(partialResults))

        override fun onResults(results: Bundle?) {
            val words = wordsOf(results)
            emit(words)
            history += words
            while (history.size > 30) history.removeAt(0)
            scheduleRestart(recreate = false)
        }

        override fun onError(error: Int) {
            when (error) {
                SpeechRecognizer.ERROR_INSUFFICIENT_PERMISSIONS -> {
                    running = false
                    muteBeeps(false)
                    onStatus(Status.NO_PERMISSION)
                }
                SpeechRecognizer.ERROR_RECOGNIZER_BUSY, SpeechRecognizer.ERROR_CLIENT,
                SpeechRecognizer.ERROR_SERVER_DISCONNECTED -> scheduleRestart(recreate = true, delay = 500)
                SpeechRecognizer.ERROR_NETWORK, SpeechRecognizer.ERROR_NETWORK_TIMEOUT,
                SpeechRecognizer.ERROR_SERVER -> scheduleRestart(recreate = true, delay = 1500)
                else -> scheduleRestart(recreate = false)
            }
        }
    }

    /** Silencia o "bip" que o reconhecedor toca a cada reinício. */
    private fun muteBeeps(mute: Boolean) {
        if (muted == mute) return
        val dir = if (mute) AudioManager.ADJUST_MUTE else AudioManager.ADJUST_UNMUTE
        for (stream in intArrayOf(AudioManager.STREAM_NOTIFICATION, AudioManager.STREAM_SYSTEM)) {
            try { audio.adjustStreamVolume(stream, dir, 0) } catch (_: Exception) {}
        }
        muted = mute
    }
}

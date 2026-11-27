package com.catolicifra.app.transcribe

import android.annotation.SuppressLint
import android.content.Context
import android.media.AudioFormat
import android.media.AudioRecord
import android.media.MediaCodec
import android.media.MediaExtractor
import android.media.MediaFormat
import android.media.MediaRecorder
import android.net.Uri
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.ensureActive
import kotlinx.coroutines.withContext
import java.nio.ByteOrder
import kotlin.coroutines.coroutineContext
import kotlin.math.abs
import kotlin.math.max
import kotlin.math.min

const val SAMPLE_RATE = 16000

/** Converte qualquer arquivo de áudio/vídeo do aparelho em PCM mono 16 kHz (float). */
object AudioDecoder {
    suspend fun decode(context: Context, uri: Uri, maxSeconds: Int = 15 * 60, onProgress: (Float) -> Unit = {}): FloatArray =
        withContext(Dispatchers.IO) {
            val ex = MediaExtractor()
            ex.setDataSource(context, uri, null)
            val track = (0 until ex.trackCount).firstOrNull {
                ex.getTrackFormat(it).getString(MediaFormat.KEY_MIME)?.startsWith("audio/") == true
            } ?: throw IllegalArgumentException("Esse arquivo não tem áudio.")
            ex.selectTrack(track)
            val fmt = ex.getTrackFormat(track)
            val durationUs = if (fmt.containsKey(MediaFormat.KEY_DURATION)) fmt.getLong(MediaFormat.KEY_DURATION) else 0L
            val codec = MediaCodec.createDecoderByType(fmt.getString(MediaFormat.KEY_MIME)!!)
            codec.configure(fmt, null, null, 0)
            codec.start()

            var rate = fmt.getInteger(MediaFormat.KEY_SAMPLE_RATE)
            var channels = fmt.getInteger(MediaFormat.KEY_CHANNEL_COUNT)
            var floatPcm = false
            val mono = FloatBuffer()
            val info = MediaCodec.BufferInfo()
            var inputDone = false
            var outputDone = false
            try {
                while (!outputDone) {
                    coroutineContext.ensureActive()
                    if (!inputDone) {
                        val i = codec.dequeueInputBuffer(10_000)
                        if (i >= 0) {
                            val buf = codec.getInputBuffer(i)!!
                            val n = ex.readSampleData(buf, 0)
                            if (n < 0 || ex.sampleTime > maxSeconds * 1_000_000L) {
                                codec.queueInputBuffer(i, 0, 0, 0, MediaCodec.BUFFER_FLAG_END_OF_STREAM)
                                inputDone = true
                            } else {
                                codec.queueInputBuffer(i, 0, n, ex.sampleTime, 0)
                                if (durationUs > 0) onProgress((ex.sampleTime.toFloat() / durationUs).coerceIn(0f, 1f))
                                ex.advance()
                            }
                        }
                    }
                    val o = codec.dequeueOutputBuffer(info, 10_000)
                    when {
                        o == MediaCodec.INFO_OUTPUT_FORMAT_CHANGED -> {
                            val of = codec.outputFormat
                            rate = of.getInteger(MediaFormat.KEY_SAMPLE_RATE)
                            channels = of.getInteger(MediaFormat.KEY_CHANNEL_COUNT)
                            floatPcm = of.containsKey(MediaFormat.KEY_PCM_ENCODING) &&
                                of.getInteger(MediaFormat.KEY_PCM_ENCODING) == AudioFormat.ENCODING_PCM_FLOAT
                        }
                        o >= 0 -> {
                            val out = codec.getOutputBuffer(o)!!.order(ByteOrder.nativeOrder())
                            out.position(info.offset)
                            out.limit(info.offset + info.size)
                            if (floatPcm) {
                                val fb = out.asFloatBuffer()
                                while (fb.remaining() >= channels) {
                                    var s = 0f
                                    repeat(channels) { s += fb.get() }
                                    mono.add(s / channels)
                                }
                            } else {
                                val sb = out.asShortBuffer()
                                while (sb.remaining() >= channels) {
                                    var s = 0f
                                    repeat(channels) { s += sb.get() / 32768f }
                                    mono.add(s / channels)
                                }
                            }
                            codec.releaseOutputBuffer(o, false)
                            if (info.flags and MediaCodec.BUFFER_FLAG_END_OF_STREAM != 0) outputDone = true
                        }
                    }
                }
            } finally {
                codec.stop(); codec.release(); ex.release()
            }
            resample(mono.toArray(), rate, SAMPLE_RATE)
        }

    /** Reamostragem com filtro passa-baixa simples (média em janela) + interpolação linear. */
    fun resample(input: FloatArray, from: Int, to: Int): FloatArray {
        if (from == to || input.isEmpty()) return input
        val ratio = from.toDouble() / to
        val src = if (ratio > 1.0) {
            val w = ratio.toInt().coerceAtLeast(1)
            val out = FloatArray(input.size)
            var acc = 0f
            for (i in input.indices) {
                acc += input[i]
                if (i >= w) acc -= input[i - w]
                out[i] = acc / min(i + 1, w)
            }
            out
        } else input
        val n = (input.size / ratio).toInt()
        val out = FloatArray(n)
        for (i in 0 until n) {
            val pos = i * ratio
            val j = pos.toInt()
            val f = (pos - j).toFloat()
            val a = src[min(j, src.size - 1)]
            val b = src[min(j + 1, src.size - 1)]
            out[i] = a + (b - a) * f
        }
        return out
    }

    /** Normaliza o volume (gravações pelo microfone costumam vir baixas). */
    fun normalize(x: FloatArray): FloatArray {
        var peak = 0f
        for (v in x) peak = max(peak, abs(v))
        if (peak < 1e-4f) return x
        val g = 0.9f / peak
        return FloatArray(x.size) { x[it] * g }
    }
}

/** Grava o microfone em 16 kHz mono. */
class MicRecorder {
    @Volatile private var running = false
    private var thread: Thread? = null
    private val data = FloatBuffer()
    @Volatile var level = 0f
        private set
    val seconds: Float get() = data.size.toFloat() / SAMPLE_RATE

    @SuppressLint("MissingPermission")
    fun start() {
        if (running) return
        data.clear()
        val min = AudioRecord.getMinBufferSize(SAMPLE_RATE, AudioFormat.CHANNEL_IN_MONO, AudioFormat.ENCODING_PCM_16BIT)
        val rec = AudioRecord(
            MediaRecorder.AudioSource.MIC, SAMPLE_RATE, AudioFormat.CHANNEL_IN_MONO,
            AudioFormat.ENCODING_PCM_16BIT, max(min, SAMPLE_RATE),
        )
        if (rec.state != AudioRecord.STATE_INITIALIZED) {
            rec.release()
            throw IllegalStateException("Não consegui abrir o microfone.")
        }
        running = true
        rec.startRecording()
        thread = Thread {
            val buf = ShortArray(2048)
            try {
                while (running) {
                    val n = rec.read(buf, 0, buf.size)
                    if (n <= 0) continue
                    var peak = 0
                    synchronized(data) {
                        for (i in 0 until n) {
                            data.add(buf[i] / 32768f)
                            peak = max(peak, abs(buf[i].toInt()))
                        }
                    }
                    level = peak / 32768f
                    if (data.size > SAMPLE_RATE * 60 * 15) running = false // limite de 15 min
                }
            } finally {
                rec.stop(); rec.release()
            }
        }.apply { name = "mic-recorder"; start() }
    }

    fun stop(): FloatArray {
        running = false
        thread?.join(2000)
        thread = null
        level = 0f
        return synchronized(data) { data.toArray() }
    }

    val isRecording get() = running
}

/** Lista de floats que cresce sem boxing. */
class FloatBuffer {
    private var arr = FloatArray(1 shl 16)
    var size = 0
        private set

    fun add(v: Float) {
        if (size == arr.size) arr = arr.copyOf(arr.size * 2)
        arr[size++] = v
    }

    fun clear() { size = 0 }
    fun toArray(): FloatArray = arr.copyOf(size)
}

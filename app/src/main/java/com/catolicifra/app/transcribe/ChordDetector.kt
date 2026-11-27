package com.catolicifra.app.transcribe

import com.catolicifra.app.music.Chords
import kotlin.math.PI
import kotlin.math.cos
import kotlin.math.ln
import kotlin.math.max
import kotlin.math.roundToInt
import kotlin.math.sin
import kotlin.math.sqrt

enum class Quality(val suffix: String, val intervals: List<Pair<Int, Double>>, val penalty: Double) {
    MAJ("", listOf(0 to 1.0, 4 to 1.0, 7 to 1.0), 0.0),
    MIN("m", listOf(0 to 1.0, 3 to 1.0, 7 to 1.0), 0.0),
    DOM7("7", listOf(0 to 1.0, 4 to 1.0, 7 to 1.0, 10 to 0.8), 0.035),
    MIN7("m7", listOf(0 to 1.0, 3 to 1.0, 7 to 1.0, 10 to 0.8), 0.045),
}

/** Trecho com um acorde; quality == null significa silêncio / sem acorde. */
data class ChordSegment(val start: Double, val end: Double, val root: Int, val quality: Quality?) {
    fun name(flats: Boolean): String? = quality?.let { noteName(root, flats) + it.suffix }

    companion object {
        private val SHARPS = listOf("C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B")
        private val FLATS = listOf("C", "Db", "D", "Eb", "E", "F", "Gb", "G", "Ab", "A", "Bb", "B")
        fun noteName(i: Int, flats: Boolean) = (if (flats) FLATS else SHARPS)[((i % 12) + 12) % 12]
    }
}

data class ChordAnalysis(val segments: List<ChordSegment>, val key: Chords.Key?)

/**
 * Reconhece acordes a partir do áudio (16 kHz mono):
 * espectro (FFT) → cromagrama (12 notas) + cromagrama do baixo → comparação com modelos de acordes
 * → preferência pelos acordes do tom detectado → suavização (Viterbi) para evitar trocas a cada instante.
 */
object ChordDetector {
    const val FFT_SIZE = 8192
    const val HOP = 2048
    private const val SWITCH_PENALTY = 0.35
    private const val MIN_SEGMENT = 0.45

    private val KRUMHANSL_MAJOR = doubleArrayOf(6.35, 2.23, 3.48, 2.33, 4.38, 4.09, 2.52, 5.19, 2.39, 3.66, 2.29, 2.88)
    private val KRUMHANSL_MINOR = doubleArrayOf(6.33, 2.68, 3.52, 5.38, 2.60, 3.53, 2.54, 4.75, 3.98, 2.69, 3.34, 3.17)

    private data class State(val root: Int, val quality: Quality?)

    private val STATES: List<State> = buildList {
        for (q in Quality.entries) for (r in 0 until 12) add(State(r, q))
        add(State(0, null))
    }

    private val TEMPLATES: Array<DoubleArray> = Array(STATES.size) { s ->
        val st = STATES[s]
        val v = DoubleArray(12)
        st.quality?.intervals?.forEach { (iv, w) -> v[(st.root + iv) % 12] = w }
        val n = sqrt(v.sumOf { it * it })
        if (n > 0) for (i in 0 until 12) v[i] /= n
        v
    }

    fun analyze(x: FloatArray, sampleRate: Int = SAMPLE_RATE, onProgress: (Float) -> Unit = {}): ChordAnalysis {
        val frames = chroma(x, sampleRate, onProgress)
        if (frames.isEmpty()) return ChordAnalysis(emptyList(), null)
        val frameSec = HOP.toDouble() / sampleRate
        // 1ª passada sem tom → acordes prováveis → tom pelo campo harmônico → 2ª passada com o tom
        val profileScores = keyProfileScores(frames)
        val firstPass = segments(viterbi(frames, null), frameSec)
        val key = chooseKey(firstPass, profileScores)
        val segs = segments(viterbi(frames, key), frameSec)
        return ChordAnalysis(segs, key)
    }

    private fun segments(path: IntArray, frameSec: Double): List<ChordSegment> {
        val segs = ArrayList<ChordSegment>()
        var start = 0
        for (i in 1..path.size) {
            if (i == path.size || path[i] != path[start]) {
                val st = STATES[path[start]]
                segs += ChordSegment(start * frameSec, i * frameSec, st.root, st.quality)
                start = i
            }
        }
        return cleanup(segs)
    }

    /** Quanto um acorde combina com um tom: 2 = tônica, 1 = do campo harmônico, -1 = fora. */
    fun fit(root: Int, quality: Quality, key: Chords.Key): Double {
        val deg = ((root - key.root) % 12 + 12) % 12
        val minorLike = quality == Quality.MIN || quality == Quality.MIN7
        return if (!key.minor) when {
            deg == 0 && !minorLike -> 2.0
            deg in setOf(5, 7) && !minorLike -> 1.0
            deg in setOf(2, 4, 9) && minorLike -> 1.0
            deg == 10 && !minorLike -> 0.3
            else -> -1.0
        } else when {
            deg == 0 && minorLike -> 2.0
            deg in setOf(3, 8, 10) && !minorLike -> 1.0
            deg == 5 && minorLike -> 1.0
            deg == 7 -> 1.0 // v ou V
            else -> -1.0
        }
    }

    fun chooseKey(segs: List<ChordSegment>, profile: Map<Chords.Key, Double>): Chords.Key? {
        val chords = segs.filter { it.quality != null }
        if (chords.isEmpty()) return profile.maxByOrNull { it.value }?.key
        val total = chords.sumOf { it.end - it.start }
        var best: Chords.Key? = null
        var bestScore = Double.NEGATIVE_INFINITY
        for (minor in listOf(false, true)) for (root in 0 until 12) {
            val k = Chords.Key(root, minor)
            var sc = chords.sumOf { (it.end - it.start) * fit(it.root, it.quality!!, k) }
            if (fit(chords.first().root, chords.first().quality!!, k) == 2.0) sc += 0.08 * total
            if (fit(chords.last().root, chords.last().quality!!, k) == 2.0) sc += 0.12 * total
            sc += 0.15 * total * (profile[k] ?: 0.0)
            if (sc > bestScore) { bestScore = sc; best = k }
        }
        return best
    }

    // ------------------------------------------------------------------ cromagrama

    class Frame(val treble: DoubleArray, val bass: DoubleArray, val energy: Double, var silent: Boolean = false)

    fun chroma(x: FloatArray, sr: Int, onProgress: (Float) -> Unit = {}): List<Frame> {
        if (x.size < FFT_SIZE) return emptyList()
        val window = DoubleArray(FFT_SIZE) { 0.5 - 0.5 * cos(2 * PI * it / (FFT_SIZE - 1)) }
        val re = DoubleArray(FFT_SIZE)
        val im = DoubleArray(FFT_SIZE)
        val mag = DoubleArray(FFT_SIZE / 2)
        val binHz = sr.toDouble() / FFT_SIZE
        val kBassLo = (40 / binHz).toInt()
        val kBassHi = (220 / binHz).toInt()
        val kLo = (80 / binHz).toInt()
        val kHi = minOf((1600 / binHz).toInt(), FFT_SIZE / 2 - 2)
        val frames = ArrayList<Frame>()
        val total = (x.size - FFT_SIZE) / HOP + 1
        var pos = 0
        var count = 0
        while (pos + FFT_SIZE <= x.size) {
            var e = 0.0
            for (i in 0 until FFT_SIZE) {
                val v = x[pos + i].toDouble()
                e += v * v
                re[i] = v * window[i]
                im[i] = 0.0
            }
            fft(re, im)
            for (k in 0 until FFT_SIZE / 2) mag[k] = sqrt(re[k] * re[k] + im[k] * im[k])
            val treble = DoubleArray(12)
            val bass = DoubleArray(12)
            for (k in max(kBassLo, 1)..kHi) {
                if (mag[k] <= mag[k - 1] || mag[k] < mag[k + 1]) continue // só picos
                // interpolação parabólica para estimar a frequência exata do pico
                val a = mag[k - 1]; val b = mag[k]; val c = mag[k + 1]
                val d = a - 2 * b + c
                val offset = if (d != 0.0) 0.5 * (a - c) / d else 0.0
                val f = (k + offset) * binHz
                if (f <= 0) continue
                val midi = 69 + 12 * ln(f / 440.0) / ln(2.0)
                val pc = ((midi.roundToInt() % 12) + 12) % 12
                val w = sqrt(b)
                if (k in kLo..kHi) treble[pc] += w
                if (k in kBassLo..kBassHi) bass[pc] += w
            }
            normalize(treble)
            val bm = bass.max()
            if (bm > 0) for (i in 0 until 12) bass[i] /= bm
            frames += Frame(treble, bass, sqrt(e / FFT_SIZE))
            pos += HOP
            if (++count % 50 == 0) onProgress(count.toFloat() / total)
        }
        // trechos muito baixos = silêncio
        val sorted = frames.map { it.energy }.sorted()
        val ref = sorted[(sorted.size * 0.9).toInt().coerceAtMost(sorted.size - 1)]
        for (f in frames) f.silent = f.energy < ref * 0.06
        return frames
    }

    private fun normalize(v: DoubleArray) {
        val n = sqrt(v.sumOf { it * it })
        if (n > 0) for (i in v.indices) v[i] /= n
    }

    /** FFT radix-2 in-place. */
    fun fft(re: DoubleArray, im: DoubleArray) {
        val n = re.size
        var j = 0
        for (i in 1 until n) {
            var bit = n shr 1
            while (j and bit != 0) { j = j xor bit; bit = bit shr 1 }
            j = j xor bit
            if (i < j) {
                var t = re[i]; re[i] = re[j]; re[j] = t
                t = im[i]; im[i] = im[j]; im[j] = t
            }
        }
        var len = 2
        while (len <= n) {
            val ang = -2 * PI / len
            val wr = cos(ang); val wi = sin(ang)
            var i = 0
            while (i < n) {
                var cr = 1.0; var ci = 0.0
                for (k in 0 until len / 2) {
                    val ur = re[i + k]; val ui = im[i + k]
                    val xr = re[i + k + len / 2]; val xi = im[i + k + len / 2]
                    val vr = xr * cr - xi * ci
                    val vi = xr * ci + xi * cr
                    re[i + k] = ur + vr; im[i + k] = ui + vi
                    re[i + k + len / 2] = ur - vr; im[i + k + len / 2] = ui - vi
                    val ncr = cr * wr - ci * wi
                    ci = cr * wi + ci * wr
                    cr = ncr
                }
                i += len
            }
            len = len shl 1
        }
    }

    // ------------------------------------------------------------------ tom

    /** Correlação do perfil de notas da música com os perfis de Krumhansl de cada tom. */
    fun keyProfileScores(frames: List<Frame>): Map<Chords.Key, Double> {
        val sum = DoubleArray(12)
        for (f in frames) if (!f.silent) for (i in 0 until 12) sum[i] += f.treble[i] + 0.5 * f.bass[i]
        if (sum.all { it == 0.0 }) return emptyMap()
        val out = HashMap<Chords.Key, Double>()
        for (minor in listOf(false, true)) for (root in 0 until 12) {
            val prof = if (minor) KRUMHANSL_MINOR else KRUMHANSL_MAJOR
            out[Chords.Key(root, minor)] = correlation(sum) { prof[((it - root) % 12 + 12) % 12] }
        }
        return out
    }

    private fun correlation(a: DoubleArray, b: (Int) -> Double): Double {
        val ma = a.average()
        val bv = DoubleArray(12) { b(it) }
        val mb = bv.average()
        var num = 0.0; var da = 0.0; var db = 0.0
        for (i in 0 until 12) {
            num += (a[i] - ma) * (bv[i] - mb)
            da += (a[i] - ma) * (a[i] - ma)
            db += (bv[i] - mb) * (bv[i] - mb)
        }
        return if (da == 0.0 || db == 0.0) 0.0 else num / sqrt(da * db)
    }

    /** Bônus para os acordes que pertencem ao tom (campo harmônico). */
    private fun keyBonus(st: State, key: Chords.Key?): Double {
        if (key == null || st.quality == null) return 0.0
        val tonic = if (key.minor) (key.root + 3) % 12 else key.root // relativa maior
        val deg = ((st.root - tonic) % 12 + 12) % 12
        val minorLike = st.quality == Quality.MIN || st.quality == Quality.MIN7
        return when {
            deg == 0 && !minorLike -> 0.05
            deg == 5 && !minorLike -> 0.05
            deg == 7 && !minorLike -> 0.05
            deg == 9 && minorLike -> 0.05
            deg == 2 && minorLike -> 0.04
            deg == 4 && minorLike -> 0.035
            deg == 4 && st.quality == Quality.MAJ && key.minor -> 0.04 // V maior no tom menor
            deg == 10 && !minorLike -> 0.015 // bVII emprestado
            else -> -0.02
        }
    }

    // ------------------------------------------------------------------ suavização

    private fun viterbi(frames: List<Frame>, key: Chords.Key?): IntArray {
        val S = STATES.size
        val none = S - 1
        val bonus = DoubleArray(S) { keyBonus(STATES[it], key) - (STATES[it].quality?.penalty ?: 0.0) }
        val score = DoubleArray(S)
        var prev = DoubleArray(S)
        var cur = DoubleArray(S)
        val back = Array(frames.size) { IntArray(S) }
        for ((t, f) in frames.withIndex()) {
            for (s in 0 until S) {
                score[s] = if (s == none) {
                    if (f.silent) 1.0 else 0.35
                } else if (f.silent) 0.0 else {
                    val tm = TEMPLATES[s]
                    var dot = 0.0
                    for (i in 0 until 12) dot += tm[i] * f.treble[i]
                    dot + 0.12 * f.bass[STATES[s].root] + bonus[s]
                }
            }
            if (t == 0) {
                for (s in 0 until S) { cur[s] = score[s]; back[0][s] = s }
            } else {
                var bestPrev = 0
                for (s in 1 until S) if (prev[s] > prev[bestPrev]) bestPrev = s
                for (s in 0 until S) {
                    val stay = prev[s]
                    val jump = prev[bestPrev] - SWITCH_PENALTY
                    if (stay >= jump) { cur[s] = stay + score[s]; back[t][s] = s }
                    else { cur[s] = jump + score[s]; back[t][s] = bestPrev }
                }
            }
            val tmp = prev; prev = cur; cur = tmp
        }
        val path = IntArray(frames.size)
        var s = 0
        for (i in 1 until S) if (prev[i] > prev[s]) s = i
        for (t in frames.indices.reversed()) {
            path[t] = s
            s = back[t][s]
        }
        return path
    }

    /** Junta trechos curtos demais ao vizinho e une acordes iguais consecutivos. */
    private fun cleanup(input: List<ChordSegment>): List<ChordSegment> {
        val segs = input.toMutableList()
        var changed = true
        while (changed && segs.size > 1) {
            changed = false
            val i = segs.indices.filter { segs[it].end - segs[it].start < MIN_SEGMENT }
                .minByOrNull { segs[it].end - segs[it].start } ?: break
            val s = segs[i]
            val target = when {
                i == 0 -> 1
                i == segs.lastIndex -> i - 1
                segs[i - 1].end - segs[i - 1].start >= segs[i + 1].end - segs[i + 1].start -> i - 1
                else -> i + 1
            }
            val t = segs[target]
            segs[target] = t.copy(start = minOf(t.start, s.start), end = max(t.end, s.end))
            segs.removeAt(i)
            changed = true
        }
        val merged = ArrayList<ChordSegment>()
        for (s in segs) {
            val last = merged.lastOrNull()
            if (last != null && last.root == s.root && last.quality == s.quality) merged[merged.lastIndex] = last.copy(end = s.end)
            else merged += s
        }
        return merged
    }
}

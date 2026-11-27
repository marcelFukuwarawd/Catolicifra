package com.catolicifra.app

import com.catolicifra.app.music.Chords
import com.catolicifra.app.transcribe.ChordDetector
import com.catolicifra.app.transcribe.ChordSegment
import com.catolicifra.app.transcribe.Quality
import com.catolicifra.app.transcribe.SheetBuilder
import com.catolicifra.app.transcribe.WhisperEngine
import com.catolicifra.app.transcribe.Word
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test
import kotlin.math.PI
import kotlin.math.pow
import kotlin.math.sin
import kotlin.random.Random

class TranscribeTest {
    private val sr = 16000

    private fun hz(midi: Int) = 440.0 * 2.0.pow((midi - 69) / 12.0)

    /** Sintetiza um acorde (notas com harmônicos, decaindo como violão) + baixo + ruído. */
    private fun chord(notes: List<Int>, bass: Int, seconds: Double, rnd: Random): FloatArray {
        val n = (seconds * sr).toInt()
        val out = FloatArray(n)
        val all = notes.map { it to 0.25 } + (bass to 0.35)
        for (i in 0 until n) {
            val t = i.toDouble() / sr
            val beat = t % 0.5 // "batida" a cada meio segundo
            val env = 0.4 + 0.6 * kotlin.math.exp(-beat * 6)
            var v = 0.0
            for ((m, a) in all) {
                val f = hz(m)
                for (h in 1..4) v += a / h * sin(2 * PI * f * h * t)
            }
            out[i] = (v * env * 0.3 + (rnd.nextDouble() - 0.5) * 0.02).toFloat()
        }
        return out
    }

    @Test fun detectsChordProgressionAndKey() {
        val rnd = Random(1)
        // C - Am - F - G (2,5 s cada)
        val prog = listOf(
            listOf(60, 64, 67) to 48, listOf(57, 60, 64) to 45, listOf(53, 57, 60) to 41, listOf(55, 59, 62) to 43,
        )
        val audio = prog.map { (n, b) -> chord(n, b, 2.5, rnd) }.reduce { a, b -> a + b }
        val r = ChordDetector.analyze(audio, sr)
        val names = r.segments.mapNotNull { it.name(false) }
        assertEquals(listOf("C", "Am", "F", "G"), names)
        assertEquals("C", r.key?.let { Chords.keyName(it) })
        // trocas perto dos tempos certos
        assertEquals(2.5, r.segments[1].start, 0.4)
        assertEquals(5.0, r.segments[2].start, 0.4)
    }

    @Test fun detectsMinorKey() {
        val rnd = Random(2)
        // Am - Dm - E - Am
        val prog = listOf(listOf(57, 60, 64) to 45, listOf(62, 65, 69) to 50, listOf(56, 59, 64) to 40, listOf(57, 60, 64) to 45)
        val audio = prog.map { (n, b) -> chord(n, b, 2.5, rnd) }.reduce { a, b -> a + b }
        val r = ChordDetector.analyze(audio, sr)
        assertEquals(listOf("Am", "Dm", "E", "Am"), r.segments.mapNotNull { it.name(false) })
        assertEquals("Am", r.key?.let { Chords.keyName(it) })
    }

    @Test fun buildsChordsOverLyrics() {
        val words = listOf(
            Word(0, 2.0, 2.4, "Senhor,"), Word(0, 2.5, 2.7, "eu"), Word(0, 2.8, 3.0, "sei"), Word(0, 3.1, 3.4, "que"),
            Word(0, 3.5, 3.8, "és"), Word(0, 3.9, 4.6, "fiel"),
            Word(1, 5.0, 5.4, "Tua"), Word(1, 5.5, 5.9, "graça"), Word(1, 6.0, 6.2, "me"), Word(1, 6.3, 7.5, "alcançou"),
            Word(2, 8.0, 9.0, "[Música]"),
        )
        val chords = listOf(
            ChordSegment(0.0, 1.7, 7, Quality.MAJ),
            ChordSegment(1.7, 3.8, 0, Quality.MAJ),
            ChordSegment(3.8, 5.2, 7, Quality.MAJ),
            ChordSegment(5.2, 6.2, 9, Quality.MIN),
            ChordSegment(6.2, 9.0, 5, Quality.MAJ),
        )
        val text = SheetBuilder.build(words, chords, flats = false)
        val lines = text.lines()
        assertEquals("[Intro] G", lines[0])
        assertTrue(text, lines.contains("Senhor, eu sei que és fiel"))
        assertTrue(text, lines.contains("Tua graça me alcançou"))
        val c1 = lines[lines.indexOf("Senhor, eu sei que és fiel") - 1]
        assertTrue(c1, c1.startsWith("C"))
        assertEquals("Senhor, eu sei que és ".length, c1.indexOf("G"))
        val c2 = lines[lines.indexOf("Tua graça me alcançou") - 1]
        assertTrue(c2, c2.startsWith("Am"))
        assertEquals("Tua graça me ".length, c2.indexOf("F"))
        assertTrue(!text.contains("Música"))
    }

    @Test fun parsesNativeOutput() {
        val w = WhisperEngine.parse("0\t0\t22\tAnd\n0\t33\t45\tsão\n\n1\t701\t756\tvocê,\n")
        assertEquals(3, w.size)
        assertEquals(Word(0, 0.33, 0.45, "são"), w[1])
        assertEquals(1, w[2].segment)
    }
}

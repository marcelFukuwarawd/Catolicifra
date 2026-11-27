package com.catolicifra.app.transcribe

import kotlin.math.abs
import kotlin.math.max

/**
 * Junta a letra (palavras com tempo, do Whisper) e os acordes (com tempo, do ChordDetector)
 * no formato de cifra: linha de acordes sobre a linha da letra.
 */
object SheetBuilder {
    private const val MAX_LINE = 42
    private const val LINE_GAP = 1.2
    private const val STANZA_GAP = 3.5
    private const val LEAD = 0.6 // acorde que entra um pouco antes do canto pertence à linha seguinte

    private val HALLUCINATIONS = listOf(
        "amara.org", "legendas pela comunidade", "obrigado por assistir", "inscreva-se", "legendado por",
        "transcrição", "subtítulos", "e aí", "tchau",
    )

    class Line(val words: List<Word>) {
        val start get() = words.first().start
        val end get() = words.last().end
    }

    /** Remove marcações como [Música], ♪ e frases que o Whisper inventa em trechos instrumentais. */
    fun cleanWords(words: List<Word>): List<Word> {
        val out = ArrayList<Word>()
        var inBracket = false
        for (w in words) {
            var t = w.text
            if (t.startsWith("[") || t.startsWith("(") || t.startsWith("*")) inBracket = true
            val closes = t.endsWith("]") || t.endsWith(")") || t.endsWith("*")
            if (inBracket) { if (closes) inBracket = false; continue }
            t = t.replace("♪", "").replace("♫", "").trim()
            if (t.isEmpty() || t.all { !it.isLetterOrDigit() }) continue
            out += w.copy(text = t)
        }
        // descarta segmentos que são alucinações conhecidas ou repetições em loop
        val bySeg = out.groupBy { it.segment }
        val keep = ArrayList<Word>()
        var lastText = ""
        var repeats = 0
        for ((_, ws) in bySeg.toSortedMap()) {
            val text = ws.joinToString(" ") { it.text }.lowercase()
            if (HALLUCINATIONS.any { text.contains(it) } && ws.size <= 8) continue
            if (text == lastText) { if (++repeats >= 2) continue } else repeats = 0
            lastText = text
            keep += ws
        }
        return keep
    }

    fun lines(words: List<Word>): List<Line> {
        val lines = ArrayList<Line>()
        var cur = ArrayList<Word>()
        var len = 0
        for (w in words) {
            val prev = cur.lastOrNull()
            val breakHere = prev != null && (
                w.segment != prev.segment && (len > 14 || w.start - prev.end > 0.5) ||
                    w.start - prev.end > LINE_GAP ||
                    len + 1 + w.text.length > MAX_LINE ||
                    (prev.text.last() in ".!?;" && len > 12)
                )
            if (breakHere) {
                lines += Line(cur); cur = ArrayList(); len = 0
            }
            if (cur.isNotEmpty()) len += 1
            cur += w
            len += w.text.length
        }
        if (cur.isNotEmpty()) lines += Line(cur)
        return lines
    }

    fun build(rawWords: List<Word>, chordSegs: List<ChordSegment>, flats: Boolean): String {
        val words = cleanWords(rawWords)
        val chords = chordSegs.filter { it.quality != null }
        val lines = lines(words)
        if (lines.isEmpty()) {
            // só instrumental
            return chordRow("", chords, flats)
        }
        val out = StringBuilder()
        var ci = 0

        // introdução
        val intro = ArrayList<ChordSegment>()
        while (ci < chords.size && chords[ci].start < lines[0].start - LEAD) intro += chords[ci++]
        if (intro.isNotEmpty()) out.append(chordRow("[Intro]", intro, flats)).append("\n\n")

        for ((li, line) in lines.withIndex()) {
            val next = lines.getOrNull(li + 1)
            val windowEnd = next?.let { it.start - LEAD } ?: Double.MAX_VALUE
            val inLine = ArrayList<ChordSegment>()
            val after = ArrayList<ChordSegment>()
            while (ci < chords.size && chords[ci].start < windowEnd) {
                val c = chords[ci++]
                if (c.start <= line.end + 0.4) inLine += c else after += c
            }
            // acorde que já está soando quando a linha começa
            val active = chords.lastOrNull { it.start <= line.start - LEAD && it.end > line.start }

            val (lyric, cols) = layoutWords(line.words)
            val placed = ArrayList<Pair<Int, String>>()
            if (active != null && inLine.none { it.start <= line.words.first().start + 0.25 }) {
                active.name(flats)?.let { placed += 0 to it }
            }
            for (c in inLine) {
                val name = c.name(flats) ?: continue
                val wi = line.words.indices.minByOrNull { abs(line.words[it].start - c.start) } ?: 0
                placed += cols[wi] to name
            }
            out.append(renderChordLine(placed)).append('\n')
            out.append(lyric).append('\n')

            if (after.size >= 2 || (after.isNotEmpty() && next == null)) {
                out.append('\n').append(chordRow(if (next == null) "[Final]" else "[Instrumental]", after, flats)).append('\n')
            } else if (after.size == 1 && next != null) {
                // acorde isolado no intervalo: começa a próxima linha com ele
                ci -= 1
            }
            if (next != null && next.start - line.end > STANZA_GAP) out.append('\n')
        }
        return out.toString().trimEnd()
    }

    private fun layoutWords(words: List<Word>): Pair<String, IntArray> {
        val sb = StringBuilder()
        val cols = IntArray(words.size)
        for ((i, w) in words.withIndex()) {
            if (i > 0) sb.append(' ')
            cols[i] = sb.length
            sb.append(w.text)
        }
        return sb.toString() to cols
    }

    private fun renderChordLine(placed: List<Pair<Int, String>>): String {
        val sb = StringBuilder()
        var last: String? = null
        for ((col, name) in placed.sortedBy { it.first }) {
            if (name == last && sb.isNotEmpty()) continue
            val target = if (sb.isEmpty()) col else max(col, sb.length + 1)
            while (sb.length < target) sb.append(' ')
            sb.append(name)
            last = name
        }
        return sb.toString()
    }

    private fun chordRow(label: String, segs: List<ChordSegment>, flats: Boolean): String {
        val names = ArrayList<String>()
        for (s in segs) {
            val n = s.name(flats) ?: continue
            if (names.lastOrNull() != n) names += n
        }
        val rows = names.chunked(8).map { it.joinToString("  ") }
        return rows.mapIndexed { i, r -> if (i == 0 && label.isNotEmpty()) "$label $r" else r }.joinToString("\n")
    }
}

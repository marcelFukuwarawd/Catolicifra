package com.catolicifra.app.music

import java.text.Normalizer

enum class LineType { CHORDS, LYRICS, SECTION, TAB, BLANK }

data class SongLine(val index: Int, val text: String, val type: LineType)

object SongText {
    private val SECTION_WORDS = Regex(
        "^\\[?\\(?(intro|introdução|introducao|refrão|refrao|coro|estrofe|ponte|solo|final|fim|pré-refrão|pre-refrao|verso|parte|interlúdio|interludio|tom|capotraste|capo|repete|bis)\\b.*",
        RegexOption.IGNORE_CASE,
    )
    private val TAB = Regex("^\\s*[EADGBe]?\\s*\\|.*-.*|.*(-{3,}|\\|-|-\\|).*")

    fun classify(line: String): LineType {
        val t = line.trim()
        return when {
            t.isEmpty() -> LineType.BLANK
            Chords.isChordLine(t) -> LineType.CHORDS
            TAB.matches(t) -> LineType.TAB
            t.startsWith("[") && t.endsWith("]") -> LineType.SECTION
            t.length <= 40 && t.endsWith(":") -> LineType.SECTION
            t.length <= 40 && SECTION_WORDS.matches(t) && t.split(Regex("\\s+")).size <= 4 -> LineType.SECTION
            else -> LineType.LYRICS
        }
    }

    fun parse(text: String): List<SongLine> =
        text.replace("\r\n", "\n").replace('\t', ' ').lines().mapIndexed { i, l -> SongLine(i, l.trimEnd(), classify(l)) }

    /** Normaliza um texto em palavras: minúsculas, sem acentos e sem pontuação. */
    fun words(text: String): List<String> {
        val n = Normalizer.normalize(text.lowercase(), Normalizer.Form.NFD).replace(Regex("\\p{M}+"), "")
        return n.split(Regex("[^a-z0-9]+")).filter { it.isNotEmpty() }
    }

    /** Remove linhas em branco repetidas e espaços sobrando no fim de cada linha. */
    fun tidy(text: String): String {
        val out = ArrayList<String>()
        for (l in text.replace("\r\n", "\n").replace(' ', ' ').replace('\t', ' ').lines()) {
            val line = l.trimEnd()
            if (line.isEmpty() && (out.isEmpty() || out.last().isEmpty())) continue
            out += line
        }
        while (out.isNotEmpty() && out.last().isEmpty()) out.removeAt(out.size - 1)
        // remove recuo comum a todas as linhas
        val indent = out.filter { it.isNotBlank() }.minOfOrNull { it.length - it.trimStart().length } ?: 0
        return out.joinToString("\n") { if (it.length >= indent) it.substring(indent) else it }
    }
}

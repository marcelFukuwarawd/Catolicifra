package com.catolicifra.app.music

/**
 * Reconhecimento e transposição de acordes no formato "cifra sobre a letra".
 */
object Chords {
    private val SHARPS = listOf("C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B")
    private val FLATS = listOf("C", "Db", "D", "Eb", "E", "F", "Gb", "G", "Ab", "A", "Bb", "B")

    val MAJOR_KEYS = listOf("C", "Db", "D", "Eb", "E", "F", "F#", "G", "Ab", "A", "Bb", "B")
    val MINOR_KEYS = listOf("Cm", "C#m", "Dm", "Ebm", "Em", "Fm", "F#m", "Gm", "G#m", "Am", "Bbm", "Bm")

    private val NOTE_INDEX = mapOf(
        "C" to 0, "B#" to 0, "C#" to 1, "Db" to 1, "D" to 2, "D#" to 3, "Eb" to 3,
        "E" to 4, "Fb" to 4, "E#" to 5, "F" to 5, "F#" to 6, "Gb" to 6, "G" to 7,
        "G#" to 8, "Ab" to 8, "A" to 9, "A#" to 10, "Bb" to 10, "B" to 11, "Cb" to 11,
    )

    /** raiz, acidente, sufixo (m, 7, 7M, sus4, (9), º...), baixo opcional. */
    private val CHORD = Regex(
        "^([A-G])([#b]?)((?:maj|min|dim|aug|sus|add|m|M|º|°|ø|\\+|-|\\d|\\(|\\)|#|b|/(?=[\\d#b(+]))*)(?:/([A-G])([#b]?))?$"
    )
    private val TOKEN_SPLIT = Regex("^([(\\[|]*)(.*?)([)\\]|,.]*)$")
    private val IGNORABLE = Regex("^(?:[|/\\\\\\-–—.:~*>]+|\\(?\\d+x\\)?|\\(?x\\d+\\)?|\\d+)$", RegexOption.IGNORE_CASE)
    private val LABEL = Regex("^(?:\\[[^\\]]*]|\\(?[\\p{L}\\-]+\\)?:)$")

    fun noteIndex(note: String): Int? = NOTE_INDEX[note]

    fun isChord(token: String): Boolean = CHORD.matches(core(token))

    private fun core(token: String): String = TOKEN_SPLIT.find(token)?.groupValues?.get(2) ?: token

    /** Uma linha é de acordes quando (praticamente) todos os seus tokens são acordes. */
    fun isChordLine(line: String): Boolean {
        val tokens = line.trim().split(Regex("\\s+")).filter { it.isNotEmpty() }
        if (tokens.isEmpty()) return false
        var chords = 0
        var others = 0
        for (t in tokens) {
            when {
                isChord(t) -> chords++
                IGNORABLE.matches(t) || LABEL.matches(t) -> Unit
                else -> others++
            }
        }
        if (chords == 0) return false
        return others.toDouble() / (chords + others) <= 0.2
    }

    private fun noteName(index: Int, flats: Boolean): String =
        (if (flats) FLATS else SHARPS)[((index % 12) + 12) % 12]

    fun transposeChord(token: String, semitones: Int, flats: Boolean): String {
        val parts = TOKEN_SPLIT.find(token) ?: return token
        val (pre, body, post) = parts.destructured
        val m = CHORD.matchEntire(body) ?: return token
        val root = noteIndex(m.groupValues[1] + m.groupValues[2]) ?: return token
        val sb = StringBuilder(pre)
        sb.append(noteName(root + semitones, flats))
        sb.append(m.groupValues[3])
        if (m.groupValues[4].isNotEmpty()) {
            val bass = noteIndex(m.groupValues[4] + m.groupValues[5])
            if (bass != null) sb.append('/').append(noteName(bass + semitones, flats))
        }
        sb.append(post)
        return sb.toString()
    }

    /** Transpõe uma linha de acordes mantendo cada acorde na mesma coluna (alinhado à sílaba). */
    fun transposeLine(line: String, semitones: Int, flats: Boolean): String {
        if (semitones % 12 == 0 && !flats) return line
        if (!isChordLine(line)) return line
        val out = StringBuilder()
        for (m in Regex("\\S+").findAll(line)) {
            val tok = m.value
            val newTok = if (isChord(tok)) transposeChord(tok, semitones, flats) else tok
            val col = m.range.first
            if (out.length < col) {
                while (out.length < col) out.append(' ')
            } else if (out.isNotEmpty() && out.last() != ' ') {
                out.append(' ')
            }
            out.append(newTok)
        }
        return out.toString()
    }

    fun transposeText(text: String, semitones: Int, flats: Boolean): String =
        text.lines().joinToString("\n") { transposeLine(it, semitones, flats) }

    data class Key(val root: Int, val minor: Boolean)

    fun parseKey(key: String?): Key? {
        if (key.isNullOrBlank()) return null
        val m = CHORD.matchEntire(key.trim()) ?: return null
        val root = noteIndex(m.groupValues[1] + m.groupValues[2]) ?: return null
        val suffix = m.groupValues[3]
        val minor = (suffix.startsWith("m") && !suffix.startsWith("maj")) || suffix.startsWith("-")
        return Key(root, minor)
    }

    fun keyName(key: Key): String = if (key.minor) MINOR_KEYS[key.root] else MAJOR_KEYS[key.root]

    fun transposeKey(key: String?, semitones: Int): String? {
        val k = parseKey(key) ?: return null
        return keyName(Key(((k.root + semitones) % 12 + 12) % 12, k.minor))
    }

    /** Tons que se escrevem com bemóis. */
    fun usesFlats(key: String?): Boolean {
        val k = parseKey(key) ?: return false
        val name = keyName(k)
        if (name.length > 1 && name[1] == 'b') return true
        return if (k.minor) name in setOf("Dm", "Gm", "Cm", "Fm") else name == "F"
    }

    /** Diferença em semitons entre dois tons (0..11). */
    fun distance(from: String?, to: String?): Int {
        val a = parseKey(from) ?: return 0
        val b = parseKey(to) ?: return 0
        return ((b.root - a.root) % 12 + 12) % 12
    }

    /** Usa o primeiro acorde da música como tom provável. */
    fun detectKey(text: String): String? {
        for (line in text.lines()) {
            if (!isChordLine(line)) continue
            val first = line.trim().split(Regex("\\s+")).firstOrNull { isChord(it) } ?: continue
            val k = parseKey(core(first)) ?: continue
            return keyName(k)
        }
        return null
    }
}

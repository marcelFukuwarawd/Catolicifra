package com.catolicifra.app.prompter

import com.catolicifra.app.music.LineType
import com.catolicifra.app.music.SongLine
import com.catolicifra.app.music.SongText
import kotlin.math.abs
import kotlin.math.max
import kotlin.math.min

/**
 * Alinha as palavras reconhecidas pelo microfone com as linhas da letra
 * e informa qual linha está sendo cantada (teleprompter automático).
 */
class LyricsMatcher(lines: List<SongLine>) {
    private data class Entry(val lineIndex: Int, val words: List<String>)

    private val entries: List<Entry> = lines
        .filter { it.type == LineType.LYRICS }
        .map { Entry(it.index, SongText.words(it.text)) }
        .filter { it.words.isNotEmpty() }

    private var current = -1

    val hasLyrics: Boolean get() = entries.isNotEmpty()

    fun reset() { current = -1 }

    /** Posiciona manualmente o cursor (ex.: o usuário tocou numa linha). */
    fun setCurrentLine(lineIndex: Int) {
        val e = entries.indexOfFirst { it.lineIndex >= lineIndex }
        current = if (e >= 0) e else entries.lastIndex
    }

    /** Recebe as últimas palavras ouvidas e devolve o índice da linha cantada, ou null se não houver confiança. */
    fun update(recognized: List<String>): Int? {
        val tail = recognized.flatMap { SongText.words(it) }.takeLast(TAIL)
        if (tail.isEmpty() || entries.isEmpty()) return null

        val range = if (current < 0) entries.indices
        else max(0, current - 3)..min(entries.lastIndex, current + 6)

        var best = -1
        var bestScore = 0.0
        for (i in range) {
            val words = entries[i].words
            val lcs = fuzzyLcs(tail, words)
            if (lcs == 0) continue
            val denom = min(tail.size, words.size).coerceAtLeast(1)
            var score = lcs.toDouble() / denom
            val lastHeard = tail.last()
            if (words.any { similar(it, lastHeard) }) score += 0.25
            // bônus quando ouvimos poucas palavras mas são o começo da linha
            if (lcs >= 2 && tail.takeLast(2).zip(words.take(2)).all { (a, b) -> similar(a, b) }) score += 0.15
            score -= penalty(i)
            val enough = lcs >= 2 || (words.size <= 2 && lcs == words.size) || (tail.size == 1 && lcs == 1 && words.size <= 3)
            if (enough && score > bestScore) {
                bestScore = score
                best = i
            }
        }
        if (best < 0 || bestScore < THRESHOLD) return null
        current = best
        return entries[best].lineIndex
    }

    private fun penalty(i: Int): Double {
        if (current < 0) return i * 0.002
        val d = i - current
        return when {
            d == 0 || d == 1 -> 0.0
            d > 1 -> 0.07 * (d - 1)
            else -> 0.22 * abs(d)
        }
    }

    companion object {
        private const val TAIL = 7
        private const val THRESHOLD = 0.6

        fun fuzzyLcs(a: List<String>, b: List<String>): Int {
            val dp = Array(a.size + 1) { IntArray(b.size + 1) }
            for (i in 1..a.size) for (j in 1..b.size) {
                dp[i][j] = if (similar(a[i - 1], b[j - 1])) dp[i - 1][j - 1] + 1
                else max(dp[i - 1][j], dp[i][j - 1])
            }
            return dp[a.size][b.size]
        }

        fun similar(a: String, b: String): Boolean {
            if (a == b) return true
            val la = a.length
            val lb = b.length
            if (min(la, lb) < 3) return false
            if (min(la, lb) >= 4 && (a.startsWith(b) || b.startsWith(a))) return true
            val d = levenshtein(a, b)
            val maxLen = max(la, lb)
            return d <= if (maxLen <= 5) 1 else 2
        }

        fun levenshtein(a: String, b: String): Int {
            var prev = IntArray(b.length + 1) { it }
            var cur = IntArray(b.length + 1)
            for (i in 1..a.length) {
                cur[0] = i
                for (j in 1..b.length) {
                    val cost = if (a[i - 1] == b[j - 1]) 0 else 1
                    cur[j] = min(min(cur[j - 1] + 1, prev[j] + 1), prev[j - 1] + cost)
                }
                val t = prev; prev = cur; cur = t
            }
            return prev[b.length]
        }
    }
}

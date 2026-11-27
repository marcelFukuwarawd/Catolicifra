package com.catolicifra.app.importer

import java.io.ByteArrayInputStream
import java.nio.ByteBuffer
import java.nio.ByteOrder
import java.nio.charset.Charset
import java.util.zip.ZipInputStream

enum class DocKind { PDF, TEXT, CHORDPRO, DOCX, ODT, RTF, DOC }

/**
 * Extrai o texto de documentos de cifra preservando espaços e quebras de linha
 * (importante para os acordes continuarem alinhados sobre a letra).
 */
object DocumentText {
    private val CP1252: Charset = Charset.forName("windows-1252")

    fun kindOf(name: String?, mime: String?): DocKind? {
        val ext = name?.substringAfterLast('.', "")?.lowercase().orEmpty()
        return when {
            ext == "pdf" || mime == "application/pdf" -> DocKind.PDF
            ext in setOf("cho", "chopro", "chordpro", "crd", "pro") -> DocKind.CHORDPRO
            ext == "docx" || mime == "application/vnd.openxmlformats-officedocument.wordprocessingml.document" -> DocKind.DOCX
            ext == "odt" || mime == "application/vnd.oasis.opendocument.text" -> DocKind.ODT
            ext == "rtf" || mime == "application/rtf" || mime == "text/rtf" -> DocKind.RTF
            ext == "doc" || mime == "application/msword" -> DocKind.DOC
            ext in setOf("txt", "text", "md", "tab", "chord") || mime?.startsWith("text/") == true -> DocKind.TEXT
            else -> null
        }
    }

    /** Texto puro de um documento (exceto PDF, tratado pelo PdfImporter). */
    fun extract(bytes: ByteArray, kind: DocKind): String {
        val text = when (kind) {
            DocKind.TEXT -> decodeText(bytes).let { if (looksLikeChordPro(it)) chordProToSheet(it) else it }
            DocKind.CHORDPRO -> chordProToSheet(decodeText(bytes))
            DocKind.DOCX -> docx(bytes)
            DocKind.ODT -> odt(bytes)
            DocKind.RTF -> rtf(decodeText(bytes))
            DocKind.DOC -> doc(bytes)
            DocKind.PDF -> throw IllegalArgumentException("PDF")
        }
        return expandTabs(text.replace("\r\n", "\n").replace('\r', '\n').replace(' ', ' '))
    }

    fun decodeText(bytes: ByteArray): String {
        if (bytes.size >= 2 && bytes[0] == 0xFF.toByte() && bytes[1] == 0xFE.toByte()) return String(bytes, 2, bytes.size - 2, Charsets.UTF_16LE)
        if (bytes.size >= 2 && bytes[0] == 0xFE.toByte() && bytes[1] == 0xFF.toByte()) return String(bytes, 2, bytes.size - 2, Charsets.UTF_16BE)
        val utf8 = String(bytes, Charsets.UTF_8).removePrefix("﻿")
        return if (utf8.count { it == '�' } > 0) String(bytes, CP1252) else utf8
    }

    fun expandTabs(s: String, width: Int = 8): String = s.lines().joinToString("\n") { line ->
        if ('\t' !in line) line else buildString {
            for (c in line) if (c == '\t') { do append(' ') while (length % width != 0) } else append(c)
        }
    }

    // ------------------------------------------------------------------ XML (docx / odt)

    private fun zipEntry(bytes: ByteArray, name: String): String? {
        ZipInputStream(ByteArrayInputStream(bytes)).use { z ->
            while (true) {
                val e = z.nextEntry ?: return null
                if (e.name == name) return String(z.readBytes(), Charsets.UTF_8)
            }
        }
    }

    private fun xmlEntities(s: String): String = s
        .replace("&lt;", "<").replace("&gt;", ">").replace("&quot;", "\"").replace("&apos;", "'")
        .replace(Regex("&#x([0-9a-fA-F]+);")) { it.groupValues[1].toInt(16).toChar().toString() }
        .replace(Regex("&#(\\d+);")) { it.groupValues[1].toInt().toChar().toString() }
        .replace("&amp;", "&")

    fun docx(bytes: ByteArray): String {
        val xml = zipEntry(bytes, "word/document.xml") ?: throw ImportException("Arquivo .docx inválido.")
        val sb = StringBuilder()
        val token = Regex("<w:t(?:\\s[^>]*)?>([^<]*)</w:t>|<w:tab/>|<w:br(?:\\s[^>]*)?/>|<w:cr/>|</w:p>|<w:p(?:\\s[^>]*)?/>")
        for (m in token.findAll(xml)) {
            val v = m.value
            when {
                v.startsWith("<w:t") && !v.startsWith("<w:tab") -> sb.append(xmlEntities(m.groupValues[1]))
                v == "<w:tab/>" -> sb.append('\t')
                v.startsWith("<w:br") || v == "<w:cr/>" -> sb.append('\n')
                else -> sb.append('\n') // fim de parágrafo
            }
        }
        return sb.toString()
    }

    fun odt(bytes: ByteArray): String {
        val xml = zipEntry(bytes, "content.xml") ?: throw ImportException("Arquivo .odt inválido.")
        val body = if ("<office:text" in xml) xml.substringAfter("<office:text").substringAfter(">") else xml
        val sb = StringBuilder()
        val token = Regex("<text:s(?:\\s+text:c=\"(\\d+)\")?\\s*/>|<text:tab\\s*/>|<text:line-break\\s*/>|</text:p>|</text:h>|<text:p[^>]*/>|<[^>]+>|[^<]+")
        for (m in token.findAll(body)) {
            val v = m.value
            when {
                v.startsWith("<text:s") && (v.startsWith("<text:s ") || v.startsWith("<text:s/")) ->
                    repeat(m.groupValues[1].toIntOrNull() ?: 1) { sb.append(' ') }
                v.startsWith("<text:tab") -> sb.append('\t')
                v.startsWith("<text:line-break") -> sb.append('\n')
                v == "</text:p>" || v == "</text:h>" || (v.startsWith("<text:p") && v.endsWith("/>")) -> sb.append('\n')
                v.startsWith("<") -> Unit
                else -> sb.append(xmlEntities(v))
            }
        }
        return sb.toString()
    }

    // ------------------------------------------------------------------ RTF

    fun rtf(src: String): String {
        val sb = StringBuilder()
        var i = 0
        var depth = 0
        var skipDepth = -1 // dentro de grupos ignorados (fonttbl, colortbl, \*...)
        var ucSkip = 1
        var pendingSkip = 0
        val skipGroups = setOf("fonttbl", "colortbl", "stylesheet", "info", "pict", "header", "footer", "listtable", "listoverridetable", "rsidtbl", "generator", "themedata", "datastore", "latentstyles")
        fun out(c: Char) { if (skipDepth < 0) { if (pendingSkip > 0) pendingSkip-- else sb.append(c) } }
        while (i < src.length) {
            val c = src[i]
            when (c) {
                '{' -> { depth++; i++ }
                '}' -> { if (depth == skipDepth) skipDepth = -1; depth--; i++ }
                '\\' -> {
                    i++
                    if (i >= src.length) break
                    val n = src[i]
                    when {
                        n == '\'' && i + 2 < src.length -> {
                            val hex = src.substring(i + 1, i + 3)
                            hex.toIntOrNull(16)?.let { out(String(byteArrayOf(it.toByte()), CP1252)[0]) }
                            i += 3
                        }
                        n == '*' -> { if (skipDepth < 0) skipDepth = depth; i++ }
                        n == '\\' || n == '{' || n == '}' -> { out(n); i++ }
                        n == '~' -> { out(' '); i++ }
                        n == '\n' || n == '\r' -> { out('\n'); i++ }
                        n.isLetter() -> {
                            val start = i
                            while (i < src.length && src[i].isLetter()) i++
                            val word = src.substring(start, i)
                            val numStart = i
                            if (i < src.length && (src[i] == '-' || src[i].isDigit())) {
                                i++
                                while (i < src.length && src[i].isDigit()) i++
                            }
                            val num = src.substring(numStart, i).toIntOrNull()
                            if (i < src.length && src[i] == ' ') i++
                            when (word) {
                                "par", "line", "sect", "page" -> out('\n')
                                "tab" -> out('\t')
                                "uc" -> ucSkip = num ?: 1
                                "u" -> if (num != null) {
                                    out((if (num < 0) num + 65536 else num).toChar())
                                    pendingSkip = ucSkip
                                }
                                else -> if (word in skipGroups && skipDepth < 0) skipDepth = depth
                            }
                        }
                        else -> i++
                    }
                }
                '\r', '\n' -> i++
                else -> { out(c); i++ }
            }
        }
        return sb.toString()
    }

    // ------------------------------------------------------------------ DOC (Word 97-2003)

    /** Lê o .doc binário: contêiner OLE2 → fluxo WordDocument + tabela de peças (piece table). */
    fun doc(bytes: ByteArray): String {
        return try {
            val cfb = Cfb(bytes)
            val word = cfb.stream("WordDocument") ?: throw ImportException("Arquivo .doc inválido.")
            val wb = ByteBuffer.wrap(word).order(ByteOrder.LITTLE_ENDIAN)
            val flags = wb.getShort(0x0A).toInt()
            val table = cfb.stream(if (flags and 0x0200 != 0) "1Table" else "0Table") ?: throw ImportException("Arquivo .doc inválido.")
            val ccpText = wb.getInt(0x004C)
            val fcClx = wb.getInt(0x01A2)
            val lcbClx = wb.getInt(0x01A6)
            val tb = ByteBuffer.wrap(table).order(ByteOrder.LITTLE_ENDIAN)
            var p = fcClx
            while (p < fcClx + lcbClx && table[p].toInt() == 1) p += 3 + tb.getShort(p + 1).toInt() // Prc
            if (table[p].toInt() != 2) throw ImportException("Formato .doc não suportado.")
            val lcb = tb.getInt(p + 1)
            val plc = p + 5
            val n = (lcb - 4) / 12
            val sb = StringBuilder()
            for (k in 0 until n) {
                val cpStart = tb.getInt(plc + k * 4)
                val cpEnd = tb.getInt(plc + (k + 1) * 4)
                if (cpStart >= ccpText) break
                val len = minOf(cpEnd, ccpText) - cpStart
                val pcd = plc + (n + 1) * 4 + k * 8
                val fcRaw = tb.getInt(pcd + 2)
                if (fcRaw and 0x40000000 != 0) {
                    val fc = (fcRaw and 0x3FFFFFFF) / 2
                    sb.append(String(word, fc, len, CP1252))
                } else {
                    sb.append(String(word, fcRaw, len * 2, Charsets.UTF_16LE))
                }
            }
            cleanWordText(sb.toString())
        } catch (e: ImportException) {
            throw e
        } catch (e: Exception) {
            throw ImportException("Não consegui ler esse .doc. Salve-o como .docx ou PDF e importe de novo.")
        }
    }

    private fun cleanWordText(s: String): String {
        val sb = StringBuilder()
        var field = 0
        var inCode = false
        for (c in s) {
            when (c) {
                '\u0013' -> { field++; inCode = true }
                '\u0014' -> inCode = false
                '\u0015' -> { field--; inCode = false }
                '\r', '\u000B', '\u000C' -> if (!inCode) sb.append('\n')
                '\u0007' -> if (!inCode) sb.append('\t')
                '\u0001', '\u0008' -> Unit
                else -> if (!inCode) sb.append(c)
            }
        }
        return sb.toString()
    }

    /** Leitor mínimo de Compound File Binary (OLE2). */
    private class Cfb(val data: ByteArray) {
        private val b = ByteBuffer.wrap(data).order(ByteOrder.LITTLE_ENDIAN)
        private val sectorSize = 1 shl b.getShort(0x1E).toInt()
        private val miniSize = 1 shl b.getShort(0x20).toInt()
        private val miniCutoff = b.getInt(0x38)
        private val fat: IntArray
        private val miniFat: IntArray
        private val entries = ArrayList<Triple<String, Int, Int>>() // nome, setor inicial, tamanho
        private var rootStart = 0
        private var rootSize = 0

        init {
            require(b.getLong(0) == -0x1ee54e5e1fee3030L) { "não é OLE2" }
            val difat = ArrayList<Int>()
            for (i in 0 until 109) difat += b.getInt(0x4C + i * 4)
            var next = b.getInt(0x44)
            var guard = 0
            while (next >= 0 && guard++ < 1000) {
                val off = offset(next)
                for (i in 0 until sectorSize / 4 - 1) difat += b.getInt(off + i * 4)
                next = b.getInt(off + sectorSize - 4)
            }
            val fatSectors = difat.filter { it >= 0 }.take(b.getInt(0x2C))
            fat = IntArray(fatSectors.size * sectorSize / 4)
            for ((k, s) in fatSectors.withIndex()) for (i in 0 until sectorSize / 4) fat[k * sectorSize / 4 + i] = b.getInt(offset(s) + i * 4)
            val mf = chain(b.getInt(0x3C))
            miniFat = IntArray(mf.size * sectorSize / 4)
            for ((k, s) in mf.withIndex()) for (i in 0 until sectorSize / 4) miniFat[k * sectorSize / 4 + i] = b.getInt(offset(s) + i * 4)
            for (s in chain(b.getInt(0x30))) {
                for (e in 0 until sectorSize / 128) {
                    val off = offset(s) + e * 128
                    val nameLen = b.getShort(off + 0x40).toInt()
                    val type = data[off + 0x42].toInt()
                    if (nameLen <= 2 || type == 0) continue
                    val name = String(data, off, nameLen - 2, Charsets.UTF_16LE)
                    val start = b.getInt(off + 0x74)
                    val size = b.getInt(off + 0x78)
                    if (type == 5) { rootStart = start; rootSize = size } else entries += Triple(name, start, size)
                }
            }
        }

        private fun offset(sector: Int) = (sector + 1) * sectorSize

        private fun chain(start: Int, table: IntArray? = null): List<Int> {
            val t = table ?: fat
            val out = ArrayList<Int>()
            var s = start
            while (s >= 0 && s < t.size && out.size < 1_000_000) { out += s; s = t[s] }
            return out
        }

        fun stream(name: String): ByteArray? {
            val (_, start, size) = entries.firstOrNull { it.first == name } ?: return null
            val out = ByteArray(size)
            if (size >= miniCutoff) {
                var pos = 0
                for (s in chain(start)) {
                    val n = minOf(sectorSize, size - pos)
                    if (n <= 0) break
                    System.arraycopy(data, offset(s), out, pos, n)
                    pos += n
                }
            } else {
                val ministream = ByteArray(rootSize)
                var pos = 0
                for (s in chain(rootStart)) {
                    val n = minOf(sectorSize, rootSize - pos)
                    if (n <= 0) break
                    System.arraycopy(data, offset(s), ministream, pos, n)
                    pos += n
                }
                pos = 0
                for (s in chain(start, miniFat)) {
                    val n = minOf(miniSize, size - pos)
                    if (n <= 0) break
                    System.arraycopy(ministream, s * miniSize, out, pos, n)
                    pos += n
                }
            }
            return out
        }
    }

    // ------------------------------------------------------------------ ChordPro

    private val INLINE_CHORD = Regex("\\[([^\\]]+)]")

    fun looksLikeChordPro(s: String): Boolean {
        val lines = s.lines()
        val inline = lines.count { l -> INLINE_CHORD.findAll(l).count() >= 1 && l.replace(INLINE_CHORD, "").trim().isNotEmpty() }
        return s.contains(Regex("\\{(title|t|start_of_chorus|soc)[:}]")) || inline >= 3
    }

    /** Converte "[G]Senhor eu [D]sei" em linha de acordes + linha de letra. */
    fun chordProToSheet(src: String): String {
        val out = ArrayList<String>()
        var title: String? = null
        var artist: String? = null
        var key: String? = null
        for (raw in src.lines()) {
            val line = raw.trimEnd()
            val dir = Regex("^\\{\\s*([a-z_]+)\\s*(?::\\s*(.*?))?\\s*}$").find(line.trim())
            if (dir != null) {
                val (name, value) = dir.destructured
                when (name) {
                    "title", "t" -> title = value
                    "subtitle", "st", "artist" -> artist = value
                    "key" -> key = value
                    "start_of_chorus", "soc" -> out += "[Refrão]"
                    "start_of_verse", "sov" -> out += ""
                    "start_of_bridge", "sob" -> out += "[Ponte]"
                    "comment", "c", "comment_italic", "ci" -> out += "[$value]"
                    "end_of_chorus", "eoc", "end_of_verse", "eov", "end_of_bridge", "eob" -> out += ""
                }
                continue
            }
            if (!INLINE_CHORD.containsMatchIn(line)) { out += line; continue }
            val chords = StringBuilder()
            val lyric = StringBuilder()
            var last = 0
            for (m in INLINE_CHORD.findAll(line)) {
                lyric.append(line, last, m.range.first)
                val col = maxOf(lyric.length, if (chords.isEmpty()) 0 else chords.length + 1)
                while (chords.length < col) chords.append(' ')
                while (lyric.length < col) lyric.append(' ')
                chords.append(m.groupValues[1])
                last = m.range.last + 1
            }
            lyric.append(line.substring(last))
            out += chords.toString()
            if (lyric.isNotBlank()) out += lyric.toString().trimEnd()
        }
        val header = listOfNotNull(title, artist, key?.let { "Tom: $it" })
        return (header + (if (header.isNotEmpty()) listOf("") else emptyList()) + out).joinToString("\n")
    }
}

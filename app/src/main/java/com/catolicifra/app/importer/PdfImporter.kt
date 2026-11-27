package com.catolicifra.app.importer

import android.content.Context
import android.graphics.Bitmap
import android.graphics.Color
import android.graphics.pdf.PdfRenderer
import android.net.Uri
import android.provider.OpenableColumns
import com.catolicifra.app.music.Chords
import com.catolicifra.app.music.LineType
import com.catolicifra.app.music.SongText
import com.google.mlkit.vision.common.InputImage
import com.google.mlkit.vision.text.TextRecognition
import com.google.mlkit.vision.text.latin.TextRecognizerOptions
import com.tom_roush.pdfbox.android.PDFBoxResourceLoader
import com.tom_roush.pdfbox.pdmodel.PDDocument
import com.tom_roush.pdfbox.pdmodel.PDPage
import com.tom_roush.pdfbox.text.PDFTextStripper
import com.tom_roush.pdfbox.text.TextPosition
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.tasks.await
import kotlinx.coroutines.withContext
import kotlin.math.abs
import kotlin.math.max
import kotlin.math.roundToInt

data class ImportedSheet(val title: String, val artist: String, val key: String?, val content: String, val usedOcr: Boolean)

/**
 * Lê um PDF de cifra preservando o alinhamento dos acordes sobre a letra.
 * Se o PDF não tiver texto (escaneado/foto), usa OCR no próprio aparelho.
 */
object PdfImporter {

    suspend fun import(context: Context, uri: Uri, nameOverride: String? = null): ImportedSheet = withContext(Dispatchers.IO) {
        val fileName = (nameOverride ?: displayName(context, uri))?.substringBeforeLast('.')
        var text = try { extractText(context, uri) } catch (e: Exception) { "" }
        var ocr = false
        if (text.count { it.isLetterOrDigit() } < 20) {
            text = ocrPdf(context, uri)
            ocr = true
        }
        text = SongText.tidy(text)
        if (text.isBlank()) throw ImportException("Não consegui ler texto nesse PDF.")
        buildSheet(text, fileName, ocr)
    }

    /** Separa título / artista / tom do começo do texto. */
    fun buildSheet(text: String, fileName: String?, usedOcr: Boolean): ImportedSheet {
        val lines = text.lines().toMutableList()
        var key: String? = null
        val keyRegex = Regex("(?i)^\\s*tom\\s*[:=]?\\s*([A-G][#b]?m?)\\b.*")
        lines.indexOfFirst { keyRegex.matches(it) }.takeIf { it in 0..8 }?.let { i ->
            key = keyRegex.find(lines[i])?.groupValues?.get(1)
            lines.removeAt(i)
        }
        var title = ""
        var artist = ""
        val firstIdx = lines.indexOfFirst { it.isNotBlank() }
        if (firstIdx >= 0) {
            val first = lines[firstIdx].trim()
            if (SongText.classify(first) != LineType.CHORDS && first.length <= 60) {
                title = first
                lines.removeAt(firstIdx)
                val nextIdx = lines.indexOfFirst { it.isNotBlank() }
                if (nextIdx in 0..1) {
                    val next = lines[nextIdx].trim()
                    val after = lines.getOrNull(nextIdx + 1)
                    if (next.length <= 40 && SongText.classify(next) == LineType.LYRICS &&
                        (after == null || after.isBlank() || SongText.classify(after) != LineType.LYRICS)
                    ) {
                        artist = next
                        lines.removeAt(nextIdx)
                    }
                }
            }
        }
        val content = SongText.tidy(lines.joinToString("\n"))
        val k = key?.let { Chords.parseKey(it) }?.let { Chords.keyName(it) } ?: Chords.detectKey(content)
        return ImportedSheet(
            title = title.ifBlank { fileName ?: "Cifra importada" },
            artist = artist,
            key = k,
            content = content,
            usedOcr = usedOcr,
        )
    }

    fun displayName(context: Context, uri: Uri): String? = try {
        context.contentResolver.query(uri, arrayOf(OpenableColumns.DISPLAY_NAME), null, null, null)?.use { c ->
            if (c.moveToFirst()) c.getString(0) else null
        }
    } catch (_: Exception) { null }

    // ------------------------------------------------------------ PDF com texto

    private fun extractText(context: Context, uri: Uri): String {
        PDFBoxResourceLoader.init(context.applicationContext)
        val input = context.contentResolver.openInputStream(uri) ?: throw ImportException("Arquivo não encontrado.")
        return input.use { stream ->
            PDDocument.load(stream).use { doc ->
                val stripper = LayoutStripper()
                stripper.getText(doc)
                stripper.result.toString()
            }
        }
    }

    private class Glyph(val x: Float, val y: Float, val w: Float, val h: Float, val text: String)

    /** Reconstrói cada página em colunas de largura fixa, como na tela de cifra. */
    private class LayoutStripper : PDFTextStripper() {
        val result = StringBuilder()
        private val glyphs = ArrayList<Glyph>()

        override fun processTextPosition(text: TextPosition) {
            val s = text.unicode ?: return
            glyphs += Glyph(text.xDirAdj, text.yDirAdj, text.widthDirAdj, text.heightDir, s)
        }

        override fun endPage(page: PDPage?) {
            result.append(layout(glyphs)).append("\n\n")
            glyphs.clear()
        }

        private fun layout(all: List<Glyph>): String {
            val gs = all.filter { it.text.isNotBlank() }
            if (gs.isEmpty()) return ""
            val widths = gs.filter { it.w > 0.5f }.map { it.w / it.text.length }.sorted()
            val charW = (widths.getOrNull(widths.size / 2) ?: 5f).coerceAtLeast(1f)
            val heights = gs.map { it.h }.filter { it > 0 }.sorted()
            val lineH = (heights.getOrNull(heights.size / 2) ?: 10f).coerceAtLeast(1f)
            val minX = gs.minOf { it.x }

            // agrupa por linha (y)
            val sorted = gs.sortedBy { it.y }
            val rows = ArrayList<MutableList<Glyph>>()
            var rowY = Float.NaN
            for (g in sorted) {
                if (rows.isEmpty() || abs(g.y - rowY) > lineH * 0.45f) {
                    rows += mutableListOf(g)
                    rowY = g.y
                } else rows.last() += g
            }
            val sb = StringBuilder()
            var prevY = Float.NaN
            for (row in rows) {
                val y = row.first().y
                if (!prevY.isNaN() && y - prevY > lineH * 2.2f) sb.append('\n') // espaço entre estrofes
                prevY = y
                sb.append(renderRow(row.sortedBy { it.x }, minX, charW)).append('\n')
            }
            return sb.toString()
        }

        private fun renderRow(row: List<Glyph>, minX: Float, charW: Float): String {
            val line = StringBuilder()
            var prevEnd = Float.NaN
            for (g in row) {
                val gap = if (prevEnd.isNaN()) Float.MAX_VALUE else g.x - prevEnd
                if (gap > charW * 0.3f) {
                    val col = ((g.x - minX) / charW).roundToInt()
                    val target = if (line.isEmpty()) col else max(col, line.length + 1)
                    while (line.length < target) line.append(' ')
                }
                line.append(g.text)
                prevEnd = g.x + g.w
            }
            return line.toString()
        }
    }

    // ------------------------------------------------------------ PDF escaneado (OCR)

    private suspend fun ocrPdf(context: Context, uri: Uri): String {
        val pfd = context.contentResolver.openFileDescriptor(uri, "r") ?: throw ImportException("Arquivo não encontrado.")
        val recognizer = TextRecognition.getClient(TextRecognizerOptions.DEFAULT_OPTIONS)
        val out = StringBuilder()
        try {
            PdfRenderer(pfd).use { renderer ->
                for (i in 0 until renderer.pageCount) {
                    val bmp = renderer.openPage(i).use { page ->
                        val scale = 2.5f
                        val b = Bitmap.createBitmap((page.width * scale).toInt(), (page.height * scale).toInt(), Bitmap.Config.ARGB_8888)
                        b.eraseColor(Color.WHITE)
                        page.render(b, null, null, PdfRenderer.Page.RENDER_MODE_FOR_DISPLAY)
                        b
                    }
                    val result = recognizer.process(InputImage.fromBitmap(bmp, 0)).await()
                    out.append(layoutOcr(result)).append("\n\n")
                    bmp.recycle()
                }
            }
        } finally {
            recognizer.close()
            pfd.close()
        }
        return out.toString()
    }

    private class Box(val left: Int, val top: Int, val bottom: Int, val width: Int, val text: String)

    private fun layoutOcr(result: com.google.mlkit.vision.text.Text): String {
        val boxes = result.textBlocks.flatMap { b -> b.lines }.flatMap { l -> l.elements }.mapNotNull { e ->
            val r = e.boundingBox ?: return@mapNotNull null
            Box(r.left, r.top, r.bottom, r.width(), e.text)
        }
        if (boxes.isEmpty()) return ""
        val cw = boxes.map { it.width.toFloat() / it.text.length.coerceAtLeast(1) }.sorted()
        val charW = cw[cw.size / 2].coerceAtLeast(1f)
        val hs = boxes.map { it.bottom - it.top }.sorted()
        val lineH = hs[hs.size / 2].coerceAtLeast(1)
        val minX = boxes.minOf { it.left }
        val rows = ArrayList<MutableList<Box>>()
        var rowTop = 0
        for (b in boxes.sortedBy { it.top }) {
            if (rows.isEmpty() || abs(b.top - rowTop) > lineH * 0.5f) {
                rows += mutableListOf(b); rowTop = b.top
            } else rows.last() += b
        }
        val sb = StringBuilder()
        var prevTop = Int.MIN_VALUE
        for (row in rows) {
            val top = row.first().top
            if (prevTop != Int.MIN_VALUE && top - prevTop > lineH * 2.4f) sb.append('\n')
            prevTop = top
            val line = StringBuilder()
            for (b in row.sortedBy { it.left }) {
                val col = ((b.left - minX) / charW).roundToInt()
                val target = if (line.isEmpty()) col else max(col, line.length + 1)
                while (line.length < target) line.append(' ')
                line.append(b.text)
            }
            sb.append(line).append('\n')
        }
        return sb.toString()
    }
}

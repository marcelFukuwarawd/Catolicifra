package com.catolicifra.app

import com.catolicifra.app.importer.DocKind
import com.catolicifra.app.importer.DocumentImporter
import com.catolicifra.app.importer.DocumentText
import com.catolicifra.app.importer.DriveFolderImporter
import com.catolicifra.app.importer.ImportException
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test
import java.io.ByteArrayOutputStream
import java.util.zip.ZipEntry
import java.util.zip.ZipOutputStream

class ImportTest {
    private fun zip(vararg files: Pair<String, String>): ByteArray {
        val bo = ByteArrayOutputStream()
        ZipOutputStream(bo).use { z -> files.forEach { (n, c) -> z.putNextEntry(ZipEntry(n)); z.write(c.toByteArray()); z.closeEntry() } }
        return bo.toByteArray()
    }

    @Test fun kinds() {
        assertEquals(DocKind.PDF, DocumentText.kindOf("a.PDF", null))
        assertEquals(DocKind.DOCX, DocumentText.kindOf("Ave Maria.docx", null))
        assertEquals(DocKind.DOC, DocumentText.kindOf("x.doc", null))
        assertEquals(DocKind.CHORDPRO, DocumentText.kindOf("x.cho", null))
        assertEquals(DocKind.TEXT, DocumentText.kindOf("x", "text/plain"))
        assertNull(DocumentText.kindOf("foto.jpg", "image/jpeg"))
    }

    @Test fun docxKeepsSpacing() {
        val xml = """<?xml version="1.0"?><w:document xmlns:w="x"><w:body>
            <w:p><w:r><w:t>Santo</w:t></w:r></w:p>
            <w:p><w:r><w:t xml:space="preserve">G        D</w:t></w:r></w:p>
            <w:p><w:r><w:t>Santo, santo &amp; </w:t></w:r><w:r><w:t>Senhor</w:t></w:r><w:r><w:tab/><w:t>x</w:t></w:r></w:p>
            </w:body></w:document>"""
        val t = DocumentText.extract(zip("word/document.xml" to xml), DocKind.DOCX)
        val lines = t.lines().filter { it.isNotBlank() }
        assertEquals("Santo", lines[0].trim())
        assertEquals("G        D", lines[1])
        assertEquals("Santo, santo & Senhor   x", lines[2])
        val sheet = DocumentImporter.fromText(t, "Santo.docx")
        assertEquals("Santo", sheet.title)
        assertEquals("G", sheet.key)
    }

    @Test fun odtSpaces() {
        val xml = """<office:document-content><office:body><office:text>
            <text:p text:style-name="P1">C<text:s text:c="7"/>G</text:p><text:p>Glória<text:s/>a Deus</text:p>
            </office:text></office:body></office:document-content>"""
        val t = DocumentText.extract(zip("content.xml" to xml), DocKind.ODT)
        assertTrue(t, t.contains("C       G\nGlória a Deus"))
    }

    @Test fun rtf() {
        val src = """{\rtf1\ansi{\fonttbl{\f0 Courier;}}{\colortbl;\red0\green0\blue0;}\f0 Am      E\par Ningu\'e9m te ama\u231?\par}"""
        val t = DocumentText.extract(src.toByteArray(), DocKind.RTF)
        assertEquals("Am      E\nNinguém te amaç\n", t)
    }

    @Test fun chordPro() {
        val src = "{title: Pai Nosso}\n{artist: Tradicional}\n{key: D}\n{soc}\n[D]Pai nosso que es[A]tais no céu\n{eoc}"
        val t = DocumentText.extract(src.toByteArray(), DocKind.CHORDPRO)
        val lines = t.lines()
        assertEquals("Pai Nosso", lines[0])
        val ci = lines.indexOf("[Refrão]")
        assertEquals("D               A", lines[ci + 1])
        assertEquals("Pai nosso que estais no céu", lines[ci + 2])
        val sheet = DocumentImporter.fromText(t, "x.cho")
        assertEquals("Pai Nosso", sheet.title)
        assertEquals("Tradicional", sheet.artist)
        assertEquals("D", sheet.key)
    }

    @Test fun textEncodingAndTabs() {
        val latin1 = "Glória\tG".toByteArray(charset("windows-1252"))
        assertEquals("Glória  G", DocumentText.extract(latin1, DocKind.TEXT))
    }

    @Test fun driveLinks() {
        assertEquals("1AbCdEfGhIjKlMnOp", DriveFolderImporter.folderId("https://drive.google.com/drive/folders/1AbCdEfGhIjKlMnOp?usp=sharing"))
        assertEquals("1AbCdEfGhIjKlMnOp", DriveFolderImporter.folderId("https://drive.google.com/open?id=1AbCdEfGhIjKlMnOp"))
        assertNull(DriveFolderImporter.folderId("https://youtube.com/watch?v=abc"))
    }

    @Test fun driveListing() {
        val html = """<html><head><title>Cifras Missa – Google Drive</title></head><body><div class="flip-entries">
          <div class="flip-entry" id="entry-111"><div class="flip-entry-info"><a href="https://drive.google.com/file/d/111/view?usp=drive_web"><div class="flip-entry-title">Santo.pdf</div></a></div></div>
          <div class="flip-entry" id="entry-222"><div class="flip-entry-info"><a href="https://drive.google.com/drive/folders/222"><div class="flip-entry-title">Advento</div></a></div></div>
          <div class="flip-entry" id="entry-333"><div class="flip-entry-info"><a href="https://docs.google.com/document/d/333/edit?usp=drive_web"><div class="flip-entry-title">Glória</div></a></div></div>
          <div class="flip-entry" id="entry-444"><div class="flip-entry-info"><a href="https://docs.google.com/spreadsheets/d/444/edit"><div class="flip-entry-title">Escala</div></a></div></div>
          <div class="flip-entry" id="entry-555"><div class="flip-entry-info"><a href="https://drive.google.com/file/d/555/view"><div class="flip-entry-title">foto.jpg</div></a></div></div>
        </div></body></html>"""
        val l = DriveFolderImporter.parseListing(html)
        assertEquals("Cifras Missa", l.title)
        assertEquals(listOf("111", "222", "333", "555"), l.entries.map { it.id })
        assertEquals(DriveFolderImporter.Type.FOLDER, l.entries[1].type)
        assertEquals(DocKind.TEXT, l.entries[2].kind)
        assertEquals(DocKind.PDF, l.entries[0].kind)
        assertNull(l.entries[3].kind)
        try {
            DriveFolderImporter.parseListing("<html><body>Fazer login</body></html>")
            throw AssertionError("esperava erro")
        } catch (_: ImportException) {}
    }

    /** Arquivos reais gerados pelo LibreOffice a partir da mesma cifra. */
    @Test fun realOfficeFiles() {
        for ((file, kind) in listOf("santo.doc" to DocKind.DOC, "santo.docx" to DocKind.DOCX, "santo.odt" to DocKind.ODT, "santo.rtf" to DocKind.RTF)) {
            val bytes = javaClass.getResourceAsStream("/docs/$file")!!.readBytes()
            val sheet = DocumentImporter.fromText(DocumentText.extract(bytes, kind), file)
            val lines = sheet.content.lines()
            assertEquals(file, "Santo", sheet.title)
            assertEquals(file, "Liturgia", sheet.artist)
            assertEquals(file, "G", sheet.key)
            assertTrue("$file:\n${sheet.content}", lines.contains("G          D/F#     Em"))
            assertTrue("$file:\n${sheet.content}", lines.contains("Santo, santo, santo é o Senhor"))
            assertTrue("$file:\n${sheet.content}", lines.contains("C            D         G"))
        }
    }
}

package com.catolicifra.app.importer

import android.content.Context
import android.net.Uri
import android.provider.DocumentsContract
import com.catolicifra.app.music.SongText
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import java.io.File

/** Importa PDF, TXT, DOCX, DOC, ODT, RTF e ChordPro para a biblioteca. */
object DocumentImporter {
    val PICKER_MIME_TYPES = arrayOf(
        "application/pdf", "text/*", "application/msword",
        "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        "application/vnd.oasis.opendocument.text", "application/rtf", "text/rtf",
        "application/vnd.google-apps.document", "application/octet-stream",
    )
    private const val MAX_BYTES = 25 * 1024 * 1024

    fun mimeOf(context: Context, uri: Uri): String? = runCatching { context.contentResolver.getType(uri) }.getOrNull()

    suspend fun importUri(context: Context, uri: Uri, name: String? = null): ImportedSheet = withContext(Dispatchers.IO) {
        val fileName = name ?: PdfImporter.displayName(context, uri) ?: uri.lastPathSegment ?: "arquivo"
        val kind = DocumentText.kindOf(fileName, mimeOf(context, uri))
            ?: throw ImportException("Formato não suportado: $fileName")
        if (kind == DocKind.PDF) return@withContext PdfImporter.import(context, uri, fileName)
        val bytes = context.contentResolver.openInputStream(uri)?.use { it.readBytesLimited() }
            ?: throw ImportException("Não consegui abrir $fileName")
        fromText(DocumentText.extract(bytes, kind), fileName)
    }

    suspend fun importBytes(context: Context, bytes: ByteArray, fileName: String, kind: DocKind): ImportedSheet =
        withContext(Dispatchers.IO) {
            if (kind == DocKind.PDF) {
                val tmp = File.createTempFile("import", ".pdf", context.cacheDir)
                try {
                    tmp.writeBytes(bytes)
                    PdfImporter.import(context, Uri.fromFile(tmp), fileName)
                } finally { tmp.delete() }
            } else fromText(DocumentText.extract(bytes, kind), fileName)
        }

    fun fromText(text: String, fileName: String): ImportedSheet {
        val tidy = SongText.tidy(text)
        if (tidy.isBlank()) throw ImportException("$fileName está vazio.")
        return PdfImporter.buildSheet(tidy, fileName.substringBeforeLast('.'), false)
    }

    private fun java.io.InputStream.readBytesLimited(): ByteArray {
        val out = java.io.ByteArrayOutputStream()
        val buf = ByteArray(64 * 1024)
        while (true) {
            val n = read(buf)
            if (n < 0) break
            out.write(buf, 0, n)
            if (out.size() > MAX_BYTES) throw ImportException("Arquivo grande demais.")
        }
        return out.toByteArray()
    }

    /** Lista recursivamente os arquivos suportados de uma pasta escolhida no seletor do Android. */
    suspend fun listTree(context: Context, treeUri: Uri, maxDepth: Int = 5): List<Pair<Uri, String>> = withContext(Dispatchers.IO) {
        val out = ArrayList<Pair<Uri, String>>()
        fun walk(docId: String, depth: Int) {
            val children = DocumentsContract.buildChildDocumentsUriUsingTree(treeUri, docId)
            context.contentResolver.query(
                children,
                arrayOf(DocumentsContract.Document.COLUMN_DOCUMENT_ID, DocumentsContract.Document.COLUMN_DISPLAY_NAME, DocumentsContract.Document.COLUMN_MIME_TYPE),
                null, null, null,
            )?.use { c ->
                while (c.moveToNext()) {
                    val id = c.getString(0)
                    val name = c.getString(1) ?: continue
                    val mime = c.getString(2)
                    if (mime == DocumentsContract.Document.MIME_TYPE_DIR) {
                        if (depth < maxDepth) walk(id, depth + 1)
                    } else if (DocumentText.kindOf(name, mime) != null) {
                        out += DocumentsContract.buildDocumentUriUsingTree(treeUri, id) to name
                    }
                }
            }
        }
        walk(DocumentsContract.getTreeDocumentId(treeUri), 0)
        out.sortedBy { it.second.lowercase() }
    }
}

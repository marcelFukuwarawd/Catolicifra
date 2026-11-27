package com.catolicifra.app.importer

import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import okhttp3.OkHttpClient
import okhttp3.Request
import org.jsoup.Jsoup
import java.util.concurrent.TimeUnit

/**
 * Lê uma pasta do Google Drive compartilhada como "Qualquer pessoa com o link"
 * (sem login): lista arquivos e subpastas e baixa PDFs, documentos e Google Docs.
 */
object DriveFolderImporter {
    enum class Type { FOLDER, GOOGLE_DOC, FILE }

    data class Entry(val id: String, val name: String, val type: Type, val path: String = "") {
        val kind: DocKind? get() = if (type == Type.GOOGLE_DOC) DocKind.TEXT else DocumentText.kindOf(name, null)
    }

    private val http = OkHttpClient.Builder()
        .connectTimeout(20, TimeUnit.SECONDS)
        .readTimeout(60, TimeUnit.SECONDS)
        .followRedirects(true)
        .build()

    fun folderId(link: String): String? {
        val t = link.trim()
        Regex("/folders/([A-Za-z0-9_-]{10,})").find(t)?.let { return it.groupValues[1] }
        Regex("[?&]id=([A-Za-z0-9_-]{10,})").find(t)?.let { return it.groupValues[1] }
        return t.takeIf { Regex("^[A-Za-z0-9_-]{20,}$").matches(it) }
    }

    private fun get(url: String): Pair<String?, ByteArray> {
        val req = Request.Builder().url(url).header("User-Agent", "Mozilla/5.0 (Linux; Android 14) Catolicifra").build()
        http.newCall(req).execute().use { r ->
            if (r.code == 404) throw ImportException("Pasta ou arquivo não encontrado no Drive.")
            if (r.code == 401 || r.code == 403) throw ImportException(PRIVATE_MSG)
            if (!r.isSuccessful) throw ImportException("O Google Drive respondeu com erro ${r.code}.")
            return r.header("Content-Type") to (r.body?.bytes() ?: ByteArray(0))
        }
    }

    const val PRIVATE_MSG = "Não consegui abrir a pasta. No Google Drive, toque em Compartilhar → Acesso geral → \"Qualquer pessoa com o link\" e tente de novo."

    data class Listing(val title: String, val entries: List<Entry>)

    suspend fun list(folderId: String): Listing = withContext(Dispatchers.IO) {
        val (_, body) = get("https://drive.google.com/embeddedfolderview?id=$folderId")
        parseListing(String(body, Charsets.UTF_8))
    }

    fun parseListing(html: String): Listing {
        val doc = Jsoup.parse(html)
        val entries = ArrayList<Entry>()
        for (e in doc.select("div.flip-entry")) {
            val href = e.selectFirst("a[href]")?.attr("href").orEmpty()
            val name = e.selectFirst(".flip-entry-title")?.text()?.trim().orEmpty()
            val id = e.id().removePrefix("entry-").ifBlank { null }
                ?: Regex("/d/([A-Za-z0-9_-]+)|folders/([A-Za-z0-9_-]+)").find(href)?.groupValues?.drop(1)?.firstOrNull { it.isNotEmpty() }
                ?: continue
            val type = when {
                href.contains("/folders/") -> Type.FOLDER
                href.contains("docs.google.com/document/") -> Type.GOOGLE_DOC
                href.contains("docs.google.com/") -> continue // planilhas / apresentações
                else -> Type.FILE
            }
            entries += Entry(id, name, type)
        }
        if (entries.isEmpty() && doc.selectFirst("div.flip-entry") == null &&
            (doc.text().contains("Sign in", true) || doc.text().contains("Fazer login", true) || doc.selectFirst("form#gaia_loginform") != null ||
                doc.selectFirst("div.flip-entries, div#folder-view") == null)
        ) throw ImportException(PRIVATE_MSG)
        return Listing(doc.title().removeSuffix(" – Google Drive").removeSuffix(" - Google Drive").trim(), entries)
    }

    /** Percorre a pasta e as subpastas e devolve os arquivos que o app sabe importar. */
    suspend fun walk(folderId: String, maxDepth: Int = 4, onFolder: (String) -> Unit = {}): Pair<String, List<Entry>> {
        val root = list(folderId)
        val out = ArrayList<Entry>()
        val seen = HashSet<String>()
        suspend fun visit(entries: List<Entry>, path: String, depth: Int) {
            for (e in entries) {
                if (!seen.add(e.id)) continue
                when {
                    e.type == Type.FOLDER && depth < maxDepth -> {
                        onFolder(e.name)
                        runCatching { list(e.id) }.getOrNull()?.let { visit(it.entries, "$path${e.name}/", depth + 1) }
                    }
                    e.type != Type.FOLDER && e.kind != null -> out += e.copy(path = path)
                }
            }
        }
        visit(root.entries, "", 0)
        return root.title to out
    }

    suspend fun download(e: Entry): ByteArray = withContext(Dispatchers.IO) {
        if (e.type == Type.GOOGLE_DOC) {
            val (type, body) = get("https://docs.google.com/document/d/${e.id}/export?format=txt")
            if (type?.contains("text/html") == true) throw ImportException(PRIVATE_MSG)
            return@withContext body
        }
        var (type, body) = get("https://drive.google.com/uc?export=download&id=${e.id}")
        if (type?.contains("text/html") == true) {
            // página de confirmação ("não foi possível verificar vírus") → segue o formulário
            val html = Jsoup.parse(String(body, Charsets.UTF_8))
            val form = html.selectFirst("form#download-form, form[action*=download]")
                ?: throw ImportException("Não consegui baixar ${e.name} (arquivo privado?).")
            val params = form.select("input[type=hidden]").joinToString("&") { "${it.attr("name")}=${java.net.URLEncoder.encode(it.attr("value"), "UTF-8")}" }
            val r = get(form.absUrl("action").ifBlank { form.attr("action") } + "?" + params)
            type = r.first; body = r.second
            if (type?.contains("text/html") == true) throw ImportException("Não consegui baixar ${e.name}.")
        }
        body
    }
}

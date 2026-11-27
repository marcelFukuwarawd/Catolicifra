package com.catolicifra.app.importer

import com.catolicifra.app.music.Chords
import com.catolicifra.app.music.SongText
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import okhttp3.HttpUrl.Companion.toHttpUrlOrNull
import okhttp3.OkHttpClient
import okhttp3.Request
import org.json.JSONObject
import org.jsoup.Jsoup
import org.jsoup.nodes.Document
import java.net.URLDecoder
import java.net.URLEncoder
import java.text.Normalizer
import java.util.concurrent.TimeUnit

data class VideoInfo(val url: String, val rawTitle: String, val channel: String, val artist: String, val song: String)

data class FetchedCifra(
    val title: String,
    val artist: String,
    val key: String?,
    val content: String,
    val url: String,
)

class ImportException(message: String) : Exception(message)

/**
 * Identifica a música de um link do YouTube (título do vídeo) e busca a cifra original
 * em sites de cifras (Cifra Club, Cifras.com.br), já com o tom original.
 */
object WebCifraImporter {
    private const val UA =
        "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Mobile Safari/537.36"

    private val http = OkHttpClient.Builder()
        .connectTimeout(15, TimeUnit.SECONDS)
        .readTimeout(20, TimeUnit.SECONDS)
        .followRedirects(true)
        .build()

    private val CIFRA_HOSTS = listOf("cifraclub.com.br", "cifras.com.br")

    fun isYouTubeUrl(text: String) = Regex("(youtube\\.com|youtu\\.be|music\\.youtube\\.com)", RegexOption.IGNORE_CASE).containsMatchIn(text)
    fun isCifraUrl(text: String) = CIFRA_HOSTS.any { text.contains(it, ignoreCase = true) }

    fun extractUrl(text: String): String? = Regex("https?://\\S+").find(text)?.value?.trimEnd(')', '.', ',')

    private fun get(url: String): String? {
        val req = Request.Builder().url(url)
            .header("User-Agent", UA)
            .header("Accept-Language", "pt-BR,pt;q=0.9")
            .build()
        http.newCall(req).execute().use { r ->
            if (!r.isSuccessful) return null
            return r.body?.string()
        }
    }

    // ---------------------------------------------------------------- YouTube

    suspend fun videoInfo(url: String): VideoInfo = withContext(Dispatchers.IO) {
        val enc = URLEncoder.encode(url, "UTF-8")
        val body = try {
            get("https://www.youtube.com/oembed?url=$enc&format=json")
        } catch (e: Exception) {
            throw ImportException("Sem conexão com o YouTube.")
        } ?: throw ImportException("Não consegui ler esse link do YouTube.")
        val o = JSONObject(body)
        val title = o.optString("title")
        val channel = o.optString("author_name")
        val (artist, song) = guessArtistAndSong(title, channel)
        VideoInfo(url, title, channel, artist, song)
    }

    fun guessArtistAndSong(rawTitle: String, channel: String): Pair<String, String> {
        var t = rawTitle
            .replace(Regex("\\([^)]*\\)|\\[[^]]*]|【[^】]*】"), " ")
            .replace(Regex("#\\S+"), " ")
        t = t.split('|').first()
        t = t.replace(Regex("(?i)\\b(ft\\.?|feat\\.?|part\\.?|participação)\\s.*$"), " ")
        t = t.replace(
            Regex("(?i)\\b(clipe|v[íi]deo|official|oficial|lyric[s]?|letra|legendad[oa]|ao vivo|live|[áa]udio|hd|4k|karaok[eê]|playback|com letra)\\b"),
            " ",
        )
        t = t.replace(Regex("\\s+"), " ").trim().trim('-', '–', '—', ' ', '"', '\'')
        val parts = t.split(Regex("\\s+[-–—:]\\s+|\\s*[–—]\\s*")).map { it.trim() }.filter { it.isNotEmpty() }
        val cleanChannel = channel
            .replace(Regex("(?i)\\s*-\\s*topic$|vevo$|\\b(oficial|official|music|tv|canal)\\b"), " ")
            .replace(Regex("\\s+"), " ").trim()
        return if (parts.size >= 2) parts[0] to parts.drop(1).joinToString(" ")
        else cleanChannel to (parts.firstOrNull() ?: t)
    }

    // ---------------------------------------------------------------- busca

    private fun slug(s: String): String =
        Normalizer.normalize(s.lowercase(), Normalizer.Form.NFD)
            .replace(Regex("\\p{M}+"), "")
            .replace("&", " e ")
            .replace(Regex("[^a-z0-9]+"), "-")
            .trim('-')

    private fun isSongUrl(url: String): Boolean {
        val u = url.toHttpUrlOrNull() ?: return false
        if (CIFRA_HOSTS.none { u.host.endsWith(it) }) return false
        val segs = u.pathSegments.filter { it.isNotEmpty() }
        return segs.size == 2 || (segs.size == 3 && segs[2].endsWith(".html"))
    }

    private fun searchEngines(query: String): List<String> {
        val q = URLEncoder.encode(query, "UTF-8")
        val found = LinkedHashSet<String>()
        try {
            get("https://html.duckduckgo.com/html/?q=$q")?.let { html ->
                for (a in Jsoup.parse(html).select("a.result__a, a.result__url")) {
                    var href = a.attr("href")
                    val uddg = Regex("[?&]uddg=([^&]+)").find(href)?.groupValues?.get(1)
                    if (uddg != null) href = URLDecoder.decode(uddg, "UTF-8")
                    if (href.startsWith("//")) href = "https:$href"
                    if (isSongUrl(href)) found += href
                }
            }
        } catch (_: Exception) {}
        if (found.isEmpty()) try {
            get("https://www.bing.com/search?q=$q&setlang=pt-BR")?.let { html ->
                for (a in Jsoup.parse(html).select("li.b_algo h2 a, li.b_algo a.tilk")) {
                    val href = a.attr("href")
                    if (isSongUrl(href)) found += href
                }
            }
        } catch (_: Exception) {}
        return found.toList()
    }

    private fun candidates(artist: String, song: String): List<String> {
        val list = LinkedHashSet<String>()
        if (artist.isNotBlank() && song.isNotBlank()) {
            list += "https://www.cifraclub.com.br/${slug(artist)}/${slug(song)}/"
            list += "https://www.cifraclub.com.br/${slug(song)}/${slug(artist)}/"
        }
        list += searchEngines("cifra $artist $song site:cifraclub.com.br")
        if (list.size <= 2) list += searchEngines("cifra $artist $song")
        if (list.size <= 2 && artist.isNotBlank()) list += searchEngines("cifra $song site:cifraclub.com.br")
        return list.toList()
    }

    /** Busca a cifra a partir de artista + música. */
    suspend fun findCifra(artist: String, song: String): FetchedCifra = withContext(Dispatchers.IO) {
        if (song.isBlank() && artist.isBlank()) throw ImportException("Informe o nome da música.")
        var lastError: String? = null
        for (url in candidates(artist, song).take(6)) {
            try {
                val c = fetchFromUrl(url)
                if (c != null) return@withContext c
            } catch (e: Exception) {
                lastError = e.message
            }
        }
        throw ImportException(
            "Não encontrei a cifra de \"$song\"" + (if (artist.isNotBlank()) " ($artist)" else "") +
                ". Confira o nome da música/artista e tente de novo." + (lastError?.let { "" } ?: ""),
        )
    }

    // ---------------------------------------------------------------- leitura da página

    suspend fun fetchCifraPage(url: String): FetchedCifra = withContext(Dispatchers.IO) {
        fetchFromUrl(url) ?: throw ImportException("Não encontrei uma cifra nessa página.")
    }

    private fun fetchFromUrl(url: String): FetchedCifra? {
        val html = get(url) ?: return null
        return parsePage(Jsoup.parse(html, url), url)
    }

    fun parsePage(doc: Document, url: String): FetchedCifra? {
        val pre = doc.selectFirst("div.cifra_cnt pre, .cifra-mono pre, #cifra_cnt pre, pre") ?: return null
        pre.select("span.tablatura, .tablatura").remove()
        val text = SongText.tidy(pre.wholeText())
        if (text.lines().none { Chords.isChordLine(it) }) return null

        val title = doc.selectFirst("h1.t1, h1.cifra-title, h1")?.text()?.trim().orEmpty()
        val artist = doc.selectFirst("h2.t3 a, h2.t3, .cifra-artist, h2 a")?.text()?.trim().orEmpty()
        val keyText = doc.selectFirst("#cifra_tom a, #cifra_tom, .cifra-tom a, span[data-cy=tom]")?.text()
            ?.replace(Regex("(?i)tom:?"), "")?.trim()
        val key = keyText?.takeIf { Chords.parseKey(it) != null }?.let { Chords.keyName(Chords.parseKey(it)!!) }
            ?: Chords.detectKey(text)
        return FetchedCifra(
            title = title.ifBlank { doc.title().substringBefore(" - ").trim() },
            artist = artist,
            key = key,
            content = text,
            url = url,
        )
    }
}

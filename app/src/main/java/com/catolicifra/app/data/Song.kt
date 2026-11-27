package com.catolicifra.app.data

import org.json.JSONObject
import java.util.UUID

data class Song(
    val id: String = UUID.randomUUID().toString(),
    val title: String,
    val artist: String = "",
    /** Tom original da cifra (ex.: "G", "Am"). */
    val originalKey: String? = null,
    /** Semitons de transposição salvos pelo usuário. */
    val transpose: Int = 0,
    /** Cifra no formato acordes-sobre-a-letra. */
    val content: String,
    val source: String = "manual",
    val sourceUrl: String? = null,
    val videoUrl: String? = null,
    val favorite: Boolean = false,
    val createdAt: Long = System.currentTimeMillis(),
    val updatedAt: Long = System.currentTimeMillis(),
) {
    fun toJson(): JSONObject = JSONObject().apply {
        put("id", id)
        put("title", title)
        put("artist", artist)
        put("originalKey", originalKey ?: JSONObject.NULL)
        put("transpose", transpose)
        put("content", content)
        put("source", source)
        put("sourceUrl", sourceUrl ?: JSONObject.NULL)
        put("videoUrl", videoUrl ?: JSONObject.NULL)
        put("favorite", favorite)
        put("createdAt", createdAt)
        put("updatedAt", updatedAt)
    }

    companion object {
        private fun JSONObject.str(k: String): String? = if (isNull(k)) null else optString(k, null)

        fun fromJson(o: JSONObject) = Song(
            id = o.getString("id"),
            title = o.optString("title", "Sem título"),
            artist = o.optString("artist", ""),
            originalKey = o.str("originalKey"),
            transpose = o.optInt("transpose", 0),
            content = o.optString("content", ""),
            source = o.optString("source", "manual"),
            sourceUrl = o.str("sourceUrl"),
            videoUrl = o.str("videoUrl"),
            favorite = o.optBoolean("favorite", false),
            createdAt = o.optLong("createdAt", 0),
            updatedAt = o.optLong("updatedAt", 0),
        )
    }
}

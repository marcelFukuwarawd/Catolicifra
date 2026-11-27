package com.catolicifra.app.data

import android.content.Context
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.withContext
import org.json.JSONObject
import java.io.File
import java.text.Collator
import java.util.Locale

/** Biblioteca de cifras: cada música é um arquivo JSON em files/songs. */
class SongRepository(context: Context) {
    private val dir = File(context.filesDir, "songs").apply { mkdirs() }
    private val collator = Collator.getInstance(Locale("pt", "BR")).apply { strength = Collator.PRIMARY }
    private val _songs = MutableStateFlow<List<Song>>(emptyList())
    val songs: StateFlow<List<Song>> = _songs

    suspend fun load() = withContext(Dispatchers.IO) {
        val list = dir.listFiles { f -> f.extension == "json" }?.mapNotNull { f ->
            try { Song.fromJson(JSONObject(f.readText())) } catch (_: Exception) { null }
        } ?: emptyList()
        if (list.isEmpty() && !File(dir, ".seeded").exists()) {
            File(dir, ".seeded").writeText("1")
            save(SampleSongs.welcome())
            return@withContext
        }
        publish(list)
    }

    private fun publish(list: List<Song>) {
        _songs.value = list.sortedWith { a, b -> collator.compare(a.title, b.title) }
    }

    fun get(id: String): Song? = _songs.value.firstOrNull { it.id == id }

    suspend fun save(song: Song): Song = withContext(Dispatchers.IO) {
        val s = song.copy(updatedAt = System.currentTimeMillis())
        val tmp = File(dir, "${s.id}.json.tmp")
        tmp.writeText(s.toJson().toString(2))
        tmp.renameTo(File(dir, "${s.id}.json"))
        publish(_songs.value.filter { it.id != s.id } + s)
        s
    }

    suspend fun delete(id: String) = withContext(Dispatchers.IO) {
        File(dir, "$id.json").delete()
        publish(_songs.value.filter { it.id != id })
    }
}

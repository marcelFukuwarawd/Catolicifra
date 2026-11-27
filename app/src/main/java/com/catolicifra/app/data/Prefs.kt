package com.catolicifra.app.data

import android.content.Context
import org.json.JSONArray
import org.json.JSONObject

enum class ThemeMode(val label: String) { SYSTEM("Sistema"), LIGHT("Claro"), DARK("Escuro") }

/** Pasta do Google Drive vinculada (compartilhada por link) para sincronizar. */
data class DriveFolder(val id: String, val name: String, val link: String, val lastSync: Long = 0, val lastCount: Int = 0)

class Prefs(context: Context) {
    private val sp = context.getSharedPreferences("catolicifra", Context.MODE_PRIVATE)

    var themeMode: ThemeMode
        get() = runCatching { ThemeMode.valueOf(sp.getString("theme", "SYSTEM")!!) }.getOrDefault(ThemeMode.SYSTEM)
        set(v) = sp.edit().putString("theme", v.name).apply()

    var driveFolders: List<DriveFolder>
        get() {
            val arr = JSONArray(sp.getString("drive_folders", "[]"))
            return (0 until arr.length()).map { i ->
                val o = arr.getJSONObject(i)
                DriveFolder(o.getString("id"), o.optString("name"), o.optString("link"), o.optLong("lastSync"), o.optInt("lastCount"))
            }
        }
        set(list) {
            val arr = JSONArray()
            list.forEach {
                arr.put(JSONObject().put("id", it.id).put("name", it.name).put("link", it.link).put("lastSync", it.lastSync).put("lastCount", it.lastCount))
            }
            sp.edit().putString("drive_folders", arr.toString()).apply()
        }
}

package com.catolicifra.app.ui

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Check
import androidx.compose.material.icons.filled.Close
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Text
import androidx.compose.material3.TopAppBar
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.input.KeyboardCapitalization
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.catolicifra.app.AppViewModel
import com.catolicifra.app.data.Song
import com.catolicifra.app.music.Chords
import com.catolicifra.app.music.SongText

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun EditorScreen(vm: AppViewModel, song: Song?) {
    var title by rememberSaveable { mutableStateOf(song?.title.orEmpty()) }
    var artist by rememberSaveable { mutableStateOf(song?.artist.orEmpty()) }
    var key by rememberSaveable { mutableStateOf(song?.originalKey.orEmpty()) }
    var content by rememberSaveable { mutableStateOf(song?.content.orEmpty()) }

    fun save() {
        val text = SongText.tidy(content)
        val k = Chords.parseKey(key)?.let { Chords.keyName(it) } ?: Chords.detectKey(text)
        val base = song ?: Song(title = "", content = "")
        vm.save(
            base.copy(
                title = title.ifBlank { "Sem título" }, artist = artist.trim(), content = text, originalKey = k,
                transpose = if (k != song?.originalKey) 0 else base.transpose,
            ),
            openAfter = true,
        )
    }

    Scaffold(
        topBar = {
            TopAppBar(
                navigationIcon = { IconButton(onClick = { vm.back() }) { Icon(Icons.Filled.Close, "Cancelar") } },
                title = { Text(if (song == null) "Nova cifra" else "Editar cifra") },
                actions = { IconButton(onClick = ::save) { Icon(Icons.Filled.Check, "Salvar") } },
            )
        },
    ) { pad ->
        Column(
            Modifier.padding(pad).fillMaxSize().imePadding().padding(horizontal = 16.dp),
            verticalArrangement = Arrangement.spacedBy(8.dp),
        ) {
            OutlinedTextField(title, { title = it }, label = { Text("Título") }, singleLine = true, modifier = Modifier.fillMaxWidth(),
                keyboardOptions = KeyboardOptions(capitalization = KeyboardCapitalization.Sentences))
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                OutlinedTextField(artist, { artist = it }, label = { Text("Artista") }, singleLine = true, modifier = Modifier.weight(1f),
                    keyboardOptions = KeyboardOptions(capitalization = KeyboardCapitalization.Words))
                OutlinedTextField(key, { key = it }, label = { Text("Tom") }, singleLine = true, modifier = Modifier.weight(0.4f),
                    placeholder = { Text("auto") })
            }
            Text(
                "Escreva os acordes na linha de cima da sílaba. Ex.:\n   G          D\n   Ó Senhor, eu creio",
                style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant,
                fontFamily = FontFamily.Monospace,
            )
            OutlinedTextField(
                value = content, onValueChange = { content = it },
                modifier = Modifier.fillMaxWidth().weight(1f).padding(bottom = 8.dp),
                label = { Text("Cifra") },
                textStyle = TextStyle(fontFamily = FontFamily.Monospace, fontSize = 14.sp),
            )
        }
    }
}

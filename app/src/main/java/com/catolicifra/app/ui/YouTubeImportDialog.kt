package com.catolicifra.app.ui

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.ContentPaste
import androidx.compose.material.icons.filled.Hearing
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalClipboardManager
import androidx.compose.ui.unit.dp
import com.catolicifra.app.AppViewModel
import com.catolicifra.app.YouTubeImportState
import com.catolicifra.app.YouTubeImportState.Step

@Composable
fun YouTubeImportDialog(vm: AppViewModel, st: YouTubeImportState) {
    val clipboard = LocalClipboardManager.current
    LaunchedEffect(Unit) {
        if (st.link.isBlank()) {
            val clip = clipboard.getText()?.text.orEmpty()
            if (clip.contains("youtu", ignoreCase = true) || clip.contains("cifra", ignoreCase = true)) {
                vm.updateYouTube(st.copy(link = clip.trim()))
            }
        }
    }
    val working = st.step == Step.IDENTIFYING || st.step == Step.SEARCHING

    AlertDialog(
        onDismissRequest = { if (!working) vm.closeYouTube() },
        title = { Text("Cifra a partir do YouTube") },
        text = {
            Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
                OutlinedTextField(
                    value = st.link,
                    onValueChange = { vm.updateYouTube(st.copy(link = it, step = Step.LINK, error = null)) },
                    label = { Text("Link do YouTube (ou do Cifra Club)") },
                    singleLine = true,
                    enabled = !working,
                    modifier = Modifier.fillMaxWidth(),
                    trailingIcon = {
                        IconButton(onClick = {
                            clipboard.getText()?.text?.let { vm.updateYouTube(st.copy(link = it.trim(), step = Step.LINK)) }
                        }) { Icon(Icons.Filled.ContentPaste, "Colar") }
                    },
                )
                st.video?.let {
                    Text("Vídeo: ${it.rawTitle}", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                }
                if (st.step == Step.CONFIRM || st.step == Step.SEARCHING) {
                    OutlinedTextField(
                        value = st.song, onValueChange = { vm.updateYouTube(st.copy(song = it)) },
                        label = { Text("Música") }, singleLine = true, enabled = !working, modifier = Modifier.fillMaxWidth(),
                    )
                    OutlinedTextField(
                        value = st.artist, onValueChange = { vm.updateYouTube(st.copy(artist = it)) },
                        label = { Text("Artista / Banda") }, singleLine = true, enabled = !working, modifier = Modifier.fillMaxWidth(),
                    )
                }
                if (working) {
                    Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(12.dp)) {
                        CircularProgressIndicator()
                        Text(if (st.step == Step.IDENTIFYING) "Identificando a música…" else "Buscando a cifra original…")
                    }
                }
                st.error?.let { Text(it, color = MaterialTheme.colorScheme.error) }
                if (!working) {
                    TextButton(onClick = { vm.openTranscribe(st.link) }) {
                        Icon(Icons.Filled.Hearing, null)
                        Text("  Tirar a cifra de ouvido (sem buscar na internet)")
                    }
                }
            }
        },
        confirmButton = {
            when (st.step) {
                Step.LINK -> TextButton(enabled = st.link.isNotBlank(), onClick = { vm.identify(st.link) }) { Text("Identificar") }
                Step.CONFIRM -> TextButton(enabled = st.song.isNotBlank(), onClick = { vm.searchCifra() }) { Text("Buscar cifra") }
                else -> {}
            }
        },
        dismissButton = { TextButton(onClick = { vm.closeYouTube() }) { Text("Cancelar") } },
    )
}

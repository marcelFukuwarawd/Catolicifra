package com.catolicifra.app.ui

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.ContentPaste
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalClipboardManager
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import com.catolicifra.app.BulkImport
import com.catolicifra.app.importer.DriveFolderImporter

@Composable
fun DriveLinkDialog(onDismiss: () -> Unit, onConfirm: (String) -> Unit) {
    val clipboard = LocalClipboardManager.current
    var link by remember { mutableStateOf("") }
    LaunchedEffect(Unit) {
        clipboard.getText()?.text?.takeIf { it.contains("drive.google.com") }?.let { link = it.trim() }
    }
    val valid = DriveFolderImporter.folderId(link) != null
    AlertDialog(
        onDismissRequest = onDismiss,
        title = { Text("Pasta do Google Drive") },
        text = {
            Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
                Text(
                    "Cole o link da pasta. O app importa todos os PDFs, Word, ODT, RTF, TXT e Google Docs — inclusive das subpastas — e confere se há arquivos novos sempre que você abrir o app.",
                    style = MaterialTheme.typography.bodyMedium,
                )
                OutlinedTextField(
                    value = link, onValueChange = { link = it }, singleLine = true,
                    label = { Text("Link da pasta") }, placeholder = { Text("drive.google.com/drive/folders/…") },
                    modifier = Modifier.fillMaxWidth(),
                    trailingIcon = {
                        IconButton(onClick = { clipboard.getText()?.text?.let { link = it.trim() } }) { Icon(Icons.Outlined.ContentPaste, "Colar") }
                    },
                    isError = link.isNotBlank() && !valid,
                )
                Text(
                    "A pasta precisa estar compartilhada como \"Qualquer pessoa com o link\" (Drive → Compartilhar → Acesso geral). " +
                        "Para pastas privadas, use Adicionar → Arquivos, abra o Drive no seletor e marque os arquivos.",
                    style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant,
                )
            }
        },
        confirmButton = { TextButton(enabled = valid, onClick = { onConfirm(link.trim()) }) { Text("Importar pasta") } },
        dismissButton = { TextButton(onClick = onDismiss) { Text("Cancelar") } },
    )
}

@Composable
fun BulkImportDialog(state: BulkImport, onCancel: () -> Unit, onClose: () -> Unit) {
    AlertDialog(
        onDismissRequest = { if (state.finished) onClose() },
        title = { Text(state.title) },
        text = {
            Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                if (!state.finished) {
                    if (state.total > 0) {
                        LinearProgressIndicator(progress = { state.done.toFloat() / state.total }, modifier = Modifier.fillMaxWidth())
                        Text("${state.done} de ${state.total}", style = MaterialTheme.typography.labelLarge)
                    } else {
                        Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(12.dp)) {
                            CircularProgressIndicator()
                        }
                    }
                    if (state.current.isNotBlank()) {
                        Text(state.current, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant, maxLines = 2, overflow = TextOverflow.Ellipsis)
                    }
                } else {
                    state.error?.let { Text(it, color = MaterialTheme.colorScheme.error) }
                    Text("${state.imported} importada(s)", style = MaterialTheme.typography.titleMedium)
                    if (state.skipped > 0) Text("${state.skipped} já estavam na biblioteca", color = MaterialTheme.colorScheme.onSurfaceVariant)
                    if (state.failed.isNotEmpty()) {
                        Text("${state.failed.size} com erro:", color = MaterialTheme.colorScheme.error)
                        Column(Modifier.heightIn(max = 180.dp).verticalScroll(rememberScrollState())) {
                            state.failed.forEach { Text("• $it", style = MaterialTheme.typography.bodySmall) }
                        }
                    }
                }
            }
        },
        confirmButton = {
            if (state.finished) TextButton(onClick = onClose) { Text("OK") }
            else TextButton(onClick = onCancel) { Text("Cancelar") }
        },
    )
}

package com.catolicifra.app.ui

import androidx.activity.compose.BackHandler
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.padding
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.material3.SnackbarHostState
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import com.catolicifra.app.AppViewModel
import com.catolicifra.app.Screen

@Composable
fun AppRoot(vm: AppViewModel) {
    val songs by vm.songs.collectAsStateWithLifecycle()
    val snackbar = remember { SnackbarHostState() }
    LaunchedEffect(vm.message) {
        vm.message?.let {
            vm.message = null
            snackbar.showSnackbar(it)
        }
    }

    BackHandler(enabled = vm.screen != Screen.Library) { vm.back() }

    when (val s = vm.screen) {
        Screen.Library -> LibraryScreen(vm, songs, snackbar)
        is Screen.View -> {
            val song = songs.firstOrNull { it.id == s.id }
            if (song != null) SongScreen(vm, song, snackbar) else LibraryScreen(vm, songs, snackbar)
        }
        is Screen.Edit -> EditorScreen(vm, s.id?.let { id -> songs.firstOrNull { it.id == id } })
        is Screen.Transcribe -> TranscribeScreen(vm)
        Screen.Settings -> SettingsScreen(vm)
    }

    vm.youTube?.let { YouTubeImportDialog(vm, it) }
    vm.bulk?.let { BulkImportDialog(it, onCancel = vm::cancelBulk, onClose = vm::dismissBulk) }

    vm.busy?.let { label ->
        AlertDialog(
            onDismissRequest = {},
            confirmButton = {},
            text = {
                Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(16.dp)) {
                    CircularProgressIndicator()
                    Text(label, modifier = Modifier.padding(start = 4.dp))
                }
            },
        )
    }
}

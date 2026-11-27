package com.catolicifra.app.ui

import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicTextField
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.Add
import androidx.compose.material.icons.outlined.Close
import androidx.compose.material.icons.outlined.CloudDownload
import androidx.compose.material.icons.outlined.CreateNewFolder
import androidx.compose.material.icons.outlined.Description
import androidx.compose.material.icons.outlined.EditNote
import androidx.compose.material.icons.outlined.Hearing
import androidx.compose.material.icons.outlined.PlayCircle
import androidx.compose.material.icons.outlined.Search
import androidx.compose.material.icons.outlined.Settings
import androidx.compose.material.icons.filled.Star
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.ExtendedFloatingActionButton
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.LargeTopAppBar
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.ModalBottomSheet
import androidx.compose.material3.Scaffold
import androidx.compose.material3.SnackbarHost
import androidx.compose.material3.SnackbarHostState
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TopAppBarDefaults
import androidx.compose.material3.rememberModalBottomSheetState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.input.nestedscroll.nestedScroll
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.catolicifra.app.AppViewModel
import com.catolicifra.app.Screen
import com.catolicifra.app.data.Song
import com.catolicifra.app.importer.DocumentImporter
import com.catolicifra.app.music.Chords
import com.catolicifra.app.music.SongText

private enum class Filter(val label: String) { ALL("Todas"), FAV("Favoritas"), RECENT("Recentes"), DRIVE("Drive"), EAR("De ouvido") }

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun LibraryScreen(vm: AppViewModel, songs: List<Song>, snackbar: SnackbarHostState) {
    var query by rememberSaveable { mutableStateOf("") }
    var filter by rememberSaveable { mutableStateOf(Filter.ALL) }
    var sheetOpen by remember { mutableStateOf(false) }
    var driveDialog by remember { mutableStateOf(false) }
    val scroll = TopAppBarDefaults.exitUntilCollapsedScrollBehavior()

    val pickFiles = rememberLauncherForActivityResult(ActivityResultContracts.OpenMultipleDocuments()) { uris -> vm.importFiles(uris) }
    val pickFolder = rememberLauncherForActivityResult(ActivityResultContracts.OpenDocumentTree()) { uri -> if (uri != null) vm.importTree(uri) }

    val q = SongText.words(query)
    val filtered = songs
        .filter { s ->
            when (filter) {
                Filter.ALL, Filter.RECENT -> true
                Filter.FAV -> s.favorite
                Filter.DRIVE -> s.source == "drive"
                Filter.EAR -> s.source == "ouvido"
            }
        }
        .filter { s -> q.isEmpty() || SongText.words("${s.title} ${s.artist}").let { w -> q.all { t -> w.any { it.startsWith(t) } } } }
        .let { if (filter == Filter.RECENT) it.sortedByDescending { s -> s.updatedAt }.take(30) else it }

    Scaffold(
        modifier = Modifier.nestedScroll(scroll.nestedScrollConnection),
        topBar = {
            LargeTopAppBar(
                title = { Text("Biblioteca") },
                actions = {
                    IconButton(onClick = { vm.navigate(Screen.Settings) }) { Icon(Icons.Outlined.Settings, "Configurações") }
                },
                scrollBehavior = scroll,
                colors = TopAppBarDefaults.largeTopAppBarColors(
                    containerColor = MaterialTheme.colorScheme.background,
                    scrolledContainerColor = MaterialTheme.colorScheme.background,
                ),
            )
        },
        snackbarHost = { SnackbarHost(snackbar) },
        floatingActionButton = {
            ExtendedFloatingActionButton(
                onClick = { sheetOpen = true },
                icon = { Icon(Icons.Outlined.Add, null) },
                text = { Text("Adicionar") },
                containerColor = MaterialTheme.colorScheme.primary,
                contentColor = MaterialTheme.colorScheme.onPrimary,
                shape = RoundedCornerShape(20.dp),
            )
        },
    ) { pad ->
        Column(Modifier.padding(pad).fillMaxSize()) {
            SearchPill(query, { query = it }, Modifier.padding(horizontal = 20.dp))
            LazyRow(
                contentPadding = PaddingValues(horizontal = 20.dp, vertical = 12.dp),
                horizontalArrangement = Arrangement.spacedBy(8.dp),
            ) {
                items(Filter.entries.toList()) { f ->
                    if (f == Filter.DRIVE && songs.none { it.source == "drive" }) return@items
                    if (f == Filter.EAR && songs.none { it.source == "ouvido" }) return@items
                    Pill(f.label, selected = filter == f) { filter = f }
                }
            }
            if (filtered.isEmpty()) {
                EmptyState(if (songs.isEmpty()) "Sua biblioteca está vazia" else "Nada encontrado",
                    if (songs.isEmpty()) "Toque em Adicionar para colar um link do YouTube, importar PDFs ou uma pasta do Google Drive." else "Tente outro nome ou filtro.")
            } else {
                LazyColumn(contentPadding = PaddingValues(bottom = 112.dp)) {
                    items(filtered, key = { it.id }) { s ->
                        SongRow(s) { vm.navigate(Screen.View(s.id)) }
                        HorizontalDivider(Modifier.padding(start = 84.dp, end = 20.dp), color = MaterialTheme.colorScheme.outlineVariant)
                    }
                    item {
                        Text(
                            "${filtered.size} ${if (filtered.size == 1) "música" else "músicas"}",
                            style = MaterialTheme.typography.labelMedium, color = MaterialTheme.colorScheme.onSurfaceVariant,
                            modifier = Modifier.fillMaxWidth().padding(24.dp), textAlign = TextAlign.Center,
                        )
                    }
                }
            }
        }
    }

    if (sheetOpen) {
        val state = rememberModalBottomSheetState(skipPartiallyExpanded = true)
        ModalBottomSheet(
            onDismissRequest = { sheetOpen = false },
            sheetState = state,
            containerColor = MaterialTheme.colorScheme.surfaceContainerLow,
        ) {
            Column(Modifier.navigationBarsPadding().padding(bottom = 12.dp)) {
                Text("Adicionar cifra", style = MaterialTheme.typography.titleLarge, modifier = Modifier.padding(horizontal = 24.dp, vertical = 8.dp))
                SheetItem(Icons.Outlined.PlayCircle, "Link do YouTube", "Identifica a música e busca a cifra original") {
                    sheetOpen = false; vm.openYouTube()
                }
                SheetItem(Icons.Outlined.Hearing, "Tirar de ouvido", "Grava ou abre um áudio e gera letra e acordes no celular") {
                    sheetOpen = false; vm.openTranscribe(null)
                }
                SheetItem(Icons.Outlined.CloudDownload, "Pasta do Google Drive", "Puxa todos os PDFs e documentos de uma pasta compartilhada") {
                    sheetOpen = false; driveDialog = true
                }
                SheetItem(Icons.Outlined.Description, "Arquivos", "PDF, Word (.doc/.docx), .odt, .rtf, .txt, ChordPro — do celular ou do Drive") {
                    sheetOpen = false; pickFiles.launch(DocumentImporter.PICKER_MIME_TYPES)
                }
                SheetItem(Icons.Outlined.CreateNewFolder, "Pasta do celular", "Importa todos os documentos de uma pasta e subpastas") {
                    sheetOpen = false; pickFolder.launch(null)
                }
                SheetItem(Icons.Outlined.EditNote, "Escrever", "Digite ou cole uma cifra") {
                    sheetOpen = false; vm.navigate(Screen.Edit(null))
                }
            }
        }
    }

    if (driveDialog) DriveLinkDialog(onDismiss = { driveDialog = false }) { link -> driveDialog = false; vm.addDriveFolder(link) }
}

@Composable
fun SearchPill(value: String, onChange: (String) -> Unit, modifier: Modifier = Modifier) {
    Surface(modifier.fillMaxWidth().height(48.dp), shape = CircleShape, color = MaterialTheme.colorScheme.surfaceContainerHigh) {
        Row(Modifier.padding(horizontal = 16.dp), verticalAlignment = Alignment.CenterVertically) {
            Icon(Icons.Outlined.Search, null, tint = MaterialTheme.colorScheme.onSurfaceVariant, modifier = Modifier.size(20.dp))
            Spacer(Modifier.width(12.dp))
            Box(Modifier.weight(1f)) {
                if (value.isEmpty()) Text("Buscar música ou artista", color = MaterialTheme.colorScheme.onSurfaceVariant, style = MaterialTheme.typography.bodyLarge)
                BasicTextField(
                    value = value, onValueChange = onChange, singleLine = true,
                    textStyle = MaterialTheme.typography.bodyLarge.copy(color = MaterialTheme.colorScheme.onSurface),
                    cursorBrush = androidx.compose.ui.graphics.SolidColor(MaterialTheme.colorScheme.tertiary),
                    modifier = Modifier.fillMaxWidth(),
                )
            }
            if (value.isNotEmpty()) {
                IconButton(onClick = { onChange("") }, modifier = Modifier.size(32.dp)) { Icon(Icons.Outlined.Close, "Limpar", Modifier.size(18.dp)) }
            }
        }
    }
}

@Composable
fun Pill(label: String, selected: Boolean, onClick: () -> Unit) {
    Surface(
        onClick = onClick, shape = CircleShape,
        color = if (selected) MaterialTheme.colorScheme.primary else MaterialTheme.colorScheme.surfaceContainerHigh,
        contentColor = if (selected) MaterialTheme.colorScheme.onPrimary else MaterialTheme.colorScheme.onSurface,
    ) {
        Text(label, Modifier.padding(horizontal = 16.dp, vertical = 8.dp), style = MaterialTheme.typography.labelLarge)
    }
}

@Composable
private fun SongRow(s: Song, onClick: () -> Unit) {
    val key = Chords.transposeKey(s.originalKey, s.transpose) ?: s.originalKey
    Row(
        Modifier.fillMaxWidth().clickable(onClick = onClick).padding(horizontal = 20.dp, vertical = 12.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Box(
            Modifier.size(48.dp).background(MaterialTheme.colorScheme.surfaceContainerHigh, RoundedCornerShape(14.dp)),
            contentAlignment = Alignment.Center,
        ) {
            Text(
                key ?: "♪", color = MaterialTheme.colorScheme.tertiary, fontWeight = FontWeight.SemiBold,
                style = TextStyle(fontSize = if ((key?.length ?: 1) > 2) 14.sp else 17.sp),
            )
        }
        Spacer(Modifier.width(16.dp))
        Column(Modifier.weight(1f)) {
            Text(s.title, style = MaterialTheme.typography.titleMedium, maxLines = 1, overflow = TextOverflow.Ellipsis)
            val sub = listOfNotNull(s.artist.takeIf { it.isNotBlank() }, sourceLabel(s.source)).joinToString(" · ")
            if (sub.isNotEmpty()) Text(sub, style = MaterialTheme.typography.bodyMedium, color = MaterialTheme.colorScheme.onSurfaceVariant, maxLines = 1, overflow = TextOverflow.Ellipsis)
        }
        if (s.favorite) Icon(Icons.Filled.Star, "Favorita", tint = MaterialTheme.colorScheme.tertiary, modifier = Modifier.size(18.dp))
    }
}

private fun sourceLabel(source: String) = when (source) {
    "youtube" -> "YouTube"
    "pdf", "arquivo" -> "Arquivo"
    "drive" -> "Google Drive"
    "web" -> "Web"
    "ouvido" -> "De ouvido"
    "exemplo" -> "Exemplo"
    else -> null
}

@Composable
private fun SheetItem(icon: ImageVector, title: String, subtitle: String, onClick: () -> Unit) {
    Row(
        Modifier.fillMaxWidth().clickable(onClick = onClick).padding(horizontal = 24.dp, vertical = 12.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Box(Modifier.size(44.dp).background(MaterialTheme.colorScheme.surfaceContainerHighest, CircleShape), contentAlignment = Alignment.Center) {
            Icon(icon, null, tint = MaterialTheme.colorScheme.onSurface)
        }
        Spacer(Modifier.width(16.dp))
        Column {
            Text(title, style = MaterialTheme.typography.titleMedium)
            Text(subtitle, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
        }
    }
}

@Composable
private fun EmptyState(title: String, body: String) {
    Column(
        Modifier.fillMaxSize().padding(40.dp),
        horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.Center,
    ) {
        Text("♪", style = TextStyle(fontSize = 48.sp), color = MaterialTheme.colorScheme.tertiary)
        Spacer(Modifier.height(12.dp))
        Text(title, style = MaterialTheme.typography.titleLarge)
        Spacer(Modifier.height(6.dp))
        Text(body, style = MaterialTheme.typography.bodyMedium, color = MaterialTheme.colorScheme.onSurfaceVariant, textAlign = TextAlign.Center)
    }
}

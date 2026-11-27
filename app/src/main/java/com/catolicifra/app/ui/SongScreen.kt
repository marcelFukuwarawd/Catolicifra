package com.catolicifra.app.ui

import android.Manifest
import android.content.Intent
import android.content.pm.PackageManager
import android.net.Uri
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.animation.animateColorAsState
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.FlowRow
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
import androidx.compose.foundation.lazy.itemsIndexed
import androidx.compose.foundation.lazy.rememberLazyListState
import androidx.compose.foundation.gestures.scrollBy
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowBack
import androidx.compose.material.icons.filled.Add
import androidx.compose.material.icons.filled.Delete
import androidx.compose.material.icons.filled.Edit
import androidx.compose.material.icons.filled.Mic
import androidx.compose.material.icons.filled.MicOff
import androidx.compose.material.icons.filled.MoreVert
import androidx.compose.material.icons.filled.MusicNote
import androidx.compose.material.icons.filled.Pause
import androidx.compose.material.icons.filled.PlayArrow
import androidx.compose.material.icons.filled.Remove
import androidx.compose.material.icons.filled.Share
import androidx.compose.material.icons.filled.SmartDisplay
import androidx.compose.material.icons.filled.Star
import androidx.compose.material.icons.filled.StarBorder
import androidx.compose.material.icons.filled.TextDecrease
import androidx.compose.material.icons.filled.TextIncrease
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.DropdownMenu
import androidx.compose.material3.DropdownMenuItem
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.FilledIconToggleButton
import androidx.compose.material3.FilterChip
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Slider
import androidx.compose.material3.SnackbarHost
import androidx.compose.material3.SnackbarHostState
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.TopAppBar
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableFloatStateOf
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.runtime.withFrameNanos
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.platform.LocalView
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.core.content.ContextCompat
import com.catolicifra.app.AppViewModel
import com.catolicifra.app.Screen
import com.catolicifra.app.data.Song
import com.catolicifra.app.music.Chords
import com.catolicifra.app.music.LineType
import com.catolicifra.app.music.SongText
import com.catolicifra.app.prompter.LyricsMatcher
import com.catolicifra.app.prompter.SpeechFollower
import kotlinx.coroutines.launch

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun SongScreen(vm: AppViewModel, song: Song, snackbar: SnackbarHostState) {
    val context = LocalContext.current
    val scope = rememberCoroutineScope()
    val view = LocalView.current
    DisposableEffect(Unit) {
        view.keepScreenOn = true
        onDispose { view.keepScreenOn = false }
    }

    val baseKey = song.originalKey ?: Chords.detectKey(song.content)
    var semis by remember(song.id) { mutableIntStateOf(song.transpose) }
    val shownKey = Chords.transposeKey(baseKey, semis)
    val flats = Chords.usesFlats(shownKey)
    val lines = remember(song.content, semis, flats) {
        SongText.parse(if (semis == 0 && !flats) song.content else Chords.transposeText(song.content, semis, flats))
    }

    var showChords by remember { mutableStateOf(true) }
    var fontScale by remember(song.id) { mutableFloatStateOf(1f) }
    var autoScroll by remember { mutableStateOf(false) }
    var speed by remember { mutableFloatStateOf(30f) } // px/s
    var following by remember { mutableStateOf(false) }
    var micStatus by remember { mutableStateOf<SpeechFollower.Status?>(null) }
    var currentLine by remember(song.id) { mutableIntStateOf(-1) }
    var heard by remember { mutableStateOf("") }
    var keyDialog by remember { mutableStateOf(false) }
    var menu by remember { mutableStateOf(false) }
    var confirmDelete by remember { mutableStateOf(false) }

    val listState = rememberLazyListState()
    val visible = remember(lines, showChords) {
        lines.filter { showChords || (it.type != LineType.CHORDS && it.type != LineType.TAB) }
    }
    val matcher = remember(lines) { LyricsMatcher(lines) }
    val density = LocalDensity.current

    fun persistTranspose(n: Int) {
        semis = ((n % 12) + 12) % 12
        if (semis > 6) semis -= 12
        vm.save(song.copy(transpose = semis))
    }

    // ---- teleprompter por voz
    val follower = remember {
        SpeechFollower(
            context,
            onWords = { words ->
                heard = words.takeLast(6).joinToString(" ")
                matcher.update(words)?.let { currentLine = it }
            },
            onStatus = { micStatus = it },
        )
    }
    DisposableEffect(Unit) { onDispose { follower.stop() } }
    LaunchedEffect(micStatus) {
        when (micStatus) {
            SpeechFollower.Status.UNAVAILABLE -> { following = false; snackbar.showSnackbar("Reconhecimento de voz indisponível neste aparelho (instale/ative o app Google).") }
            SpeechFollower.Status.NO_PERMISSION -> { following = false; snackbar.showSnackbar("Permita o uso do microfone para acompanhar o canto.") }
            else -> {}
        }
    }
    val micPermission = rememberLauncherForActivityResult(ActivityResultContracts.RequestPermission()) { ok ->
        if (ok) { following = true; autoScroll = false; follower.start() }
        else scope.launch { snackbar.showSnackbar("Sem permissão de microfone.") }
    }
    fun toggleFollow() {
        if (following) {
            following = false
            follower.stop()
            heard = ""
        } else if (ContextCompat.checkSelfPermission(context, Manifest.permission.RECORD_AUDIO) == PackageManager.PERMISSION_GRANTED) {
            following = true
            autoScroll = false
            if (currentLine < 0) matcher.reset()
            follower.start()
        } else micPermission.launch(Manifest.permission.RECORD_AUDIO)
    }

    // rola até a linha cantada, deixando-a no terço superior da tela
    LaunchedEffect(currentLine, visible) {
        if (currentLine < 0) return@LaunchedEffect
        var idx = visible.indexOfFirst { it.index == currentLine }
        if (idx < 0) return@LaunchedEffect
        if (showChords && idx > 0 && visible[idx - 1].type == LineType.CHORDS) idx -= 1
        val viewport = listState.layoutInfo.viewportSize.height
        listState.animateScrollToItem(idx, -(viewport / 4))
    }

    // rolagem automática
    LaunchedEffect(autoScroll, speed) {
        if (!autoScroll) return@LaunchedEffect
        var last = withFrameNanos { it }
        while (true) {
            val now = withFrameNanos { it }
            val dt = (now - last) / 1_000_000_000f
            last = now
            val px = with(density) { (speed * dt).dp.toPx() }
            listState.scrollBy(px)
            if (!listState.canScrollForward) { autoScroll = false; break }
        }
    }

    Scaffold(
        topBar = {
            TopAppBar(
                navigationIcon = { IconButton(onClick = { vm.back() }) { Icon(Icons.AutoMirrored.Filled.ArrowBack, "Voltar") } },
                title = {
                    if (listState.firstVisibleItemIndex > 0) {
                        Text(song.title, maxLines = 1, overflow = TextOverflow.Ellipsis, style = MaterialTheme.typography.titleMedium)
                    }
                },
                colors = androidx.compose.material3.TopAppBarDefaults.topAppBarColors(containerColor = MaterialTheme.colorScheme.background),
                actions = {
                    IconButton(onClick = { vm.save(song.copy(favorite = !song.favorite)) }) {
                        Icon(if (song.favorite) Icons.Filled.Star else Icons.Filled.StarBorder, "Favorita", tint = if (song.favorite) MaterialTheme.colorScheme.tertiary else MaterialTheme.colorScheme.onSurface)
                    }
                    IconButton(onClick = { vm.navigate(Screen.Edit(song.id)) }) { Icon(Icons.Filled.Edit, "Editar") }
                    IconButton(onClick = { menu = true }) { Icon(Icons.Filled.MoreVert, "Mais") }
                    DropdownMenu(expanded = menu, onDismissRequest = { menu = false }) {
                        DropdownMenuItem(text = { Text("Compartilhar cifra") }, leadingIcon = { Icon(Icons.Filled.Share, null) }, onClick = {
                            menu = false
                            val body = buildString {
                                append(song.title)
                                if (song.artist.isNotBlank()) append(" - ").append(song.artist)
                                shownKey?.let { append("\nTom: ").append(it) }
                                append("\n\n")
                                append(lines.joinToString("\n") { it.text })
                            }
                            context.startActivity(Intent.createChooser(Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_TEXT, body), "Compartilhar"))
                        })
                        song.videoUrl?.let { url ->
                            DropdownMenuItem(text = { Text("Abrir vídeo no YouTube") }, leadingIcon = { Icon(Icons.Filled.SmartDisplay, null) }, onClick = {
                                menu = false
                                runCatching { context.startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(url))) }
                            })
                        }
                        DropdownMenuItem(text = { Text("Aumentar letra") }, leadingIcon = { Icon(Icons.Filled.TextIncrease, null) }, onClick = { fontScale = (fontScale + 0.1f).coerceAtMost(2.2f) })
                        DropdownMenuItem(text = { Text("Diminuir letra") }, leadingIcon = { Icon(Icons.Filled.TextDecrease, null) }, onClick = { fontScale = (fontScale - 0.1f).coerceAtLeast(0.6f) })
                        DropdownMenuItem(text = { Text("Apagar") }, leadingIcon = { Icon(Icons.Filled.Delete, null) }, onClick = { menu = false; confirmDelete = true })
                    }
                },
            )
        },
        snackbarHost = { SnackbarHost(snackbar) },
    ) { pad ->
        BoxWithConstraints(Modifier.padding(top = pad.calculateTopPadding()).fillMaxSize()) {
            val maxChars = visible.maxOfOrNull { it.text.length }?.coerceAtLeast(20) ?: 20
            val widthDp = maxWidth.value - 32f
            // tamanho que faz a linha mais longa caber na largura (monoespaçada ≈ 0,6 em)
            val fitSp = (widthDp / (maxChars * 0.6f)).coerceIn(11f, 20f)
            val fontSp = (fitSp * fontScale)
            val chordColor = chordColor()
            LazyColumn(
                state = listState,
                modifier = Modifier.fillMaxSize(),
                contentPadding = PaddingValues(start = 16.dp, end = 16.dp, top = 8.dp, bottom = 240.dp),
            ) {
                item {
                    Column(Modifier.padding(start = 4.dp, bottom = 16.dp)) {
                        Text(song.title, style = MaterialTheme.typography.headlineMedium)
                        if (song.artist.isNotBlank()) {
                            Text(song.artist, style = MaterialTheme.typography.titleMedium, color = MaterialTheme.colorScheme.onSurfaceVariant)
                        }
                        if (shownKey != null) {
                            Spacer(Modifier.height(10.dp))
                            Text(
                                "Tom $shownKey" + if (semis != 0 && baseKey != null) "  ·  original $baseKey" else "",
                                style = MaterialTheme.typography.labelLarge, color = MaterialTheme.colorScheme.tertiary,
                            )
                        }
                    }
                }
                itemsIndexed(visible, key = { _, l -> l.index }) { i, line ->
                    val isCurrent = line.index == currentLine
                    val isCurrentChord = line.type == LineType.CHORDS && visible.getOrNull(i + 1)?.index == currentLine
                    val bg by animateColorAsState(
                        when {
                            isCurrent -> MaterialTheme.colorScheme.tertiaryContainer
                            isCurrentChord -> MaterialTheme.colorScheme.tertiaryContainer.copy(alpha = 0.5f)
                            else -> Color.Transparent
                        },
                        label = "bg",
                    )
                    val past = following && currentLine >= 0 && line.index < currentLine && line.type == LineType.LYRICS
                    Text(
                        text = if (line.text.isEmpty()) " " else line.text,
                        modifier = Modifier
                            .fillMaxWidth()
                            .background(bg, RoundedCornerShape(8.dp))
                            .clickable {
                                if (line.type == LineType.LYRICS) {
                                    currentLine = line.index
                                    matcher.setCurrentLine(line.index)
                                }
                            }
                            .padding(horizontal = 4.dp),
                        fontFamily = FontFamily.Monospace,
                        fontSize = (if (line.type == LineType.SECTION) fontSp * 0.95f else fontSp).sp,
                        lineHeight = (fontSp * 1.3f).sp,
                        softWrap = false,
                        maxLines = 1,
                        overflow = TextOverflow.Clip,
                        fontWeight = when (line.type) {
                            LineType.CHORDS, LineType.SECTION -> FontWeight.Bold
                            else -> if (isCurrent) FontWeight.SemiBold else FontWeight.Normal
                        },
                        color = when (line.type) {
                            LineType.CHORDS -> chordColor
                            LineType.SECTION -> MaterialTheme.colorScheme.onSurfaceVariant
                            LineType.TAB -> MaterialTheme.colorScheme.onSurfaceVariant
                            else -> if (isCurrent) MaterialTheme.colorScheme.onTertiaryContainer
                            else MaterialTheme.colorScheme.onSurface.copy(alpha = if (past) 0.5f else 1f)
                        },
                    )
                }
            }
            Controls(
                modifier = Modifier.align(Alignment.BottomCenter),
                key = shownKey, semis = semis,
                onMinus = { persistTranspose(semis - 1) }, onPlus = { persistTranspose(semis + 1) }, onKey = { keyDialog = true },
                showChords = showChords, onChords = { showChords = !showChords },
                autoScroll = autoScroll, onAutoScroll = { autoScroll = !autoScroll; if (autoScroll && following) toggleFollow() },
                speed = speed, onSpeed = { speed = it },
                following = following, onFollow = { toggleFollow() },
                status = if (following) (if (heard.isBlank()) "Ouvindo… comece a cantar" else "“$heard”") else null,
            )
        }
    }

    if (keyDialog) {
        KeyDialog(baseKey, shownKey, onPick = { k -> persistTranspose(Chords.distance(baseKey, k)); keyDialog = false }, onDismiss = { keyDialog = false })
    }
    if (confirmDelete) {
        AlertDialog(
            onDismissRequest = { confirmDelete = false },
            title = { Text("Apagar \"${song.title}\"?") },
            confirmButton = { TextButton(onClick = { confirmDelete = false; vm.delete(song.id) }) { Text("Apagar") } },
            dismissButton = { TextButton(onClick = { confirmDelete = false }) { Text("Cancelar") } },
        )
    }
}

/** Barra flutuante: tom, acordes, rolagem automática e microfone. */
@Composable
private fun Controls(
    modifier: Modifier,
    key: String?, semis: Int,
    onMinus: () -> Unit, onPlus: () -> Unit, onKey: () -> Unit,
    showChords: Boolean, onChords: () -> Unit,
    autoScroll: Boolean, onAutoScroll: () -> Unit,
    speed: Float, onSpeed: (Float) -> Unit,
    following: Boolean, onFollow: () -> Unit,
    status: String?,
) {
    Column(
        modifier.navigationBarsPadding().padding(horizontal = 16.dp, vertical = 12.dp),
        horizontalAlignment = Alignment.CenterHorizontally,
        verticalArrangement = Arrangement.spacedBy(8.dp),
    ) {
        if (status != null || autoScroll) {
            Surface(shape = RoundedCornerShape(20.dp), color = MaterialTheme.colorScheme.surfaceContainerHigh, shadowElevation = 6.dp) {
                Row(Modifier.padding(horizontal = 16.dp, vertical = 8.dp), verticalAlignment = Alignment.CenterVertically) {
                    if (status != null) {
                        Icon(Icons.Filled.Mic, null, tint = MaterialTheme.colorScheme.tertiary, modifier = Modifier.size(16.dp))
                        Spacer(Modifier.width(8.dp))
                        Text(status, style = MaterialTheme.typography.bodySmall, maxLines = 1, overflow = TextOverflow.Ellipsis)
                    } else {
                        Text("Velocidade", style = MaterialTheme.typography.labelMedium)
                        Slider(value = speed, onValueChange = onSpeed, valueRange = 5f..120f, modifier = Modifier.width(200.dp).padding(start = 8.dp))
                    }
                }
            }
        }
        Surface(shape = RoundedCornerShape(32.dp), color = MaterialTheme.colorScheme.surfaceContainerHigh, shadowElevation = 8.dp) {
            Row(Modifier.padding(horizontal = 6.dp, vertical = 6.dp), verticalAlignment = Alignment.CenterVertically) {
                IconButton(onClick = onMinus) { Icon(Icons.Filled.Remove, "Baixar meio tom") }
                Surface(
                    onClick = onKey, shape = RoundedCornerShape(20.dp),
                    color = MaterialTheme.colorScheme.tertiaryContainer, contentColor = MaterialTheme.colorScheme.onTertiaryContainer,
                ) {
                    Column(Modifier.padding(horizontal = 14.dp, vertical = 4.dp), horizontalAlignment = Alignment.CenterHorizontally) {
                        Text(key ?: "—", fontWeight = FontWeight.SemiBold, style = MaterialTheme.typography.titleMedium)
                        if (semis != 0) Text((if (semis > 0) "+" else "") + semis, style = MaterialTheme.typography.labelSmall)
                    }
                }
                IconButton(onClick = onPlus) { Icon(Icons.Filled.Add, "Subir meio tom") }
                Box(Modifier.padding(horizontal = 4.dp).width(1.dp).height(28.dp).background(MaterialTheme.colorScheme.outlineVariant))
                ToggleIcon(showChords, onChords, Icons.Filled.MusicNote, "Mostrar acordes")
                ToggleIcon(autoScroll, onAutoScroll, if (autoScroll) Icons.Filled.Pause else Icons.Filled.PlayArrow, "Rolagem automática")
                ToggleIcon(following, onFollow, if (following) Icons.Filled.Mic else Icons.Filled.MicOff, "Seguir o canto")
            }
        }
    }
}

@Composable
private fun ToggleIcon(checked: Boolean, onClick: () -> Unit, icon: androidx.compose.ui.graphics.vector.ImageVector, label: String) {
    androidx.compose.material3.IconToggleButton(
        checked = checked, onCheckedChange = { onClick() },
        colors = androidx.compose.material3.IconButtonDefaults.iconToggleButtonColors(
            checkedContainerColor = MaterialTheme.colorScheme.primary,
            checkedContentColor = MaterialTheme.colorScheme.onPrimary,
        ),
    ) { Icon(icon, label) }
}

@OptIn(androidx.compose.foundation.layout.ExperimentalLayoutApi::class)
@Composable
private fun KeyDialog(baseKey: String?, current: String?, onPick: (String) -> Unit, onDismiss: () -> Unit) {
    val minor = Chords.parseKey(baseKey)?.minor == true
    val keys = if (minor) Chords.MINOR_KEYS else Chords.MAJOR_KEYS
    AlertDialog(
        onDismissRequest = onDismiss,
        title = { Text("Escolher tom") },
        text = {
            Column {
                if (baseKey == null) Text("Não identifiquei o tom desta cifra. Use os botões − e +.")
                else {
                    Text("Tom original: $baseKey", color = MaterialTheme.colorScheme.onSurfaceVariant)
                    Spacer(Modifier.height(8.dp))
                    HorizontalDivider()
                    Spacer(Modifier.height(8.dp))
                    FlowRow(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalArrangement = Arrangement.spacedBy(4.dp)) {
                        keys.forEach { k ->
                            FilterChip(
                                selected = k == current, onClick = { onPick(k) },
                                label = { Text(if (k == baseKey) "$k ★" else k, fontWeight = FontWeight.Bold) },
                            )
                        }
                    }
                }
            }
        },
        confirmButton = {
            if (baseKey != null) TextButton(onClick = { onPick(baseKey) }) { Text("Voltar ao original") }
        },
        dismissButton = { TextButton(onClick = onDismiss) { Text("Fechar") } },
    )
}

package com.catolicifra.app.ui

import android.Manifest
import android.annotation.SuppressLint
import android.content.Intent
import android.content.pm.PackageManager
import android.net.Uri
import android.os.Build
import android.webkit.WebChromeClient
import android.webkit.WebView
import androidx.activity.compose.BackHandler
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.aspectRatio
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowBack
import androidx.compose.material.icons.automirrored.filled.OpenInNew
import androidx.compose.material.icons.filled.AudioFile
import androidx.compose.material.icons.filled.FiberManualRecord
import androidx.compose.material.icons.filled.Stop
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Scaffold
import androidx.compose.material3.SegmentedButton
import androidx.compose.material3.SegmentedButtonDefaults
import androidx.compose.material3.SingleChoiceSegmentedButtonRow
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.TopAppBar
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableFloatStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalView
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.viewinterop.AndroidView
import androidx.core.content.ContextCompat
import com.catolicifra.app.AppViewModel
import com.catolicifra.app.TranscribeState.Phase
import com.catolicifra.app.transcribe.WhisperModel
import kotlinx.coroutines.delay

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun TranscribeScreen(vm: AppViewModel) {
    val st = vm.transcribe
    val context = LocalContext.current
    val view = LocalView.current
    val busy = st.phase == Phase.DECODING || st.phase == Phase.PROCESSING
    val recording = st.phase == Phase.RECORDING

    androidx.compose.runtime.DisposableEffect(Unit) {
        view.keepScreenOn = true
        onDispose { view.keepScreenOn = false }
    }
    BackHandler(enabled = recording || busy) { vm.cancelTranscription() }

    var seconds by remember { mutableFloatStateOf(0f) }
    var level by remember { mutableFloatStateOf(0f) }
    LaunchedEffect(recording) {
        while (recording) {
            seconds = vm.recorder.seconds
            level = vm.recorder.level
            delay(150)
        }
    }

    val permissions = rememberLauncherForActivityResult(ActivityResultContracts.RequestMultiplePermissions()) { res ->
        if (res[Manifest.permission.RECORD_AUDIO] == true) vm.startRecording()
        else vm.updateTranscribe(st.copy(error = "Permita o microfone para gravar a música."))
    }
    fun record() {
        val needed = buildList {
            if (ContextCompat.checkSelfPermission(context, Manifest.permission.RECORD_AUDIO) != PackageManager.PERMISSION_GRANTED) add(Manifest.permission.RECORD_AUDIO)
            if (Build.VERSION.SDK_INT >= 33 && ContextCompat.checkSelfPermission(context, Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) add(Manifest.permission.POST_NOTIFICATIONS)
        }
        if (needed.isEmpty()) vm.startRecording() else permissions.launch(needed.toTypedArray())
    }
    val pickAudio = rememberLauncherForActivityResult(ActivityResultContracts.OpenDocument()) { uri -> if (uri != null) vm.transcribeFile(uri) }

    Scaffold(
        topBar = {
            TopAppBar(
                navigationIcon = { IconButton(onClick = { if (recording || busy) vm.cancelTranscription(); vm.back() }) { Icon(Icons.AutoMirrored.Filled.ArrowBack, "Voltar") } },
                title = { Text("Tirar cifra de ouvido") },
            )
        },
    ) { pad ->
        Column(
            Modifier.padding(pad).fillMaxSize().verticalScroll(rememberScrollState()).padding(horizontal = 16.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp),
        ) {
            val videoId = st.videoUrl?.let { youTubeId(it) }
            if (videoId != null) {
                YouTubePlayer(videoId, Modifier.fillMaxWidth().aspectRatio(16f / 9f))
                TextButton(onClick = {
                    runCatching { context.startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(st.videoUrl))) }
                }) {
                    Icon(Icons.AutoMirrored.Filled.OpenInNew, null, Modifier.size(18.dp))
                    Spacer(Modifier.size(6.dp))
                    Text("O vídeo não toca aqui? Abrir no app do YouTube")
                }
            }

            Text(
                if (videoId != null) "1. Toque em Gravar.  2. Dê play no vídeo, com o som alto.  3. Quando a música acabar, toque em Parar."
                else "Toque a música perto do celular (de outro aparelho, ou do app do YouTube) e grave, ou escolha um arquivo de áudio ou vídeo.",
                style = MaterialTheme.typography.bodyMedium,
            )

            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                OutlinedTextField(st.title, { vm.updateTranscribe(st.copy(title = it)) }, label = { Text("Música (opcional)") },
                    singleLine = true, enabled = !busy, modifier = Modifier.weight(1f))
                OutlinedTextField(st.artist, { vm.updateTranscribe(st.copy(artist = it)) }, label = { Text("Artista") },
                    singleLine = true, enabled = !busy, modifier = Modifier.weight(1f))
            }

            Text("Reconhecimento da letra", style = MaterialTheme.typography.labelLarge)
            SingleChoiceSegmentedButtonRow(Modifier.fillMaxWidth()) {
                WhisperModel.entries.forEachIndexed { i, m ->
                    SegmentedButton(
                        selected = st.model == m, enabled = !busy && !recording,
                        onClick = { vm.updateTranscribe(st.copy(model = m)) },
                        shape = SegmentedButtonDefaults.itemShape(i, WhisperModel.entries.size),
                    ) { Text(m.label) }
                }
            }
            Text(st.model.description, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)

            when {
                recording -> {
                    Surface(shape = RoundedCornerShape(16.dp), color = MaterialTheme.colorScheme.errorContainer) {
                        Column(Modifier.fillMaxWidth().padding(16.dp), horizontalAlignment = Alignment.CenterHorizontally) {
                            Row(verticalAlignment = Alignment.CenterVertically) {
                                Icon(Icons.Filled.FiberManualRecord, null, tint = MaterialTheme.colorScheme.error)
                                Spacer(Modifier.size(8.dp))
                                Text("Gravando  " + formatTime(seconds), fontWeight = FontWeight.Bold, color = MaterialTheme.colorScheme.onErrorContainer)
                            }
                            Spacer(Modifier.height(8.dp))
                            LinearProgressIndicator(progress = { (level * 2.5f).coerceIn(0f, 1f) }, modifier = Modifier.fillMaxWidth())
                            Text(if (level < 0.03f) "Som baixo — aproxime o celular da caixa de som" else "Captando bem",
                                style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onErrorContainer)
                        }
                    }
                    Button(
                        onClick = { vm.stopRecordingAndProcess() }, modifier = Modifier.fillMaxWidth().height(56.dp),
                        colors = ButtonDefaults.buttonColors(containerColor = MaterialTheme.colorScheme.error),
                    ) {
                        Icon(Icons.Filled.Stop, null); Spacer(Modifier.size(8.dp)); Text("Parar e gerar cifra")
                    }
                    TextButton(onClick = { vm.cancelTranscription() }, modifier = Modifier.fillMaxWidth()) { Text("Descartar gravação") }
                }
                busy -> {
                    Text(st.stage, style = MaterialTheme.typography.titleSmall)
                    LinearProgressIndicator(progress = { st.progress.coerceIn(0f, 1f) }, modifier = Modifier.fillMaxWidth())
                    Text(
                        "Tudo é processado no próprio celular, sem internet. Uma música de 4 minutos pode levar de 1 a alguns minutos" +
                            if (st.model == WhisperModel.ACCURATE) " (modo Preciso é mais demorado)." else ".",
                        style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant,
                    )
                    OutlinedButton(onClick = { vm.cancelTranscription() }, modifier = Modifier.fillMaxWidth()) { Text("Cancelar") }
                }
                else -> {
                    Button(onClick = { record() }, modifier = Modifier.fillMaxWidth().height(56.dp)) {
                        Icon(Icons.Filled.FiberManualRecord, null); Spacer(Modifier.size(8.dp)); Text("Gravar")
                    }
                    OutlinedButton(onClick = { pickAudio.launch(arrayOf("audio/*", "video/*")) }, modifier = Modifier.fillMaxWidth()) {
                        Icon(Icons.Filled.AudioFile, null); Spacer(Modifier.size(8.dp)); Text("Escolher arquivo de áudio ou vídeo")
                    }
                }
            }
            st.error?.let { Text(it, color = MaterialTheme.colorScheme.error) }
            Text(
                "Dica: funciona melhor com voz e violão ou teclado. Com banda completa a letra e os acordes saem menos precisos. " +
                    "O resultado é um rascunho — revise no editor.",
                style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant,
                modifier = Modifier.padding(bottom = 24.dp),
            )
        }
    }
}

private fun formatTime(s: Float): String {
    val t = s.toInt()
    return "%d:%02d".format(t / 60, t % 60)
}

fun youTubeId(url: String): String? {
    val patterns = listOf(
        Regex("[?&]v=([A-Za-z0-9_-]{11})"),
        Regex("youtu\\.be/([A-Za-z0-9_-]{11})"),
        Regex("/(?:shorts|embed|live)/([A-Za-z0-9_-]{11})"),
    )
    return patterns.firstNotNullOfOrNull { it.find(url)?.groupValues?.get(1) }
}

@SuppressLint("SetJavaScriptEnabled")
@Composable
private fun YouTubePlayer(videoId: String, modifier: Modifier) {
    val html = """
        <!DOCTYPE html><html><head><meta name="viewport" content="width=device-width, initial-scale=1">
        <style>html,body{margin:0;padding:0;background:#000;height:100%}iframe{border:0;width:100%;height:100%}</style></head>
        <body><iframe src="https://www.youtube.com/embed/$videoId?playsinline=1&rel=0"
        referrerpolicy="strict-origin-when-cross-origin"
        allow="autoplay; encrypted-media; picture-in-picture" allowfullscreen></iframe></body></html>
    """.trimIndent()
    AndroidView(
        modifier = modifier,
        factory = { ctx ->
            WebView(ctx).apply {
                settings.javaScriptEnabled = true
                settings.domStorageEnabled = true
                settings.mediaPlaybackRequiresUserGesture = false
                webChromeClient = WebChromeClient()
                loadDataWithBaseURL("https://catolicifra.app", html, "text/html", "utf-8", null)
            }
        },
        onRelease = { it.destroy() },
    )
}

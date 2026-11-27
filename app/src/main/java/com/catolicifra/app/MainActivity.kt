package com.catolicifra.app

import android.content.Intent
import android.net.Uri
import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.activity.viewModels
import androidx.core.content.IntentCompat
import com.catolicifra.app.importer.WebCifraImporter
import com.catolicifra.app.ui.AppRoot
import com.catolicifra.app.ui.CatolicifraTheme

class MainActivity : ComponentActivity() {
    private val vm: AppViewModel by viewModels()

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        enableEdgeToEdge()
        if (savedInstanceState == null) handleIntent(intent)
        setContent {
            CatolicifraTheme { AppRoot(vm) }
        }
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        handleIntent(intent)
    }

    private fun handleIntent(intent: Intent?) {
        intent ?: return
        val type = intent.type.orEmpty()
        when {
            intent.action == Intent.ACTION_SEND && type.startsWith("text/") -> {
                val text = intent.getStringExtra(Intent.EXTRA_TEXT).orEmpty()
                if (text.isNotBlank()) vm.openYouTube(WebCifraImporter.extractUrl(text) ?: text)
            }
            intent.action == Intent.ACTION_SEND && type.startsWith("audio/") -> {
                IntentCompat.getParcelableExtra(intent, Intent.EXTRA_STREAM, Uri::class.java)?.let {
                    vm.openTranscribe(null)
                    vm.transcribeFile(it)
                }
            }
            intent.action == Intent.ACTION_SEND && type == "application/pdf" -> {
                IntentCompat.getParcelableExtra(intent, Intent.EXTRA_STREAM, Uri::class.java)?.let(vm::importPdf)
            }
            intent.action == Intent.ACTION_VIEW && intent.data != null && type == "application/pdf" -> {
                vm.importPdf(intent.data!!)
            }
        }
    }
}

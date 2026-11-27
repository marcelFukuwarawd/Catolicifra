package com.catolicifra.app.ui

import androidx.compose.foundation.isSystemInDarkTheme
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.darkColorScheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.graphics.Color

val Gold = Color(0xFFE8C468)
val ChordDark = Color(0xFFF2B84B)
val ChordLight = Color(0xFFB5520A)

private val Dark = darkColorScheme(
    primary = Gold,
    onPrimary = Color(0xFF2A2000),
    primaryContainer = Color(0xFF3C3420),
    onPrimaryContainer = Color(0xFFFFE8A8),
    secondary = Color(0xFF9DB4E8),
    secondaryContainer = Color(0xFF283553),
    background = Color(0xFF15161C),
    surface = Color(0xFF15161C),
    surfaceVariant = Color(0xFF262833),
    surfaceContainer = Color(0xFF1D1F27),
)

private val Light = lightColorScheme(
    primary = Color(0xFF7A5900),
    primaryContainer = Color(0xFFFFE8A8),
    onPrimaryContainer = Color(0xFF261A00),
    secondary = Color(0xFF3C5A99),
    secondaryContainer = Color(0xFFDCE4FF),
)

@Composable
fun CatolicifraTheme(content: @Composable () -> Unit) {
    MaterialTheme(colorScheme = if (isSystemInDarkTheme()) Dark else Light, content = content)
}

@Composable
fun chordColor(): Color = if (isSystemInDarkTheme()) ChordDark else ChordLight

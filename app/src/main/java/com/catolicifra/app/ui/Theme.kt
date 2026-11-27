package com.catolicifra.app.ui

import android.app.Activity
import androidx.compose.foundation.isSystemInDarkTheme
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Shapes
import androidx.compose.material3.Typography
import androidx.compose.material3.darkColorScheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.runtime.SideEffect
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalView
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.core.view.WindowCompat
import com.catolicifra.app.data.ThemeMode

// Paleta minimalista: tons neutros + um único destaque âmbar (acordes, tom, linha cantada).
private val Light = lightColorScheme(
    primary = Color(0xFF1C1B1A),
    onPrimary = Color(0xFFFFFFFF),
    primaryContainer = Color(0xFFECEAE6),
    onPrimaryContainer = Color(0xFF1C1B1A),
    secondary = Color(0xFF6A6864),
    onSecondary = Color.White,
    secondaryContainer = Color(0xFFECEAE6),
    onSecondaryContainer = Color(0xFF1C1B1A),
    tertiary = Color(0xFFB86E00),
    onTertiary = Color.White,
    tertiaryContainer = Color(0xFFFFEBCB),
    onTertiaryContainer = Color(0xFF2E1B00),
    background = Color(0xFFFBFAF8),
    onBackground = Color(0xFF1C1B1A),
    surface = Color(0xFFFBFAF8),
    onSurface = Color(0xFF1C1B1A),
    surfaceVariant = Color(0xFFEFEDEA),
    onSurfaceVariant = Color(0xFF6A6864),
    surfaceContainerLowest = Color(0xFFFFFFFF),
    surfaceContainerLow = Color(0xFFF6F5F2),
    surfaceContainer = Color(0xFFF1EFEC),
    surfaceContainerHigh = Color(0xFFEBE9E5),
    surfaceContainerHighest = Color(0xFFE5E3DF),
    outline = Color(0xFFCFCCC6),
    outlineVariant = Color(0xFFE4E1DC),
    error = Color(0xFFC62828),
    errorContainer = Color(0xFFFDE7E7),
    onErrorContainer = Color(0xFF5F1212),
)

private val Dark = darkColorScheme(
    primary = Color(0xFFF3F1ED),
    onPrimary = Color(0xFF141414),
    primaryContainer = Color(0xFF2A2927),
    onPrimaryContainer = Color(0xFFF3F1ED),
    secondary = Color(0xFFA5A29C),
    onSecondary = Color(0xFF141414),
    secondaryContainer = Color(0xFF2A2927),
    onSecondaryContainer = Color(0xFFF3F1ED),
    tertiary = Color(0xFFF2B54C),
    onTertiary = Color(0xFF2A1A00),
    tertiaryContainer = Color(0xFF3B2C12),
    onTertiaryContainer = Color(0xFFFFE2B0),
    background = Color(0xFF0F0F10),
    onBackground = Color(0xFFF3F1ED),
    surface = Color(0xFF0F0F10),
    onSurface = Color(0xFFF3F1ED),
    surfaceVariant = Color(0xFF222221),
    onSurfaceVariant = Color(0xFFA5A29C),
    surfaceContainerLowest = Color(0xFF0A0A0B),
    surfaceContainerLow = Color(0xFF161617),
    surfaceContainer = Color(0xFF1A1A1B),
    surfaceContainerHigh = Color(0xFF222223),
    surfaceContainerHighest = Color(0xFF2B2B2C),
    outline = Color(0xFF45443F),
    outlineVariant = Color(0xFF2C2B29),
    error = Color(0xFFFF8A80),
    errorContainer = Color(0xFF4A1414),
    onErrorContainer = Color(0xFFFFDAD6),
)

private val AppTypography = Typography().run {
    copy(
        displaySmall = displaySmall.copy(fontWeight = FontWeight.SemiBold, letterSpacing = (-0.5).sp),
        headlineMedium = headlineMedium.copy(fontWeight = FontWeight.SemiBold, letterSpacing = (-0.5).sp),
        headlineSmall = headlineSmall.copy(fontWeight = FontWeight.SemiBold, letterSpacing = (-0.3).sp),
        titleLarge = titleLarge.copy(fontWeight = FontWeight.SemiBold, letterSpacing = (-0.2).sp),
        titleMedium = titleMedium.copy(fontWeight = FontWeight.Medium),
        labelLarge = labelLarge.copy(fontWeight = FontWeight.Medium),
    )
}

private val AppShapes = Shapes(
    extraSmall = RoundedCornerShape(8.dp),
    small = RoundedCornerShape(12.dp),
    medium = RoundedCornerShape(16.dp),
    large = RoundedCornerShape(24.dp),
    extraLarge = RoundedCornerShape(32.dp),
)

@Composable
fun isDark(mode: ThemeMode): Boolean = when (mode) {
    ThemeMode.SYSTEM -> isSystemInDarkTheme()
    ThemeMode.LIGHT -> false
    ThemeMode.DARK -> true
}

@Composable
fun CatolicifraTheme(mode: ThemeMode = ThemeMode.SYSTEM, content: @Composable () -> Unit) {
    val dark = isDark(mode)
    val view = LocalView.current
    if (!view.isInEditMode) {
        SideEffect {
            val window = (view.context as? Activity)?.window ?: return@SideEffect
            WindowCompat.getInsetsController(window, view).apply {
                isAppearanceLightStatusBars = !dark
                isAppearanceLightNavigationBars = !dark
            }
        }
    }
    MaterialTheme(
        colorScheme = if (dark) Dark else Light,
        typography = AppTypography,
        shapes = AppShapes,
        content = content,
    )
}

@Composable
fun chordColor(): Color = MaterialTheme.colorScheme.tertiary

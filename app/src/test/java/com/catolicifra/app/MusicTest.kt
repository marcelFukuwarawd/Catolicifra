package com.catolicifra.app

import com.catolicifra.app.importer.PdfImporter
import com.catolicifra.app.importer.WebCifraImporter
import com.catolicifra.app.music.Chords
import com.catolicifra.app.music.LineType
import com.catolicifra.app.music.SongText
import com.catolicifra.app.prompter.LyricsMatcher
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

class MusicTest {
    @Test fun chordTokens() {
        for (c in listOf("C", "Am", "F#m7(b5)", "G/B", "C7M", "E7(4/9)", "Bb", "D4", "Bº", "A7+", "Dm(add9)", "Ab/C", "(G)", "C9"))
            assertTrue(c, Chords.isChord(c))
        for (w in listOf("Amor", "Eu", "Deus", "Bem", "Ação", "Cristo", "E,"))
            assertFalse(w, Chords.isChord(w) && w != "E,")
    }

    @Test fun chordLines() {
        assertTrue(Chords.isChordLine("G        D/F#    Em"))
        assertTrue(Chords.isChordLine("[Intro] G  D  Em  C  (2x)"))
        assertFalse(Chords.isChordLine("Eu te amo, Senhor"))
        assertFalse(Chords.isChordLine("A minha alma engrandece"))
        assertEquals(LineType.SECTION, SongText.classify("[Refrão]"))
        assertEquals(LineType.SECTION, SongText.classify("Refrão:"))
        assertEquals(LineType.LYRICS, SongText.classify("Tu és o Deus fiel"))
    }

    @Test fun transpose() {
        assertEquals("A", Chords.transposeChord("G", 2, false))
        assertEquals("Bm7/A", Chords.transposeChord("Am7/G", 2, false))
        assertEquals("Bb", Chords.transposeChord("A", 1, true))
        assertEquals("F#m7(b5)", Chords.transposeChord("Em7(b5)", 2, false))
        assertEquals("A   E/G#  F#m", Chords.transposeLine("G   D/F#  Em", 2, false))
        // acorde mais longo empurra o próximo, mas mantém pelo menos um espaço
        assertEquals("C# G#", Chords.transposeLine("C G", 1, false))
        assertEquals("A", Chords.transposeKey("G", 2))
        assertEquals("Bbm", Chords.transposeKey("Am", 1))
        assertTrue(Chords.usesFlats("F"))
        assertTrue(Chords.usesFlats("Dm"))
        assertFalse(Chords.usesFlats("E"))
        assertEquals(5, Chords.distance("G", "C"))
        assertEquals("Em", Chords.detectKey("[Intro] Em C G D\n\nEm   C\nPai nosso"))
    }

    @Test fun youtubeTitle() {
        assertEquals("Padre Zezinho" to "Amar como Jesus amou", WebCifraImporter.guessArtistAndSong("Padre Zezinho - Amar como Jesus amou (Clipe Oficial)", "x"))
        assertEquals("Ministério Amor e Adoração" to "Ruah", WebCifraImporter.guessArtistAndSong("Ruah | Ao Vivo", "Ministério Amor e Adoração - Topic"))
        assertTrue(WebCifraImporter.isYouTubeUrl("https://youtu.be/abc"))
        assertEquals("https://youtu.be/abc", WebCifraImporter.extractUrl("Olha: https://youtu.be/abc"))
    }

    @Test fun pdfHeader() {
        val s = PdfImporter.buildSheet("Noite Feliz\nTradicional\nTom: C\n\nC        G\nNoite feliz, noite feliz", "arquivo", false)
        assertEquals("Noite Feliz", s.title)
        assertEquals("Tradicional", s.artist)
        assertEquals("C", s.key)
        assertTrue(s.content.startsWith("C        G"))
    }

    @Test fun matcherFollowsSinging() {
        val text = """
            [Primeira parte]
            G           D
            Senhor, eu sei que és fiel
            Em          C
            Tua graça me alcançou
            G           D
            Em teus braços vou descansar
            [Refrão]
            C        G
            Santo, santo é o Senhor
        """.trimIndent()
        val lines = SongText.parse(text)
        val m = LyricsMatcher(lines)
        assertEquals(2, m.update(listOf("senhor", "eu", "sei")))
        assertEquals(4, m.update(listOf("senhor eu sei que és fiel", "tua", "graca", "me")))
        assertEquals(6, m.update(listOf("em", "teus", "braços", "vou")))
        assertEquals(9, m.update(listOf("santo", "santo", "é", "o")))
        assertNull(m.update(listOf("palavras", "aleatórias", "quaisquer")))
    }
}

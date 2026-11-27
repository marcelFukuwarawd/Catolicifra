package com.catolicifra.app.data

object SampleSongs {
    fun welcome() = Song(
        title = "Bem-vindo ao Catolicifra",
        artist = "Exemplo",
        originalKey = "G",
        source = "exemplo",
        content = """
[Intro] G  D/F#  Em  C

[Primeira Parte]
G              D/F#
  Cola um link do YouTube
Em              C
  E a cifra aparece aqui
G               D/F#
  Troca o tom no botão
Em        C         D
  E canta sem se perder

[Refrão]
C          D         G    Em
  Liga o microfone e canta
C          D          G
  A linha acende sozinha
C         D        Em   C
  Importa o PDF da missa
Am         D          G
  E tudo fica na biblioteca
""".trimIndent(),
    )
}

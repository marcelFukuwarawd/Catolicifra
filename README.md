# Catolicifra

App Android de cifras (biblioteca de músicas cifradas) com:

- **Link do YouTube → cifra pronta**: cole (ou compartilhe pelo app do YouTube) o link de um vídeo. O app identifica a música pelo título do vídeo, busca a cifra original (Cifra Club / Cifras.com.br) já com o **tom original** e salva na biblioteca. Também aceita colar direto um link do Cifra Club ou digitar "Artista - Música".
- **Troca de tom**: botões −/+ (meio tom) ou escolha do tom numa lista; os acordes continuam alinhados sobre as sílabas. O tom escolhido fica salvo por música.
- **Teleprompter por voz**: toque no microfone e cante — o app reconhece a voz (pt-BR), destaca a linha que está sendo cantada e rola a tela sozinho. Tocar numa linha reposiciona o acompanhamento.
- **Google Drive**: cole o link de uma pasta compartilhada ("Qualquer pessoa com o link") e o app importa todos os PDFs, Word (.doc/.docx), .odt, .rtf, .txt, ChordPro e Google Docs, inclusive das subpastas. A pasta fica vinculada e os arquivos novos entram sozinhos sempre que o app abre. Pastas privadas: Adicionar → Arquivos e marcar os arquivos no seletor do Drive.
- **Importar arquivos ou pastas do celular**: vários de uma vez, nos mesmos formatos.
- **Visual minimalista** com modo **Claro, Escuro ou Sistema** (Configurações).
- **Importar PDF**: lê o texto do PDF preservando o alinhamento dos acordes; se o PDF for escaneado, usa OCR no próprio aparelho. A cifra vira um arquivo na biblioteca (também dá para abrir/compartilhar um PDF direto com o app).
- **Tirar cifra de ouvido (offline)**: grave a música pelo microfone (com o vídeo do YouTube tocando dentro do próprio app, no app do YouTube ou em outro aparelho) ou escolha um arquivo de áudio/vídeo. O app detecta o **tom** e os **acordes** pelo som e transcreve a **letra** com o [Whisper](https://github.com/ggml-org/whisper.cpp) rodando no próprio celular. Depois alinha cada acorde à palavra cantada naquele instante e cria um rascunho de cifra. Dois modelos embutidos: *Rápido* (base) e *Preciso* (small).
- Rolagem automática com velocidade ajustável, tamanho de letra, ocultar acordes (só letra), favoritas, busca, editor de cifra e compartilhamento em texto.

## Gerar o APK

```bash
./gradlew :app:assembleRelease
```

O APK sai em `app/build/outputs/apk/release/app-release.apk`. A cada push o GitHub Actions também gera o APK (aba **Actions → Build APK → Artifacts**).

Na primeira compilação o Gradle baixa os modelos do Whisper do Hugging Face (`models-cache/`, ~250 MB, verificados por SHA-256) e os embute no APK. O código nativo do whisper.cpp fica em `app/src/main/cpp/` e é compilado com o NDK, só para ARM64. A variante de CPU (armv8.0 até armv9.2) é escolhida quando o app roda.

## Formato

Cada música é um JSON em `files/songs/` do app, com a cifra no formato "acordes na linha de cima da letra".

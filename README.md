# Catolicifra

App Android de cifras (biblioteca de músicas cifradas) com:

- **Link do YouTube → cifra pronta**: cole (ou compartilhe pelo app do YouTube) o link de um vídeo. O app identifica a música pelo título do vídeo, busca a cifra original (Cifra Club / Cifras.com.br) já com o **tom original** e salva na biblioteca. Também aceita colar direto um link do Cifra Club ou digitar "Artista - Música".
- **Troca de tom**: botões −/+ (meio tom) ou escolha do tom numa lista; os acordes continuam alinhados sobre as sílabas. O tom escolhido fica salvo por música.
- **Teleprompter por voz**: toque no microfone e cante — o app reconhece a voz (pt-BR), destaca a linha que está sendo cantada e rola a tela sozinho. Tocar numa linha reposiciona o acompanhamento.
- **Importar PDF**: lê o texto do PDF preservando o alinhamento dos acordes; se o PDF for escaneado, usa OCR no próprio aparelho. A cifra vira um arquivo na biblioteca (também dá para abrir/compartilhar um PDF direto com o app).
- Rolagem automática com velocidade ajustável, tamanho de letra, ocultar acordes (só letra), favoritas, busca, editor de cifra e compartilhamento em texto.

## Gerar o APK

```bash
./gradlew :app:assembleRelease
```

O APK sai em `app/build/outputs/apk/release/app-release.apk`. A cada push o GitHub Actions também gera o APK (aba **Actions → Build APK → Artifacts**).

## Formato

Cada música é um JSON em `files/songs/` do app, com a cifra no formato "acordes na linha de cima da letra".

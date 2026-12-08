# Star Fire

Shoot'em up horizontal em pixel art (cidade neon cyberpunk na chuva) para Android.

**APK pronto:** [`dist/StarFire.apk`](dist/StarFire.apk) — Android 5.0+ (API 21), modo paisagem.

## Conteúdo
- Menu: NEW GAME, CONTINUE (retoma a última fase alcançada), OPTIONS (música, efeitos, dificuldade, vibração, sensibilidade do toque) e SAIR.
- 5 fases, cada uma com chefe no final: Neon Rain, Industrial Core, Neon Harbor, Skyway Rush, Pyramid Spire.
- 3 tiros trocáveis durante o jogo (botão SHOT): SPREAD, BEAM e HOMING, cada um com 3 níveis (itens **P**).
- Especial de cada tiro (botão SP), carregado destruindo inimigos (até 3 cargas): Nova Storm, Hyper Cannon, Missile Swarm.
- Itens de ajuda: **S** escudo, **M** casulo de mísseis, **O** drone auxiliar, **L** reparo de vida.

## Controles
- Arraste o dedo em qualquer lugar para mover a nave (tiro automático).
- **SHOT**: troca o tipo de tiro · **SP**: especial · **II** / voltar: pausa.
- Teclado (navegador): setas, X troca, C especial, Esc pausa.

## Build
O jogo é HTML5 Canvas (`app/assets`) dentro de um WebView nativo (`app/src`).
`./build.sh` gera `dist/StarFire.apk` usando o Android SDK (build-tools 34, platform 34) sem Gradle.
`starfire.keystore` (senha `starfire`) é a chave de assinatura usada para que novas versões instalem por cima.

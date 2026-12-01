# 🐱 nekompanion

Um gatinho em traço de pincel que mora num cantinho da tela e imita o que você faz: sentado atrás de um tecladinho no chão, ele aperta as mesmas teclas com a pata, mexe no mouse com a outra, segue o cursor com os olhos e tira uma soneca quando você para.

Feito em **Electron** (só JavaScript), roda no **Windows 10/11** e no **macOS**. O desenho é todo vetorial (SVG) e redesenhado a cada quadro, com um "pincel" que gera traços que engrossam e afinam, bordas irregulares de nanquim e cor chapada levemente deslocada da linha.

## O que ele faz

- **Descansando:** sem nada acontecendo, ele fica sentado de frente com as patas no chão. Quando você digita ou mexe o mouse, ele estica a pata até a tecla ou até o mouse e depois volta.
- **Digitação espelhada:** o teclado e o mouse estão virados para o gato. Cada tecla acende em vermelho-carimbo no tecladinho dele, a pata do lado certo aperta, e um **quadradinho de pincel** com o nome da tecla (no padrão ABNT: Ç, ´, espaço, ↵…) sobe e some. O teclado dá uma tremidinha a cada toque.
- **Mouse:** quando você mexe no mouse, a pata vai para o mousezinho, que anda espelhado como se o gato estivesse movendo. Os botões acendem no clique, a rodinha gira e o mouse treme a cada clique.
- **Destro ou canhoto:** escolha de que lado fica o mouse; o rabo vai para o outro lado.
- **Corpo vivo:** os olhos (inteiros, não só a pupila) seguem o cursor pela tela toda, a cabeça desliza e inclina para o lado dele, o corpo pende para a pata que está trabalhando, afunda um pouquinho a cada tecla e respira o tempo todo. Ele pisca e mexe a ponta do rabo.
- **Sono:** perto do tempo de cochilar, os olhos ficam pesados. Depois de 30 s parado (dá para mudar), ele se espreguiça e dorme numa de **três poses**: bolinha, de lado esticado e pãozinho. Dormindo, às vezes muda de pose com um girinho; solta uns `z` e respira mais fundo. Digitar acorda com uma chacoalhada de cabeça.
- **Sonhando acordado:** depois de um bom tempo dormindo, ele senta, olha para cima e pensa num petisco cremoso de sachê (tipo churu).
- **Carinho:** segure o clique na cabeça dele — ele fecha os olhinhos, fica com a bochecha rosada, inclina a cabeça para a sua mão, ronrona e solta coraçõezinhos.
- **25 pelagens**, dos padrões mais comuns: mescladas (okaki — tricolor com queixo laranja, tricolor diluído, mushu — escaminha com olhos verdes, escaminha diluída, escaminha rajada), tigradas (rajado laranja, marrom e prateado, tiquetado/abissínio), bicolores (cinza e branco, kurosawa — preto e branco, van), pontas escuras (siamês, ponta azul, ponta de chama) e sólidas (audrey — branca de pelo longo, branco, creme, canela, chocolate, azul, lilás, fumaça, cinza-carvão, preto). Dá para misturar as cores de cada uma (pelo, patas, rabo, olhos, listras e cada mancha), salvar pelagens com nome e mudar as cores do papel, da tecla acesa e do nanquim.
- **Tamanho** mini / normal / grande e **opacidade**.
- **Travar** (`Ctrl+Alt+L`, no Mac `⌘⌥L`): os cliques atravessam o gato — bom para jogos.
- **Modo privacidade** (`Ctrl+Alt+P`, no Mac `⌘⌥P`): o quadradinho mostra só “esq.” / “dir.” e nenhuma tecla acende. Nesse modo o nome da tecla nem sai do processo principal.
- **Campos de senha (Windows):** quando o foco vai para um campo de senha, o gato cobre os olhos com as duas patas e as teclas não chegam à janela dele (nem o lado). A detecção usa a acessibilidade do Windows — a mesma marcação “é senha” que leitores de tela usam; o app nunca lê o conteúdo do campo. Liga/desliga em Ajustes. Campos que o programa não marca como senha (alguns jogos e terminais, como o `sudo`) não são reconhecidos.
- **Tela verde** para lives no OBS.
- Fora do desenho do gato, os cliques passam direto para a janela de trás (você não fica “batendo” num retângulo invisível).

## Como rodar

Você precisa do **Node.js** (versão LTS) instalado: <https://nodejs.org>

```bash
cd gatinho
npm install
npm start
```

O gato aparece no canto inferior direito da tela. Um ícone de gatinho aparece na bandeja (Windows) ou na barra de menus (Mac) — por ali ficam o menu e a opção **Sair**.

- **Arrastar:** clique e arraste pelo corpo ou pelo teclado.
- **Menu:** botão direito no gato (ou clique no ícone da bandeja).
- **Ajustes:** dois cliques no gato, ou *Ajustes…* no menu.

### Prévia no navegador

`npm run preview` gera `dist-preview/preview.html`, uma página que roda o mesmo gato no navegador (ele reage ao que você faz dentro da página), com botões para trocar pelagem, mão, pose e estado. Útil para mexer no desenho sem abrir o app.

## Gerar o instalador

```bash
npm run dist:win    # cria release/nekompanion Setup 1.2.0.exe (rode no Windows)
npm run dist:mac    # cria release/nekompanion-1.2.0-arm64.dmg (Apple Silicon) e -x64.dmg (Intel) — rode no Mac
npm run dist:portable  # cria release/nekompanion 1.2.0 portable.exe — roda sem instalar (Windows)
```

O instalador sai **sem assinatura digital**, então:

- **Windows:** o SmartScreen avisa “editor desconhecido” → *Mais informações* → *Executar assim mesmo*.
- **Mac:** na primeira vez, clique com o botão direito no app → *Abrir* → *Abrir*.

### Sem instalar nada: gerar no GitHub

O projeto já vem com uma receita para o GitHub gerar os instaladores na nuvem (`.github/workflows/build.yml`):

1. Crie um repositório no GitHub e envie a pasta `gatinho` para ele (pelo site dá para arrastar os arquivos em *Add file → Upload files*; inclua a pasta `.github`).
2. Abra a aba **Actions** → **Gerar instaladores** → **Run workflow**.
3. Em uns 5 minutos a execução termina. No fim da página dela, em **Artifacts**, baixe `nekompanion-windows-latest` (tem o `.exe`) ou `nekompanion-macos-latest` (tem o `.dmg`).

## Permissões no Mac

Para ver o teclado e o mouse de outros apps, o macOS pede duas permissões em **Ajustes do Sistema → Privacidade e Segurança**:

1. **Acessibilidade** → ative o nekompanion (ou o Terminal/Electron, se estiver rodando com `npm start`).
2. **Monitoramento de Entrada** → idem.

Depois de liberar, feche e abra o gato de novo.

## Usando no OBS

A janela é transparente, mas a *Captura de Janela* do OBS costuma mostrar o fundo preto. Duas saídas:

- **Tela verde:** ligue *Tela verde* no menu do gato, capture a janela “nekompanion” e adicione o filtro **Chroma Key** (verde) na fonte.
- **Windows:** use *Captura de Jogo* → modo *Capturar janela específica* → escolha o nekompanion → marque **Permitir transparência**.

## Privacidade

- As teclas chegam ao app, viram “qual pata, qual tecla acender” e são descartadas. **Nada do que você digita é gravado, registrado ou enviado.**
- A posição do mouse só serve para mexer os olhos e o mousezinho; não é guardada.
- O app não acessa a internet.
- As únicas coisas salvas são as configurações, num `config.json` na pasta de dados do app (`%APPDATA%\nekompanion` no Windows, `~/Library/Application Support/nekompanion` no Mac). Na primeira vez, as configurações da antiga pasta `Gatinho` são reaproveitadas.

## Mexendo no gato

| Quero mudar… | Onde |
| --- | --- |
| Pelagens prontas (cores, manchas, listras) | `COATS` em `renderer/sumi-cat.js` |
| Como o pelo é pintado (cor, granulado, listras, manchinhas) | `texURL` em `renderer/sumi-cat.js` — cada pelagem vira uma "folha" de pelo que corpo, patas, pés, rabo e poses usam juntos, por isso as cores sempre batem |
| Desenho do gato sentado (cabeça, orelhas, corpo, olhos) | constantes `HEAD_*`, `BODY_*`, `EYES` em `renderer/sumi-cat.js` (coordenadas de um SVG de 300×285) |
| Poses de dormir | `POSES` em `renderer/sumi-cat.js` — cada pose tem corpo, traços, patas, cabeça, rabo e onde saem os `z` |
| Teclado e mouse | `KB`, `ROWS` e `MOUSE_SPOT` em `renderer/sumi-cat.js` |
| Espessura do traço do gato | `STYLE.w` no topo de `renderer/sumi-cat.js` |
| Jeito do pincel (textura do nanquim e granulado) | `renderer/brush.js` |
| Tempos (cochilar, mudar de pose, sonhar, carinho) | objeto `T` no topo de `renderer/cat.js` |
| Janela, atalhos, menu, bandeja | `main.js` |
| Ícones | `build/icon.png` (app) e `assets/tray*.png` (bandeja) |

## Problemas

**“Não consegui ler o teclado”** — o módulo `uiohook-napi` não carregou.
- No Mac, confira as permissões acima.
- Em qualquer sistema, tente `npm install` de novo. Se ainda falhar, rode `npx electron-rebuild` (instala com `npm i -D @electron/rebuild`).
- O gato continua funcionando sem ele: só não vê o teclado nem os cliques (os olhos e o mousezinho continuam seguindo o cursor).

**Atalho não funciona** — outro programa já usa `Ctrl+Alt+L` ou `Ctrl+Alt+P`. Troque em `KEY_LOCK` / `KEY_PRIVACY` no `main.js`.

**O gato sumiu** — menu da bandeja → *Trazer de volta para o canto* (acontece se o segundo monitor foi desconectado).

**Atualizei da primeira versão e as cores voltaram ao padrão** — é esperado: o formato das pelagens mudou com o desenho novo.

**Linux** — não é suportado oficialmente: janelas transparentes e o “clique atravessa” variam muito entre ambientes gráficos.

## Estrutura

```
gatinho/
├── main.js               processo principal (janela, teclado global, atalhos, menu, bandeja)
├── preload.js            ponte segura entre o app e as páginas
├── src/keymap.js         tecla do sistema → tecla do tecladinho
├── src/store.js          salva/carrega as configurações
├── shared/presets.js     cores padrão e rótulos
├── renderer/
│   ├── brush.js          o "pincel": traços de nanquim, manchas, texturas
│   ├── sumi-cat.js       o gato: desenho, poses, olhos, patas, efeitos
│   └── cat.js            ciclo de sono, carinho, arrastar, ligação com o app
├── settings/             janela de ajustes
├── assets/, build/       ícones
└── tools/build-preview.js
```

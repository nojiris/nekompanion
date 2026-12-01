// Gera dist-preview/preview.html: o gato do app rodando no navegador, com um painel
// para testar pelagens, mão, poses e estados. Uso: node tools/build-preview.js
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const read = (p) => fs.readFileSync(path.join(root, p), 'utf8');

const out = `<!DOCTYPE html>
<html lang="pt-BR">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>nekompanion — prévia</title>
<style>
${read('renderer/cat.css')}
/* ---- só da prévia ---- */
html, body { overflow: auto; height: auto; }
body { background: #f3efe6; min-height: 100vh; color: #2b2725; font: 14px/1.5 system-ui, -apple-system, "Segoe UI", sans-serif; }
body.green { background: #00ff00; }
.wrap { max-width: 1100px; margin: 0 auto; padding: 22px 18px 44px; }
h1 { font: 600 22px "Hiragino Mincho ProN", "Yu Mincho", Georgia, serif; margin: 0; }
.stamp { display: inline-block; color: #d6452b; border: 1.5px solid #d6452b; border-radius: 3px; padding: 0 5px; font: 600 12px Georgia, serif; margin-left: 6px; transform: rotate(-3deg); vertical-align: 3px; }
.sub { margin: 4px 0 16px; color: #6b625c; font-size: 13.5px; }
.main { display: grid; grid-template-columns: minmax(300px, 1.25fr) minmax(280px, 1fr); gap: 16px; align-items: start; }
@media (max-width: 780px) { .main { grid-template-columns: 1fr; } }
.stage { background: #fbf8f1; border: 1px solid #e6dfd2; border-radius: 6px; padding: 6px; }
.stage #cat { width: 100%; height: auto; aspect-ratio: 310 / 290; }
.panel { background: #fbf8f1; border: 1px solid #e6dfd2; border-radius: 6px; padding: 12px 14px; margin-bottom: 10px; }
.panel h2 { font-size: 12px; text-transform: uppercase; letter-spacing: .07em; color: #7a716a; margin: 0 0 8px; }
.bar { display: flex; flex-wrap: wrap; gap: 6px; }
.bar button { border: 1px solid #d8cfc0; background: #fffdf8; border-radius: 999px; padding: 4px 11px; font: inherit; font-size: 13px; cursor: pointer; color: #2b2725; }
.bar button.on { background: #2b2725; color: #fbf8f1; border-color: #2b2725; }
.bar label { display: inline-flex; gap: 5px; align-items: center; font-size: 13px; margin-right: 8px; }
.hint { font-size: 12.5px; color: #7a716a; margin: 8px 0 0; }
#state { font-size: 12.5px; color: #7a716a; margin-top: 8px; }
</style>
</head>
<body>
<div id="toast"></div>
<div class="wrap">
  <h1>nekompanion <span class="stamp">prévia</span></h1>
  <p class="sub">Digite, mexa o mouse, clique, role a rodinha ou segure o clique na cabeça dele. No app ele lê o teclado e o mouse do computador inteiro, por cima de qualquer janela.</p>
  <div class="main">
    <div class="stage"><svg id="cat" xmlns="http://www.w3.org/2000/svg"></svg></div>
    <div>
      <div class="panel"><h2>Pelagem</h2><div class="bar" id="coats"></div></div>
      <div class="panel"><h2>Mão do mouse</h2><div class="bar" id="hand"><button data-h="destro" class="on">Direita (destro)</button><button data-h="canhoto">Esquerda (canhoto)</button></div></div>
      <div class="panel">
        <h2>Estados</h2>
        <div class="bar" id="states">
          <button data-s="awake">⏰ Acordar</button>
          <button data-s="drowsy">🥱 Sonolento</button>
          <button data-s="daydream">💭 Sonhar acordado</button>
          <button data-s="turn">🔄 Virar de pose</button>
        </div>
        <h2 style="margin-top:12px">Dormir</h2>
        <div class="bar" id="poses"></div>
        <div id="state"></div>
        <p class="hint">Sozinho: 30 s parado ele cochila numa pose aleatória; dormindo, às vezes muda de pose; depois de um tempo senta e sonha acordado. Digitar acorda com uma chacoalhada.</p>
      </div>
      <div class="panel">
        <h2>Opções</h2>
        <div class="bar">
          <label><input type="checkbox" id="priv"> Modo privacidade</label>
          <label><input type="checkbox" id="green"> Tela verde</label>
        </div>
      </div>
    </div>
  </div>
</div>
<script>${read('renderer/brush.js')}</script>
<script>${read('renderer/sumi-cat.js')}</script>
<script>${read('renderer/cat.js')}</script>
<script>
(() => {
  const G = window.__gato, S = window.SumiCat;
  // botões não ficam com o foco (senão o espaço "clica" neles em vez de ir para o gato)
  document.addEventListener('click', (e) => { if (e.target.closest('button')) e.target.closest('button').blur(); });
  const coats = document.getElementById('coats');
  Object.entries(S.COATS).forEach(([k, c], i) => {
    const b = document.createElement('button'); b.textContent = c.label; if (!i) b.classList.add('on');
    b.onclick = () => { G.applyConfig({ coat: { base: k } }); coats.querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b)); };
    coats.appendChild(b);
  });
  document.querySelectorAll('#hand button').forEach(b => b.onclick = () => {
    G.applyConfig({ hand: b.dataset.h });
    document.querySelectorAll('#hand button').forEach(x => x.classList.toggle('on', x === b));
  });
  document.querySelectorAll('#states button').forEach(b => b.onclick = () => G.setState(b.dataset.s));
  const poses = document.getElementById('poses');
  S.POSE_NAMES.forEach(n => {
    const b = document.createElement('button'); b.textContent = S.POSES[n].label;
    b.onclick = () => G.setState('sleep', n); poses.appendChild(b);
  });
  document.getElementById('priv').onchange = (e) => { G.applyConfig({ privacy: e.target.checked }); G.toast(e.target.checked ? '🙈 Modo privacidade ligado' : '👀 Modo privacidade desligado'); };
  document.getElementById('green').onchange = (e) => G.applyConfig({ greenScreen: e.target.checked });
  const NAMES = { awake: 'acordado', drowsy: 'sonolento', sleep: 'dormindo', daydream: 'sonhando acordado' };
  setInterval(() => {
    const m = G.cat.mode, p = G.cat.pose;
    document.getElementById('state').textContent = 'Agora: ' + NAMES[m] + (m === 'sleep' && S.POSES[p] ? ' — ' + S.POSES[p].label.toLowerCase() : '');
  }, 300);
})();
</script>
</body>
</html>
`;

fs.mkdirSync(path.join(root, 'dist-preview'), { recursive: true });
fs.writeFileSync(path.join(root, 'dist-preview', 'preview.html'), out);
console.log('ok → dist-preview/preview.html');

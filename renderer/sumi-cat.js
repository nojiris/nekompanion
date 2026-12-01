// Gato em traço de pincel, sentado de frente atrás de um teclado no chão.
// createSumiCat(svg, opts) devolve um objeto que recebe entradas
// (teclas, cursor, mouse) e se desenha quadro a quadro.
//
// Estados: acordado · sonolento · dormindo (5 poses) · sonhando acordado · carinho.
(function (root) {
  'use strict';
  const NS = 'http://www.w3.org/2000/svg';
  const B = root.Brush;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  // mistura duas cores #rrggbb (t = 0 → a, t = 1 → b)
  const mix = (a, b, t) => {
    const p = (h) => { h = String(h).replace('#', ''); if (h.length === 3) h = [...h].map((c) => c + c).join(''); return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16) || 0); };
    const A = p(a), B2 = p(b);
    return '#' + A.map((v, i) => Math.round(lerp(v, B2[i], t)).toString(16).padStart(2, '0')).join('');
  };
  // Íris escura demais esconde a pupila preta: sobe a luminosidade (mantendo o matiz) até um
  // mínimo e reforça um pouco a saturação, para não ficar acinzentada. Vale para cores
  // escolhidas nos ajustes também.
  // Azuis e verdes também ficam um pouco mais claros e suaves (menos saturados).
  const irisColor = (hex) => {
    const h0 = String(hex).replace('#', '');
    const [r, g, b] = [0, 2, 4].map((i) => (parseInt(h0.slice(i, i + 2), 16) || 0) / 255);
    const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, d = mx - mn;
    let h = 0;
    const s = d === 0 ? 0 : d / (1 - Math.abs(2 * l - 1));
    if (d) h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
    h = (h * 60 + 360) % 360;
    const coolHue = h >= 70 && h <= 260; // verdes e azuis
    if (l >= 0.42 && !coolHue) return hex;
    let L, S;
    if (l < 0.42) { L = 0.56; S = Math.min(1, s * 1.35 + 0.06); } else { L = l; S = s; }
    if (coolHue) { L = Math.min(0.72, L + 0.1); S = S * 0.8; } // suaviza (clareia) azuis e verdes
    const C = (1 - Math.abs(2 * L - 1)) * S, X = C * (1 - Math.abs(((h / 60) % 2) - 1)), m = L - C / 2;
    const [r1, g1, b1] = h < 60 ? [C, X, 0] : h < 120 ? [X, C, 0] : h < 180 ? [0, C, X] : h < 240 ? [0, X, C] : h < 300 ? [X, 0, C] : [C, 0, X];
    return '#' + [r1, g1, b1].map((v) => Math.round((v + m) * 255).toString(16).padStart(2, '0')).join('');
  };
  const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const backOut = (x) => { const c = 1.9; return 1 + (c + 1) * Math.pow(x - 1, 3) + c * Math.pow(x - 1, 2); };
  const f = (p) => p[0].toFixed(1) + ',' + p[1].toFixed(1);
  let uid = 0;

  const STYLE = { ink: '#1c1a19', w: 3.8, fillOffset: [2, 1.5], paper: '#fbf8f1', lit: '#d6452b' };

  // ---------------- pelagens ----------------
  // patches: [onde, cor, cx, cy, rx, ry, rotação, suave]
  const SLATE = '#33434b', AMBER = '#c99a34', GREEN = '#7fa65a', BLUE = '#4d7fae';
  // hatch: risquinhos de marcador (fine: pelo "tiquetado", bem miudinho)
  // mottle: manchinhas mescladas, como casco de tartaruga (escaminha)
  const COATS = {
    // --- com manchas e mesclas ---
    tricolor: {
      label: 'okaki', fur: '#fbf7ef', legs: '#fbf7ef', feet: '#fbf7ef', tail: '#2f2a28', tailTip: null, eye: SLATE,
      // calico: manchas grandes e bem definidas de laranja e preto sobre o branco
      patches: [['head', '#c98a4f', 114, 52, 34, 28, -15], ['head', '#3b3533', 190, 44, 24, 24, 10],
        ['head', '#c98a4f', 150, 116, 22, 15, 0], // queixo laranja
        ['body', '#3b3533', 106, 182, 27, 32, 0], ['body', '#c98a4f', 194, 154, 20, 28, 0], ['body', '#c98a4f', 128, 214, 16, 10, 0]],
    },
    tricolorDiluido: {
      label: 'tricolor diluído', fur: '#fbf8f2', legs: '#fbf8f2', feet: '#fbf8f2', tail: '#9a9fab', tailTip: '#e2c497', eye: SLATE,
      patches: [['head', '#e2c497', 112, 52, 26, 20, -15], ['head', '#9a9fab', 192, 42, 17, 18, 10],
        ['body', '#9a9fab', 102, 186, 19, 24, 0], ['body', '#e2c497', 198, 150, 13, 20, 0]],
    },
    escaminha: {
      label: 'mushu', fur: '#2f2522', legs: '#2f2522', feet: '#2f2522', tail: '#2f2522', tailTip: '#b8692f', eye: GREEN, dark: true, whiskers: ['#f3ede2', '#241c1e', '#f3ede2'],
      // tortie: cara dividida (metade laranja), mosqueado fino de laranja/ruivo/creme sobre o preto
      // e algumas manchas maiores no corpo
      patches: [['head', '#bf7136', 118, 84, 22, 34, -6, 1], ['head', '#d99252', 182, 40, 16, 12, 15],
        ['body', '#b8692f', 190, 158, 15, 24, 12, 1], ['body', '#c97d3e', 112, 194, 14, 16, -10, 1]],
      mottle: { c: ['#b8692f', '#d68d4a', '#8a4b26', '#e6b27a', '#a35a2a'], head: 16, body: 28, size: 0.7 },
    },
    escaminhaDiluida: {
      label: 'escaminha diluída', fur: '#8d93a1', legs: '#8d93a1', feet: '#8d93a1', tail: '#8d93a1', tailTip: '#e3c597', eye: AMBER, whiskers: ['#f3ede2', '#3a3438', '#f3ede2'],
      patches: [['head', '#e3c597', 176, 90, 20, 32, 8, 1]],
      mottle: { c: ['#e3c597', '#d4b07e', '#f0d8b4'], head: 8, body: 15 },
    },
    torbie: {
      label: 'escaminha rajada', fur: '#6b5444', legs: '#6b5444', feet: '#6b5444', tail: '#6b5444', tailTip: '#c9803e', eye: AMBER, rings: '#2a201b',
      patches: [['head', '#efe2cc', 150, 113, 17, 11, 0]],
      mottle: { c: ['#c9803e', '#de9c58'], head: 6, body: 12 },
      hatch: { c: '#2a201b', head: true, body: true, op: 0.6 },
    },
    // --- tigrados (rajados) ---
    rajado: {
      label: 'rajado laranja', fur: '#e8b97f', legs: '#e8b97f', feet: '#e8b97f', tail: '#e8b97f', tailTip: '#b4743c', eye: SLATE, rings: '#b4743c',
      patches: [['head', '#f8ecd8', 150, 112, 19, 12, 0], ['body', '#f8ecd8', 150, 156, 16, 22, 0, 1]],
      hatch: { c: '#c0814a', head: true, body: true, op: 0.75 },
    },
    malhado: {
      label: 'rajado marrom', fur: '#b3aa9c', legs: '#b3aa9c', feet: '#b3aa9c', tail: '#b3aa9c', tailTip: '#3d3631', eye: SLATE, rings: '#3d3631',
      patches: [['head', '#f3efe7', 150, 112, 19, 12, 0], ['body', '#f3efe7', 150, 156, 16, 22, 0, 1]],
      hatch: { c: '#3d3631', head: true, body: true, op: 0.8 },
    },
    prateado: {
      label: 'rajado prateado', fur: '#dcdde1', legs: '#dcdde1', feet: '#dcdde1', tail: '#dcdde1', tailTip: '#2c2c31', eye: GREEN, rings: '#2c2c31',
      patches: [['head', '#f6f6f8', 150, 112, 19, 12, 0], ['body', '#f6f6f8', 150, 156, 16, 22, 0, 1]],
      hatch: { c: '#2c2c31', head: true, body: true, op: 0.85 },
    },
    abissinio: {
      label: 'tiquetado (abissínio)', fur: '#bb8452', legs: '#bb8452', feet: '#bb8452', tail: '#bb8452', tailTip: '#5a3a22', eye: AMBER,
      patches: [['head', '#ecd3b0', 150, 113, 17, 11, 0], ['body', '#d9b48a', 150, 156, 15, 20, 0, 1]],
      hatch: { c: '#6a4428', head: true, body: true, op: 0.45, fine: true },
    },
    // --- bicolores ---
    cinza: {
      label: 'cinza e branco', fur: '#fbf8f2', legs: '#fbf8f2', feet: '#fbf8f2', tail: '#a2a4aa', tailTip: '#6f7279', eye: SLATE,
      patches: [['head', '#a7a9af', 150, 46, 62, 24, 0], ['body', '#a7a9af', 102, 176, 18, 28, 0], ['body', '#a7a9af', 198, 172, 17, 26, 0]],
      hatch: { c: '#6f7279', head: true, body: false, op: 0.7 },
    },
    smoking: {
      label: 'kurosawa', fur: '#2f2e33', socks: true, legs: '#fbf7ef', feet: '#fbf7ef', tail: '#2a292c', tailTip: '#fbf7ef', eye: '#93b866', dark: true,
      patches: [['head', '#fbf7ef', 150, 116, 22, 15, 0], ['body', '#fbf7ef', 150, 152, 18, 28, 0]],
    },
    van: {
      label: 'van', fur: '#fcf9f3', legs: '#fcf9f3', feet: '#fcf9f3', tail: '#d98a4a', tailTip: '#b4682f', eye: AMBER, rings: '#b4682f',
      patches: [['head', '#d98a4a', 112, 44, 24, 17, -12], ['head', '#d98a4a', 188, 44, 24, 17, 12]],
    },
    // --- pontas escuras (colorpoint) ---
    siames: {
      label: 'siamês', fur: '#efe5d3', legs: '#4a3a32', feet: '#4a3a32', tail: '#3e302a', tailTip: null, eye: BLUE,
      patches: [['head', '#4a3a32', 150, 104, 27, 20, 0, 1], ['head', '#4a3a32', 102, 34, 15, 18, -12], ['head', '#4a3a32', 198, 34, 15, 18, 12],
        ['body', '#ddcdb2', 104, 186, 18, 24, 0, 1], ['body', '#ddcdb2', 196, 186, 18, 24, 0, 1]],
    },
    pontoAzul: {
      label: 'ponta azul', fur: '#f1f0ee', legs: '#7d8696', feet: '#7d8696', tail: '#737c8c', tailTip: null, eye: BLUE,
      patches: [['head', '#7d8696', 150, 104, 27, 20, 0, 1], ['head', '#7d8696', 102, 34, 15, 18, -12], ['head', '#7d8696', 198, 34, 15, 18, 12],
        ['body', '#dfe0e3', 104, 186, 18, 24, 0, 1], ['body', '#dfe0e3', 196, 186, 18, 24, 0, 1]],
    },
    pontoChama: {
      label: 'ponta de chama', fur: '#f8f0e2', legs: '#d9874a', feet: '#d9874a', tail: '#d07c40', tailTip: null, eye: BLUE, rings: '#b4682f',
      patches: [['head', '#d9874a', 150, 104, 26, 19, 0, 1], ['head', '#d9874a', 102, 34, 15, 18, -12], ['head', '#d9874a', 198, 34, 15, 18, 12],
        ['body', '#f1dcc0', 104, 186, 18, 24, 0, 1], ['body', '#f1dcc0', 196, 186, 18, 24, 0, 1]],
    },
    // --- sólidos ---
    branquinho: {
      label: 'audrey', fluffHead: 1, fluffBody: 1, // pelo longo: tufos no topo, bochechas, corpo e cauda
      fur: '#fdfbf7', legs: '#fdfbf7', feet: '#fdfbf7', tail: '#fdfbf7', tailTip: null, eye: SLATE, patches: [],
      hatch: { c: '#ddd1bd', head: false, body: true, op: 0.6 },
    },
    // a audrey antes de ficar fluffy
    branco: {
      label: 'branco', fur: '#fdfbf7', legs: '#fdfbf7', feet: '#fdfbf7', tail: '#fdfbf7', tailTip: null, eye: SLATE, patches: [],
      hatch: { c: '#ddd1bd', head: false, body: true, op: 0.6 },
    },
    creme: {
      label: 'creme', fur: '#f1d8ad', legs: '#f1d8ad', feet: '#f1d8ad', tail: '#f1d8ad', tailTip: null, eye: AMBER, patches: [],
      hatch: { c: '#dcb47c', head: true, body: true, op: 0.45 },
    },
    canela: {
      label: 'canela', fur: '#a86c45', legs: '#a86c45', feet: '#a86c45', tail: '#a86c45', tailTip: null, eye: AMBER, patches: [],
    },
    chocolate: {
      label: 'chocolate', fur: '#5e3b2c', legs: '#5e3b2c', feet: '#5e3b2c', tail: '#5e3b2c', tailTip: null, eye: AMBER, dark: true, patches: [],
    },
    azul: {
      label: 'azul (cinza)', fur: '#8a95a5', legs: '#8a95a5', feet: '#8a95a5', tail: '#8a95a5', tailTip: null, eye: '#c9a43c', patches: [],
    },
    lilas: {
      label: 'lilás', fur: '#c8b8bd', legs: '#c8b8bd', feet: '#c8b8bd', tail: '#c8b8bd', tailTip: null, eye: GREEN, patches: [],
    },
    fumaca: {
      label: 'fumaça', fur: '#3e3d44', legs: '#3e3d44', feet: '#3e3d44', tail: '#3e3d44', tailTip: null, eye: AMBER, dark: true,
      patches: [['head', '#8e8d96', 150, 114, 20, 13, 0, 1], ['body', '#85848e', 150, 156, 17, 24, 0, 1]],
    },
    pretinho: {
      label: 'cinza-carvão', fur: '#45454b', legs: '#45454b', feet: '#45454b', tail: '#45454b', tailTip: null, eye: '#d9b44a', dark: true, patches: [],
    },
    preto: {
      label: 'preto', fur: '#1c1b1f', legs: '#1c1b1f', feet: '#1c1b1f', tail: '#1c1b1f', tailTip: null, eye: '#cdb43a', dark: true, outlineW: 1, patches: [], // no preto o contorno grosso pesava demais
    },
  };

  // Pelagem pronta + ajustes do usuário: { base, over: {fur, legs, ...}, spots: {corOriginal: corNova} }
  function resolveCoat(spec) {
    if (typeof spec === 'string') spec = { base: spec };
    spec = spec || {};
    const base = COATS[spec.base] || COATS.tricolor;
    const c = JSON.parse(JSON.stringify(base));
    const over = spec.over || {};
    for (const k of ['fur', 'legs', 'feet', 'tail', 'tailTip', 'eye']) if (over[k]) c[k] = over[k];
    if (over.hatch && c.hatch) c.hatch.c = over.hatch;
    if (over.rings && c.rings) c.rings = over.rings;
    const map = spec.spots || {};
    c.patches = c.patches.map((p) => (map[p[1]] ? [p[0], map[p[1]], ...p.slice(2)] : p));
    if (c.mottle) c.mottle.c = c.mottle.c.map((x) => map[x] || x);
    if (over.fur && !over.legs && base.legs === base.fur) c.legs = over.fur;
    if (over.fur && !over.feet && base.feet === base.fur) c.feet = over.fur;
    if (over.fur && !over.tail && base.tail === base.fur) c.tail = over.fur;
    if (over.dark !== undefined) c.dark = over.dark;
    else if (over.fur) {
      const n = parseInt(over.fur.slice(1), 16);
      c.dark = ((n >> 16) * 0.299 + ((n >> 8) & 255) * 0.587 + (n & 255) * 0.114) < 110;
    }
    return c;
  }
  // Cores de mancha distintas de uma pelagem (para a janela de ajustes).
  const spotColors = (name) => {
    const c = COATS[name] || COATS.tricolor;
    return [...new Set([...c.patches.map((p) => p[1]), ...((c.mottle && c.mottle.c) || [])])];
  };

  // ---------------- geometria (viewBox -5 0 310 290: o gato fica em 0–300, com uma margem para o teclado e o mouse) ----------------
  const VIEW = [-5, 0, 310, 290]; // x, y, largura, altura (a janela do app tem essa proporção)
  const HEAD_PIVOT = [150, 132];
  const HEAD_FILL = 'M98,62 C94,48 94,34 100,26 C104,22 110,24 116,30 L124,37 C134,35 166,35 176,37 L184,30 C190,24 196,22 200,26 C206,34 206,48 202,62 C210,78 210,104 200,118 C188,130 170,134 150,134 C130,134 112,130 100,118 C90,104 90,78 98,62 Z';
  const HEAD_INK = [
    ['M99,61 C94,47 94,34 100,26 C104,22 110,24 118,31', { w: 1, start: 0.6, tout: 0.3 }],
    ['M126,36.5 C138,34.6 162,34.6 174,36.5', { w: 0.8, start: 0.5 }],
    ['M201,61 C206,47 206,34 200,26 C196,22 190,24 182,31', { w: 1, start: 0.6, tout: 0.3 }],
    ['M97,68 C89,84 90,104 100,118 C108,126 118,131 133,133', { w: 1.05, start: 0.5 }],
    ['M140,134.2 Q150,135 160,134.2', { w: 0.6, start: 0.6 }],
    ['M167,133 C182,131 192,126 200,118 C210,104 211,84 203,68', { w: 1.05, start: 0.5 }],
  ];
  const EAR_INNER = [['M102,52 C100,42 101,34 104,31 C108,31 112,34 118,39', 1], ['M198,52 C200,42 199,34 196,31 C192,31 188,34 182,39', 2]];
  const EAR_PINK = ['M103,50 C101,42 102,35 105,32 C109,32 113,36 119,41 Z', 'M197,50 C199,42 198,35 195,32 C191,32 187,36 181,41 Z'];
  const BODY_FILL = 'M114,124 C102,138 97,156 97,172 C88,184 86,200 94,210 L206,210 C214,200 212,184 203,172 C203,156 198,138 186,124 Z';
  const BODY_INK = [
    ['M108,210.5 Q150,214 192,210.5', { w: 0.55, start: 0.5 }],
    ['M107,136 C100,148 97,160 97,170', { w: 0.9, start: 0.4 }],
    ['M96,175 C87,186 87,201 96,209', { w: 1.05 }],
    ['M193,136 C200,148 203,160 203,170', { w: 0.9, start: 0.4 }],
    ['M204,175 C213,186 213,201 204,209', { w: 1.05 }],
  ];
  const BIB = ['M142,139 Q144,143 147,144', 'M148,140 Q150,144.5 152,140', 'M153,144 Q156,143 158,139'];
  const FEET = { L: [92, 216], R: [208, 216] };
  // olhos grandes e mais largos que altos, levemente inclinados (canto de fora mais alto).
  // Proporções em relação à largura da cabeça (~118): olho ≈ 0,29, entre centros ≈ 0,42,
  // centro ≈ 0,3 abaixo do topo; pupila ≈ 0,24 × 0,72 do olho (alta e oval, ~2:1).
  const EYES = [[125, 79, 8], [175, 79, -8]];
  const EYE = { rx: 22.1, ry: 17.3, rim: 2.3, prx: 6.34, pry: 12.95, lid: 18.2 };
  // bigodes (lado esquerdo; o direito é espelhado): [ponta de dentro, ponta de fora], em leque
  const WHISKERS = [
    [[121, 104], [59, 96]],
    [[120, 109], [58, 112]],
    [[121, 114], [63, 130]],
  ];
  const HEAD_ROWS = [[44, 128, 172, 5], [51, 124, 176, 5], [58, 132, 168, 4], [80, 94, 108, 2], [88, 94, 106, 2], [80, 192, 206, 2], [88, 194, 206, 2]];

  // teclado no chão (trapézio)
  // proporções da referência: largura ≈ 2,3× a cabeça e profundidade ≈ 0,4×
  // Proporções da referência, pelo CORPO sentado (~126 de largura): teclado ≈ 1,9× o corpo de
  // largura e ≈ 0,4× de profundidade; fica deslocado para o lado oposto ao mouse (≈ 0,15× o corpo)
  // e o mouse (≈ 0,29× o corpo) encosta na lateral dele, no terço de trás.
  const KB = { farY: 228, nearY: 272, farHalf: 88, nearHalf: 106, shift: 24 };
  const kbCenter = (hand) => 150 + (hand === 'canhoto' ? -KB.shift : KB.shift);
  const ROWS = [
    [['Backquote', 1], ['Digit1', 1], ['Digit2', 1], ['Digit3', 1], ['Digit4', 1], ['Digit5', 1], ['Digit6', 1], ['Digit7', 1], ['Digit8', 1], ['Digit9', 1], ['Digit0', 1], ['Backspace', 1.5]],
    [['Tab', 1.5], ['KeyQ', 1], ['KeyW', 1], ['KeyE', 1], ['KeyR', 1], ['KeyT', 1], ['KeyY', 1], ['KeyU', 1], ['KeyI', 1], ['KeyO', 1], ['KeyP', 1], ['BracketLeft', 1]],
    [['CapsLock', 1.25], ['KeyA', 1], ['KeyS', 1], ['KeyD', 1], ['KeyF', 1], ['KeyG', 1], ['KeyH', 1], ['KeyJ', 1], ['KeyK', 1], ['KeyL', 1], ['Semicolon', 1], ['Enter', 1.25]],
    [['ShiftLeft', 1.5], ['KeyZ', 1], ['KeyX', 1], ['KeyC', 1], ['KeyV', 1], ['KeyB', 1], ['KeyN', 1], ['KeyM', 1], ['Comma', 1], ['Period', 1], ['Slash', 1], ['ShiftRight', 1]],
    [['ControlLeft', 1.5], ['AltLeft', 1.5], ['Space', 6.5], ['AltRight', 1.5], ['ControlRight', 1.5]],
  ];
  // Mouse do lado da mão que o gato usa (ele está de frente: a direita dele é a nossa esquerda).
  // mouse encostado no lado de fora do teclado (≈ 0,33× a cabeça de diâmetro)
  const MOUSE_SPOT = { destro: [39, 237], canhoto: [261, 237] };
  const MOUSE_SCALE = 1.45;
  const SHOULDER = { L: [121, 154], R: [179, 154] };
  // sem nada acontecendo, as patas da frente ficam no chão, na frente do corpo
  const REST = { L: [133, 215], R: [167, 215] };
  const MOUSE_HOLD = 1100; // ms que a pata fica no mouse depois do último movimento

  // ---------------- poses de dormir (desenhadas com o rabo à direita; espelham no canhoto) ----------------
  // ink: [linha central, espessura relativa, começo]
  // legs: [ombroX, ombroY, pataX, pataY, largura em cima, largura na pata, almofadinhas?]
  const POSES = {
    bolinha: {
      label: 'Bolinha',
      body: 'M96,206 C90,184 110,164 150,162 C192,160 222,176 224,198 C226,216 206,226 170,227 L120,227 C104,226 98,218 96,206 Z',
      ink: [['M104,182 C118,166 160,158 196,166', 1, 0.5], ['M204,170 C222,180 228,200 214,218', 1, 0.6], ['M206,222 C186,229 140,230 112,225', 0.7, 0.5], ['M190,178 C178,192 182,210 196,220', 0.55, 0.4]],
      spots: [[184, 182, 22, 15, 10], [206, 204, 12, 12, 0]], belly: null, hatch: [108, 218, 170, 222],
      head: [114, 168, 1, -16], legs: [], paws: [[152, 214]],
      tail: 'M220,206 C228,226 200,233 160,233 C134,233 112,229 104,219', tailFront: true, z: [60, 112],
    },
    lado: {
      label: 'De lado, esticado',
      body: 'M100,206 C104,186 136,176 176,176 C214,176 244,186 246,204 C248,218 234,226 206,226 L130,226 C110,226 98,218 100,206 Z',
      ink: [['M110,189 C132,176 196,172 236,186', 1, 0.5], ['M242,192 C252,204 248,220 232,225', 1, 0.6], ['M134,226 C160,229 196,229 222,226', 0.6, 0.5], ['M222,190 C210,202 212,216 224,224', 0.55, 0.4]],
      spots: [[182, 186, 26, 11, 0], [220, 196, 14, 12, 0]], belly: [172, 220, 38, 6], hatch: [112, 244, 180, 222],
      head: [94, 168, 1, -70],
      legs: [[226, 212, 258, 226, 11, 7.5], [128, 214, 108, 240, 10.5, 7.8], [142, 217, 132, 246, 10.5, 7.8]], paws: [],
      tail: 'M244,198 C262,190 274,174 268,160 C264,150 254,150 252,158', tailFront: false, z: [44, 108],
    },
    pao: {
      label: 'Pãozinho',
      body: 'M90,210 C88,184 112,168 150,168 C188,168 212,184 210,210 C210,222 196,228 150,228 C104,228 90,222 90,210 Z',
      ink: [['M92,206 C92,186 112,172 136,169', 1, 0.5], ['M164,169 C188,172 208,186 208,206', 1, 0.5], ['M100,224 Q150,231 200,224', 0.6, 0.5]],
      spots: [[110, 198, 16, 14, 0], [190, 198, 16, 14, 0]], belly: [150, 208, 22, 14], hatch: [96, 204, 176, 222],
      head: [150, 151, 1, 0], legs: [], paws: [[132, 226], [168, 226]],
      tail: 'M206,214 C222,222 214,233 196,233 C182,233 170,232 160,231', tailFront: true, z: [222, 82],
    },
  };
  const POSE_NAMES = Object.keys(POSES);

  function createSumiCat(svg, opts = {}) {
    const id = 'sc' + ++uid;
    const st = { ...STYLE, ...(opts.gear || {}) };
    let coat = resolveCoat(opts.coat || 'tricolor');
    let hand = opts.hand === 'canhoto' ? 'canhoto' : 'destro';
    let MB = MOUSE_SPOT[hand];
    let kbCx = kbCenter(hand); // centro do teclado (muda com a mão do mouse)
    const kbPt = (u, v) => [lerp(lerp(kbCx - KB.farHalf, kbCx + KB.farHalf, u), lerp(kbCx - KB.nearHalf, kbCx + KB.nearHalf, u), v), lerp(KB.farY, KB.nearY, v)];
    let mouseLeg = hand === 'destro' ? 'L' : 'R';   // perna (na tela) que usa o mouse
    const LEG_OF = { L: 'R', R: 'L' };               // mão do gato → perna na tela
    svg.setAttribute('viewBox', VIEW.join(' '));
    svg.innerHTML = '';
    B.defs(svg, id);
    const defs = svg.querySelector('defs');
    const mk = (tag, attrs, parent) => {
      const n = document.createElementNS(NS, tag);
      for (const k in attrs) n.setAttribute(k, attrs[k]);
      (parent || svg).appendChild(n);
      return n;
    };
    const ink = (d, o, parent, color) => mk('path', { d: B.stroke(d, o), fill: color || st.ink, filter: `url(#${id}-ink)` }, parent);
    const wash = `url(#${id}-wash)`;
    const off = () => `translate(${st.fillOffset})`;
    const faceInk = () => (coat.dark ? '#efe7d6' : st.ink);
    // espessura do contorno do gato (cabeça, corpo, patas, pés, poses). Teclado, mouse e cauda
    // têm traço próprio. Padrão 1,5× o pincel; a pelagem pode trocar com `outlineW` (ex.: preto = 1).
    const lineW = () => st.w * (coat.outlineW ?? 1.5);
    // Tufos de pelo ao longo de um trecho de contorno: o preenchimento cobre a linha lisa e um
    // zigue-zague de pincel desenha as pontas. o = { n, len, inset, center, fill, w, seed, from, to }
    const fluffEdge = (d, o, parent) => {
      const pts = B.points(d, 1), N = pts.length;
      if (N < 6) return;
      const idx = (u) => Math.round(clamp(u, 0, 1) * (N - 1));
      const nrm = (u) => {
        const i = idx(u), a = pts[Math.max(0, i - 2)], b = pts[Math.min(N - 1, i + 2)];
        let tx = b[0] - a[0], ty = b[1] - a[1]; const l = Math.hypot(tx, ty) || 1; tx /= l; ty /= l;
        let nx = -ty, ny = tx; const p = pts[i];
        if ((p[0] - o.center[0]) * nx + (p[1] - o.center[1]) * ny < 0) { nx = -nx; ny = -ny; }
        return [nx, ny, tx, ty];
      };
      const P = (u, k = 0) => { const p = pts[idx(u)], [nx, ny] = nrm(u); return [p[0] + nx * k, p[1] + ny * k]; };
      const from = o.from ?? 0.05, to = o.to ?? 0.95, n = o.n, du = (to - from) / n;
      const F = (p) => p[0].toFixed(1) + ',' + p[1].toFixed(1);
      let zig = 'M' + F(P(from));
      for (let k = 0; k < n; k++) {
        const u0 = from + du * k, um = u0 + du * 0.5;
        const len = o.len * (0.75 + 0.5 * B.noise(o.seed, k * 1.3));
        const [nx, ny, tx, ty] = nrm(um), pm = pts[idx(um)];
        const sweep = (o.sweep ?? 0.35) * len;
        const tip = [pm[0] + nx * len + tx * sweep, pm[1] + ny * len + ty * sweep];
        zig += 'Q' + F(P(u0 + du * 0.2, len * 0.6)) + ' ' + F(tip) + 'Q' + F(P(u0 + du * 0.8, len * 0.2)) + ' ' + F(P(u0 + du));
      }
      let back = '';
      for (let k = 12; k >= 0; k--) back += 'L' + F(P(from + (to - from) * (k / 12), -o.inset));
      if (o.fill) mk('path', { d: zig + back + 'Z', fill: o.fill, transform: off(), filter: rough }, parent);
      ink(zig, { w: o.w, start: 0.7, end: 0.45, tout: 0.08, wob: 0.18, seed: o.seed }, parent, o.color);
    };

    mk('path', { d: BODY_FILL }, mk('clipPath', { id: id + '-cb' }, defs));
    mk('path', { d: HEAD_FILL }, mk('clipPath', { id: id + '-ch' }, defs));
    for (const [name, p] of Object.entries(POSES)) mk('path', { d: p.body }, mk('clipPath', { id: `${id}-p${name}` }, defs));

    // ---------- camadas ----------
    const rootG = mk('g', { class: 'hit' });
    const shadowG = mk('g', { 'pointer-events': 'none' }, rootG);
    mk('ellipse', { cx: 150, cy: 218, rx: 76, ry: 8, fill: '#000', opacity: 0.12, filter: `url(#${id}-soft)` }, shadowG);
    const kbShadow = mk('ellipse', { cx: kbCx, cy: 266, rx: 122, ry: 11, fill: '#000', opacity: 0.09, filter: `url(#${id}-soft)` }, shadowG);
    const W = {}; // "embrulhos" que aparecem/somem nas trocas de pose
    const wrap = (name) => (W[name] = mk('g', {}, rootG));
    const tailG = mk('g', {}, wrap('tail'));
    const tail = {
      out: mk('path', { filter: `url(#${id}-ink)` }, tailG),
      fill: mk('path', { filter: wash }, tailG),
      tip: mk('path', { filter: wash }, tailG),
      rings: mk('g', {}, tailG),
      tuft: mk('path', { filter: `url(#${id}-ink)` }, tailG),
    };
    const bodyG = mk('g', {}, wrap('body'));
    const feetG = mk('g', {}, wrap('feet'));
    const head = mk('g', {}, wrap('head'));
    const kbG = mk('g', {}, rootG);
    const poseLayer = mk('g', {}, rootG);
    const mouseG = mk('g', {}, rootG);
    const legsG = mk('g', {}, wrap('legs'));
    const fxG = mk('g', { 'pointer-events': 'none' });
    const AWAKE_LAYERS = ['tail', 'body', 'feet', 'head', 'legs'];

    // ---------- teclado ----------
    const KEY_MOD = new Set(['Tab', 'CapsLock', 'ShiftLeft', 'ShiftRight', 'ControlLeft', 'ControlRight', 'AltLeft', 'AltRight', 'Backspace', 'BracketLeft', 'Semicolon', 'Slash']);
    const KEY_ACCENT = new Set(['Backquote', 'Enter']);
    let KEYS = {};
    const SPLIT = 6.6 / 12.5;
    const kp = (u, v) => kbPt(1 - u, 1 - v); // girado 180°: as teclas ficam viradas para o gato
    function buildKeyboard() {
      kbG.innerHTML = '';
      kbShadow.setAttribute('cx', kbCx);
      KEYS = {};
      // 3D: caixa escura com espessura (a face da frente aparece) e teclas em relevo
      const T = 7; // espessura da caixa
      const [a, b, c, d] = [kbPt(-0.035, -0.08), kbPt(1.035, -0.08), kbPt(1.035, 1.07), kbPt(-0.035, 1.07)];
      const dn = (p, k = T) => [p[0], p[1] + k];
      mk('path', { d: `M${d}L${c}L${dn(c)}L${dn(d)}Z`, fill: '#1f1d1c', filter: wash }, kbG);            // frente
      mk('path', { d: `M${a}L${b}L${c}L${d}Z`, fill: '#3b3836', filter: wash }, kbG);                   // tampo
      mk('path', { d: `M${d}L${c}`, stroke: '#5a5653', 'stroke-width': 0.9, fill: 'none' }, kbG);          // quina iluminada
      ink(`M${a}L${b}L${c}L${dn(c)}L${dn(d)}L${d}Z`, { w: 2.2, start: 0.8, end: 0.5, tout: 0.08, seed: 31 }, kbG);
      ROWS.forEach((row, r) => {
        let x = 0;
        for (const [code, wu] of row) {
          const u0 = x / 12.5, u1 = (x + wu) / 12.5, v0 = (r + 0.14) / 5, v1 = (r + 0.86) / 5, pad = 0.007;
          const q = [kp(u0 + pad, v0), kp(u1 - pad, v0), kp(u1 - pad, v1), kp(u0 + pad, v1)];
          const [cx, cy] = kp((u0 + u1) / 2, (v0 + v1) / 2);
          const cap = KEY_ACCENT.has(code) ? '#e8955a' : KEY_MOD.has(code) ? '#bdb7ae' : '#f4efe6';
          const side = KEY_ACCENT.has(code) ? '#b8693a' : KEY_MOD.has(code) ? '#8f8a83' : '#c9c1b3';
          // a tecla: "saia" (lateral, mais escura e mais baixa) + topo um pouco menor por cima
          const sk = q.map(([x2, y2]) => [x2, y2 + 1.7]);
          mk('path', { d: `M${sk[0]}L${sk[1]}L${sk[2]}L${sk[3]}Z`, fill: side, 'stroke-linejoin': 'round' }, kbG);
          const tq = q.map(([x2, y2]) => [cx + (x2 - cx) * 0.84, cy - 0.3 + (y2 - cy) * 0.8]);
          const el = mk('path', { d: `M${tq[0]}L${tq[1]}L${tq[2]}L${tq[3]}Z`, fill: cap, stroke: '#2a2726', 'stroke-width': 0.35, 'stroke-opacity': 0.45, 'stroke-linejoin': 'round' }, kbG);
          KEYS[code] = { el, cap, cx, cy, side: (u0 + u1) / 2 < SPLIT ? 'L' : 'R' };
          x += wu;
        }
      });
    }

    // ---------- mouse ----------
    const mouse = { x: MB[0], y: MB[1], tx: MB[0], ty: MB[1], btn: {}, spin: 0 };
    function buildMouse() {
      mouseG.innerHTML = '';
      const [x, y] = MB;
      // 3D sem fio: casco com espessura (lateral mais escura embaixo), topo claro com brilho
      const S2 = MOUSE_SCALE, eg = (cx, cy, rx, ry) => `M${cx - rx},${cy} C${cx - rx},${cy - ry * 0.56} ${cx - rx * 0.56},${cy - ry} ${cx},${cy - ry} C${cx + rx * 0.56},${cy - ry} ${cx + rx},${cy - ry * 0.56} ${cx + rx},${cy} C${cx + rx},${cy + ry * 0.56} ${cx + rx * 0.56},${cy + ry} ${cx},${cy + ry} C${cx - rx * 0.56},${cy + ry} ${cx - rx},${cy + ry * 0.56} ${cx - rx + 0.4},${cy - 1}`;
      mk('ellipse', { cx: x, cy: y + 4.2, rx: 12.6 * S2, ry: 15 * S2, fill: '#bfb7a9', filter: wash }, mouseG);
      ink(eg(x, y + 4.2, 12.6 * S2, 15 * S2), { w: 2.1, start: 0.7, end: 0.5, tout: 0.1, seed: 44 }, mouseG);
      // girado 180°: os botões ficam do lado do gato
      const r = mk('g', { transform: `rotate(180 ${x} ${y}) translate(${x} ${y}) scale(${MOUSE_SCALE}) translate(${-x} ${-y})` }, mouseG);
      mk('ellipse', { cx: x, cy: y, rx: 12.5, ry: 15, fill: '#f6f1e7', filter: wash }, r);
      mk('ellipse', { cx: x + 4.5, cy: y + 6, rx: 4, ry: 6, fill: '#ffffff', opacity: 0.55 }, r); // brilho
      for (const [b2, sgn] of [[1, -1], [2, 1]]) {
        mouse.btn[b2] = mk('path', { d: `M${x},${y - 14} C${x + sgn * 7.5},${y - 14} ${x + sgn * 12},${y - 9} ${x + sgn * 12},${y - 2} L${x},${y - 2} Z`, fill: st.lit, opacity: 0 }, r);
      }
      ink(`M${x - 1},${y - 13.5} C${x - 17},${y - 13} ${x - 16},${y + 15} ${x + 1},${y + 15} C${x + 16},${y + 14} ${x + 15},${y - 13} ${x + 3},${y - 14.6}`, { w: 2.05, start: 0.7, seed: 41 }, r);
      mk('path', { d: B.stroke(`M${x},${y - 13} L${x},${y - 3}`, { w: 1.1, seed: 42 }), fill: st.ink, opacity: 0.8 }, r);
      mk('path', { d: B.stroke(`M${x - 11.5},${y - 2} Q${x},${y + 0.6} ${x + 11.5},${y - 2}`, { w: 0.9, start: 0.6, end: 0.6, seed: 45 }), fill: st.ink, opacity: 0.55 }, r);
      mouse.wheel = mk('rect', { x: x - 1.6, y: y - 11, width: 3.2, height: 5.5, rx: 1.6, fill: st.ink, opacity: 0.75 }, r);
    }

    // ---------- pelagem: "folhas" de pelo ----------
    // Cada pelagem vira duas imagens (corpo e cabeça) com a cor, o granulado, as listras e as manchinhas.
    // Corpo, braços, pés e poses usam a MESMA folha como preenchimento: cor e textura sempre batem.
    const patB = mk('pattern', { id: `${id}-tb`, patternUnits: 'userSpaceOnUse', x: 0, y: 0, width: 300, height: 285 }, defs);
    const texB = mk('image', { x: 0, y: 0, width: 300, height: 285, preserveAspectRatio: 'none' }, patB);
    const patH = mk('pattern', { id: `${id}-th`, patternUnits: 'userSpaceOnUse', x: 0, y: 0, width: 300, height: 285 }, defs);
    const texH = mk('image', { x: 0, y: 0, width: 300, height: 285, preserveAspectRatio: 'none' }, patH);
    const FUR_B = `url(#${id}-tb)`, FUR_H = `url(#${id}-th)`;
    const rough = `url(#${id}-rough)`;

    const rngFrom = (seed0) => { let seed = seed0; return () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }; };
    // Rajado em risquinhos curtos de marcador (sempre iguais para a mesma pelagem).
    function hatchSVG(rows, seed0) {
      const h = coat.hatch, rnd = rngFrom(seed0);
      let out = '';
      for (const [y, x0, x1, n0] of rows) {
        const n = h.fine ? n0 * 3 : n0;
        for (let k = 0; k < n; k++) {
          const x = x0 + ((x1 - x0) * (k + 0.5)) / n + (rnd() - 0.5) * 6;
          const len = h.fine ? 2.5 + rnd() * 3 : 5 + rnd() * 7, yy = y + (rnd() - 0.5) * (h.fine ? 8 : 3), tl = (rnd() - 0.5) * 3;
          const d = B.stroke(`M${(x - len / 2).toFixed(1)},${(yy - tl).toFixed(1)} L${(x + len / 2).toFixed(1)},${(yy + tl).toFixed(1)}`, { w: h.fine ? 1.6 + rnd() : 2.6 + rnd() * 1.4, start: 0.9, end: 0.35, wob: 0.3, seed: k + y });
          out += `<path d="${d}" fill="${h.c}" opacity="${h.op}"/>`;
        }
      }
      return out;
    }
    // Manchinhas mescladas (escaminha).
    function mottleSVG([x0, x1, y0, y1], count, seed0) {
      const m = coat.mottle, rnd = rngFrom(seed0);
      let out = '';
      for (let i = 0; i < count; i++) {
        const x = x0 + rnd() * (x1 - x0), y = y0 + rnd() * (y1 - y0), r = (5 + rnd() * 8) * (m.size || 1); // size < 1: mosqueado mais fino
        out += `<path d="${B.blob(x, y, r * (1 + rnd() * 0.6), r, rnd() * 180, (i * 37) % 997, 0.35)}" fill="${m.c[i % m.c.length]}" opacity="0.92"/>`;
      }
      return out;
    }
    const BODY_TEX_ROWS = [];
    for (let y = 64; y <= 282; y += 10) BODY_TEX_ROWS.push([y, 36, 264, 13]);
    function texURL(kind) {
      const isHead = kind === 'head';
      let inner = `<rect x="-20" y="-20" width="340" height="325" fill="${coat.fur}"/>`;
      if (coat.mottle) inner += isHead ? mottleSVG([96, 204, 30, 132], coat.mottle.head, 5) : mottleSVG([30, 270, 56, 285], coat.mottle.body * 5, 17);
      if (coat.hatch && coat.hatch[isHead ? 'head' : 'body']) inner += hatchSVG(isHead ? HEAD_ROWS : BODY_TEX_ROWS, isHead ? 11 : 23);
      const svgStr = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 285" width="300" height="285"><defs>${B.grainFilter('g')}</defs><g filter="url(#g)">${inner}</g></svg>`;
      return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svgStr);
    }
    function buildTextures() {
      texB.setAttribute('href', texURL('body'));
      texH.setAttribute('href', texURL('head'));
    }
    // pelo recortado num formato (com a borda irregular do pincel); `kind` = corpo ou cabeça
    const furPath = (d, parent, kind = 'body') => mk('path', { d, fill: kind === 'head' ? FUR_H : FUR_B, transform: off(), filter: rough }, parent);

    // mancha esfumada (gradiente radial que some na borda), com o granulado de aquarela
    let gradN = 0;
    const feathered = (c, cx, cy, rx, ry, stops, parent) => {
      const gid = `${id}-f${++gradN}`;
      const grad = mk('radialGradient', { id: gid }, parent);
      for (const [o, a] of stops) mk('stop', { offset: o, 'stop-color': c, 'stop-opacity': a }, grad);
      mk('ellipse', { cx, cy, rx, ry, fill: `url(#${gid})`, filter: wash }, parent);
    };
    const patch = (on, parent) => {
      for (const [where, c, cx, cy, rx, ry, rot, soft] of coat.patches) {
        if (where !== on) continue;
        // Sem nariz e boca, uma mancha no meio do rosto parecia uma boca aberta:
        //  • máscara escura (siamês e afins) vira sombra esfumada que envolve os olhos;
        //  • mancha clara do focinho desce para o queixo (a base segue o contorno da cabeça).
        if (where === 'head' && Math.abs(cx - 150) <= 10 && cy >= 100) {
          if (soft && rx >= 25) feathered(c, 150, 94, 52, 40, [[0, 0.82], [0.45, 0.68], [0.75, 0.28], [1, 0]], parent);
          else feathered(c, 150, 128, rx + 4, 13, [[0, 1], [0.55, 0.92], [1, 0]], parent);
          continue;
        }
        mk('path', { d: B.blob(cx, cy, rx, ry, rot, cx + cy, soft ? 0.1 : 0.24), fill: c, opacity: soft ? 0.9 : 1, filter: wash }, parent);
      }
    };
    // manchas do corpo em outras poses: manchas laterais viram "spots"; a do peito vira barriga
    const bodySpots = () => coat.patches.filter((p) => p[0] === 'body' && Math.abs(p[2] - 150) > 10);
    const bellyPatch = () => coat.patches.find((p) => p[0] === 'body' && Math.abs(p[2] - 150) <= 10);
    // patas de outra cor (pontas do siamês, meias do smoking): degradê por cima do pelo
    function gradStops(grad) {
      grad.innerHTML = '';
      const so = coat.socks;
      [[0, 0], [so ? 0.76 : 0.38, 0], [so ? 0.82 : 0.72, 1], [1, 1]]
        .forEach(([o, a]) => mk('stop', { offset: o, 'stop-color': coat.legs, 'stop-opacity': a }, grad));
    }
    const tailFill = () => (coat.tail.toLowerCase() === coat.fur.toLowerCase() ? FUR_B : coat.tail);
    const legsDiffer = () => coat.legs.toLowerCase() !== coat.fur.toLowerCase();

    // ---------- cabeça (a mesma arte serve acordado e dormindo) ----------
    function buildHeadContent(g, closed) {
      const out = {};
      const fi = faceInk();
      furPath(HEAD_FILL, g, 'head');
      const clip = mk('g', { transform: off(), 'clip-path': `url(#${id}-ch)` }, g);
      patch('head', clip);
      const fillG = mk('g', { transform: off() }, g);
      EAR_PINK.forEach((d) => mk('path', { d, fill: '#f0aeb0', opacity: coat.dark ? 0.45 : 0.65, filter: wash }, fillG));
      EAR_INNER.forEach(([d, s2]) => ink(d, { w: 1.4, start: 0.6, end: 0.2, seed: 30 + s2 }, g, fi).setAttribute('opacity', 0.45));
      HEAD_INK.forEach(([d, o], i) => ink(d, { ...o, w: lineW() * o.w, seed: 20 + i }, g));
      if (coat.fluffHead) {
        const big = 1;
        // pelinhos saindo de dentro das orelhas
        for (const sg of [1, -1]) {
          const X = (x) => (sg > 0 ? x : 300 - x);
          [[106, 47, 103, 36], [110, 46, 109, 37], [114, 45, 116, 39]].forEach(([x0, y0, x1, y1], i) =>
            ink(`M${X(x0)},${y0} Q${X((x0 + x1) / 2 + 1.5)},${(y0 + y1) / 2} ${X(x1)},${y1}`, { w: 1.3, start: 0.9, end: 0.1, seed: 70 + i + (sg > 0 ? 0 : 5) }, g, '#a99d90'));
        }
        // topo da cabeça: topete de tufos entre as orelhas
        fluffEdge(HEAD_INK[1][0], { n: 5, len: 6.5, inset: 5, center: [150, 80], fill: FUR_H, w: lineW() * 0.6, seed: 90, from: 0.04, to: 0.96, sweep: 0.2 }, g);
        // bochechas: o contorno de baixo da cabeça vira tufos
        fluffEdge(HEAD_INK[3][0], { n: 6, len: 7 * big, inset: 6, center: [150, 85], fill: FUR_H, w: lineW() * 0.75, seed: 81, from: 0.18, to: 0.92 }, g);
        fluffEdge(HEAD_INK[5][0], { n: 6, len: 7 * big, inset: 6, center: [150, 85], fill: FUR_H, w: lineW() * 0.75, seed: 82, from: 0.08, to: 0.82 }, g);
      }
      // bochechas rosadas (aparecem no carinho e no pãozinho)
      out.blush = mk('g', { opacity: 0 }, g);
      for (const x of [112, 188]) mk('path', { d: B.blob(x, 114, 9, 5, 0, x, 0.15), fill: '#f2949f', filter: wash }, out.blush);

      const L = EYE.lid;
      const closedLine = (x, y, i) => ink(`M${x - L},${y + 1} Q${x},${y + 5.5} ${x + L},${y + 1}`, { w: 2.9, start: 0.6, end: 0.35, seed: 140 + i }, g, fi);
      if (closed) {
        EYES.forEach(([x, y], i) => closedLine(x, y, i));
      } else {
        // olhos: íris grande em aquarela com borda no mesmo tom mais escuro e pupila oval
        // vertical que passeia dentro dela (recortada pela íris). Sem focinho, sem brilho.
        const iris = irisColor(coat.eye);
        const rimColor = mix(iris, '#1b1517', 0.45);
        out.eyes = EYES.map(([x, y, rot], i) => {
          const outer = mk('g', {}, g);
          const eg = mk('g', { transform: `rotate(${rot} ${x} ${y})` }, outer);
          const clipId = `${id}-eye${i}`;
          mk('ellipse', { cx: x, cy: y, rx: EYE.rx - EYE.rim, ry: EYE.ry - EYE.rim }, mk('clipPath', { id: clipId }, eg));
          mk('ellipse', { cx: x, cy: y, rx: EYE.rx, ry: EYE.ry, fill: rimColor, filter: wash }, eg);
          mk('ellipse', { cx: x, cy: y, rx: EYE.rx - EYE.rim, ry: EYE.ry - EYE.rim, fill: iris, filter: wash }, eg);
          const pupil = mk('ellipse', { cx: x, cy: y, rx: EYE.prx, ry: EYE.pry, fill: '#141113', opacity: 0.92 },
            mk('g', { 'clip-path': `url(#${clipId})` }, eg));
          // pálpebra: um pedaço do pelo da cabeça (com as manchas) que desce sobre o olho, com a
          // borda em pincel. Íris e pupila não mudam de tamanho. Só aparece enquanto está fechando.
          const lidClip = `${id}-lidc${i}`, lidShapeId = `${id}-lids${i}`;
          mk('ellipse', { cx: x, cy: y, rx: EYE.rx + 0.8, ry: EYE.ry + 0.8, transform: `rotate(${rot} ${x} ${y})` }, mk('clipPath', { id: lidClip }, outer));
          const R = EYE.rx + 6, top = y - EYE.ry - 45, edge = y - EYE.ry; // borda da pálpebra (antes de descer)
          const lidD = `M${x - R},${top} L${x + R},${top} L${x + R},${edge - 2} Q${x},${edge + 5} ${x - R},${edge - 2} Z`;
          const lidShape = mk('path', { d: lidD }, mk('clipPath', { id: lidShapeId }, outer));
          const lidWrap = mk('g', { 'clip-path': `url(#${lidClip})`, display: 'none' }, outer);
          const lidG = mk('g', { 'clip-path': `url(#${lidShapeId})` }, lidWrap);
          furPath(HEAD_FILL, lidG, 'head');
          patch('head', mk('g', { transform: off(), 'clip-path': `url(#${id}-ch)` }, lidG));
          const lidLine = ink(`M${x - EYE.rx - 1},${edge - 1.5} Q${x},${edge + 4.5} ${x + EYE.rx + 1},${edge - 1.5}`, { w: 2.6, start: 0.7, end: 0.5, tout: 0.15, seed: 150 + i }, lidWrap, fi);
          const cl = closedLine(x, y, i);
          const happy = ink(`M${x - L + 0.5},${y + 3} Q${x},${y - 5} ${x + L - 0.5},${y + 3}`, { w: 2.9, start: 0.6, end: 0.35, seed: 142 + i }, g, fi);
          return { x, y, rot, outer, pupil, closed: cl, happy, lidWrap, lidShape, lidLine, lidOn: false, ox: 0, oy: 0 };
        });
      }
      // bigodes: 3 de cada lado, traço fino de pincel que afina na ponta e cai de leve
      const wc = whiskerColors();
      WHISKERS.forEach(([[ix, iy], [ox, oy]], i) => {
        for (const side of [1, -1]) {
          const X = (x) => (side > 0 ? x : 300 - x);
          const mx = (ix + ox) / 2, my = (iy + oy) / 2 - 3.2; // curvinha proporcional ao comprimento
          ink(`M${X(ix)},${iy} Q${X(mx)},${my} ${X(ox)},${oy}`, { w: 1.15, start: 0.85, tin: 0.12, end: 0.15, tout: 0.55, wob: 0.3, seed: 160 + i + (side > 0 ? 0 : 3) }, g, wc[i])
            .setAttribute('filter', `url(#${id}-whisk)`); // pincel próprio: borda leve + fiapos secos
        }
      });
      return out;
    }

    // Cor dos bigodes. Na vida real quase sempre são brancos/acinzentados (pouco pigmento);
    // escaminhas costumam ter mistura de brancos e pretos. No desenho também precisam aparecer:
    // pelo claro → cinza quente; pelo médio/escuro → branco-creme; rajados alternam com o tom
    // das listras; escaminhas misturam branco e quase-preto.
    function whiskerColors() {
      if (coat.whiskers) return coat.whiskers;
      const h = String(coat.fur).replace('#', '');
      const [r, g2, b] = [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16) || 0);
      const light = (0.299 * r + 0.587 * g2 + 0.114 * b) / 255 > 0.82;
      const base = light ? '#8d857f' : '#f3ede2';
      if (coat.rings) return [base, mix(coat.rings, '#1b1517', 0.25), base];
      return [base, base, base];
    }

    // ---------- patas (mesma forma para acordado e poses) ----------
    function legGeom(S, P, w0, w1, sign) {
      const [sx, sy] = S, [px, py] = P;
      const dx = px - sx, dy = py - sy, d = Math.hypot(dx, dy) || 1;
      const ux = dx / d, uy = dy / d, nx = -uy, ny = ux;
      const outer = sign, inner = -sign;
      const A = (w, k) => [sx + nx * w * k, sy + ny * w * k];
      const Pp = (w, k) => [px + nx * w * k, py + ny * w * k];
      const M = (t, w, k) => [lerp(sx, px, t) + nx * w * k, lerp(sy, py, t) + ny * w * k];
      const tip = [px + ux * w1 * 0.85, py + uy * w1 * 0.85];
      const wm = lerp(w0, w1, 0.5) + 1.5;
      const g = {
        ux, uy, nx, ny, tip, M,
        fill: `M${f(A(w0, outer))} Q${f(M(0.5, wm + 2, outer))} ${f(Pp(w1, outer))}` +
          ` C${f([tip[0] + nx * w1 * outer + ux, tip[1] + ny * w1 * outer + uy])} ${f([tip[0] + nx * w1 * inner + ux, tip[1] + ny * w1 * inner + uy])} ${f(Pp(w1, inner))}` +
          ` Q${f(M(0.5, wm, inner))} ${f(A(w0, inner))}` +
          // topo arredondado, curvando para dentro do corpo (antes era uma reta com dois cantos)
          ` Q${f([sx - ux * w0 * 0.55, sy - uy * w0 * 0.55])} ${f(A(w0, outer))} Z`,
        // linha de fora nasce do corpo (começa fina, no meio do braço)
        out: B.stroke(`M${f(M(0.2, lerp(w0, wm + 2, 0.4), outer))} Q${f(M(0.6, wm + 1.2, outer))} ${f(Pp(w1, outer))}`, { w: lineW() * 0.95, start: 0.05, tin: 0.35, end: 0.7, tout: 0.1, wob: 0.12, seed: sign > 0 ? 91 : 92 }),
        inn: B.stroke(`M${f(M(0.5, wm, inner))} Q${f(M(0.78, lerp(wm, w1, 0.5) + 0.6, inner))} ${f(Pp(w1, inner))}`, { w: lineW() * 0.8, start: 0.05, tin: 0.45, end: 0.7, tout: 0.1, wob: 0.12, seed: sign > 0 ? 93 : 94 }),
        toe: B.stroke(`M${f(Pp(w1 * 1.02, outer))} C${f([tip[0] + nx * w1 * outer + ux * 3.2, tip[1] + ny * w1 * outer + uy * 3.2])} ${f([tip[0] + nx * w1 * inner + ux * 3.2, tip[1] + ny * w1 * inner + uy * 3.2])} ${f(Pp(w1, inner))}`, { w: lineW() * 0.85, start: 0.7, end: 0.6, tout: 0.2, wob: 0.1, seed: sign > 0 ? 95 : 96 }),
      };
      const toeLine = (k) => {
        const b2 = [tip[0] + ux * 2 + nx * k, tip[1] + uy * 2 + ny * k];
        return B.stroke(`M${f([b2[0] - ux * 4, b2[1] - uy * 4])} L${f(b2)}`, { w: 1.5, start: 0.3, end: 0.8, tin: 0.3, tout: 0.2, wob: 0, seed: 7 });
      };
      g.t1 = toeLine(-3); g.t2 = toeLine(3);
      return g;
    }

    // ---------- rabo ----------
    function tailGeom(d) {
      const o = { start: 0.95, end: 0.45, tout: 0.18, wob: 0.06, seed: 50 };
      const pts = B.points(d, 2);
      const P = (t) => pts[Math.round(clamp(t, 0, 1) * (pts.length - 1))];
      const TW = coat.fluffBody ? 1.6 : 1; // cauda mais volumosa nas pelagens fluffy
      if (coat.fluffBody) o.tuft = { period: 7, amp: 3.2, seed: 61, from: 0.12 };
      const g = { out: B.stroke(d, { ...o, w: 10 * TW + st.w * 1.9 }), fill: B.stroke(d, { ...o, w: 10 * TW }), tip: '', rings: [] };
      if (coat.tailTip) g.tip = B.stroke('M' + pts.slice(Math.round(pts.length * 0.78)).map(f).join('L'), { w: 10, start: 1, end: 0.45, tout: 0.6, wob: 0.05, seed: 52 });
      if (coat.rings) {
        for (const tt of [0.32, 0.46, 0.6, 0.72]) {
          const p0 = P(tt - 0.02), p1 = P(tt + 0.02), c = P(tt);
          let tx = p1[0] - p0[0], ty = p1[1] - p0[1]; const l = Math.hypot(tx, ty) || 1; tx /= l; ty /= l;
          g.rings.push(B.stroke(`M${f([c[0] - ty * 5, c[1] + tx * 5])} L${f([c[0] + ty * 5, c[1] - tx * 5])}`, { w: 3.2, start: 0.9, end: 0.7, wob: 0, seed: tt * 100 }));
        }
      }
      // tufinho na ponta
      const e = pts[pts.length - 1], e0 = pts[Math.max(0, pts.length - 6)];
      let ex = e[0] - e0[0], ey = e[1] - e0[1]; const el = Math.hypot(ex, ey) || 1; ex /= el; ey /= el;
      g.tuft = B.stroke(`M${f([e[0] - ey * 3, e[1] + ex * 3])} Q${f([e[0] + ex * 4, e[1] + ey * 4])} ${f([e[0] + ex * 6 + ey * 2, e[1] + ey * 6 - ex * 2])}`, { w: 1.8, start: 0.8, end: 0.1, seed: 53 });
      return g;
    }
    function tailStatic(parent, d) {
      const g = tailGeom(d);
      mk('path', { d: g.out, fill: st.ink, filter: `url(#${id}-ink)` }, parent);
      mk('path', { d: g.fill, fill: tailFill(), transform: off(), filter: tailFill() === FUR_B ? rough : wash }, parent);
      if (g.tip) mk('path', { d: g.tip, fill: coat.tailTip, transform: off(), filter: wash }, parent);
      for (const r of g.rings) mk('path', { d: r, fill: coat.rings, opacity: 0.85, transform: off() }, parent);
      mk('path', { d: g.tuft, fill: st.ink, filter: `url(#${id}-ink)` }, parent);
    }
    // pé/patinha: pelo do corpo, ou cor própria quando é diferente (meias, pontas)
    const footFill = (d, parent) => (coat.feet.toLowerCase() === coat.fur.toLowerCase()
      ? furPath(d, parent)
      : mk('path', { d, fill: coat.feet, transform: off(), filter: wash }, parent));

    // ---------- corpo sentado e patas de trás ----------
    function buildFeet() {
      feetG.innerHTML = '';
      for (const s2 of ['L', 'R']) {
        const [x, y] = FEET[s2], sg = s2 === 'L' ? -1 : 1;
        footFill(B.blob(x, y, 13, 8, 0, x, 0.06), feetG);
        ink(`M${x - sg * 12},${y - 5} C${x - sg * 15},${y + 6} ${x + sg * 4},${y + 10} ${x + sg * 12},${y + 3} C${x + sg * 15},${y - 1} ${x + sg * 12},${y - 6} ${x + sg * 6},${y - 8}`, { w: lineW() * 0.85, start: 0.6, end: 0.3, seed: 100 + x }, feetG);
        for (const k of [-3.5, 2.5]) ink(`M${x + sg * k},${y + 8} L${x + sg * k},${y + 4}`, { w: 1.5, start: 0.9, end: 0.2, seed: 110 + x + k }, feetG);
      }
    }
    function buildBody() {
      bodyG.innerHTML = '';
      furPath(BODY_FILL, bodyG);
      const clip = mk('g', { transform: off(), 'clip-path': `url(#${id}-cb)` }, bodyG);
      patch('body', clip);
      BODY_INK.forEach(([d, o], i) => ink(d, { ...o, w: lineW() * o.w, seed: 10 + i }, bodyG));
      if (coat.fluffBody) {
        fluffEdge(BODY_INK[2][0], { n: 4, len: 7, inset: 6, center: [150, 190], fill: FUR_B, w: lineW() * 0.75, seed: 84, from: 0.05, to: 0.85 }, bodyG);
        fluffEdge(BODY_INK[4][0], { n: 4, len: 7, inset: 6, center: [150, 190], fill: FUR_B, w: lineW() * 0.75, seed: 85, from: 0.05, to: 0.85 }, bodyG);
        fluffEdge(BODY_INK[1][0], { n: 3, len: 5, inset: 5, center: [150, 190], fill: FUR_B, w: lineW() * 0.65, seed: 86, from: 0.3, to: 0.95 }, bodyG);
        fluffEdge(BODY_INK[3][0], { n: 3, len: 5, inset: 5, center: [150, 190], fill: FUR_B, w: lineW() * 0.65, seed: 87, from: 0.3, to: 0.95 }, bodyG);
      }
      BIB.forEach((d, i) => ink(d, { w: 1.6, start: 0.9, end: 0.15, wob: 0.1, seed: 19 + i }, bodyG, coat.dark ? '#e9e1d0' : st.ink).setAttribute('opacity', 0.45));
    }
    const parts = {};
    function buildHead() {
      head.innerHTML = '';
      Object.assign(parts, buildHeadContent(head, false));
      parts.headHit = mk('path', { d: HEAD_FILL, fill: 'transparent', class: 'head-hit' }, head);
    }

    // ---------- poses de dormir ----------
    const poseG = {};
    function buildPose(name) {
      const P = POSES[name];
      const outer = mk('g', { visibility: 'hidden', opacity: 0 }, poseLayer);
      const mirror = mk('g', {}, outer);
      if (P.tail && !P.tailFront) tailStatic(mirror, P.tail);
      // corpo: mesma folha de pelo
      furPath(P.body, mirror);
      const clip = mk('g', { transform: off(), 'clip-path': `url(#${id}-p${name})` }, mirror);
      const spots = bodySpots();
      P.spots.forEach(([cx, cy, rx, ry, rot], i) => {
        if (!spots.length) return;
        const sp = spots[i % spots.length];
        mk('path', { d: B.blob(cx, cy, rx, ry, rot, cx + cy, sp[7] ? 0.1 : 0.24), fill: sp[1], opacity: sp[7] ? 0.9 : 1, filter: wash }, clip);
      });
      const bp = bellyPatch();
      if (P.belly && bp) {
        const [cx, cy, rx, ry] = P.belly;
        mk('path', { d: B.blob(cx, cy, rx, ry, 0, cx, 0.15), fill: bp ? bp[1] : '#ffffff', opacity: bp ? 0.95 : 0.35, filter: wash }, clip);
      }
      P.ink.forEach(([d, w, s0], i) => ink(d, { w: lineW() * w, start: s0, seed: 200 + i }, mirror));
      // patas da pose
      P.legs.forEach(([sx, sy, px, py, w0, w1, pads], i) => {
        const sign = px < sx ? 1 : -1;
        const g = legGeom([sx, sy], [px, py], w0, w1, sign);
        mk('path', { d: g.fill, fill: FUR_B, transform: off() }, mirror);
        if (legsDiffer()) {
          const grad = mk('linearGradient', { id: `${id}-pl${name}${i}`, gradientUnits: 'userSpaceOnUse', x1: sx, y1: sy, x2: px, y2: py }, defs);
          gradStops(grad);
          mk('path', { d: g.fill, fill: `url(#${id}-pl${name}${i})`, transform: off() }, mirror);
        }
        for (const k of ['out', 'inn', 'toe']) mk('path', { d: g[k], fill: st.ink, filter: `url(#${id}-ink)` }, mirror);
        if (pads) {
          // almofadinhas cor-de-rosa à mostra (pata virada para cima)
          const [tx, ty] = [g.tip[0] - g.ux * 4.5, g.tip[1] - g.uy * 4.5];
          mk('path', { d: B.blob(tx, ty, 3.6, 3, 0, tx, 0.1), fill: '#ee9aa6' }, mirror);
          for (const k of [-3.4, 0, 3.4]) {
            const bx = tx + g.ux * 4.4 + g.nx * k, by = ty + g.uy * 4.4 + g.ny * k;
            mk('circle', { cx: bx.toFixed(1), cy: by.toFixed(1), r: 1.4, fill: '#ee9aa6' }, mirror);
          }
        } else {
          for (const k of ['t1', 't2']) mk('path', { d: g[k], fill: st.ink }, mirror);
        }
      });
      // patinhas encolhidas
      P.paws.forEach(([x, y], i) => {
        footFill(B.blob(x, y, 9.5, 6, 0, x + i, 0.06), mirror);
        ink(`M${x - 9},${y - 1} C${x - 9},${y + 6} ${x + 9},${y + 6} ${x + 9},${y - 1}`, { w: lineW() * 0.8, start: 0.6, end: 0.4, seed: 230 + i }, mirror);
        for (const k of [-3, 3]) ink(`M${x + k},${y + 5} L${x + k},${y + 1.5}`, { w: 1.4, start: 0.9, end: 0.2, seed: 240 + i + k }, mirror);
      });
      // cabeça dormindo (mesma arte, girada e menor)
      const [hx, hy, hs, hr] = P.head;
      const hg = mk('g', { transform: `translate(${hx} ${hy}) rotate(${hr}) scale(${hs}) translate(-150 -85)` }, mirror);
      const hp = buildHeadContent(hg, true);
      if (name === 'pao') hp.blush.setAttribute('opacity', 0.5);
      if (P.tail && P.tailFront) tailStatic(mirror, P.tail);
      poseG[name] = { outer, mirror };
    }
    function buildPoses() {
      poseLayer.innerHTML = '';
      for (const el of defs.querySelectorAll(`[id^="${id}-pl"]`)) el.remove();
      for (const n of POSE_NAMES) buildPose(n);
      applyMirror();
    }
    function applyMirror() {
      for (const n of POSE_NAMES) if (poseG[n]) poseG[n].mirror.setAttribute('transform', hand === 'canhoto' ? 'translate(300 0) scale(-1 1)' : '');
    }

    // ---------- balão de sonho ----------
    const bubble = mk('g', { visibility: 'hidden', opacity: 0 }, fxG);
    function buildBubble() {
      bubble.innerHTML = '';
      const ell = (cx, cy, rx, ry) => `M${cx - rx},${cy} C${cx - rx},${cy - ry * 0.56} ${cx - rx * 0.56},${cy - ry} ${cx},${cy - ry} C${cx + rx * 0.56},${cy - ry} ${cx + rx},${cy - ry * 0.56} ${cx + rx},${cy} C${cx + rx},${cy + ry * 0.56} ${cx + rx * 0.56},${cy + ry} ${cx},${cy + ry} C${cx - rx * 0.56},${cy + ry} ${cx - rx},${cy + ry * 0.56} ${cx - rx + 0.5},${cy - 2}`;
      for (const [cx, cy, rx, ry, w] of [[206, 72, 3, 3, 1.7], [216, 60, 5, 4.6, 2], [244, 34, 34, 22, 2.6]]) {
        mk('path', { d: B.blob(cx, cy, rx, ry, 0, cx, 0.03), fill: st.paper, transform: off(), filter: wash }, bubble);
        ink(ell(cx, cy, rx, ry), { w, start: 0.7, end: 0.4, tout: 0.1, wob: 0.2, seed: cx }, bubble);
      }
      // o sonho: um petisco cremoso de sachê-palito (tipo churu), genérico, sem marca.
      // Desenhado deitado em torno de (0,0) e depois inclinado dentro do balão.
      const fish = mk('g', {}, bubble);
      const tg = mk('g', { transform: 'translate(241 36) rotate(-24)' }, fish);
      const POUCH = 'M-22,-4.6 L13,-4.6 L15.5,-2.8 L14,-1.2 L16.5,0.6 L14.6,2.4 L16,4.6 L-22,4.6';
      mk('path', { d: POUCH + ' Z', fill: '#fbf7ef', filter: wash }, tg);
      mk('path', { d: 'M-9,-4.6 L3,-4.6 L3,4.6 L-9,4.6 Z', fill: '#ef8e7c', filter: wash }, tg);  // faixa
      mk('path', { d: 'M-17.5,-4.6 L-15,-4.6 L-15,4.6 L-17.5,4.6 Z', fill: '#f0c05a', filter: wash }, tg);
      mk('circle', { cx: -3, cy: 0, r: 1.9, fill: '#fbf7ef' }, tg);                                // bolinha na faixa
      // a pastinha saindo pela ponta rasgada, com uma gotinha
      const PASTE = 'M15.2,-3 C18.6,-6.4 25.4,-5.8 26.2,-1.2 C26.8,2.4 23.4,4.4 20,3.8 C18.2,3.5 16.6,2.9 15.4,2.2';
      mk('path', { d: PASTE + ' Z', fill: '#e6ad84', filter: wash }, tg);
      mk('path', { d: B.blob(20.6, 7.4, 1.4, 1.9, 24, 25, 0.1), fill: '#e6ad84', filter: wash }, tg);
      ink(POUCH + ' L-22,-4.6', { w: 1.6, start: 0.7, end: 0.5, tout: 0.1, seed: 301 }, tg);
      ink('M-22,-4.6 L-24,-3.1 L-22,-1.5 L-24,0 L-22,1.5 L-24,3.1 L-22,4.6', { w: 1.1, start: 0.8, end: 0.5, seed: 302 }, tg); // selado
      ink(PASTE, { w: 1.3, start: 0.7, end: 0.45, tout: 0.2, seed: 303 }, tg);
      for (const [x, y, s] of [[219, 22, 1], [270, 46, 0.7]]) {
        mk('path', { d: `M${x},${y - 4 * s} L${x + 1.2 * s},${y - 1.2 * s} L${x + 4 * s},${y} L${x + 1.2 * s},${y + 1.2 * s} L${x},${y + 4 * s} L${x - 1.2 * s},${y + 1.2 * s} L${x - 4 * s},${y} L${x - 1.2 * s},${y - 1.2 * s} Z`, fill: '#f0c45a' }, bubble);
      }
      parts.fish = fish;
    }

    function buildAll() {
      buildTextures();
      buildKeyboard(); buildMouse(); buildFeet(); buildBody(); buildHead();
      if (!opts.lite) { buildPoses(); buildBubble(); }
      tail.fill.setAttribute('filter', tailFill() === FUR_B ? 'none' : wash);
      for (const s2 of ['L', 'R']) {
        gradStops(legs[s2].grad);
        legs[s2].over.setAttribute('display', legsDiffer() ? 'inline' : 'none');
      }
    }

    // ---------- patas da frente (redesenhadas a cada quadro) ----------
    const legs = {};
    for (const s2 of ['L', 'R']) {
      const g = mk('g', {}, legsG);
      const grad = mk('linearGradient', { id: `${id}-g${s2}`, gradientUnits: 'userSpaceOnUse' }, defs);
      legs[s2] = {
        x: REST[s2][0], y: REST[s2][1], tx: 0, ty: 0, last: -1e9, grad,
        fill: mk('path', { fill: FUR_B }, g),                 // mesma folha de pelo do corpo
        over: mk('path', { fill: `url(#${id}-g${s2})` }, g),  // pontas/meias de outra cor
        out: mk('path', { filter: `url(#${id}-ink)` }, g),
        inn: mk('path', { filter: `url(#${id}-ink)` }, g),
        toe: mk('path', { filter: `url(#${id}-ink)` }, g),
        t1: mk('path', {}, g), t2: mk('path', {}, g),
      };
    }
    buildAll();

    function drawLeg(s2, px, py, pressed, wide) {
      const L = legs[s2];
      const [sx, sy] = shoulder[s2];
      const sign = s2 === 'L' ? 1 : -1;
      const w0 = 14, w1 = wide ? 12.5 : pressed ? 9.2 : 8.6; // wide: pata aberta tapando o olho
      const g = legGeom([sx, sy], [px, py], w0, w1, sign);
      L.fill.setAttribute('d', g.fill);
      L.fill.setAttribute('transform', off());
      L.over.setAttribute('d', g.fill);
      L.over.setAttribute('transform', off());
      L.grad.setAttribute('x1', sx); L.grad.setAttribute('y1', sy);
      L.grad.setAttribute('x2', px); L.grad.setAttribute('y2', py);
      for (const k of ['out', 'inn', 'toe', 't1', 't2']) { L[k].setAttribute('d', g[k]); L[k].setAttribute('fill', st.ink); }
    }

    // ---------- rabo do gato sentado (a ponta balança) ----------
    function drawTail(t, speed) {
      const a = Math.sin(t / (850 * speed)), b2 = Math.sin(t / (850 * speed) + 1.1);
      const X = (v) => (hand === 'destro' ? 300 - v : v).toFixed(1); // rabo do lado oposto ao mouse
      const TL = coat.fluffBody ? 1.25 : 1; // comprimento da cauda
      const E2 = (x, y) => `${X(98 + (x - 98) * TL)},${(204 + (y - 204) * TL).toFixed(1)}`;
      const d = `M${E2(98, 204)} C${E2(72, 212)} ${E2(50, 210)} ${E2(44 + a * 2, 194 + a)} C${E2(40 + a * 5, 180 + b2 * 3)} ${E2(50 + a * 7, 168 + b2 * 4)} ${E2(60 + a * 8, 174 + b2 * 5)}`;
      const g = tailGeom(d);
      tail.out.setAttribute('d', g.out); tail.out.setAttribute('fill', st.ink);
      tail.fill.setAttribute('d', g.fill); tail.fill.setAttribute('fill', tailFill()); tail.fill.setAttribute('transform', off());
      tail.tip.setAttribute('d', g.tip); tail.tip.setAttribute('fill', coat.tailTip || 'none'); tail.tip.setAttribute('transform', off());
      // reaproveita os anéis já criados: recriar os elementos a cada quadro custava caro
      const ringEls = tail.rings.children;
      while (ringEls.length > g.rings.length) ringEls[ringEls.length - 1].remove();
      g.rings.forEach((r, i) => {
        const el = ringEls[i] || mk('path', { opacity: 0.85 }, tail.rings);
        el.setAttribute('d', r);
        el.setAttribute('fill', coat.rings);
        el.setAttribute('transform', off());
      });
      tail.tuft.setAttribute('d', g.tuft); tail.tuft.setAttribute('fill', st.ink);
    }

    // ---------- quadradinho com o nome da tecla ----------
    const LABELS = {
      Backquote: "'", Minus: '-', Equal: '=', Backspace: '⌫', Tab: '⇥', BracketLeft: '´', BracketRight: '[',
      Backslash: ']', CapsLock: '⇪', Semicolon: 'Ç', Quote: '~', Enter: '↵', NumpadEnter: '↵', ShiftLeft: '⇧', ShiftRight: '⇧',
      IntlBackslash: '\\', IntlRo: '/', Comma: ',', Period: '.', Slash: ';', ControlLeft: 'ctrl', ControlRight: 'ctrl',
      AltLeft: 'alt', AltRight: 'alt gr', MetaLeft: 'win', MetaRight: 'win', Space: 'espaço', Escape: 'esc',
      ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→', Delete: 'del', Insert: 'ins', Home: 'home',
      End: 'end', PageUp: 'pg↑', PageDown: 'pg↓', ContextMenu: '☰',
    };
    function labelOf(code) {
      if (!code) return null;
      if (LABELS[code]) return LABELS[code];
      let m = /^Key([A-Z])$/.exec(code); if (m) return m[1];
      m = /^Digit(\d)$/.exec(code); if (m) return m[1];
      m = /^Numpad(\d)$/.exec(code); if (m) return m[1];
      if (/^F\d+$/.test(code)) return code;
      return code.replace(/^Numpad/, '').slice(0, 5).toLowerCase();
    }
    const floaters = []; // quadradinhos, zZ e corações: { g, born, life, kind, x, y, dx }
    let fSeed = 1;
    function chip(text, x, y) {
      fSeed++;
      const wide = text.length > 1;
      const w = wide ? 9 + text.length * 6.2 : 17, h = 17;
      const rot = ((fSeed * 37) % 13) - 6;
      const g = mk('g', {}, fxG);
      const inner = mk('g', { transform: `rotate(${rot} ${x} ${y})` }, g);
      const x0 = x - w / 2, y0 = y - h / 2, r = 3.5, x1 = x0 + w, y1 = y0 + h;
      const rr = `M${x0 + r},${y0} L${x1 - r},${y0} Q${x1},${y0} ${x1},${y0 + r} L${x1},${y1 - r} Q${x1},${y1} ${x1 - r},${y1} L${x0 + r},${y1} Q${x0},${y1} ${x0},${y1 - r} L${x0},${y0 + r} Q${x0},${y0} ${x0 + r},${y0} Z`;
      mk('path', { d: rr, fill: st.paper, transform: 'translate(1.2 1)', filter: wash }, inner);
      ink(`M${x0 + 2},${y0 + 0.4} L${x1 - r},${y0} Q${x1},${y0} ${x1},${y0 + r} L${x1},${y1 - r} Q${x1},${y1} ${x1 - r},${y1} L${x0 + r},${y1} Q${x0},${y1} ${x0},${y1 - r} L${x0},${y0 + 3}`,
        { w: 2.3, start: 0.8, end: 0.35, tout: 0.15, wob: 0.25, seed: fSeed }, inner);
      const tx = mk('text', { x, y: y + 4.6, 'text-anchor': 'middle', fill: st.ink,
        style: `font: 700 ${wide ? 9.5 : 12.5}px "Hiragino Mincho ProN","Yu Mincho","Noto Serif JP",Georgia,serif` }, inner);
      tx.textContent = text;
      floaters.push({ g, born: performance.now(), life: 750, kind: 'chip', x, y });
    }
    function zee(x, y) {
      fSeed++;
      const size = 13 + (fSeed % 3) * 3;
      const g = mk('g', {}, fxG);
      const tx = mk('text', { x, y, 'text-anchor': 'middle', fill: st.ink, opacity: 0.8,
        style: `font: italic 700 ${size}px "Hiragino Mincho ProN","Yu Mincho","Noto Serif JP",Georgia,serif` }, g);
      tx.textContent = 'z';
      floaters.push({ g, born: performance.now(), life: 2600, kind: 'z', x, y, dx: hand === 'canhoto' ? 1 : -1 });
    }
    function heart(x, y) {
      fSeed++;
      const g = mk('g', {}, fxG);
      const s = 1.3 + (fSeed % 3) * 0.2;
      const hp = `M${x},${y + 4 * s} C${x - 7 * s},${y - 1.5 * s} ${x - 4 * s},${y - 8 * s} ${x},${y - 4 * s} C${x + 4 * s},${y - 8 * s} ${x + 7 * s},${y - 1.5 * s} ${x + 0.3},${y + 4 * s}`;
      mk('path', { d: hp + 'Z', fill: '#ef8f9f', filter: wash }, g);
      ink(hp, { w: 1.4, start: 0.7, end: 0.4, wob: 0.15, seed: fSeed }, g);
      floaters.push({ g, born: performance.now(), life: 1300, kind: 'heart', x, y, dx: ((fSeed * 7) % 11) - 5 });
    }

    // nuvenzinha de pincel que disfarça a troca de pose
    function puff() {
      for (let i = 0; i < 6; i++) {
        fSeed++;
        const a = (i / 6) * Math.PI * 2 + 0.4, x = 150 + Math.cos(a) * 52, y = 186 + Math.sin(a) * 30;
        const g = mk('g', {}, fxG);
        const r = 6 + (fSeed % 3) * 2;
        mk('path', { d: B.blob(x, y, r, r * 0.8, 0, fSeed, 0.15), fill: st.paper, opacity: 0.9 }, g);
        ink(`M${x - r},${y} C${x - r},${y - r * 0.9} ${x + r},${y - r * 0.9} ${x + r},${y + 1}`, { w: 1.8, start: 0.7, end: 0.2, wob: 0.2, seed: fSeed }, g);
        floaters.push({ g, born: performance.now() + 120, life: 700, kind: 'puff', x, y, dx: Math.cos(a) * 14, dy: Math.sin(a) * 10 });
      }
    }

    let kbShake = 0, mouseShake = 0;

    // ---------- estado e entradas ----------
    const held = new Map();
    let onMouse = false, lastMouseAct = -1e9, lastFrac = null, lastMouseLegKey = -1e9, mouseDown = 0, wheelTap = 0;
    let pointer = null, dil = 0.3, bob = 0, lidV = 0, nextBlink = performance.now() + 1500 + Math.random() * 2000, blinkUntil = 0;
    let mode = 'awake', petting = false, petDir = 0, headR = 0, blushV = 0, shakeAt = -1e9;
    let covering = false; // campo de senha com foco: as duas patas cobrem os olhos
    // corpo vivo: inclina para o lado da pata em uso, cabeça segue o cursor, respira
    // lean: inclinação do tronco em graus. Não é rotação: o tronco "estica" para o lado
    // (cisalhamento a partir da base), então a base fica parada e pés e cauda continuam presos.
    let lean = 0, headX = 0, headY = 0, tilt = 0, dip = 0;
    const MOUSE_LEAN = 17; // usando o mouse, o tronco estica nessa inclinação na direção dele
    // digitando: olha para a tecla apertada
    let lastKeyAt = -1e9, lastKeyPos = [150, 247];
    const LOOK_KEYS_MS = 700;
    const BASE = [150, 212];
    // ponto do tronco depois da "esticada": anda para o lado proporcionalmente à altura acima da base
    const skewPt = ([x, y], deg) => [x + Math.tan((-deg * Math.PI) / 180) * (y - BASE[1]), y];
    const shoulder = { L: SHOULDER.L.slice(), R: SHOULDER.R.slice() };
    // pose visível e transição
    let visual = 'awake', prevVisual = null, transAt = -1e9, transKind = 'stretch';
    const TRANS_MS = 750;
    let nextZ = 0, nextHeart = 0;

    const HOME = { L: ['KeyA', 'KeyS', 'KeyD', 'KeyF', 'KeyE', 'KeyR'], R: ['KeyJ', 'KeyK', 'KeyL', 'KeyI', 'KeyO', 'KeyU'] };
    const keyFor = (code, side) => (code && KEYS[code]) || KEYS[HOME[side || 'R'][(Math.random() * 6) | 0]];
    function keyDown(code, side, privacy) {
      const k = keyFor(privacy ? null : code, side || (KEYS[code] && KEYS[code].side));
      const leg = LEG_OF[side || k.side];
      const key = privacy || !code ? 'priv' + leg + Math.random() : code;
      if (held.has(key)) return;
      const lit = !privacy && !!KEYS[code];
      held.set(key, { k, s: leg, t: performance.now(), lit });
      if (lit) k.el.setAttribute('fill', st.lit);
      k.el.setAttribute('transform', 'translate(0 1.2)');
      legs[leg].tx = k.cx; legs[leg].ty = k.cy; legs[leg].last = performance.now();
      if (leg === mouseLeg) { onMouse = false; lastMouseLegKey = performance.now(); }
      bob = 1.4; dip = 1; kbShake = 1;
      lastKeyAt = performance.now(); lastKeyPos = [k.cx, k.cy];
      chip(privacy || !code ? ((side || k.side) === 'L' ? 'esq.' : 'dir.') : labelOf(code), k.cx, k.cy - 15);
    }
    function keyUp(code) {
      let h = held.get(code), key = code;
      if (!h) for (const [k, v] of held) if (k.startsWith('priv')) { h = v; key = k; break; }
      if (!h) return;
      held.delete(key);
      if (h.lit) h.k.el.setAttribute('fill', h.k.cap);
      h.k.el.removeAttribute('transform');
      legs[h.s].last = performance.now();
    }
    function releaseAll() {
      for (const [k, v] of held) { if (v.lit) v.k.el.setAttribute('fill', v.k.cap); v.k.el.removeAttribute('transform'); held.delete(k); }
    }
    const sideBusy = (s) => { for (const h of held.values()) if (h.s === s) return true; return false; };
    function mouseActive() {
      if (performance.now() - lastMouseLegKey > 350 && !sideBusy(mouseLeg)) onMouse = true;
      lastMouseAct = performance.now();
      legs[mouseLeg].last = performance.now();
    }
    function mouseBtn(b, down) {
      if (down) { mouseShake = 1; mouseActive(); mouseDown++; } else mouseDown = Math.max(0, mouseDown - 1);
      const el = mouse.btn[b === 2 ? 2 : 1];
      if (el) el.setAttribute('opacity', down ? 0.8 : 0);
    }
    function wheel() { mouseActive(); wheelTap = 1; mouse.spin = 1; mouseShake = Math.max(mouseShake, 0.6); }
    function setPointer(x, y, frac) {
      pointer = [x, y];
      if (frac) {
        // cursor andou → a pata vai segurar o mouse
        if (lastFrac && Math.hypot(frac[0] - lastFrac[0], frac[1] - lastFrac[1]) > 0.0015) mouseActive();
        lastFrac = frac;
        // espelhado: o gato mexe o mouse do ponto de vista dele
        mouse.tx = MB[0] - clamp(frac[0] - 0.5, -0.5, 0.5) * 12;
        mouse.ty = MB[1] - clamp(frac[1] - 0.5, -0.5, 0.5) * 5;
      }
    }
    // pata direita do gato (perna da esquerda na tela) descansa no J; a esquerda, no F
    const restPos = (s) => REST[s];

    // ---------- trocas de pose ----------
    function goVisual(v, kind) {
      if (v === visual) return;
      prevVisual = visual; visual = v; transAt = performance.now(); transKind = kind;
      puff();
    }
    function sleep(pose) {
      const p = POSES[pose] ? pose : POSE_NAMES[(Math.random() * POSE_NAMES.length) | 0];
      mode = 'sleep'; petting = false; releaseAll();
      goVisual(p, visual === 'awake' ? 'stretch' : 'spin');
      nextZ = performance.now() + 900;
      return p;
    }
    function turn() {
      if (mode !== 'sleep') return null;
      const others = POSE_NAMES.filter((n) => n !== visual);
      const p = others[(Math.random() * others.length) | 0];
      goVisual(p, 'spin');
      return p;
    }
    function wake(strong) {
      const was = mode;
      mode = 'awake';
      goVisual('awake', 'stretch');
      if (strong && was === 'sleep') shakeAt = performance.now() + 250;
    }
    function daydream() { mode = 'daydream'; goVisual('awake', 'stretch'); }
    function setDrowsy(v) { if (mode === 'awake' || mode === 'drowsy') mode = v ? 'drowsy' : 'awake'; }

    // alpha e transformação de cada camada durante a troca
    function layerLook(name, t) {
      const p = clamp((t - transAt) / TRANS_MS, 0, 1);
      const isCur = name === visual, isPrev = name === prevVisual && p < 1;
      if (!isCur && !isPrev) return null;
      if (p >= 1) return { a: 1, tf: '' };
      const pivot = [150, 222];
      if (isCur) {
        const a = smooth(0.3, 0.75, p);
        const s = transKind === 'spin' ? 1 : 0.9 + 0.1 * backOut(clamp((p - 0.3) / 0.7, 0, 1));
        const r = transKind === 'spin' ? -9 * (1 - smooth(0.3, 1, p)) : 0;
        return { a, tf: `translate(${pivot}) rotate(${r.toFixed(2)}) scale(${s.toFixed(3)}) translate(${-pivot[0]} ${-pivot[1]})` };
      }
      const a = 1 - smooth(0.25, 0.65, p);
      if (transKind === 'spin') return { a, tf: `translate(${pivot}) rotate(${(9 * smooth(0, 0.7, p)).toFixed(2)}) translate(${-pivot[0]} ${-pivot[1]})` };
      // espreguiçada: estica para cima e afina
      const k = Math.sin(Math.PI * clamp(p / 0.65, 0, 1));
      return { a, tf: `translate(${pivot}) scale(${(1 - 0.06 * k).toFixed(3)} ${(1 + 0.12 * k).toFixed(3)}) translate(${-pivot[0]} ${-pivot[1]})` };
    }
    const show = (el, look, extra = '') => {
      if (!look || look.a < 0.01) { el.setAttribute('visibility', 'hidden'); el.setAttribute('opacity', 0); return; }
      el.setAttribute('visibility', 'visible');
      el.setAttribute('opacity', look.a.toFixed(3));
      el.setAttribute('transform', (look.tf + ' ' + extra).trim());
    };

    function frame(t) {
      mouse.x += (mouse.tx - mouse.x) * 0.2;
      mouse.y += (mouse.ty - mouse.y) * 0.2;
      // tremidinha ao apertar
      kbShake *= 0.82; mouseShake *= 0.82;
      const kj = kbShake * 1.3, mj = mouseShake * 1.4;
      kbG.setAttribute('transform', kj > 0.02 ? `translate(${(Math.sin(t * 0.11) * kj).toFixed(2)} ${(Math.cos(t * 0.13) * kj * 0.6).toFixed(2)}) rotate(${(Math.sin(t * 0.09) * kj * 0.5).toFixed(2)} 150 247)` : '');
      mouseG.setAttribute('transform', `translate(${(mouse.x - MB[0] + Math.sin(t * 0.12) * mj).toFixed(2)} ${(mouse.y - MB[1] + Math.cos(t * 0.14) * mj * 0.6).toFixed(2)}) rotate(${(Math.sin(t * 0.1) * mj * 2).toFixed(2)} ${MB[0]} ${MB[1]})`);
      mouse.spin *= 0.85;
      mouse.wheel.setAttribute('opacity', (0.75 - mouse.spin * 0.5).toFixed(2));

      // ----- efeitos que flutuam -----
      for (let i = floaters.length - 1; i >= 0; i--) {
        const c = floaters[i], age = (t - c.born) / c.life;
        if (age >= 1) { c.g.remove(); floaters.splice(i, 1); continue; }
        if (age < 0) { c.g.setAttribute('opacity', 0); continue; }
        if (c.kind === 'chip') {
          const pop = age < 0.12 ? 0.7 + (age / 0.12) * 0.35 : 1.05 - Math.min(0.05, (age - 0.12) * 0.3);
          const rise = -14 * (1 - Math.pow(1 - age, 2));
          c.g.setAttribute('transform', `translate(0 ${rise.toFixed(2)}) translate(${c.x} ${c.y}) scale(${pop.toFixed(3)}) translate(${-c.x} ${-c.y})`);
          c.g.setAttribute('opacity', (age < 0.6 ? 1 : 1 - (age - 0.6) / 0.4).toFixed(2));
        } else if (c.kind === 'puff') {
          c.g.setAttribute('transform', `translate(${(c.dx * age).toFixed(2)} ${(c.dy * age - age * 6).toFixed(2)}) translate(${c.x} ${c.y}) scale(${(0.5 + age * 0.8).toFixed(3)}) translate(${-c.x} ${-c.y})`);
          c.g.setAttribute('opacity', (age < 0.3 ? age / 0.3 : 1 - (age - 0.3) / 0.7).toFixed(2));
        } else if (c.kind === 'z') {
          c.g.setAttribute('transform', `translate(${(c.dx * age * 14 + Math.sin(age * 9) * 2).toFixed(2)} ${(-age * 30).toFixed(2)})`);
          c.g.setAttribute('opacity', (age < 0.25 ? age / 0.25 : 1 - (age - 0.25) / 0.75).toFixed(2));
        } else {
          c.g.setAttribute('transform', `translate(${(c.dx * age).toFixed(2)} ${(-age * 30).toFixed(2)}) translate(${c.x} ${c.y}) scale(${(0.6 + age * 0.5).toFixed(3)}) translate(${-c.x} ${-c.y})`);
          c.g.setAttribute('opacity', (age < 0.2 ? age / 0.2 : 1 - (age - 0.2) / 0.8).toFixed(2));
        }
      }

      // ----- poses -----
      const breath = Math.sin(t / 1650) * (mode === 'sleep' ? 0.024 : 0.011);
      const breathTf = (by) => `translate(150 ${by}) scale(${(1 - breath * 0.4).toFixed(4)} ${(1 + breath).toFixed(4)}) translate(-150 ${-by})`;
      for (const n of POSE_NAMES) if (poseG[n]) show(poseG[n].outer, layerLook(n, t), breathTf(226));
      const awakeLook = layerLook('awake', t);
      for (const n of AWAKE_LAYERS) show(W[n], awakeLook);
      if (mode === 'sleep' && visual !== 'awake' && t > nextZ) {
        const [zx, zy] = POSES[visual].z;
        zee(hand === 'canhoto' ? 300 - zx : zx, zy);
        nextZ = t + 1100 + Math.random() * 500;
      }
      // balão de sonho
      const dreaming = mode === 'daydream' && visual === 'awake';
      const bt = parts.bubbleV = lerp(parts.bubbleV || 0, dreaming ? 1 : 0, 0.07);
      if (bt < 0.01) bubble.setAttribute('visibility', 'hidden');
      else {
        bubble.setAttribute('visibility', 'visible');
        bubble.setAttribute('opacity', bt.toFixed(3));
        bubble.setAttribute('transform', `translate(206 72) scale(${(0.6 + 0.4 * bt).toFixed(3)}) translate(-206 -72)`);
        if (parts.fish) parts.fish.setAttribute('transform', `translate(0 ${(Math.sin(t / 500) * 1.8).toFixed(2)}) rotate(${(Math.sin(t / 700) * 5).toFixed(2)} 245 33)`);
      }
      // carinho: corações
      if (petting && t > nextHeart) { heart(150 + (Math.random() * 60 - 30), 34 + Math.random() * 10); nextHeart = t + 380; }

      // ----- corpo sentado -----
      const sm = svg.getScreenCTM();
      const ps = pointer && sm ? new DOMPoint(pointer[0], pointer[1]).matrixTransform(sm.inverse()) : null;
      const alert = mode === 'awake' || mode === 'drowsy';
      const fx2 = ps ? clamp((ps.x - 150) / 260, -1, 1) : 0, fy2 = ps ? clamp((ps.y - 90) / 220, -1, 1) : 0;
      const recent = (s) => sideBusy(s) || t - legs[s].last < 450;
      let leanT = ((recent('R') ? 1 : 0) - (recent('L') ? 1 : 0)) * 2.6 + (alert ? fx2 * 1.3 : 0);
      if (petting) leanT = -2 * (petDir || 1);
      const usingMouse = !petting && !covering && onMouse && !sideBusy(mouseLeg) && (mouseDown > 0 || t - lastMouseAct < MOUSE_HOLD);
      const toward = mouseLeg === 'L' ? -1 : 1;
      if (usingMouse) leanT = toward * MOUSE_LEAN + (alert ? fx2 * 1.3 : 0);
      if (covering) leanT = 0;
      lean += (leanT - lean) * 0.07;
      dip *= 0.8;
      const purr = petting ? Math.sin(t * 0.9) * 0.35 : 0;
      bodyG.setAttribute('transform', `translate(${purr.toFixed(2)} ${(dip * 1.1).toFixed(2)}) translate(${BASE}) skewX(${(-lean).toFixed(2)}) scale(${(1 - breath * 0.4).toFixed(4)} ${(1 + breath).toFixed(4)}) translate(${-BASE[0]} ${-BASE[1]})`);
      for (const s of ['L', 'R']) {
        const p2 = skewPt(SHOULDER[s], lean);
        shoulder[s] = [p2[0] + purr, p2[1] + dip * 1.1 - breath * 60];
      }
      wheelTap *= 0.85;
      // onde estão os olhos agora (a cabeça acompanha a inclinação do tronco)
      const neckNow = skewPt(HEAD_PIVOT, lean);
      for (const s of ['L', 'R']) {
        const L = legs[s], busy = sideBusy(s);
        let tgt, pressed;
        const holdMouse = s === mouseLeg && onMouse && !busy && (mouseDown > 0 || t - lastMouseAct < MOUSE_HOLD);
        let lift;
        if (covering) {
          const [ex, ey] = EYES[s === 'L' ? 0 : 1];
          tgt = [ex + neckNow[0] - HEAD_PIVOT[0] + headX, ey + neckNow[1] - HEAD_PIVOT[1] + headY + 7]; pressed = false; lift = 0;
        } else if (holdMouse) { tgt = [mouse.x, mouse.y - 4 * MOUSE_SCALE]; pressed = mouseDown > 0; lift = pressed ? 1 : -2; }
        else if (!busy && t - L.last > 700) { tgt = restPos(s); pressed = false; lift = 0; if (s === mouseLeg) onMouse = false; }
        else { tgt = [L.tx, L.ty]; pressed = busy; lift = pressed ? 1 : -4; }
        L.x += (tgt[0] - L.x) * 0.36;
        L.y += (tgt[1] + lift + (holdMouse ? wheelTap * 2 : 0) - L.y) * 0.36;
        drawLeg(s, L.x, L.y, pressed, covering);
      }
      drawTail(t, mode === 'daydream' ? 1.8 : petting ? 0.55 : 1);

      // cabeça: segue o cursor, chacoalha ao acordar, olha para cima sonhando
      bob *= 0.78;
      headR += ((petting ? -7 * (petDir || 1) : 0) - headR) * 0.12;
      const typing = alert && !petting && (held.size > 0 || t - lastKeyAt < LOOK_KEYS_MS);
      const kx = clamp((lastKeyPos[0] - 150) / 260, -1, 1);
      const hxT = covering ? 0 : typing ? kx * 6 : alert && !petting ? fx2 * 5 : 0;
      const hyT = covering ? 3 : typing ? 4.5 : alert && !petting ? fy2 * 3 : mode === 'daydream' ? -4 : 0;
      const tlT = covering ? 0 : typing ? kx * 5 : alert && !petting ? fx2 * 5 : mode === 'daydream' ? 4 : 0;
      headX += (hxT - headX) * 0.1;
      headY += (hyT - headY) * 0.1;
      tilt += (tlT - tilt) * 0.08;
      const sp = (t - shakeAt) / 620;
      const shake = sp > 0 && sp < 1 ? Math.sin(sp * Math.PI * 5) * 11 * (1 - sp) : 0;
      const neck = skewPt(HEAD_PIVOT, lean);
      head.setAttribute('transform',
        `translate(${(neck[0] - HEAD_PIVOT[0] + headX + purr).toFixed(2)} ${(neck[1] - HEAD_PIVOT[1] + headY + bob + dip * 1.1 - breath * 70).toFixed(2)}) ` +
        `rotate(${(headR + tilt + lean * 0.6 + shake).toFixed(2)} ${HEAD_PIVOT})`);
      blushV += ((petting ? 0.75 : 0) - blushV) * 0.1;
      parts.blush.setAttribute('opacity', blushV.toFixed(3));

      // olhos
      let lp = null;
      const m = head.getScreenCTM();
      if (typing && m && sm) lp = new DOMPoint(lastKeyPos[0], lastKeyPos[1]).matrixTransform(sm).matrixTransform(m.inverse());
      else if (pointer && m) lp = new DOMPoint(pointer[0], pointer[1]).matrixTransform(m.inverse());
      const scale = m ? m.a : 1;
      const dist = lp ? Math.hypot(lp.x - 150, lp.y - EYES[0][1]) * scale : 500;
      dil += (clamp(1 - (dist - 40) / 550, 0, 1) - dil) * 0.08;
      if (t > nextBlink && !petting) { blinkUntil = t + 130; nextBlink = t + 2200 + Math.random() * 4200; if (Math.random() < 0.15) nextBlink = t + 300; }
      const lidT = covering || mode === 'sleep' || t < blinkUntil ? 1 : mode === 'drowsy' ? 0.45 : mode === 'daydream' ? 0.22 : 0;
      lidV += (lidT - lidV) * (lidT > lidV ? 0.6 : 0.3);
      const closed = lidV > 0.7;
      // quanto a pálpebra cobre (fração da altura do olho); acima de 0,7 vira o olho fechado
      const lidCover = clamp(lidV / 0.7, 0, 1) * 0.62;
      const pr = lerp(0.96, 1.08, dil); // a pupila quase não encolhe: fica sempre bem visível
      for (const e of parts.eyes) {
        let tx = 0, ty = 0;
        if (mode === 'daydream') { tx = 3; ty = -5; }
        else if (lp) {
          const dx = lp.x - e.x, dy = lp.y - e.y, d = Math.hypot(dx, dy) || 1, mag = 1 - Math.exp(-d / 30);
          tx = (dx / d) * mag * 8; ty = (dy / d) * mag * 5.6;
        }
        e.ox += (tx - e.ox) * 0.25; e.oy += (ty - e.oy) * 0.25;
        e.outer.setAttribute('transform', `translate(${(e.ox * 0.25).toFixed(2)} ${(e.oy * 0.25).toFixed(2)})`);
        if (lidCover > 0.01 && !closed) {
          // pálpebra de sono: quase reta, com o canto de fora um pouco mais baixo (não "bravo")
          const tf = `rotate(${(-e.rot * 0.4).toFixed(2)} ${e.x} ${e.y}) translate(0 ${(lidCover * 2 * EYE.ry).toFixed(2)})`;
          e.lidShape.setAttribute('transform', tf); e.lidLine.setAttribute('transform', tf);
          if (!e.lidOn) { e.lidWrap.setAttribute('display', 'inline'); e.lidOn = true; }
        } else if (e.lidOn) { e.lidWrap.setAttribute('display', 'none'); e.lidOn = false; }
        // o olho anda um pouco e a pupila passeia bastante dentro da íris (que a recorta)
        e.pupil.setAttribute('cx', (e.x + e.ox * 1.05).toFixed(2));
        e.pupil.setAttribute('cy', (e.y + e.oy * 0.7).toFixed(2));
        e.pupil.setAttribute('rx', (EYE.prx * pr).toFixed(2));
        e.pupil.setAttribute('ry', (EYE.pry * pr).toFixed(2));
        e.outer.setAttribute('opacity', closed || petting ? 0 : 1);
        e.closed.setAttribute('opacity', closed && !petting ? 1 : 0);
        e.happy.setAttribute('opacity', petting ? 1 : 0);
      }
    }

    function setHand(h) {
      hand = h === 'canhoto' ? 'canhoto' : 'destro';
      MB = MOUSE_SPOT[hand];
      kbCx = kbCenter(hand);
      mouseLeg = hand === 'destro' ? 'L' : 'R';
      releaseAll();
      Object.assign(mouse, { x: MB[0], y: MB[1], tx: MB[0], ty: MB[1] });
      onMouse = false;
      buildKeyboard(); // o teclado muda de lado junto com o mouse
      buildMouse();
      applyMirror();
    }
    function setCoat(spec) { coat = resolveCoat(spec); releaseAll(); buildAll(); }
    function setGear(g) { Object.assign(st, g || {}); releaseAll(); buildAll(); }

    return {
      frame, keyDown, keyUp, mouseBtn, wheel, setPointer, setCoat, setHand, setGear, releaseAll,
      sleep, turn, wake, daydream, setDrowsy,
      setPetting: (v, dir = 0) => { petting = v; petDir = dir; if (v) nextHeart = 0; },
      setCovering: (v) => { covering = !!v; if (covering) { releaseAll(); onMouse = false; } },
      get covering() { return covering; },
      get mode() { return mode; },
      get pose() { return visual; },
      // algo animando rápido (troca de pose, tremidinha do teclado/mouse)? Pede mais quadros por segundo.
      get busy() { return performance.now() - transAt < TRANS_MS || kbShake > 0.02 || mouseShake > 0.02; },
      get headHit() { return parts.headHit; },
    };
  }

  // Anima o gato numa taxa de quadros escolhida a cada instante por `fpsFor(t)`.
  // Desenhar um quadro é o que pesa (filtros de pincel), e telas de 120/165 Hz chamariam
  // o desenho mais de 100x por segundo. A animação é calculada em passos fixos de 60 Hz,
  // então os movimentos têm a mesma velocidade em qualquer taxa. `paused()` → não desenha nada.
  function animate(cat, fpsFor, paused) {
    const STEP = 1000 / 60;
    let simT = 0, nextDraw = 0, timer = 0;
    // Nas taxas baixas (parado, dormindo) o laço "dorme" (setTimeout) entre um desenho e outro,
    // em vez de pedir um quadro a cada atualização da tela: em monitores de 144/165 Hz cada
    // pedido acorda o processo gráfico mesmo sem nada para desenhar. Nas taxas altas usa
    // requestAnimationFrame direto, porque o temporizador do Windows (~16 ms) atrasaria os quadros.
    const wakeAt = (ms) => { clearTimeout(timer); timer = setTimeout(() => { timer = 0; requestAnimationFrame(loop); }, ms); };
    const schedule = (fps) => {
      const wait = nextDraw - performance.now() - 18; // acorda antes e acerta no quadro certo
      if (fps <= 30 && wait > 4) wakeAt(wait); else requestAnimationFrame(loop);
    };
    const loop = (t) => {
      if (document.hidden || (paused && paused())) { simT = 0; wakeAt(200); return; }
      const fps = fpsFor(t), iv = 1000 / fps;
      nextDraw = Math.min(nextDraw, t + iv); // a taxa subiu (mexeu o mouse): não espera o intervalo antigo
      if (t < nextDraw - 2) { schedule(fps); return; }
      // compasso acumulado: em telas de 144/165 Hz a média fecha na taxa pedida
      nextDraw = t - nextDraw > iv ? t + iv : nextDraw + iv;
      if (!simT || t - simT > 250) simT = t - STEP; // começo, ou voltou de uma pausa longa
      // passos fixos de 60 Hz: o tempo que sobra fica para o próximo desenho (nada se perde)
      const steps = Math.max(1, Math.floor((t - simT) / STEP));
      for (let k = 1; k < steps; k++) cat.frame(simT + k * STEP);
      cat.frame(t);
      simT += steps * STEP;
      schedule(fps);
    };
    requestAnimationFrame(loop);
    // quando volta a ter movimento (mouse, tecla), acorda na hora em vez de esperar o laço
    return { poke() { if (timer) { nextDraw = 0; wakeAt(0); } } };
  }

  const api = { createSumiCat, animate, COATS, POSES, POSE_NAMES, resolveCoat, spotColors, STYLE, VIEW };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.SumiCat = api;
})(typeof self !== 'undefined' ? self : this);

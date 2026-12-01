// Pincel: transforma uma linha central (path com M, L, Q, C absolutos)
// num traço de nanquim que engrossa e afina, com começo arredondado e fim em ponta.
(function (root) {
  'use strict';

  function parse(d) {
    const toks = d.match(/[MLQC]|-?\d*\.?\d+(?:e-?\d+)?/gi) || [];
    let i = 0, cmd = 'M', cur = [0, 0];
    const segs = [];
    const num = () => parseFloat(toks[i++]);
    while (i < toks.length) {
      if (/^[MLQC]$/i.test(toks[i])) cmd = toks[i++].toUpperCase();
      if (cmd === 'M') { cur = [num(), num()]; cmd = 'L'; continue; }
      if (cmd === 'L') { const p = [num(), num()]; segs.push(['L', cur, p]); cur = p; }
      else if (cmd === 'Q') { const c = [num(), num()], p = [num(), num()]; segs.push(['Q', cur, c, p]); cur = p; }
      else if (cmd === 'C') { const c1 = [num(), num()], c2 = [num(), num()], p = [num(), num()]; segs.push(['C', cur, c1, c2, p]); cur = p; }
      else i++;
    }
    return segs;
  }

  function at(s, t) {
    const u = 1 - t;
    if (s[0] === 'L') return [s[1][0] * u + s[2][0] * t, s[1][1] * u + s[2][1] * t];
    if (s[0] === 'Q') {
      const a = u * u, b = 2 * u * t, c = t * t;
      return [a * s[1][0] + b * s[2][0] + c * s[3][0], a * s[1][1] + b * s[2][1] + c * s[3][1]];
    }
    const a = u * u * u, b = 3 * u * u * t, c = 3 * u * t * t, e = t * t * t;
    return [a * s[1][0] + b * s[2][0] + c * s[3][0] + e * s[4][0], a * s[1][1] + b * s[2][1] + c * s[3][1] + e * s[4][1]];
  }

  // Pontos igualmente espaçados ao longo do caminho.
  function points(d, spacing) {
    const dense = [];
    for (const s of parse(d)) {
      const n = 24;
      for (let k = dense.length ? 1 : 0; k <= n; k++) dense.push(at(s, k / n));
    }
    if (dense.length < 2) return dense;
    const cum = [0];
    for (let k = 1; k < dense.length; k++) cum.push(cum[k - 1] + Math.hypot(dense[k][0] - dense[k - 1][0], dense[k][1] - dense[k - 1][1]));
    const L = cum[cum.length - 1];
    const n = Math.max(3, Math.ceil(L / spacing));
    const out = [];
    let j = 0;
    for (let k = 0; k <= n; k++) {
      const target = (L * k) / n;
      while (j < cum.length - 2 && cum[j + 1] < target) j++;
      const seg = cum[j + 1] - cum[j] || 1;
      const f = (target - cum[j]) / seg;
      out.push([dense[j][0] + (dense[j + 1][0] - dense[j][0]) * f, dense[j][1] + (dense[j + 1][1] - dense[j][1]) * f]);
    }
    out.L = L;
    return out;
  }

  // Ruído suave (sempre igual para a mesma semente, para o traço não "tremer").
  function noise(seed, x) {
    const h = (n) => { const s = Math.sin(n * 127.1 + seed * 311.7) * 43758.5453; return s - Math.floor(s); };
    const i = Math.floor(x), f = x - i, u = f * f * (3 - 2 * f);
    return h(i) * (1 - u) + h(i + 1) * u;
  }

  const ease = (x) => Math.sin((Math.min(1, Math.max(0, x)) * Math.PI) / 2);
  const f1 = (n) => n.toFixed(1);

  /**
   * o.w      espessura máxima
   * o.start  espessura relativa no começo (0..1)  · o.tin  fração do traço até engrossar
   * o.end    espessura relativa no fim            · o.tout fração final que afina
   * o.wob    variação de pressão                  · o.seed semente
   */
  function stroke(d, o = {}) {
    const w = o.w ?? 3, start = o.start ?? 0.55, end = o.end ?? 0.06;
    const tin = o.tin ?? 0.12, tout = o.tout ?? 0.4, wob = o.wob ?? 0.22, seed = o.seed ?? 1;
    const pts = points(d, o.spacing ?? 1.4);
    const n = pts.length;
    if (n < 2) return '';
    const Lp = [], Rp = [];
    let hw0 = 0, hwN = 0, t0 = [1, 0], tN = [1, 0];
    for (let i = 0; i < n; i++) {
      const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)];
      let tx = b[0] - a[0], ty = b[1] - a[1];
      const tl = Math.hypot(tx, ty) || 1;
      tx /= tl; ty /= tl;
      const t = i / (n - 1);
      let prof = t < tin ? start + (1 - start) * ease(t / tin) : 1;
      if (t > 1 - tout) prof *= end + (1 - end) * ease((1 - t) / tout);
      const press = 1 + wob * (noise(seed, (t * pts.L) / 14) - 0.5) * 2;
      let hw = (w / 2) * prof * press;
      if (o.tuft && t > (o.tuft.from ?? 0.1)) {
        const k = (t * pts.L) / o.tuft.period, ti = Math.floor(k), fr = k - ti;
        const amp = o.tuft.amp * (0.7 + 0.6 * noise(o.tuft.seed || 1, ti * 1.7));
        const bump = fr < 0.7 ? Math.pow(fr / 0.7, 2) : Math.pow((1 - fr) / 0.3, 1.4);
        hw += amp * bump * Math.min(1, (t - (o.tuft.from ?? 0.1)) / 0.08);
      }
      Lp.push([pts[i][0] - ty * hw, pts[i][1] + tx * hw]);
      Rp.push([pts[i][0] + ty * hw, pts[i][1] - tx * hw]);
      if (i === 0) { hw0 = hw; t0 = [tx, ty]; }
      if (i === n - 1) { hwN = hw; tN = [tx, ty]; }
    }
    const p0 = pts[0], pN = pts[n - 1];
    let s = 'M' + f1(Lp[0][0]) + ',' + f1(Lp[0][1]);
    for (let i = 1; i < n; i++) s += 'L' + f1(Lp[i][0]) + ',' + f1(Lp[i][1]);
    s += 'Q' + f1(pN[0] + tN[0] * hwN * 1.4) + ',' + f1(pN[1] + tN[1] * hwN * 1.4) + ' ' + f1(Rp[n - 1][0]) + ',' + f1(Rp[n - 1][1]);
    for (let i = n - 2; i >= 0; i--) s += 'L' + f1(Rp[i][0]) + ',' + f1(Rp[i][1]);
    s += 'Q' + f1(p0[0] - t0[0] * hw0 * 1.4) + ',' + f1(p0[1] - t0[1] * hw0 * 1.4) + ' ' + f1(Lp[0][0]) + ',' + f1(Lp[0][1]) + 'Z';
    return s;
  }

  // Granulado de aquarela: escurece levemente a cor em pontinhos, SEM deixar o fundo vazar.
  // É o mesmo ruído em todo lugar (mesmas coordenadas → mesmo desenho), então partes vizinhas combinam.
  const grain = (input) => `
        <feTurbulence type="fractalNoise" baseFrequency="0.75" numOctaves="2" seed="7" result="gn"/>
        <feColorMatrix in="gn" type="matrix" values="0.2 0 0 0 0.84  0.2 0 0 0 0.84  0.2 0 0 0 0.84  0 0 0 0 1" result="gg"/>
        <feBlend in="${input}" in2="gg" mode="multiply" result="gb"/>
        <feComposite in="gb" in2="${input}" operator="in"/>`;
  const rough = (scale) => `
        <feTurbulence type="fractalNoise" baseFrequency="0.3" numOctaves="2" seed="2" result="n"/>
        <feDisplacementMap in="SourceGraphic" in2="n" scale="${scale}" xChannelSelector="R" yChannelSelector="G" result="d"/>`;

  // Filtros SVG: borda de nanquim, cor com granulado (wash) e só borda irregular (rough).
  function defs(svg, id) {
    const NS = 'http://www.w3.org/2000/svg';
    let d = svg.querySelector('defs');
    if (!d) { d = document.createElementNS(NS, 'defs'); svg.prepend(d); }
    d.insertAdjacentHTML('beforeend', `
      <filter id="${id}-ink" x="-5%" y="-5%" width="110%" height="110%">
        <feTurbulence type="fractalNoise" baseFrequency="0.6" numOctaves="2" seed="4" result="n"/>
        <feDisplacementMap in="SourceGraphic" in2="n" scale="1.5" xChannelSelector="R" yChannelSelector="G" result="d"/>
        <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="1" seed="9" result="dry"/>
        <feColorMatrix in="dry" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -3.2 3.05" result="dryA"/>
        <feComposite in="d" in2="dryA" operator="in"/>
      </filter>
      <filter id="${id}-wash" x="-5%" y="-5%" width="110%" height="110%" color-interpolation-filters="sRGB">${rough(2.4)}${grain('d')}
      </filter>
      <filter id="${id}-rough" x="-3%" y="-3%" width="106%" height="106%">${rough(2.4)}
      </filter>
      <filter id="${id}-whisk" x="-10%" y="-60%" width="120%" height="220%">
        <feTurbulence type="fractalNoise" baseFrequency="0.8" numOctaves="2" seed="11" result="n"/>
        <feDisplacementMap in="SourceGraphic" in2="n" scale="0.9" xChannelSelector="R" yChannelSelector="G" result="d"/>
        <feTurbulence type="fractalNoise" baseFrequency="1.1 0.35" numOctaves="1" seed="5" result="dry"/>
        <feColorMatrix in="dry" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -2.2 2.25" result="dryA"/>
        <feComposite in="d" in2="dryA" operator="in"/>
      </filter>
      <filter id="${id}-soft" x="-30%" y="-100%" width="160%" height="300%">
        <feGaussianBlur stdDeviation="5"/>
      </filter>`);
  }

  // Filtro do granulado para SVGs avulsos (as "folhas" de pelo).
  const grainFilter = (fid) => `<filter id="${fid}" filterUnits="userSpaceOnUse" x="-20" y="-20" width="340" height="325" color-interpolation-filters="sRGB">${grain('SourceGraphic')}</filter>`;

  // Mancha orgânica: elipse "amassada" com ruído, contorno suave.
  function blob(cx, cy, rx, ry, rot = 0, seed = 1, amt = 0.22) {
    const n = 9, pts = [];
    const cr = Math.cos((rot * Math.PI) / 180), sr = Math.sin((rot * Math.PI) / 180);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      const k = 1 + (noise(seed, i * 1.7) - 0.5) * 2 * amt;
      const x = Math.cos(a) * rx * k, y = Math.sin(a) * ry * k;
      pts.push([cx + x * cr - y * sr, cy + x * sr + y * cr]);
    }
    let d = '';
    for (let i = 0; i < n; i++) {
      const p0 = pts[(i - 1 + n) % n], p1 = pts[i], p2 = pts[(i + 1) % n], p3 = pts[(i + 2) % n];
      if (!i) d = 'M' + f1(p1[0]) + ',' + f1(p1[1]);
      const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
      const c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
      d += 'C' + f1(c1[0]) + ',' + f1(c1[1]) + ' ' + f1(c2[0]) + ',' + f1(c2[1]) + ' ' + f1(p2[0]) + ',' + f1(p2[1]);
    }
    return d + 'Z';
  }

  const api = { stroke, points, defs, noise, blob, grainFilter };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Brush = api;
})(typeof self !== 'undefined' ? self : this);

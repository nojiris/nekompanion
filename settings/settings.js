// Janela de ajustes. Cada mudança vai direto para o processo principal,
// que salva e repassa para o gato.
(() => {
  'use strict';
  const api = window.gato;
  const P = window.GATO_PRESETS;
  const S = window.SumiCat;
  const $ = (id) => document.getElementById(id);
  const NS = 'http://www.w3.org/2000/svg';
  let cfg = null;

  const esc = (s) => String(s).replace(/[&<>"']/g, (m) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
  const coatSpec = () => (cfg.coat && cfg.coat.base ? cfg.coat : { ...P.DEFAULT_COAT });

  // Envia no máximo ~20x por segundo enquanto arrasta um seletor de cor.
  let pending = null, timer = 0;
  function push(patch) {
    pending = Object.assign(pending || {}, patch);
    if (!timer) timer = setTimeout(() => { api.setConfig(pending); pending = null; timer = 0; }, 50);
  }

  // ---------- gato de prévia (animado) ----------
  // Taxa adaptativa: 60 quadros/s com o mouse mexendo, menos quando parada,
  // e nenhum quando a prévia sai da área visível (rolando a página).
  const preview = S.createSumiCat($('preview'), { coat: 'tricolor' });
  let lastMove = 0, previewOnScreen = true;
  addEventListener('pointermove', (e) => {
    lastMove = performance.now();
    if (anim) anim.poke();
    preview.setPointer(e.clientX, e.clientY, [e.clientX / innerWidth, e.clientY / innerHeight]);
  });
  new IntersectionObserver(([e]) => { previewOnScreen = e.isIntersecting; }).observe($('preview'));
  // parada: 10 quadros/s; com a janela de Ajustes em segundo plano: 5 (a prévia é tão pesada quanto o gato)
  const anim = S.animate(preview, (t) => (preview.busy || t - lastMove < 1500 ? 60 : document.hasFocus() ? 10 : 5), () => !previewOnScreen);

  // ---------- pelagens prontas (miniaturas paradas) ----------
  // Cada miniatura é desenhada uma vez num SVG de rascunho e pintada num <canvas> (bitmap).
  // Deixar 24 gatos SVG na página (mesmo como <img>) fazia o navegador refazer centenas de
  // filtros de pincel a cada passada de mouse, rolagem ou quadro da prévia ao lado.
  const [, , VW, VH] = S.VIEW; const TW = 160, TH = Math.round((160 * VH) / VW); // tamanho de desenho da miniatura (antes da densidade da tela)
  const thumbs = {};
  const scratch = document.createElementNS(NS, 'svg');
  scratch.setAttribute('aria-hidden', 'true');
  scratch.style.cssText = 'position:absolute;left:-10000px;top:0;width:' + VW + 'px;height:' + VH + 'px;pointer-events:none';
  document.body.appendChild(scratch);

  function buildPresets() {
    const box = $('presets');
    for (const [k, c] of Object.entries(S.COATS)) {
      const b = document.createElement('button');
      const canvas = document.createElement('canvas');
      b.appendChild(canvas);
      b.insertAdjacentHTML('beforeend', `<span>${esc(c.label)}</span>`);
      b.onclick = () => api.setConfig({ coat: { base: k, over: {}, spots: {} }, coatName: c.label });
      box.appendChild(b);
      thumbs[k] = { b, canvas };
    }
  }

  async function paintThumb(canvas, coat) {
    const img = new Image();
    img.src = thumbURL(coat);
    await img.decode();
    const k = Math.min(3, Math.max(1, devicePixelRatio || 1));
    canvas.width = Math.round(TW * k);
    canvas.height = Math.round(TH * k);
    canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
  }
  function thumbURL(coat) {
    const cat = S.createSumiCat(scratch, { coat, hand: cfg.hand, gear: cfg.gear, lite: true });
    cat.frame(performance.now());
    cat.frame(performance.now() + 16);
    const svg = scratch.cloneNode(true);
    svg.removeAttribute('style');
    svg.removeAttribute('aria-hidden');
    svg.setAttribute('xmlns', NS);
    svg.setAttribute('width', VW);
    svg.setAttribute('height', VH);
    return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(new XMLSerializer().serializeToString(svg));
  }

  let thumbKey = null, thumbGen = 0, thumbTimer = 0;
  function drawThumbs() {
    for (const [k, th] of Object.entries(thumbs)) {
      th.b.classList.toggle('on', coatSpec().base === k && cfg.coatName === S.COATS[k].label);
    }
    const key = JSON.stringify([cfg.hand, cfg.gear]);
    if (key === thumbKey) return;
    // na primeira vez desenha já; depois espera a pessoa parar de arrastar o seletor de cor
    const first = thumbKey === null;
    thumbKey = key;
    clearTimeout(thumbTimer);
    thumbTimer = setTimeout(renderThumbs, first ? 0 : 300);
  }
  async function renderThumbs() {
    const gen = ++thumbGen;
    for (const [k, th] of Object.entries(thumbs)) {
      if (gen !== thumbGen) return; // mudou de novo no meio: a rodada nova assume
      try { await paintThumb(th.canvas, k); } catch (e) { console.warn('miniatura', k, e); }
      await new Promise((r) => setTimeout(r)); // uma por vez, sem travar a janela
    }
    scratch.innerHTML = '';
  }

  // ---------- misturar cores ----------
  function buildCoatPickers() {
    const box = $('coatPickers');
    const spec = coatSpec();
    const resolved = S.resolveCoat(spec);
    const base = S.COATS[spec.base] || S.COATS.tricolor;
    box.innerHTML = '';
    box.dataset.base = spec.base;
    const add = (label, value, onInput) => {
      const row = document.createElement('label');
      row.innerHTML = `<span>${esc(label)}</span>`;
      const input = document.createElement('input');
      input.type = 'color';
      input.value = value;
      input.addEventListener('input', () => onInput(input.value));
      row.appendChild(input);
      box.appendChild(row);
      return input;
    };
    const setOver = (k, v) => {
      const s = coatSpec();
      push({ coat: { base: s.base, over: { ...(s.over || {}), [k]: v }, spots: { ...(s.spots || {}) } }, coatName: $('coatName').value.trim() || 'Personalizada' });
    };
    for (const [k, label] of Object.entries(P.COAT_LABELS)) {
      if (k === 'hatch' && !base.hatch) continue;
      const v = k === 'hatch' ? resolved.hatch.c : resolved[k] || resolved.tail;
      add(label, v, (val) => setOver(k, val));
    }
    S.spotColors(spec.base).forEach((orig, i) => {
      add(`Mancha ${i + 1}`, (spec.spots && spec.spots[orig]) || orig, (val) => {
        const s = coatSpec();
        push({ coat: { base: s.base, over: { ...(s.over || {}) }, spots: { ...(s.spots || {}), [orig]: val } }, coatName: $('coatName').value.trim() || 'Personalizada' });
      });
    });
  }
  $('resetCoat').onclick = () => {
    const b = coatSpec().base;
    api.setConfig({ coat: { base: b, over: {}, spots: {} }, coatName: S.COATS[b].label });
  };

  // ---------- pelagens salvas ----------
  function renderSaved() {
    const box = $('saved');
    box.innerHTML = '';
    for (const s of cfg.savedCoats || []) {
      const b = document.createElement('button');
      const c = S.resolveCoat(s.coat);
      b.innerHTML = `<i style="background:${esc(c.fur)};border-color:${esc(c.eye)}"></i>${esc(s.name)}`;
      b.classList.toggle('on', cfg.coatName === s.name);
      b.onclick = () => api.setConfig({ coat: JSON.parse(JSON.stringify(s.coat)), coatName: s.name });
      const del = document.createElement('span');
      del.setAttribute('role', 'button');
      del.className = 'del';
      del.title = 'Apagar';
      del.textContent = '×';
      del.onclick = (e) => {
        e.stopPropagation();
        api.setConfig({ savedCoats: cfg.savedCoats.filter((x) => x.name !== s.name) });
      };
      b.appendChild(del);
      box.appendChild(b);
    }
  }
  $('saveCoat').onclick = () => {
    const name = $('coatName').value.trim();
    if (!name) { $('coatName').focus(); return; }
    const list = (cfg.savedCoats || []).filter((x) => x.name !== name);
    list.push({ name, coat: JSON.parse(JSON.stringify(coatSpec())) });
    api.setConfig({ savedCoats: list, coatName: name });
  };

  // ---------- papel e nanquim ----------
  function buildGearPickers() {
    const box = $('gearPickers');
    box.innerHTML = '';
    for (const [k, label] of Object.entries(P.GEAR_LABELS)) {
      const row = document.createElement('label');
      row.innerHTML = `<span>${esc(label)}</span>`;
      const input = document.createElement('input');
      input.type = 'color';
      input.dataset.key = k;
      input.addEventListener('input', () => push({ gear: { ...(cfg.gear || P.GEAR), [k]: input.value } }));
      row.appendChild(input);
      box.appendChild(row);
    }
  }
  $('resetGear').onclick = () => api.setConfig({ gear: { ...P.GEAR } });

  // ---------- janela, mão e comportamento ----------
  for (const b of $('size').querySelectorAll('button')) b.onclick = () => api.setConfig({ size: b.dataset.v });
  for (const b of $('hand').querySelectorAll('button')) b.onclick = () => api.setConfig({ hand: b.dataset.v });
  $('opacity').addEventListener('input', (e) => push({ opacity: Number(e.target.value) }));
  $('sleepAfter').addEventListener('input', (e) => push({ sleepAfter: Number(e.target.value) }));
  for (const c of document.querySelectorAll('input[data-k]')) c.onchange = () => api.setConfig({ [c.dataset.k]: c.checked });

  const fmtTime = (s) => (s < 60 ? `${s} s` : `${Math.floor(s / 60)} min${s % 60 ? ' ' + (s % 60) + ' s' : ''}`);

  let last = {};
  function sync() {
    const spec = coatSpec();
    const coatKey = JSON.stringify(spec), gearKey = JSON.stringify(cfg.gear || {});
    if (gearKey !== last.gear) { preview.setGear(cfg.gear || P.GEAR); last.gear = gearKey; last.coat = null; }
    if (coatKey !== last.coat) { preview.setCoat(spec); last.coat = coatKey; }
    if (cfg.hand !== last.hand) { preview.setHand(cfg.hand); last.hand = cfg.hand; }
    drawThumbs();
    // recria os seletores só quando muda a pelagem base (para não atrapalhar quem está arrastando)
    if ($('coatPickers').dataset.base !== spec.base || !document.activeElement || document.activeElement.type !== 'color') buildCoatPickers();
    for (const input of $('gearPickers').querySelectorAll('input')) {
      if (document.activeElement !== input) input.value = (cfg.gear || P.GEAR)[input.dataset.key];
    }
    renderSaved();
    if (document.activeElement !== $('coatName')) {
      const preset = Object.values(S.COATS).some((c) => c.label === cfg.coatName);
      $('coatName').value = preset || cfg.coatName === 'Personalizada' ? '' : cfg.coatName || '';
    }
    for (const b of $('size').querySelectorAll('button')) b.classList.toggle('on', b.dataset.v === cfg.size);
    for (const b of $('hand').querySelectorAll('button')) b.classList.toggle('on', b.dataset.v === cfg.hand);
    if (document.activeElement !== $('opacity')) $('opacity').value = cfg.opacity;
    $('opacityVal').textContent = Math.round(cfg.opacity * 100) + '%';
    if (document.activeElement !== $('sleepAfter')) $('sleepAfter').value = cfg.sleepAfter;
    $('sleepVal').textContent = fmtTime(cfg.sleepAfter);
    for (const c of document.querySelectorAll('input[data-k]')) c.checked = !!cfg[c.dataset.k];
    $('status').innerHTML = cfg._hook
      ? 'Leitura do teclado e do mouse: ativa. Nada do que você digita é salvo ou enviado.'
      : '<span class="bad">Não consegui ler o teclado.</span> O gato ainda segue o mouse com os olhos — veja a seção “Problemas” do README.';
  }

  const mod = api.platform === 'darwin' ? '⌘ ⌥' : 'Ctrl + Alt +';
  for (const k of document.querySelectorAll('kbd.mod')) k.textContent = mod;
  // a detecção de campo de senha usa a acessibilidade do Windows; no Mac a opção não aparece
  if (api.platform !== 'win32') $('coverRow').remove();

  buildPresets();
  buildGearPickers();
  api.getConfig().then((c) => { cfg = c; sync(); });
  api.on('config', (c) => { cfg = c; sync(); });
})();

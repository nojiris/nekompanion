// nekompanion — o que acontece dentro da janela do gato.
// Funciona em dois modos:
//  • no app (Electron): recebe teclado/mouse globais pelo `window.gato` (preload)
//  • na prévia do navegador: escuta os eventos da própria página
(() => {
  'use strict';

  const bridge = window.gato || null;
  const $ = (id) => document.getElementById(id);
  const svg = $('cat');
  const now = () => performance.now();

  // ---------- tempos do ciclo de sono ----------
  const T = {
    drowsyBefore: 8,     // s antes de dormir: olhos pesados
    turnEvery: [45, 90], // s dormindo até, às vezes, mudar de pose
    turnChance: 0.5,
    daydreamEvery: 150,  // s dormindo até sentar e sonhar acordado
    daydreamFor: 25,     // s sonhando antes de voltar a dormir
    petHold: 220,        // ms segurando na cabeça para virar carinho
  };

  let cfg = { sleepAfter: 30, privacy: false, hand: 'destro' };
  const cat = SumiCat.createSumiCat(svg, { coat: 'tricolor' });

  let lastAct = now();
  let sleptAt = 0, nextTurn = 0, dreamAt = 0;
  let quietUntil = 0; // a prévia usa isso para o gato não acordar com o clique no botão

  function activity(strong) {
    lastAct = now();
    if (cat.mode === 'sleep' || cat.mode === 'daydream') cat.wake(strong && cat.mode === 'sleep');
    else if (cat.mode === 'drowsy') cat.setDrowsy(false);
  }
  function mouseActivity() {
    if (now() < quietUntil) return;
    activity(false);
  }

  function goSleep(pose) {
    cat.sleep(pose);
    sleptAt = now();
    nextTurn = now() + (T.turnEvery[0] + Math.random() * (T.turnEvery[1] - T.turnEvery[0])) * 1000;
  }

  setInterval(() => {
    if (petting) return;
    const t = now();
    const idle = (t - lastAct) / 1000;
    if (cat.mode === 'awake' || cat.mode === 'drowsy') {
      if (idle > cfg.sleepAfter) goSleep();
      else cat.setDrowsy(idle > cfg.sleepAfter - T.drowsyBefore);
    } else if (cat.mode === 'sleep') {
      if ((t - sleptAt) / 1000 > T.daydreamEvery) { cat.daydream(); dreamAt = t; }
      else if (t > nextTurn) {
        if (Math.random() < T.turnChance) cat.turn();
        nextTurn = t + (T.turnEvery[0] + Math.random() * (T.turnEvery[1] - T.turnEvery[0])) * 1000;
      }
    } else if (cat.mode === 'daydream' && (t - dreamAt) / 1000 > T.daydreamFor) {
      goSleep();
    }
  }, 500);

  // ---------- entradas ----------
  function onInput(m) {
    lastMotion = now();
    anim.poke();
    switch (m.t) {
      case 'act': activity(true); break; // tecla num campo de senha: só acorda, sem dizer qual
      case 'kd': activity(true); cat.keyDown(cfg.privacy ? undefined : m.code, m.side, !!cfg.privacy); break;
      case 'ku': cat.keyUp(cfg.privacy ? undefined : m.code); break;
      case 'md': mouseActivity(); cat.mouseBtn(m.b, true); break;
      case 'mu': cat.mouseBtn(m.b, false); break;
      case 'wh': mouseActivity(); cat.wheel(m.d); break;
    }
  }

  // c = { x, y (cursor na tela), wx, wy, ww, wh (janela), dx, dy, dw, dh (monitor) }
  let lastCursor = null, hover = false, dragging = false;
  function onCursor(c) {
    const lx = c.x - c.wx, ly = c.y - c.wy;
    cat.setPointer(lx, ly, [(c.x - c.dx) / c.dw, (c.y - c.dy) / c.dh]);
    if (!lastCursor || c.x !== lastCursor.x || c.y !== lastCursor.y) { lastMotion = now(); anim.poke(); }
    if (lastCursor && Math.hypot(c.x - lastCursor.x, c.y - lastCursor.y) > 3) mouseActivity();
    lastCursor = { x: c.x, y: c.y };
    // No app: só "segura" os cliques quando o cursor está em cima do gato.
    if (bridge && !dragging) {
      let over = false;
      if (lx >= 0 && ly >= 0 && lx < c.ww && ly < c.wh) {
        const el = document.elementFromPoint(lx, ly);
        over = !!(el && el.closest && el.closest('.hit') && el.getAttribute('fill') !== 'none');
      }
      if (over !== hover) { hover = over; bridge.hover(over); }
    }
  }

  // ---------- carinho, arrastar, menu ----------
  let press = null, petting = false;
  const headSide = (e) => {
    const r = cat.headHit && cat.headHit.getBoundingClientRect();
    return r && e.clientX < r.left + r.width / 2 ? -1 : 1;
  };
  svg.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    const onHead = e.target === cat.headHit && cat.mode !== 'sleep';
    svg.setPointerCapture(e.pointerId);
    press = { x: e.clientX, y: e.clientY, mode: null, timer: 0 };
    if (onHead) {
      press.timer = setTimeout(() => {
        if (press && !press.mode) { press.mode = 'pet'; petting = true; activity(false); cat.setPetting(true, headSide(e)); }
      }, T.petHold);
    }
  });
  svg.addEventListener('pointermove', (e) => {
    if (!press) return;
    if (!press.mode && Math.hypot(e.clientX - press.x, e.clientY - press.y) > 4) {
      clearTimeout(press.timer);
      press.mode = 'drag';
      dragging = true;
      if (bridge) bridge.dragStart();
    }
    if (press.mode === 'pet') cat.setPetting(true, headSide(e));
  });
  const endPress = () => {
    if (!press) return;
    clearTimeout(press.timer);
    if (press.mode === 'drag') { dragging = false; if (bridge) bridge.dragEnd(); }
    else if (press.mode === 'pet') { petting = false; cat.setPetting(false); lastAct = now(); }
    else activity(false); // um cliquezinho acorda ou faz ele piscar
    press = null;
  };
  svg.addEventListener('pointerup', endPress);
  svg.addEventListener('pointercancel', endPress);
  svg.addEventListener('lostpointercapture', endPress);
  svg.addEventListener('contextmenu', (e) => { e.preventDefault(); if (bridge) bridge.menu(); });
  svg.addEventListener('dblclick', () => { if (bridge) bridge.openSettings(); });

  // ---------- quadro a quadro ----------
  // Desenhar um quadro é o que pesa (filtros de pincel + janela transparente), então o gato
  // só é redesenhado na taxa necessária: mais quadros quando algo se mexe, menos quando está
  // parado ou dormindo, nenhum com a janela escondida.
  const FPS = { active: 60, idle: 20, sleep: 12 };
  let lastMotion = 0;   // último movimento do cursor, tecla, clique ou rodinha
  let shown = true;     // a janela escondida pelo menu não precisa ser desenhada
  const anim = SumiCat.animate(cat, (t) => {
    if (petting || dragging || press || cat.busy || t - lastMotion < 1500) return FPS.active;
    return cat.mode === 'awake' ? FPS.idle : FPS.sleep;
  }, () => !shown);

  // ---------- configurações ----------
  let applied = {};
  function applyConfig(c) {
    const wasPrivate = cfg.privacy;
    cfg = Object.assign({}, cfg, c);
    const coatKey = JSON.stringify(cfg.coat || 'tricolor');
    const gearKey = JSON.stringify(cfg.gear || {});
    if (gearKey !== applied.gear) { cat.setGear(cfg.gear || {}); applied.gear = gearKey; applied.coat = null; }
    if (coatKey !== applied.coat) { cat.setCoat(cfg.coat || 'tricolor'); applied.coat = coatKey; }
    if (cfg.hand !== applied.hand) { cat.setHand(cfg.hand); applied.hand = cfg.hand; }
    document.body.classList.toggle('green', !!cfg.greenScreen);
    if (!!cfg.privacy !== !!wasPrivate) cat.releaseAll();
  }

  let toastTimer = 0;
  function toast(msg, ms = 2200) {
    const el = $('toast');
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('show'), ms);
  }

  if (bridge) {
    const mod = bridge.platform === 'darwin' ? '⌘⌥' : 'Ctrl+Alt+';
    bridge.on('input', onInput);
    bridge.on('cursor', onCursor);
    bridge.on('config', applyConfig);
    bridge.on('visible', (v) => { shown = !!v; });
    // campo de senha com foco: cobre os olhos com as patas
    bridge.on('secret', (v) => { cat.setCovering(v); lastMotion = now(); if (v) activity(true); });
    bridge.on('locked', (v) => toast(v ? `🔒 Travado — ${mod}L destrava` : '🔓 Destravado'));
    bridge.on('privacy', (v) => toast(v ? '🙈 Modo privacidade ligado' : '👀 Modo privacidade desligado'));
    bridge.on('hook', (ok) => { if (!ok) toast('Não consegui ler o teclado — veja o README', 5000); });
    bridge.getConfig().then(applyConfig);
  } else {
    // ----- prévia no navegador -----
    const LEFT = new Set(['Escape', 'Backquote', 'Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5', 'Digit6', 'Tab', 'KeyQ', 'KeyW', 'KeyE', 'KeyR', 'KeyT',
      'CapsLock', 'KeyA', 'KeyS', 'KeyD', 'KeyF', 'KeyG', 'ShiftLeft', 'IntlBackslash', 'KeyZ', 'KeyX', 'KeyC', 'KeyV', 'KeyB', 'ControlLeft', 'AltLeft',
      'MetaLeft', 'Space', 'F1', 'F2', 'F3', 'F4', 'F5', 'F6']);
    const typing = (e) => e.target && e.target.closest && e.target.closest('input[type=text], select, textarea');
    const onButton = (e) => e.target && e.target.closest && e.target.closest('button, input, label');
    window.addEventListener('keydown', (e) => {
      if (e.repeat || typing(e)) return;
      onInput({ t: 'kd', code: e.code, side: LEFT.has(e.code) ? 'L' : 'R' });
      if (e.code === 'Space' || e.code.startsWith('Arrow') || e.code === 'Tab') e.preventDefault();
    });
    window.addEventListener('keyup', (e) => { if (!typing(e)) onInput({ t: 'ku', code: e.code }); });
    window.addEventListener('blur', () => cat.releaseAll());
    window.addEventListener('pointermove', (e) => onCursor({
      x: e.clientX, y: e.clientY, wx: 0, wy: 0, ww: innerWidth, wh: innerHeight, dx: 0, dy: 0, dw: innerWidth, dh: innerHeight,
    }));
    const btn = (b) => (b === 0 ? 1 : b === 2 ? 2 : 3);
    window.addEventListener('mousedown', (e) => { if (!onButton(e)) onInput({ t: 'md', b: btn(e.button) }); });
    window.addEventListener('mouseup', (e) => onInput({ t: 'mu', b: btn(e.button) }));
    window.addEventListener('wheel', (e) => onInput({ t: 'wh', d: e.deltaY < 0 ? -1 : 1 }), { passive: true });
  }

  // Ganchos para a página de prévia.
  window.__gato = {
    cat,
    applyConfig,
    toast,
    setState: (s, pose) => {
      quietUntil = now() + 2500;
      if (s === 'awake') { activity(true); return; }
      if (s === 'drowsy') { lastAct = now() - (cfg.sleepAfter - T.drowsyBefore + 1) * 1000; cat.setDrowsy(true); return; }
      if (s === 'daydream') { cat.daydream(); dreamAt = now(); return; }
      if (s === 'turn') { cat.turn(); return; }
      goSleep(pose);
    },
  };
})();

// nekompanion — processo principal (Electron).
// Cria a janela transparente do gato, lê teclado/mouse globais e cuida do menu.
'use strict';

const {
  app, BrowserWindow, ipcMain, screen, Menu, Tray, globalShortcut,
  nativeImage, systemPreferences, dialog,
} = require('electron');
const path = require('path');
const store = require('./src/store');
const passwordWatch = require('./src/password-watch');
const { codeFromKeycode, sideOf } = require('./src/keymap');

const IS_MAC = process.platform === 'darwin';
const BASE_W = 310; // mesma proporção do desenho (SumiCat VIEW): teclado largo + mouse ao lado
const BASE_H = 290;
const SIZES = { mini: 0.6, normal: 1, grande: 1.4 };
const SIZE_LABELS = { mini: 'Mini', normal: 'Normal', grande: 'Grande' };
const PRELOAD = path.join(__dirname, 'preload.js');
const KEY_LOCK = 'CommandOrControl+Alt+L';
const KEY_PRIVACY = 'CommandOrControl+Alt+P';

let cfg;
let catWin = null;
let settingsWin = null;
let tray = null;
let uIOhook = null;
let hookOk = false;
let overCat = false;
let dragging = null; // { ox, oy, w, h }

// Uma instância só: abrir de novo apenas mostra os ajustes.
if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on('second-instance', () => openSettings());
  app.whenReady().then(start);
}

function start() {
  cfg = store.load();
  if (IS_MAC && app.dock) app.dock.hide();
  createCatWindow();
  createTray();
  registerShortcuts();
  startHook();
  startCursorPoll();
  applyPasswordWatch();
  applyLoginItem();
}

// O gato fica vivo mesmo sem nenhuma janela de ajustes aberta.
app.on('window-all-closed', () => {});
app.on('will-quit', () => {
  globalShortcut.unregisterAll();
  try { if (uIOhook) uIOhook.stop(); } catch { /* ok */ }
  if (pwWatch) pwWatch.stop();
  store.saveNow(cfg);
});

// Abrir junto com o computador. Na versão portátil o app roda de uma pasta temporária que muda
// a cada abertura: o atalho de inicialização precisa apontar para o .exe portátil em si.
function applyLoginItem() {
  const portable = process.env.PORTABLE_EXECUTABLE_FILE;
  app.setLoginItemSettings(portable ? { openAtLogin: !!cfg.launchAtLogin, path: portable } : { openAtLogin: !!cfg.launchAtLogin });
}

// ---------------------------------------------------------------- campos de senha
// Com o foco num campo de senha, o gato cobre os olhos com as patas e as teclas não
// chegam à janela dele. Liga/desliga em Ajustes (coverOnPassword).
let pwWatch = null;
let pwFocus = false;
const covering = () => pwFocus && cfg.coverOnPassword !== false;
function applyPasswordWatch() {
  const want = cfg.coverOnPassword !== false;
  if (want && !pwWatch) {
    pwWatch = passwordWatch.start((v) => { pwFocus = v; send('secret', covering()); });
  } else if (!want && pwWatch) {
    pwWatch.stop();
    pwWatch = null;
    pwFocus = false;
    send('secret', false);
  }
}

// ---------------------------------------------------------------- janela do gato
function winSize(size = cfg.size) {
  const s = SIZES[size] || 1;
  return { width: Math.round(BASE_W * s), height: Math.round(BASE_H * s) };
}

function defaultPos(w, h) {
  const wa = screen.getPrimaryDisplay().workArea;
  return { x: wa.x + wa.width - w - 40, y: wa.y + wa.height - h };
}

function validPos(x, y, w, h) {
  if (typeof x !== 'number' || typeof y !== 'number') return defaultPos(w, h);
  // Ainda cabe em algum monitor? (alguém pode ter desconectado o segundo monitor)
  const ok = screen.getAllDisplays().some(({ workArea: a }) =>
    x + w > a.x + 20 && x < a.x + a.width - 20 && y + h > a.y + 20 && y < a.y + a.height - 20);
  return ok ? { x, y } : defaultPos(w, h);
}

function createCatWindow() {
  const { width, height } = winSize();
  const pos = validPos(cfg.x, cfg.y, width, height);
  catWin = new BrowserWindow({
    width, height, x: pos.x, y: pos.y,
    transparent: true,
    backgroundColor: '#00000000',
    frame: false,
    resizable: false,
    maximizable: false,
    minimizable: false,
    fullscreenable: false,
    hasShadow: false,
    skipTaskbar: true,
    focusable: false,          // clicar no gato não rouba o foco do que você está fazendo
    alwaysOnTop: cfg.alwaysOnTop,
    show: false,
    title: 'nekompanion',
    webPreferences: {
      preload: PRELOAD,
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      backgroundThrottling: false,
    },
  });
  applyTop();
  catWin.setOpacity(cfg.opacity);
  catWin.loadFile(path.join(__dirname, 'renderer', 'index.html'));
  catWin.once('ready-to-show', () => {
    catWin.showInactive();
    applyIgnore();
    send('hook', hookOk);
    send('secret', covering());
  });
  catWin.on('closed', () => { catWin = null; });
}

function applyTop() {
  if (!catWin) return;
  catWin.setAlwaysOnTop(!!cfg.alwaysOnTop, 'screen-saver');
  if (IS_MAC) catWin.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });
}

// Fora do desenho (ou travado), os cliques passam direto para o que está atrás.
function applyIgnore() {
  if (!catWin) return;
  const ignore = cfg.locked || (!overCat && !dragging);
  catWin.setIgnoreMouseEvents(ignore);
}

function send(ch, data) {
  if (catWin && !catWin.isDestroyed()) catWin.webContents.send(ch, data);
}
function broadcast(ch, data) {
  send(ch, data);
  if (settingsWin && !settingsWin.isDestroyed()) settingsWin.webContents.send(ch, data);
}

function publicCfg() {
  return { ...cfg, _hook: hookOk, _platform: process.platform };
}

function toggleVisible() {
  if (!catWin) return;
  if (catWin.isVisible()) catWin.hide(); else catWin.showInactive();
  send('visible', catWin.isVisible()); // escondido, o gato para de desenhar
  refreshMenus();
}

function resetPosition() {
  if (!catWin) return;
  const b = catWin.getBounds();
  const p = defaultPos(b.width, b.height);
  catWin.setBounds({ ...p, width: b.width, height: b.height });
  cfg.x = p.x; cfg.y = p.y;
  store.save(cfg);
}

// ---------------------------------------------------------------- configurações
function applyPatch(patch) {
  const before = { ...cfg };
  for (const [k, v] of Object.entries(patch || {})) {
    if (k.startsWith('_')) continue;
    if (k === 'gear' && v && typeof v === 'object') cfg.gear = { ...cfg.gear, ...v };
    else cfg[k] = v;
  }

  if (catWin && cfg.size !== before.size) {
    // Muda de tamanho mantendo o gato "sentado" no mesmo lugar (centro de baixo).
    const b = catWin.getBounds();
    const { width, height } = winSize();
    const x = Math.round(b.x + (b.width - width) / 2);
    const y = Math.round(b.y + b.height - height);
    catWin.setBounds({ x, y, width, height });
    cfg.x = x; cfg.y = y;
  }
  if (catWin && cfg.opacity !== before.opacity) catWin.setOpacity(Number(cfg.opacity) || 1);
  if (cfg.alwaysOnTop !== before.alwaysOnTop) applyTop();
  if (cfg.locked !== before.locked) { applyIgnore(); send('locked', cfg.locked); }
  if (cfg.privacy !== before.privacy) send('privacy', cfg.privacy);
  if (cfg.coverOnPassword !== before.coverOnPassword) applyPasswordWatch();
  if (cfg.launchAtLogin !== before.launchAtLogin) applyLoginItem();

  broadcast('config', publicCfg());
  refreshMenus();
  store.save(cfg);
}

ipcMain.handle('config:get', () => publicCfg());
ipcMain.on('config:set', (_e, patch) => applyPatch(patch));
ipcMain.on('open-settings', () => openSettings());
ipcMain.on('menu', () => {
  if (catWin) Menu.buildFromTemplate(menuTemplate()).popup({ window: catWin });
});
ipcMain.on('hover', (_e, over) => {
  if (over === overCat) return;
  overCat = over;
  applyIgnore();
});

// ---------------------------------------------------------------- arrastar
ipcMain.on('drag:start', () => {
  if (!catWin) return;
  const p = screen.getCursorScreenPoint();
  const b = catWin.getBounds();
  dragging = { ox: p.x - b.x, oy: p.y - b.y, w: b.width, h: b.height };
  applyIgnore();
});
ipcMain.on('drag:end', endDrag);
function endDrag() {
  if (!dragging) return;
  dragging = null;
  if (catWin) {
    const b = catWin.getBounds();
    cfg.x = b.x; cfg.y = b.y;
    store.save(cfg);
  }
  applyIgnore();
}

// Lê a posição do cursor ~40x por segundo: serve para os olhos, para o mouse
// em miniatura e para arrastar a janela. A posição não é guardada em lugar nenhum.
function startCursorPoll() {
  let last = { x: NaN, y: NaN };
  let lastSent = 0;
  setInterval(() => {
    if (!catWin || catWin.isDestroyed() || !catWin.isVisible()) return;
    const p = screen.getCursorScreenPoint();
    if (dragging) {
      // setBounds com tamanho fixo evita o bug da janela "crescer" em telas com escala no Windows
      catWin.setBounds({ x: Math.round(p.x - dragging.ox), y: Math.round(p.y - dragging.oy), width: dragging.w, height: dragging.h });
    }
    const t = Date.now();
    if (p.x !== last.x || p.y !== last.y || dragging || t - lastSent > 500) {
      const b = catWin.getBounds();
      const d = screen.getDisplayNearestPoint(p).bounds;
      send('cursor', { x: p.x, y: p.y, wx: b.x, wy: b.y, ww: b.width, wh: b.height, dx: d.x, dy: d.y, dw: d.width, dh: d.height });
      last = p;
      lastSent = t;
    }
  }, 25);
}

// ---------------------------------------------------------------- teclado e mouse globais
function startHook() {
  if (IS_MAC && !systemPreferences.isTrustedAccessibilityClient(false)) {
    dialog.showMessageBox({
      type: 'info',
      message: 'O gatinho precisa de permissão para ver o teclado',
      detail:
        'Vá em Ajustes do Sistema → Privacidade e Segurança → Acessibilidade (e também Monitoramento de Entrada) ' +
        'e ative o nekompanion. Depois feche e abra o app de novo.\n\n' +
        'As teclas nunca são gravadas: só servem para mexer a pata.',
    });
    systemPreferences.isTrustedAccessibilityClient(true); // abre o pedido do sistema
  }

  try {
    ({ uIOhook } = require('uiohook-napi'));
  } catch (e) {
    console.warn('uiohook-napi indisponível:', e.message);
    hookOk = false;
    return;
  }

  const down = new Set();
  const emitKey = (t, keycode) => {
    // Num campo de senha, nada da tecla sai daqui (nem o lado): só um aviso de atividade,
    // para o gato continuar acordado cobrindo os olhos.
    if (covering()) { if (t === 'kd') send('input', { t: 'act' }); return; }
    const code = codeFromKeycode(keycode);
    const side = sideOf(code);
    // No modo privacidade nem o nome da tecla sai daqui — só o lado.
    send('input', cfg.privacy ? { t, side } : { t, code, side });
  };

  uIOhook.on('keydown', (e) => {
    if (down.has(e.keycode)) return; // ignora a repetição de tecla segurada
    down.add(e.keycode);
    emitKey('kd', e.keycode);
  });
  uIOhook.on('keyup', (e) => {
    down.delete(e.keycode);
    emitKey('ku', e.keycode);
  });
  uIOhook.on('mousedown', (e) => send('input', { t: 'md', b: e.button }));
  uIOhook.on('mouseup', (e) => {
    send('input', { t: 'mu', b: e.button });
    if (dragging && e.button === 1) endDrag();
  });
  uIOhook.on('wheel', (e) => send('input', { t: 'wh', d: e.rotation < 0 ? -1 : 1 }));

  try {
    uIOhook.start();
    hookOk = true;
  } catch (e) {
    console.warn('Não consegui iniciar o uiohook:', e.message);
    hookOk = false;
  }
}

// ---------------------------------------------------------------- atalhos, menu, bandeja
function registerShortcuts() {
  const tryReg = (acc, fn) => {
    if (!globalShortcut.register(acc, fn)) console.warn('Atalho ocupado por outro app:', acc);
  };
  tryReg(KEY_LOCK, () => applyPatch({ locked: !cfg.locked }));
  tryReg(KEY_PRIVACY, () => applyPatch({ privacy: !cfg.privacy }));
}

function menuTemplate() {
  const check = (label, key, extra = {}) => ({
    label, type: 'checkbox', checked: !!cfg[key], click: () => applyPatch({ [key]: !cfg[key] }), ...extra,
  });
  return [
    { label: 'Ajustes…', click: openSettings },
    { type: 'separator' },
    {
      label: 'Tamanho',
      submenu: Object.keys(SIZES).map((s) => ({
        label: SIZE_LABELS[s], type: 'radio', checked: cfg.size === s, click: () => applyPatch({ size: s }),
      })),
    },
    {
      label: 'Opacidade',
      submenu: [1, 0.85, 0.7, 0.5, 0.3].map((o) => ({
        label: Math.round(o * 100) + '%', type: 'radio', checked: Math.abs(cfg.opacity - o) < 0.01,
        click: () => applyPatch({ opacity: o }),
      })),
    },
    {
      label: 'Mão do mouse',
      submenu: [['destro', 'Direita (destro)'], ['canhoto', 'Esquerda (canhoto)']].map(([v, l]) => ({
        label: l, type: 'radio', checked: cfg.hand === v, click: () => applyPatch({ hand: v }),
      })),
    },
    { type: 'separator' },
    check('Travar (cliques atravessam)', 'locked', { accelerator: KEY_LOCK, registerAccelerator: false }),
    check('Modo privacidade', 'privacy', { accelerator: KEY_PRIVACY, registerAccelerator: false }),
    check('Tela verde (para lives)', 'greenScreen'),
    check('Sempre por cima', 'alwaysOnTop'),
    { type: 'separator' },
    { label: catWin && catWin.isVisible() ? 'Esconder o gatinho' : 'Mostrar o gatinho', click: toggleVisible },
    { label: 'Trazer de volta para o canto', click: resetPosition },
    { type: 'separator' },
    { label: 'Sair', click: () => app.quit() },
  ];
}

function createTray() {
  const file = IS_MAC ? 'trayTemplate.png' : 'tray.png';
  const img = nativeImage.createFromPath(path.join(__dirname, 'assets', file));
  if (IS_MAC) img.setTemplateImage(true);
  tray = new Tray(img);
  tray.setToolTip('nekompanion');
  refreshMenus();
  if (!IS_MAC) tray.on('click', () => tray.popUpContextMenu());
}

function refreshMenus() {
  if (tray) tray.setContextMenu(Menu.buildFromTemplate(menuTemplate()));
}

// ---------------------------------------------------------------- janela de ajustes
function openSettings() {
  if (settingsWin && !settingsWin.isDestroyed()) {
    settingsWin.show();
    settingsWin.focus();
    return;
  }
  settingsWin = new BrowserWindow({
    width: 600,
    height: 780,
    minWidth: 460,
    title: 'nekompanion — Ajustes',
    backgroundColor: '#fbf7f2',
    autoHideMenuBar: true,
    show: false,
    webPreferences: { preload: PRELOAD, contextIsolation: true, nodeIntegration: false, sandbox: true },
  });
  if (!IS_MAC) settingsWin.removeMenu();
  settingsWin.loadFile(path.join(__dirname, 'settings', 'settings.html'));
  settingsWin.once('ready-to-show', () => {
    settingsWin.show();
    if (IS_MAC) app.focus({ steal: true });
  });
  settingsWin.on('closed', () => { settingsWin = null; });
}

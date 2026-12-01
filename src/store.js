// Guarda as configurações num JSON na pasta de dados do app.
// (Windows: %APPDATA%\nekompanion\config.json · Mac: ~/Library/Application Support/nekompanion/config.json)
'use strict';

const fs = require('fs');
const path = require('path');
const { app } = require('electron');
const P = require('../shared/presets');

const DEFAULTS = {
  coatName: 'okaki',
  coat: { ...P.DEFAULT_COAT },   // { base, over: {fur, eye, ...}, spots: {corOriginal: corNova} }
  gear: { ...P.GEAR },           // papel, tecla acesa, nanquim
  savedCoats: [],
  hand: 'destro',        // destro: mouse à direita do gato (à esquerda na tela)
  size: 'normal',        // mini | normal | grande
  opacity: 1,
  locked: false,         // cliques atravessam o gato
  privacy: false,        // mostra só "esq." / "dir."
  coverOnPassword: true, // em campo de senha, cobre os olhos e não mostra as teclas (Windows)
  greenScreen: false,
  alwaysOnTop: true,
  launchAtLogin: false,
  sleepAfter: 30,        // segundos parado até cochilar
  x: null,
  y: null,
};

// pelagens prontas que mudaram de nome (ou passaram a começar com minúscula): o nome salvo acompanha
const RENAMED = {
  'Tricolor': 'okaki',
  'Escaminha': 'mushu',
  'Smoking (preto e branco)': 'kurosawa',
  'Branco': 'audrey',
  'Tricolor diluído': 'tricolor diluído',
  'Escaminha diluída': 'escaminha diluída',
  'Escaminha rajada': 'escaminha rajada',
  'Rajado laranja': 'rajado laranja',
  'Rajado marrom': 'rajado marrom',
  'Rajado prateado': 'rajado prateado',
  'Tiquetado (abissínio)': 'tiquetado (abissínio)',
  'Cinza e branco': 'cinza e branco',
  'Van': 'van',
  'Siamês': 'siamês',
  'Ponta azul': 'ponta azul',
  'Ponta de chama': 'ponta de chama',
  'Creme': 'creme',
  'Canela': 'canela',
  'Chocolate': 'chocolate',
  'Azul (cinza)': 'azul (cinza)',
  'Lilás': 'lilás',
  'Fumaça': 'fumaça',
  'Cinza-carvão': 'cinza-carvão',
  'Preto': 'preto',
};

const file = () => path.join(app.getPath('userData'), 'config.json');
// pasta de quando o app se chamava "Gatinho": as configurações vêm de lá na primeira vez
const legacyFile = () => path.join(app.getPath('appData'), 'Gatinho', 'config.json');

function load() {
  let saved = {};
  for (const f of [file(), legacyFile()]) {
    try {
      saved = JSON.parse(fs.readFileSync(f, 'utf8'));
      break;
    } catch {
      /* não existe ou está corrompido: tenta o próximo; sem nenhum, usa o padrão */
    }
  }
  // configurações da primeira versão (outro formato de pelagem) voltam ao padrão
  const okCoat = saved.coat && typeof saved.coat.base === 'string';
  const okGear = saved.gear && typeof saved.gear.paper === 'string';
  return {
    ...DEFAULTS,
    ...saved,
    coat: okCoat ? saved.coat : { ...DEFAULTS.coat },
    coatName: okCoat ? (RENAMED[saved.coatName] || saved.coatName) : DEFAULTS.coatName,
    gear: okGear ? { ...DEFAULTS.gear, ...saved.gear } : { ...DEFAULTS.gear },
    savedCoats: Array.isArray(saved.savedCoats) ? saved.savedCoats.filter((c) => c && c.coat && c.coat.base) : [],
    hand: saved.hand === 'canhoto' ? 'canhoto' : 'destro',
  };
}

let timer = null;
function save(cfg) {
  clearTimeout(timer);
  timer = setTimeout(() => saveNow(cfg), 400);
}
function saveNow(cfg) {
  clearTimeout(timer);
  try {
    fs.mkdirSync(path.dirname(file()), { recursive: true });
    const tmp = file() + '.tmp';
    fs.writeFileSync(tmp, JSON.stringify(cfg, null, 2));
    fs.renameSync(tmp, file());
  } catch (e) {
    console.error('Não consegui salvar as configurações:', e.message);
  }
}

module.exports = { load, save, saveNow, DEFAULTS };

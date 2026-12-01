// Converte o código de tecla do uiohook (scancode "set 1") no nome usado pelo
// navegador (KeyboardEvent.code), que é o que o gato entende.
// O nome da tecla só existe na memória por um instante: nada é salvo.
'use strict';

let UiohookKey = {};
try {
  UiohookKey = require('uiohook-napi').UiohookKey || {};
} catch {
  /* sem uiohook: o gato ainda funciona, só não vê o teclado */
}

const table = new Map();

// Base: scancodes padrão (iguais aos do libuiohook).
const RAW = {
  0x01: 'Escape', 0x29: 'Backquote', 0x0c: 'Minus', 0x0d: 'Equal', 0x0e: 'Backspace',
  0x0f: 'Tab', 0x1a: 'BracketLeft', 0x1b: 'BracketRight', 0x2b: 'Backslash',
  0x3a: 'CapsLock', 0x27: 'Semicolon', 0x28: 'Quote', 0x1c: 'Enter',
  0x2a: 'ShiftLeft', 0x36: 'ShiftRight', 0x33: 'Comma', 0x34: 'Period', 0x35: 'Slash',
  0x1d: 'ControlLeft', 0x0e1d: 'ControlRight', 0x38: 'AltLeft', 0x0e38: 'AltRight',
  0x0e5b: 'MetaLeft', 0x0e5c: 'MetaRight', 0x0e5d: 'ContextMenu', 0x39: 'Space',
  0x56: 'IntlBackslash', 0x73: 'IntlRo',
  0xe48: 'ArrowUp', 0xe50: 'ArrowDown', 0xe4b: 'ArrowLeft', 0xe4d: 'ArrowRight',
  0xe53: 'Delete', 0xe52: 'Insert', 0xe47: 'Home', 0xe4f: 'End', 0xe49: 'PageUp', 0xe51: 'PageDown',
  0x0e1c: 'NumpadEnter',
};
const rows = { 0x10: 'QWERTYUIOP', 0x1e: 'ASDFGHJKL', 0x2c: 'ZXCVBNM' };
for (const [start, letters] of Object.entries(rows)) {
  [...letters].forEach((c, i) => (RAW[+start + i] = 'Key' + c));
}
'1234567890'.split('').forEach((d, i) => (RAW[0x02 + i] = 'Digit' + d));
for (let i = 1; i <= 10; i++) RAW[0x3a + i] = 'F' + i;
RAW[0x57] = 'F11';
RAW[0x58] = 'F12';
for (const [k, v] of Object.entries(RAW)) table.set(+k, v);

// Por cima: nomes exportados pelo uiohook-napi (se a versão instalada tiver).
const add = (name, code) => {
  const k = UiohookKey[name];
  if (typeof k === 'number') table.set(k, code);
};
[...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'].forEach((c) => add(c, 'Key' + c));
for (let d = 0; d <= 9; d++) add(String(d), 'Digit' + d);
for (let i = 1; i <= 24; i++) add('F' + i, 'F' + i);
for (let i = 0; i <= 9; i++) add('Numpad' + i, 'Numpad' + i);
[
  'Backquote', 'Minus', 'Equal', 'Backspace', 'Tab', 'BracketLeft', 'BracketRight', 'Backslash',
  'CapsLock', 'Semicolon', 'Quote', 'Enter', 'Comma', 'Period', 'Slash', 'Space', 'Escape',
  'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Delete', 'Insert', 'Home', 'End',
  'PageUp', 'PageDown', 'NumpadEnter', 'NumpadAdd', 'NumpadSubtract', 'NumpadMultiply',
  'NumpadDivide', 'NumpadDecimal',
].forEach((n) => add(n, n));
add('Shift', 'ShiftLeft');
add('ShiftRight', 'ShiftRight');
add('Ctrl', 'ControlLeft');
add('CtrlRight', 'ControlRight');
add('Alt', 'AltLeft');
add('AltRight', 'AltRight');
add('Meta', 'MetaLeft');
add('MetaRight', 'MetaRight');

// Teclas da mão esquerda (o resto é mão direita).
const LEFT = new Set([
  'Escape', 'Backquote', 'Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5', 'Digit6',
  'Tab', 'KeyQ', 'KeyW', 'KeyE', 'KeyR', 'KeyT', 'CapsLock', 'KeyA', 'KeyS', 'KeyD', 'KeyF', 'KeyG',
  'ShiftLeft', 'IntlBackslash', 'KeyZ', 'KeyX', 'KeyC', 'KeyV', 'KeyB',
  'ControlLeft', 'AltLeft', 'MetaLeft', 'Space', 'F1', 'F2', 'F3', 'F4', 'F5', 'F6',
]);

function codeFromKeycode(keycode) {
  return table.get(keycode) || 'Unknown';
}
function sideOf(code) {
  return LEFT.has(code) ? 'L' : 'R';
}

module.exports = { codeFromKeycode, sideOf };

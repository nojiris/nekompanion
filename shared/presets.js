// Valores padrão e rótulos — compartilhado entre o processo principal (require)
// e a janela de ajustes (via <script>). As pelagens ficam em renderer/sumi-cat.js.
(function (root) {
  'use strict';

  const DEFAULT_COAT = { base: 'tricolor', over: {}, spots: {} };

  // Papel (teclado, mouse, quadradinhos), tecla acesa e cor do nanquim.
  const GEAR = { paper: '#fbf8f1', lit: '#d6452b', ink: '#1c1a19' };
  const GEAR_LABELS = { paper: 'Papel', lit: 'Tecla acesa', ink: 'Nanquim (traço)' };

  // Cores que dá para misturar por cima de uma pelagem pronta.
  const COAT_LABELS = {
    fur: 'Pelo', legs: 'Patas da frente', feet: 'Patas de trás', tail: 'Rabo', tailTip: 'Ponta do rabo',
    eye: 'Olhos', hatch: 'Listras',
  };

  const api = { DEFAULT_COAT, GEAR, GEAR_LABELS, COAT_LABELS };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.GATO_PRESETS = api;
})(typeof self !== 'undefined' ? self : this);

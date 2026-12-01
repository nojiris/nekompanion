// Ponte segura entre o processo principal e as páginas (gato e ajustes).
const { contextBridge, ipcRenderer } = require('electron');

const CHANNELS = ['input', 'cursor', 'config', 'locked', 'privacy', 'hook', 'visible', 'secret'];

contextBridge.exposeInMainWorld('gato', {
  platform: process.platform,
  on: (ch, fn) => {
    if (CHANNELS.includes(ch)) ipcRenderer.on(ch, (_e, data) => fn(data));
  },
  getConfig: () => ipcRenderer.invoke('config:get'),
  setConfig: (patch) => ipcRenderer.send('config:set', patch),
  dragStart: () => ipcRenderer.send('drag:start'),
  dragEnd: () => ipcRenderer.send('drag:end'),
  hover: (over) => ipcRenderer.send('hover', !!over),
  menu: () => ipcRenderer.send('menu'),
  openSettings: () => ipcRenderer.send('open-settings'),
});

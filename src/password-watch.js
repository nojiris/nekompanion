// Avisa quando o foco do Windows está num campo de senha, para o gato cobrir os olhos.
// Usa a acessibilidade do Windows (UI Automation): pergunta só se o elemento com foco é
// "IsPassword" — o mesmo sinal que leitores de tela usam. Nunca lê o conteúdo do campo.
// Roda num PowerShell auxiliar (vem com o Windows), que imprime "1" (senha) ou "0" a cada troca
// de foco e se encerra sozinho se o app fechar.
'use strict';

const { spawn } = require('child_process');

const SCRIPT = `
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName UIAutomationClient, UIAutomationTypes, WindowsBase
Add-Type -ReferencedAssemblies UIAutomationClient, UIAutomationTypes, WindowsBase -TypeDefinition @'
using System;
using System.Windows.Automation;
public static class PwWatch {
  static int last = -1;
  static void Report(AutomationElement el) {
    int p = 0;
    try { if (el != null && el.Current.IsPassword) p = 1; } catch { }
    if (p != last) { last = p; Console.WriteLine(p); Console.Out.Flush(); }
  }
  public static void Start() {
    Automation.AddAutomationFocusChangedEventHandler((s, e) => Report(s as AutomationElement));
    try { Report(AutomationElement.FocusedElement); } catch { }
  }
}
'@
[PwWatch]::Start()
while ($true) {
  Start-Sleep -Seconds 2
  if (-not (Get-Process -Id __PARENT__ -ErrorAction SilentlyContinue)) { exit }
}
`;

/** Começa a vigiar. onChange(true|false) quando entra/sai de um campo de senha. */
function start(onChange) {
  if (process.platform !== 'win32') return { stop() {}, get active() { return false; } };
  const encoded = Buffer.from(SCRIPT.replace('__PARENT__', String(process.pid)), 'utf16le').toString('base64');
  let child = null, stopped = false, fails = 0, state = false;
  const set = (v) => { if (v !== state) { state = v; onChange(v); } };

  const run = () => {
    child = spawn('powershell.exe', ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-EncodedCommand', encoded],
      { windowsHide: true, stdio: ['ignore', 'pipe', 'ignore'] });
    let buf = '';
    child.stdout.on('data', (d) => {
      buf += d;
      let i;
      while ((i = buf.indexOf('\n')) >= 0) {
        const line = buf.slice(0, i).trim();
        buf = buf.slice(i + 1);
        if (line === '0' || line === '1') { fails = 0; set(line === '1'); }
      }
    });
    child.on('error', () => {});
    child.on('exit', () => {
      child = null;
      set(false);
      if (!stopped && ++fails <= 5) setTimeout(run, 2000 * fails); // tenta de novo algumas vezes
    });
  };
  run();

  return {
    stop() { stopped = true; if (child) child.kill(); set(false); },
    get active() { return state; },
  };
}

module.exports = { start };

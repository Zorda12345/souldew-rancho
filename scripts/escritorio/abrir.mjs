// Abre souldew como una app de escritorio: servidor + ventana propia de Edge (sin pestañas ni barra).
// Al cerrar la ventana se apaga el servidor. Lo lanza abrir.vbs, que oculta la consola.
import { spawn, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { setTimeout as wait } from 'node:timers/promises';
import { startServer } from '../../server/app.mjs';

const port = Number(process.env.PORT || 7373);
const profile = join(homedir(), '.souldew-ventana');
const pidFile = join(profile, 'ventana.pid');
const edge = [process.env['ProgramFiles(x86)'], process.env.ProgramFiles]
  .filter(Boolean)
  .map((dir) => join(dir, 'Microsoft', 'Edge', 'Application', 'msedge.exe'))
  .find((file) => existsSync(file));
if (!edge) throw new Error('No se ha encontrado Microsoft Edge');

/** true si el servidor es nuestro; false si el puerto ya está ocupado (la app ya estaba abierta). */
async function tryServer() {
  try {
    await startServer({ port });
    return true;
  } catch (e) {
    if (e.code === 'EADDRINUSE') return false;
    throw e;
  }
}

/** Trae al frente la ventana ya abierta (aunque esté minimizada). false si no hay ninguna. */
function focusOpenWindow() {
  let pid;
  try {
    pid = Number(readFileSync(pidFile, 'utf8'));
    process.kill(pid, 0); // señal 0: solo comprueba que el proceso existe
  } catch {
    return false;
  }
  const script = `
    $p = Get-Process -Id ${pid} -ErrorAction SilentlyContinue
    if (-not $p -or $p.ProcessName -ne 'msedge' -or $p.MainWindowHandle -eq 0) { exit 1 }
    $u = Add-Type -PassThru -Name U -Namespace S -MemberDefinition '[DllImport("user32.dll")] public static extern bool IsIconic(IntPtr h); [DllImport("user32.dll")] public static extern bool ShowWindow(IntPtr h, int n); [DllImport("user32.dll")] public static extern bool SetForegroundWindow(IntPtr h);'
    if ($u::IsIconic($p.MainWindowHandle)) { [void]$u::ShowWindow($p.MainWindowHandle, 9) }
    [void]$u::SetForegroundWindow($p.MainWindowHandle)
    exit 0`;
  return spawnSync('powershell', ['-NoProfile', '-Command', '-'], { input: '& {' + script + '\n}\n\n', windowsHide: true }).status === 0;
}

let ours = await tryServer();
if (!ours && focusOpenWindow()) process.exit(0);

/** Ajustes del perfil de la ventana: sin aviso de traducir y sin enlazar la cuenta de Windows. */
function preparePreferences() {
  const file = join(profile, 'Default', 'Preferences');
  let prefs = {};
  try {
    prefs = JSON.parse(readFileSync(file, 'utf8'));
  } catch {
    // primera vez: todavía no existe
  }
  prefs.translate = { ...prefs.translate, enabled: false };
  prefs.signin = { ...prefs.signin, allowed: false, allowed_on_next_startup: false };
  mkdirSync(join(profile, 'Default'), { recursive: true });
  writeFileSync(file, JSON.stringify(prefs));
}
preparePreferences();

// Con perfil propio, este proceso de Edge dura lo mismo que la ventana. Su número
// de proceso se apunta para que un segundo clic encuentre la ventana.
const win = spawn(edge, [
  `--app=http://localhost:${port}`,
  `--user-data-dir=${profile}`,
  '--no-first-run',
  '--no-default-browser-check',
  '--disable-background-mode',
  '--disable-sync',
  '--start-maximized',
], { stdio: 'ignore' });
if (win.pid) writeFileSync(pidFile, String(win.pid));
let open = true;
const closed = new Promise((resolve, reject) => {
  win.once('exit', resolve);
  win.once('error', reject);
}).finally(() => { open = false; });

// Si se reabre justo mientras la anterior se apaga, tomamos el relevo en cuanto libere el puerto.
while (open && !ours) {
  await Promise.race([closed, wait(1000)]);
  if (open) ours = await tryServer();
}
await closed;
if (ours) await wait(3000); // margen para que termine de escribir el último guardado
process.exit(0);

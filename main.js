// VoiceMic — главный процесс Electron
const { app, BrowserWindow, ipcMain, dialog, shell, globalShortcut, session, nativeTheme } = require('electron');
const path = require('path');
const fs = require('fs/promises');

if (!app.requestSingleInstanceLock()) { app.quit(); }

let win = null;

function createWindow() {
  win = new BrowserWindow({
    width: 1240,
    height: 820,
    minWidth: 960,
    minHeight: 640,
    title: 'VoiceMic',
    backgroundColor: '#141218',
    icon: path.join(__dirname, 'src', 'icon.png'),
    titleBarStyle: 'hidden',
    titleBarOverlay: { color: '#00000000', symbolColor: '#e6e0e9', height: 44 },
    show: false,
    webPreferences: {
      preload: path.join(__dirname, 'src', 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      backgroundThrottling: false,
      autoplayPolicy: 'no-user-gesture-required'
    }
  });
  win.setMenuBarVisibility(false);
  win.once('ready-to-show', () => win.show());
  win.loadFile(path.join(__dirname, 'src', 'index.html'));

  // Внешние ссылки открываем в обычном браузере
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https:\/\//.test(url)) shell.openExternal(url);
    return { action: 'deny' };
  });
  win.webContents.on('will-navigate', (e, url) => {
    if (!url.startsWith('file://')) { e.preventDefault(); if (/^https:\/\//.test(url)) shell.openExternal(url); }
  });
  win.on('closed', () => { win = null; });
}

app.on('second-instance', () => {
  if (win) { if (win.isMinimized()) win.restore(); win.focus(); }
});

app.whenReady().then(() => {
  // Разрешаем доступ к микрофону и выбору устройств вывода
  const ses = session.defaultSession;
  const allowed = new Set(['media', 'speaker-selection', 'audioCapture']);
  ses.setPermissionRequestHandler((wc, perm, cb) => cb(allowed.has(perm)));
  ses.setPermissionCheckHandler((wc, perm) => allowed.has(perm));

  createWindow();

  // Глобальные горячие клавиши
  const keys = {
    'CommandOrControl+Alt+M': 'mute',
    'CommandOrControl+Alt+N': 'next-voice',
    'CommandOrControl+Alt+H': 'monitor'
  };
  for (const [acc, action] of Object.entries(keys)) {
    try { globalShortcut.register(acc, () => win && win.webContents.send('shortcut', action)); } catch {}
  }
});

app.on('will-quit', () => globalShortcut.unregisterAll());
app.on('window-all-closed', () => app.quit());

// --- IPC ---
ipcMain.handle('save-file', async (e, { name, data, filters }) => {
  const { canceled, filePath } = await dialog.showSaveDialog(win, {
    title: 'Сохранить запись',
    defaultPath: path.join(app.getPath('music'), name),
    filters: filters || [{ name: 'WAV', extensions: ['wav'] }]
  });
  if (canceled || !filePath) return { ok: false };
  await fs.writeFile(filePath, Buffer.from(data));
  return { ok: true, path: filePath };
});

ipcMain.handle('show-in-folder', (e, p) => { shell.showItemInFolder(p); });
ipcMain.handle('open-external', (e, url) => { if (/^https:\/\//.test(url)) shell.openExternal(url); });
ipcMain.handle('titlebar', (e, { color, symbolColor }) => {
  try { win && win.setTitleBarOverlay({ color, symbolColor, height: 44 }); } catch {}
});
ipcMain.handle('app-info', () => ({ version: app.getVersion(), platform: process.platform }));

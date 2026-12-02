import { app, BrowserWindow, dialog, ipcMain, shell, systemPreferences } from 'electron';
import path from 'node:path';
import fs from 'node:fs/promises';

let mainWindow: BrowserWindow | null = null;

function createWindow() {
  const iconPath = process.env.VITE_DEV_SERVER_URL
    ? path.join(__dirname, '../public/icon.png')
    : path.join(__dirname, '../dist/icon.png');
  mainWindow = new BrowserWindow({
    width: 1320,
    height: 860,
    minWidth: 1080,
    minHeight: 720,
    backgroundColor: '#0c0e14',
    title: 'HarpStudio · 口琴录音工坊',
    icon: iconPath,
    autoHideMenuBar: true,
    titleBarStyle: process.platform === 'darwin' ? 'hiddenInset' : 'hidden',
    ...(process.platform === 'darwin'
      ? { trafficLightPosition: { x: 14, y: 18 } }
      : {
          titleBarOverlay: {
            color: '#141821',
            symbolColor: '#cbd5e1',
            height: 36,
          },
        }),
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  mainWindow.on('closed', () => {
    mainWindow = null;
  });

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith('https://') || url.startsWith('http://')) {
      void shell.openExternal(url);
    }
    return { action: 'deny' };
  });

  if (process.env.VITE_DEV_SERVER_URL) {
    mainWindow.loadURL(process.env.VITE_DEV_SERVER_URL);
  } else {
    mainWindow.loadFile(path.join(__dirname, '../dist/index.html'));
  }
}

app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required');

app.whenReady().then(() => {
  if (process.platform === 'darwin') {
    systemPreferences.askForMediaAccess('microphone').catch(() => {});
  }
  createWindow();
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});

function getActiveWindow(): BrowserWindow | undefined {
  return mainWindow && !mainWindow.isDestroyed() ? mainWindow : undefined;
}

ipcMain.handle('dialog:openAudioFile', async () => {
  try {
    const win = getActiveWindow();
    const opts: Electron.OpenDialogOptions = {
      title: '选择伴奏音频文件',
      properties: ['openFile'],
      filters: [
        { name: '音频文件', extensions: ['mp3', 'wav', 'flac', 'ogg', 'm4a', 'aac'] },
      ],
    };
    const result = win ? await dialog.showOpenDialog(win, opts) : await dialog.showOpenDialog(opts);
    if (result.canceled || result.filePaths.length === 0) return null;
    const filePath = result.filePaths[0];
    const buffer = await fs.readFile(filePath);
    return {
      name: path.basename(filePath),
      path: filePath,
      data: buffer.buffer.slice(buffer.byteOffset, buffer.byteOffset + buffer.byteLength),
    };
  } catch {
    return null;
  }
});

ipcMain.handle(
  'dialog:saveAudioFile',
  async (
    _event,
    payload: { defaultName: string; data: Uint8Array; format?: 'wav' | 'mp3' | 'webm' }
  ) => {
    try {
      if (!payload?.defaultName || !payload?.data) return { saved: false };
      const win = getActiveWindow();
      const isWebm = payload.format === 'webm' || payload.defaultName.endsWith('.webm');
      const isMp3 = payload.format === 'mp3' || payload.defaultName.endsWith('.mp3');
      const opts: Electron.SaveDialogOptions = {
        title: isWebm ? '导出成品视频' : '导出成品音频',
        defaultPath: payload.defaultName,
        filters: isWebm
          ? [{ name: 'WebM 高清视频 (720p)', extensions: ['webm'] }]
          : isMp3
            ? [{ name: 'MP3 高品质音频 (320kbps)', extensions: ['mp3'] }]
            : [{ name: 'WAV 无损音频', extensions: ['wav'] }],
      };
      const result = win ? await dialog.showSaveDialog(win, opts) : await dialog.showSaveDialog(opts);
      if (result.canceled || !result.filePath) return { saved: false };
      await fs.writeFile(result.filePath, Buffer.from(payload.data));
      return { saved: true, filePath: result.filePath };
    } catch {
      return { saved: false };
    }
  }
);

ipcMain.handle('dialog:openProjectFile', async () => {
  try {
    const win = getActiveWindow();
    const opts: Electron.OpenDialogOptions = {
      title: '打开 HarpStudio 工程文件',
      properties: ['openFile'],
      filters: [{ name: 'HarpStudio 工程 (*.harpproj)', extensions: ['harpproj'] }],
    };
    const result = win ? await dialog.showOpenDialog(win, opts) : await dialog.showOpenDialog(opts);
    if (result.canceled || result.filePaths.length === 0) return null;
    const filePath = result.filePaths[0];
    const buffer = await fs.readFile(filePath);
    return {
      name: path.basename(filePath),
      path: filePath,
      data: new Uint8Array(buffer.buffer, buffer.byteOffset, buffer.byteLength),
    };
  } catch {
    return null;
  }
});

ipcMain.handle(
  'dialog:saveProjectFile',
  async (_event, payload: { defaultName: string; data: Uint8Array }) => {
    try {
      if (!payload?.defaultName || !payload?.data) return { saved: false };
      const win = getActiveWindow();
      const opts: Electron.SaveDialogOptions = {
        title: '保存 HarpStudio 工程文件',
        defaultPath: payload.defaultName,
        filters: [{ name: 'HarpStudio 工程 (*.harpproj)', extensions: ['harpproj'] }],
      };
      const result = win ? await dialog.showSaveDialog(win, opts) : await dialog.showSaveDialog(opts);
      if (result.canceled || !result.filePath) return { saved: false };
      await fs.writeFile(result.filePath, Buffer.from(payload.data));
      return { saved: true, filePath: result.filePath };
    } catch {
      return { saved: false };
    }
  }
);

ipcMain.on('ui:setTitleBarTheme', (_event, theme: 'dark' | 'light' | 'vintage') => {
  const win = getActiveWindow();
  if (!win || process.platform === 'darwin') return;
  try {
    if (theme === 'light') {
      win.setTitleBarOverlay({ color: '#ffffff', symbolColor: '#334155' });
    } else if (theme === 'vintage') {
      win.setTitleBarOverlay({ color: '#1b150f', symbolColor: '#fde68a' });
    } else {
      win.setTitleBarOverlay({ color: '#141821', symbolColor: '#cbd5e1' });
    }
  } catch {
    // ignore on unsupported platforms
  }
});

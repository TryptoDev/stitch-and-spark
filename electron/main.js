'use strict';

const path = require('path');
const fs = require('fs');
const os = require('os');
const { app, BrowserWindow, ipcMain, session } = require('electron');
const { EmbeddedHostServer, DirectClientConnection, getLocalIPv4Addresses } = require('./host-server');

// Hardware acceleration & full Gamepad API button/axis reporting on Windows/Linux
app.commandLine.appendSwitch('enable-gamepad-button-axis-events');
app.commandLine.appendSwitch('ignore-gpu-blocklist');
app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required');

let mainWindow = null;

const sendNetEvent = (payload) => {
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send('net:event', payload);
  }
};

const hostServer = new EmbeddedHostServer({
  onEvent: (evt) => sendNetEvent({ side: 'host', ...evt }),
});

const directClient = new DirectClientConnection((evt) => sendNetEvent({ side: 'client', ...evt }));

function createMainWindow() {
  mainWindow = new BrowserWindow({
    width: 1600,
    height: 900,
    minWidth: 1024,
    minHeight: 640,
    title: 'Stitch & Spark: Rift for Two',
    backgroundColor: '#11161D',
    autoHideMenuBar: true,
    icon: path.join(__dirname, '..', 'src', 'assets', 'icon.png'),
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      backgroundThrottling: false,
      sandbox: false,
    },
  });

  // Grant pointerLock & clipboard permissions cleanly for KB+M camera and room code copying
  session.defaultSession.setPermissionRequestHandler((_wc, permission, callback) => {
    const allowed = ['pointerLock', 'clipboard-sanitized-write', 'clipboard-read', 'fullscreen'];
    callback(allowed.includes(permission));
  });

  mainWindow.webContents.on('before-input-event', (event, input) => {
    if (input.type !== 'keyDown') return;
    if (input.key === 'F11' || (input.alt && input.key === 'Enter')) {
      event.preventDefault();
      mainWindow.setFullScreen(!mainWindow.isFullScreen());
    }
  });

  mainWindow.loadFile(path.join(__dirname, '..', 'src', 'index.html'));

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

ipcMain.handle('net:host-start', async (_event, port = 27015) => {
  return hostServer.start(port);
});

ipcMain.handle('net:host-stop', async () => {
  await hostServer.stop();
  return { running: false };
});

ipcMain.on('net:host-broadcast', (_event, payload) => {
  hostServer.broadcast(payload);
});

ipcMain.handle('net:client-connect', async (_event, { host, port }) => {
  return directClient.connect(host, port || 27015);
});

ipcMain.on('net:client-send', (_event, payload) => {
  directClient.send(payload);
});

ipcMain.handle('net:client-disconnect', async () => {
  directClient.disconnect();
  return { disconnected: true };
});

ipcMain.handle('app:toggle-fullscreen', () => {
  if (!mainWindow) return false;
  const next = !mainWindow.isFullScreen();
  mainWindow.setFullScreen(next);
  return next;
});

ipcMain.handle('app:quit', () => {
  app.quit();
});

ipcMain.handle('app:system-info', () => ({
  platform: process.platform,
  arch: process.arch,
  hostname: os.hostname(),
  version: app.getVersion(),
  addresses: getLocalIPv4Addresses(),
}));

const getSaveFilePath = () => path.join(app.getPath('userData'), 'stitch-spark-saves.json');

ipcMain.handle('save:load', () => {
  try {
    const file = getSaveFilePath();
    if (!fs.existsSync(file)) return null;
    return JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch (_) {
    return null;
  }
});

ipcMain.handle('save:write', (_event, data) => {
  try {
    const file = getSaveFilePath();
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, JSON.stringify(data, null, 2), 'utf8');
    return { ok: true, path: file };
  } catch (err) {
    return { ok: false, error: err.message };
  }
});

app.whenReady().then(() => {
  createMainWindow();
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createMainWindow();
  });
});

app.on('window-all-closed', async () => {
  directClient.disconnect();
  await hostServer.stop();
  if (process.platform !== 'darwin') app.quit();
});

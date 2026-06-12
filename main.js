const { app, BrowserWindow, Tray, Menu, Notification, ipcMain, nativeImage } = require('electron');
const path = require('path');

let win = null;
let tray = null;
let isQuitting = false;

function createTrayIcon() {
  // Generate a simple tomato icon using nativeImage
  const size = 32;
  const canvas = `data:image/svg+xml,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 32 32">
      <circle cx="16" cy="18" r="10" fill="#e74c3c"/>
      <ellipse cx="16" cy="16" rx="6" ry="3" fill="#c0392b" opacity="0.3"/>
      <rect x="14" y="4" width="4" height="6" rx="2" fill="#27ae60"/>
      <ellipse cx="16" cy="5" rx="4" ry="2" fill="#2ecc71"/>
    </svg>`
  )}`;
  return nativeImage.createFromDataURL(canvas).resize({ width: 16, height: 16 });
}

function createWindow() {
  win = new BrowserWindow({
    width: 420,
    height: 640,
    resizable: false,
    maximizable: false,
    fullscreenable: false,
    title: '番茄钟',
    icon: createTrayIcon(),
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  win.loadFile(path.join(__dirname, 'renderer', 'index.html'));

  // Hide to tray instead of closing
  win.on('close', (event) => {
    if (!isQuitting) {
      event.preventDefault();
      win.hide();
    }
  });

  win.on('closed', () => {
    win = null;
  });
}

function createTray() {
  tray = new Tray(createTrayIcon());
  tray.setToolTip('番茄钟 — 就绪');

  const contextMenu = Menu.buildFromTemplate([
    { label: '显示窗口', click: () => win && win.show() },
    { type: 'separator' },
    {
      label: '退出',
      click: () => {
        isQuitting = true;
        app.quit();
      },
    },
  ]);

  tray.setContextMenu(contextMenu);

  tray.on('double-click', () => {
    if (win) {
      win.isVisible() ? win.hide() : win.show();
    }
  });
}

// IPC handlers
function setupIPC() {
  // Renderer sends remaining seconds for tray tooltip
  ipcMain.on('update-tray-time', (_event, timeStr) => {
    if (tray) {
      tray.setToolTip(`番茄钟 — ${timeStr}`);
    }
  });

  // Renderer sends tray tooltip text
  ipcMain.on('update-tray-tooltip', (_event, tooltip) => {
    if (tray) {
      tray.setToolTip(tooltip);
    }
  });

  // Renderer requests a desktop notification
  ipcMain.on('send-notification', (_event, { title, body }) => {
    if (Notification.isSupported()) {
      const notification = new Notification({ title, body, icon: createTrayIcon() });
      notification.on('click', () => {
        if (win) {
          win.show();
          win.focus();
        }
      });
      notification.show();
    }
  });

  // Renderer requests window be shown/focused
  ipcMain.on('show-window', () => {
    if (win) {
      win.show();
      win.focus();
    }
  });
}

app.whenReady().then(() => {
  setupIPC();
  createWindow();
  createTray();

  app.on('activate', () => {
    if (win) {
      win.show();
    }
  });
});

app.on('before-quit', () => {
  isQuitting = true;
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

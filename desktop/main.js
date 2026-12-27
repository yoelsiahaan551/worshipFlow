const { app, BrowserWindow, ipcMain, screen, shell, Menu } = require('electron');
const http = require('http');
const fs = require('fs');
const path = require('path');

if (process.platform === 'win32') {
  app.setAppUserModelId('app.worshell.multimedia');
  // Prevent Windows DirectComposition MPO hardware video overlay glitches/cropping on hybrid Intel+NVIDIA laptops
  app.commandLine.appendSwitch('disable-direct-composition-video-overlays');
}

const APP_ICON_PATH = path.join(__dirname, process.platform === 'win32' ? 'icon.ico' : 'icon.png');

const PREFERRED_PORT = 43821;
let localServer = null;
let serverOrigin = '';
let mainWindow = null;
let projectorWindow = null;
let latestProjectedState = null;

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
  '.mp4': 'video/mp4',
  '.webm': 'video/webm',
  '.wasm': 'application/wasm',
  '.txt': 'text/plain; charset=utf-8',
};

function getWebRoot() {
  if (app.isPackaged) {
    return path.join(process.resourcesPath, 'web');
  }
  return path.join(__dirname, '..', 'out');
}

function startStaticServer() {
  return new Promise((resolve, reject) => {
    const webRoot = getWebRoot();
    if (!fs.existsSync(path.join(webRoot, 'index.html'))) {
      reject(
        new Error(
          `Folder web static export tidak ditemukan di ${webRoot}. Jalankan "npm run build" di folder utama terlebih dahulu.`
        )
      );
      return;
    }

    const server = http.createServer((req, res) => {
      try {
        const parsed = new URL(req.url || '/', 'http://127.0.0.1');
        let reqPath = decodeURIComponent(parsed.pathname);

        if (reqPath.endsWith('/')) {
          reqPath += 'index.html';
        }

        let filePath = path.normalize(path.join(webRoot, reqPath));
        if (!filePath.startsWith(path.normalize(webRoot))) {
          res.writeHead(403);
          res.end('Forbidden');
          return;
        }

        if (fs.existsSync(filePath) && fs.statSync(filePath).isDirectory()) {
          filePath = path.join(filePath, 'index.html');
        }

        if (!fs.existsSync(filePath)) {
          const withHtml = filePath + '.html';
          if (fs.existsSync(withHtml)) {
            filePath = withHtml;
          } else {
            filePath = path.join(webRoot, 'index.html');
          }
        }

        const ext = path.extname(filePath).toLowerCase();
        const mime = MIME_TYPES[ext] || 'application/octet-stream';
        res.writeHead(200, {
          'Content-Type': mime,
          'Cache-Control': ext === '.html' ? 'no-cache' : 'public, max-age=3600',
          'X-Content-Type-Options': 'nosniff',
          'X-Frame-Options': 'DENY',
          'Referrer-Policy': 'strict-origin-when-cross-origin',
        });
        fs.createReadStream(filePath).pipe(res);
      } catch (err) {
        res.writeHead(500);
        res.end(String(err));
      }
    });

    server.on('error', (err) => {
      if (err && err.code === 'EADDRINUSE') {
        server.listen(0, '127.0.0.1', () => {
          const addr = server.address();
          resolve(`http://127.0.0.1:${addr.port}`);
        });
      } else {
        reject(err);
      }
    });

    server.listen(PREFERRED_PORT, '127.0.0.1', () => {
      const addr = server.address();
      resolve(`http://127.0.0.1:${addr.port}`);
    });

    localServer = server;
  });
}

function getDisplaySnapshot() {
  const primary = screen.getPrimaryDisplay();
  const all = screen.getAllDisplays();
  const external = all.find((d) => d.id !== primary.id) || null;
  return {
    count: all.length,
    primaryId: primary.id,
    hasExternal: Boolean(external),
    externalId: external ? external.id : null,
    displays: all.map((d, idx) => ({
      id: d.id,
      index: idx + 1,
      label: d.label || (d.id === primary.id ? 'Layar Utama (Operator)' : `Proyektor ${idx + 1}`),
      width: d.bounds.width,
      height: d.bounds.height,
      x: d.bounds.x,
      y: d.bounds.y,
      isPrimary: d.id === primary.id,
    })),
  };
}

function notifyProjectorStatus(connected, displayLabel = '') {
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send('worshell:projector-status-changed', {
      connected,
      displayLabel,
    });
  }
}

function openNativeProjectorWindow(options = {}) {
  const { forceWindowOnSingle = false, displayId = null } = options;
  const primary = screen.getPrimaryDisplay();
  const all = screen.getAllDisplays();

  let targetDisplay = null;
  if (displayId) {
    targetDisplay = all.find((d) => d.id === displayId) || null;
  }
  if (!targetDisplay) {
    targetDisplay = all.find((d) => d.id !== primary.id) || null;
  }

  // VanoWorship-style behavior: if only 1 screen is connected and NOT explicitly forcing a manual window,
  // NEVER pop up a floating window over the operator screen!
  if (!targetDisplay && !forceWindowOnSingle) {
    return {
      opened: false,
      reason: 'single-display',
      displayCount: all.length,
    };
  }

  // If already open, ensure it's positioned cleanly on the target monitor without stealing operator focus
  if (projectorWindow && !projectorWindow.isDestroyed()) {
    if (targetDisplay) {
      projectorWindow.setBounds(targetDisplay.bounds);
      projectorWindow.setFullScreen(true);
    } else {
      projectorWindow.show();
      projectorWindow.focus();
    }
    if (latestProjectedState) {
      projectorWindow.webContents.send('worshell:projector-state', latestProjectedState);
    }
    return {
      opened: true,
      alreadyOpen: true,
      external: Boolean(targetDisplay),
      displayCount: all.length,
      displayLabel: targetDisplay ? targetDisplay.label || 'Monitor 2 (Proyektor)' : 'Jendela Manual',
    };
  }

  const isExternal = Boolean(targetDisplay);
  const bounds = targetDisplay
    ? targetDisplay.bounds
    : {
        x: primary.workArea.x + Math.max(40, primary.workArea.width - 980),
        y: primary.workArea.y + Math.max(40, primary.workArea.height - 580),
        width: 960,
        height: 540,
      };

  projectorWindow = new BrowserWindow({
    x: bounds.x,
    y: bounds.y,
    width: bounds.width,
    height: bounds.height,
    frame: !isExternal,
    fullscreen: isExternal,
    autoHideMenuBar: true,
    backgroundColor: '#000000',
    title: 'Worshell — Layar Proyektor Jemaat',
    icon: APP_ICON_PATH,
    show: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      backgroundThrottling: false,
    },
  });

  projectorWindow.setMenuBarVisibility(false);

  // Never allow popups or external navigation on the congregation projector screen
  projectorWindow.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  projectorWindow.webContents.on('will-navigate', (event, navUrl) => {
    if (!navUrl.startsWith(serverOrigin)) {
      event.preventDefault();
    }
  });

  const projectorUrl = isExternal
    ? `${serverOrigin}/projector/?desktop=1`
    : `${serverOrigin}/projector/?desktop=1&windowed=1`;

  projectorWindow.loadURL(projectorUrl);

  projectorWindow.once('ready-to-show', () => {
    if (!projectorWindow || projectorWindow.isDestroyed()) return;
    if (isExternal) {
      projectorWindow.setBounds(bounds);
      projectorWindow.setFullScreen(true);
      // Show on Monitor 2 WITHOUT stealing focus from Operator Window on Monitor 1!
      projectorWindow.showInactive();
      if (mainWindow && !mainWindow.isDestroyed()) {
        mainWindow.focus();
      }
    } else {
      projectorWindow.show();
    }
    if (latestProjectedState) {
      projectorWindow.webContents.send('worshell:projector-state', latestProjectedState);
    }
    notifyProjectorStatus(
      true,
      isExternal ? targetDisplay.label || 'Monitor 2 (Proyektor)' : 'Jendela Proyektor'
    );
  });

  projectorWindow.webContents.on('did-finish-load', () => {
    if (latestProjectedState && projectorWindow && !projectorWindow.isDestroyed()) {
      projectorWindow.webContents.send('worshell:projector-state', latestProjectedState);
    }
  });

  projectorWindow.on('closed', () => {
    projectorWindow = null;
    notifyProjectorStatus(false, '');
  });

  return {
    opened: true,
    alreadyOpen: false,
    external: isExternal,
    displayCount: all.length,
    displayLabel: isExternal ? targetDisplay.label || 'Monitor 2 (Proyektor)' : 'Jendela Manual',
  };
}

function createMainWindow() {
  const primary = screen.getPrimaryDisplay();

  mainWindow = new BrowserWindow({
    x: primary.workArea.x,
    y: primary.workArea.y,
    width: Math.min(1480, primary.workArea.width),
    height: Math.min(920, primary.workArea.height),
    minWidth: 1024,
    minHeight: 680,
    backgroundColor: '#000000',
    title: 'Worshell Multimedia',
    icon: APP_ICON_PATH,
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      backgroundThrottling: false,
    },
  });

  // Hide default Electron File/Edit/View chrome menu since Worshell has its own built-in top menu bar
  Menu.setApplicationMenu(null);
  mainWindow.maximize();
  mainWindow.loadURL(`${serverOrigin}/studio/`);

  // Strictly block popups & only open safe https:/mailto: links in the user's default browser
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith(serverOrigin)) {
      return { action: 'allow' };
    }
    try {
      const parsed = new URL(url);
      if (parsed.protocol === 'https:' || parsed.protocol === 'mailto:') {
        void shell.openExternal(parsed.toString());
      }
    } catch {
      // Reject malformed URLs
    }
    return { action: 'deny' };
  });

  // Prevent main window from being hijacked/navigated to untrusted external pages
  mainWindow.webContents.on('will-navigate', (event, navUrl) => {
    if (!navUrl.startsWith(serverOrigin)) {
      event.preventDefault();
    }
  });

  mainWindow.on('closed', () => {
    mainWindow = null;
    if (projectorWindow && !projectorWindow.isDestroyed()) {
      projectorWindow.close();
    }
  });

  // Auto-open Monitor 2 fullscreen immediately on startup if a church projector is already plugged in (Extend mode)!
  mainWindow.webContents.once('did-finish-load', () => {
    const snap = getDisplaySnapshot();
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send('worshell:displays-changed', snap);
    }
    if (snap.hasExternal) {
      openNativeProjectorWindow({ forceWindowOnSingle: false });
    }
  });
}

app.whenReady().then(async () => {
  try {
    serverOrigin = await startStaticServer();
  } catch (err) {
    console.error('[Worshell Desktop] Failed to start local server:', err);
    app.quit();
    return;
  }

  // IPC handlers
  ipcMain.handle('worshell:get-displays', () => getDisplaySnapshot());

  ipcMain.handle('worshell:open-projector', (_event, options) => {
    return openNativeProjectorWindow(options);
  });

  ipcMain.handle('worshell:close-projector', () => {
    if (projectorWindow && !projectorWindow.isDestroyed()) {
      projectorWindow.close();
      return { closed: true };
    }
    return { closed: false };
  });

  ipcMain.handle('worshell:projector-status', () => ({
    connected: Boolean(projectorWindow && !projectorWindow.isDestroyed()),
  }));

  ipcMain.on('worshell:state-update', (_event, state) => {
    latestProjectedState = state;
    if (projectorWindow && !projectorWindow.isDestroyed()) {
      projectorWindow.webContents.send('worshell:projector-state', state);
    }
  });

  ipcMain.on('worshell:media-blob', (_event, payload) => {
    if (projectorWindow && !projectorWindow.isDestroyed()) {
      projectorWindow.webContents.send('worshell:projector-media-blob', payload);
    }
  });

  // Hot-plug HDMI/VGA monitor listeners
  const broadcastDisplays = () => {
    const snap = getDisplaySnapshot();
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send('worshell:displays-changed', snap);
    }
  };
  screen.on('display-added', () => {
    broadcastDisplays();
    // Auto-launch Monitor 2 fullscreen as soon as HDMI/VGA cable is plugged in!
    const snap = getDisplaySnapshot();
    if (snap.hasExternal && (!projectorWindow || projectorWindow.isDestroyed())) {
      openNativeProjectorWindow({ forceWindowOnSingle: false });
    }
  });
  screen.on('display-removed', () => {
    broadcastDisplays();
    const snap = getDisplaySnapshot();
    if (!snap.hasExternal && projectorWindow && !projectorWindow.isDestroyed()) {
      projectorWindow.close();
    }
  });
  screen.on('display-metrics-changed', broadcastDisplays);

  createMainWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createMainWindow();
    }
  });
});

app.on('window-all-closed', () => {
  if (localServer) {
    try {
      localServer.close();
    } catch {
      // Ignore
    }
  }
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

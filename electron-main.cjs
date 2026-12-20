const { app, BrowserWindow, shell } = require('electron');
const { spawn } = require('child_process');
const http = require('http');
const https = require('https');
const fs = require('fs');
const path = require('path');

const UPDATE_URLS = [
  'https://kerimsahman865-ops.github.io/Kroma/version.json',
  'https://raw.githubusercontent.com/kerimsahman865-ops/Kroma/main/public/version.json',
];
const SETUP_EXE_DOWNLOAD_URL =
  'https://github.com/kerimsahman865-ops/Kroma/releases/latest/download/Kroma-Studio-Setup.exe';
const ALLOWED_EXTERNAL_PREFIXES = [
  'https://github.com/kerimsahman865-ops/Kroma/',
  'https://kerimsahman865-ops.github.io/Kroma/',
];

let updateProgress = {
  phase: 'idle',
  percent: 0,
  receivedBytes: 0,
  totalBytes: 0,
  error: null,
};
let updateInFlight = false;

const FIXED_PORT = 47123;
const MAX_PROJECTS_BYTES = 25 * 1024 * 1024;

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.mp4': 'video/mp4',
  '.webm': 'video/webm',
  '.mp3': 'audio/mpeg',
  '.wav': 'audio/wav',
};

let server = null;

function getProjectsFilePath() {
  return path.join(app.getPath('userData'), 'kroma-projects.json');
}

function readProjectsFromDisk() {
  try {
    const filePath = getProjectsFilePath();
    if (!fs.existsSync(filePath)) return '[]';
    const raw = fs.readFileSync(filePath, 'utf-8');
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? JSON.stringify(parsed) : '[]';
  } catch {
    return '[]';
  }
}

function writeProjectsToDisk(rawBody) {
  const parsed = JSON.parse(rawBody);
  if (!Array.isArray(parsed)) {
    throw new Error('Invalid projects payload');
  }
  const filePath = getProjectsFilePath();
  const dir = path.dirname(filePath);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  const tmpPath = `${filePath}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(parsed), 'utf-8');
  fs.renameSync(tmpPath, filePath);
}

function fetchJsonHttps(url) {
  return new Promise((resolve) => {
    const sep = url.includes('?') ? '&' : '?';
    const req = https.get(
      `${url}${sep}t=${Date.now()}`,
      {
        headers: {
          'Cache-Control': 'no-cache',
          'Pragma': 'no-cache',
          'User-Agent': 'Kroma-Studio-Desktop',
        },
        timeout: 6000,
      },
      (resp) => {
        if (resp.statusCode !== 200) {
          resp.resume();
          resolve(null);
          return;
        }
        let body = '';
        resp.setEncoding('utf8');
        resp.on('data', (chunk) => {
          body += chunk;
          if (body.length > 64 * 1024) {
            req.destroy();
            resolve(null);
          }
        });
        resp.on('end', () => {
          try {
            const parsed = JSON.parse(body);
            resolve(parsed && typeof parsed.version === 'string' ? parsed : null);
          } catch {
            resolve(null);
          }
        });
      }
    );
    req.on('error', () => resolve(null));
    req.on('timeout', () => {
      req.destroy();
      resolve(null);
    });
  });
}

function compareSemverMain(a, b) {
  const pa = String(a).replace(/^v/i, '').split('.').map((n) => parseInt(n, 10) || 0);
  const pb = String(b).replace(/^v/i, '').split('.').map((n) => parseInt(n, 10) || 0);
  const len = Math.max(pa.length, pb.length);
  for (let i = 0; i < len; i++) {
    const na = pa[i] || 0;
    const nb = pb[i] || 0;
    if (na > nb) return 1;
    if (na < nb) return -1;
  }
  return 0;
}

function downloadFileWithRedirects(url, destPath, redirectsLeft = 6) {
  return new Promise((resolve, reject) => {
    if (redirectsLeft <= 0) {
      reject(new Error('Too many redirects'));
      return;
    }
    if (!url.startsWith('https://')) {
      reject(new Error('Invalid redirect protocol'));
      return;
    }
    const req = https.get(
      url,
      {
        headers: {
          'User-Agent': 'Kroma-Studio-Desktop',
          'Cache-Control': 'no-cache',
        },
        timeout: 20000,
      },
      (resp) => {
        if (
          resp.statusCode &&
          resp.statusCode >= 300 &&
          resp.statusCode < 400 &&
          resp.headers.location
        ) {
          const nextUrl = new URL(resp.headers.location, url).toString();
          resp.resume();
          downloadFileWithRedirects(nextUrl, destPath, redirectsLeft - 1)
            .then(resolve)
            .catch(reject);
          return;
        }
        if (resp.statusCode !== 200) {
          resp.resume();
          reject(new Error(`Download failed (HTTP ${resp.statusCode || 0})`));
          return;
        }
        const total = parseInt(resp.headers['content-length'] || '0', 10) || 0;
        let received = 0;
        updateProgress = {
          phase: 'downloading',
          percent: 0,
          receivedBytes: 0,
          totalBytes: total,
          error: null,
        };
        const out = fs.createWriteStream(destPath);
        resp.on('data', (chunk) => {
          received += chunk.length;
          const pct = total > 0 ? Math.min(99, Math.round((received / total) * 100)) : 0;
          updateProgress = {
            phase: 'downloading',
            percent: pct,
            receivedBytes: received,
            totalBytes: total,
            error: null,
          };
        });
        resp.pipe(out);
        out.on('finish', () => {
          out.close(() => {
            if (received < 1024 * 1024) {
              try {
                fs.unlinkSync(destPath);
              } catch {
                // Ignore
              }
              reject(new Error('Downloaded installer is incomplete'));
              return;
            }
            resolve(received);
          });
        });
        out.on('error', (err) => {
          out.close(() => {
            try {
              fs.unlinkSync(destPath);
            } catch {
              // Ignore
            }
            reject(err);
          });
        });
      }
    );
    req.on('error', reject);
    req.on('timeout', () => {
      req.destroy();
      reject(new Error('Download timed out'));
    });
  });
}

function startSilentInstallAndRelaunch() {
  if (updateInFlight) return;
  if (process.platform !== 'win32') {
    updateProgress = {
      phase: 'error',
      percent: 0,
      receivedBytes: 0,
      totalBytes: 0,
      error: 'Automatic install is only available on Windows.',
    };
    return;
  }

  updateInFlight = true;
  const tempDir = app.getPath('temp');
  const setupPath = path.join(tempDir, `Kroma-Studio-Setup-${Date.now()}.exe`);
  const scriptPath = path.join(tempDir, `kroma-updater-${Date.now()}.cmd`);
  const currentExe = app.getPath('exe');

  updateProgress = {
    phase: 'downloading',
    percent: 0,
    receivedBytes: 0,
    totalBytes: 0,
    error: null,
  };

  downloadFileWithRedirects(`${SETUP_EXE_DOWNLOAD_URL}?t=${Date.now()}`, setupPath)
    .then(() => {
      updateProgress = {
        phase: 'installing',
        percent: 100,
        receivedBytes: updateProgress.receivedBytes,
        totalBytes: updateProgress.totalBytes,
        error: null,
      };

      const cmdLines = [
        '@echo off',
        'timeout /t 2 /nobreak >nul',
        'start "" /wait "%KROMA_SETUP_EXE%" /S',
        'if exist "%KROMA_APP_EXE%" start "" "%KROMA_APP_EXE%"',
        'del /f /q "%KROMA_SETUP_EXE%" >nul 2>&1',
        'del /f /q "%~f0" >nul 2>&1',
      ].join('\r\n');
      fs.writeFileSync(scriptPath, cmdLines, 'utf-8');

      const child = spawn('cmd.exe', ['/c', scriptPath], {
        detached: true,
        stdio: 'ignore',
        windowsHide: true,
        env: {
          ...process.env,
          KROMA_SETUP_EXE: setupPath,
          KROMA_APP_EXE: currentExe,
        },
      });
      child.unref();

      setTimeout(() => {
        app.quit();
      }, 450);
    })
    .catch((err) => {
      updateInFlight = false;
      updateProgress = {
        phase: 'error',
        percent: 0,
        receivedBytes: 0,
        totalBytes: 0,
        error: err && err.message ? err.message : 'Update download failed',
      };
    });
}

function listenOnPort(srv, port) {
  return new Promise((resolve, reject) => {
    const onError = (err) => {
      srv.removeListener('listening', onListening);
      reject(err);
    };
    const onListening = () => {
      srv.removeListener('error', onError);
      const addr = srv.address();
      resolve(addr.port);
    };
    srv.once('error', onError);
    srv.once('listening', onListening);
    srv.listen(port, '127.0.0.1');
  });
}

async function startStaticServer(distDir) {
  const safeRoot = path.resolve(distDir);

  server = http.createServer((req, res) => {
    const urlPath = (req.url || '/').split('?')[0];

    // Persistent local disk storage endpoints for Kroma projects
    if (urlPath === '/__kroma/projects') {
      if (req.method === 'GET') {
        res.writeHead(200, {
          'Content-Type': 'application/json; charset=utf-8',
          'Cache-Control': 'no-store',
        });
        res.end(readProjectsFromDisk());
        return;
      }

      if (req.method === 'PUT' || req.method === 'POST') {
        const chunks = [];
        let totalBytes = 0;
        let aborted = false;

        req.on('data', (chunk) => {
          totalBytes += chunk.length;
          if (totalBytes > MAX_PROJECTS_BYTES) {
            aborted = true;
            res.writeHead(413, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({ error: 'Payload too large' }));
            req.destroy();
            return;
          }
          chunks.push(chunk);
        });

        req.on('end', () => {
          if (aborted) return;
          try {
            const body = Buffer.concat(chunks).toString('utf-8');
            writeProjectsToDisk(body);
            res.writeHead(200, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({ ok: true }));
          } catch {
            res.writeHead(400, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({ error: 'Invalid JSON' }));
          }
        });
        return;
      }

      res.writeHead(405);
      res.end('Method Not Allowed');
      return;
    }

    // Native update check route (bypasses browser CORS/cache/SW completely)
    if (urlPath === '/__kroma/check-update' && req.method === 'GET') {
      const isWindowsStore = Boolean(process.windowsStore);
      if (isWindowsStore) {
        res.writeHead(200, {
          'Content-Type': 'application/json; charset=utf-8',
          'Cache-Control': 'no-store',
        });
        res.end(JSON.stringify({ ok: true, isWindowsStore: true, remote: null }));
        return;
      }
      Promise.all(UPDATE_URLS.map((u) => fetchJsonHttps(u)))
        .then((results) => {
          const valid = results.filter(Boolean);
          if (valid.length === 0) {
            res.writeHead(200, {
              'Content-Type': 'application/json; charset=utf-8',
              'Cache-Control': 'no-store',
            });
            res.end(JSON.stringify({ ok: false, isWindowsStore: false, remote: null }));
            return;
          }
          const latest = valid.reduce((best, curr) =>
            compareSemverMain(curr.version, best.version) > 0 ? curr : best
          );
          res.writeHead(200, {
            'Content-Type': 'application/json; charset=utf-8',
            'Cache-Control': 'no-store',
          });
          res.end(JSON.stringify({ ok: true, isWindowsStore: false, remote: latest }));
        })
        .catch(() => {
          res.writeHead(200, {
            'Content-Type': 'application/json; charset=utf-8',
            'Cache-Control': 'no-store',
          });
          res.end(JSON.stringify({ ok: false, isWindowsStore: false, remote: null }));
        });
      return;
    }

    // Safely open allowlisted Kroma download/site links in the system browser
    if (urlPath === '/__kroma/open-download' && req.method === 'GET') {
      try {
        const parsedUrl = new URL(req.url || '/', 'http://127.0.0.1');
        const target = parsedUrl.searchParams.get('url') || '';
        const allowed = ALLOWED_EXTERNAL_PREFIXES.some((p) => target.startsWith(p));
        if (!allowed) {
          res.writeHead(400, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ ok: false, error: 'URL not allowed' }));
          return;
        }
        shell.openExternal(target);
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ ok: true }));
      } catch {
        res.writeHead(400, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ ok: false }));
      }
      return;
    }

    // In-app silent self-update routes (no browser window opened)
    if (urlPath === '/__kroma/install-update' && req.method === 'POST') {
      if (process.windowsStore) {
        res.writeHead(403, {
          'Content-Type': 'application/json; charset=utf-8',
          'Cache-Control': 'no-store',
        });
        res.end(JSON.stringify({ ok: false, error: 'Managed by Microsoft Store' }));
        return;
      }
      startSilentInstallAndRelaunch();
      res.writeHead(200, {
        'Content-Type': 'application/json; charset=utf-8',
        'Cache-Control': 'no-store',
      });
      res.end(JSON.stringify({ ok: true, progress: updateProgress }));
      return;
    }

    if (urlPath === '/__kroma/update-progress' && req.method === 'GET') {
      res.writeHead(200, {
        'Content-Type': 'application/json; charset=utf-8',
        'Cache-Control': 'no-store',
      });
      res.end(JSON.stringify(updateProgress));
      return;
    }

    let decoded = '/';
    try {
      decoded = decodeURIComponent(urlPath);
    } catch {
      decoded = '/';
    }

    const relPath = decoded === '/' ? 'index.html' : decoded.replace(/^\/+/, '');
    let filePath = path.resolve(safeRoot, relPath);

    if (!filePath.startsWith(safeRoot + path.sep) && filePath !== safeRoot) {
      res.writeHead(403);
      res.end('Forbidden');
      return;
    }

    if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
      filePath = path.join(safeRoot, 'index.html');
    }

    const ext = path.extname(filePath).toLowerCase();
    const baseName = path.basename(filePath).toLowerCase();
    const disableCache =
      ext === '.html' ||
      baseName === 'sw.js' ||
      baseName === 'registersw.js' ||
      baseName.startsWith('workbox-');
    const headers = {
      'Content-Type': MIME_TYPES[ext] || 'application/octet-stream',
    };
    if (disableCache) {
      headers['Cache-Control'] = 'no-store, no-cache, must-revalidate';
    }
    res.writeHead(200, headers);
    fs.createReadStream(filePath).pipe(res);
  });

  // Always prefer a fixed port so localStorage origin stays identical across app restarts
  try {
    const port = await listenOnPort(server, FIXED_PORT);
    return `http://127.0.0.1:${port}`;
  } catch (err) {
    if (err && err.code === 'EADDRINUSE') {
      const port = await listenOnPort(server, 0);
      return `http://127.0.0.1:${port}`;
    }
    throw err;
  }
}

async function createWindow() {
  const distDir = path.join(__dirname, 'dist');
  const icoPath = path.join(__dirname, 'public', 'kroma.ico');
  const pngPath = path.join(__dirname, 'public', 'pwa-512x512.png');
  const iconPath = fs.existsSync(icoPath) ? icoPath : pngPath;
  const url = await startStaticServer(distDir);

  const win = new BrowserWindow({
    width: 1440,
    height: 900,
    minWidth: 1024,
    minHeight: 680,
    autoHideMenuBar: true,
    backgroundColor: '#141414',
    title: 'Kroma Studio',
    icon: fs.existsSync(iconPath) ? iconPath : undefined,
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  // Clear HTTP disk cache only (never touches localStorage or kroma-projects.json)
  try {
    await win.webContents.session.clearCache();
  } catch {
    // Ignore
  }

  win.loadURL(url);
}

app.whenReady().then(createWindow);

app.on('window-all-closed', () => {
  if (server) {
    server.close();
    server = null;
  }
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

app.on('before-quit', () => {
  if (server) {
    server.close();
    server = null;
  }
});

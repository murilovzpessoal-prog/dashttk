const http = require('http');
const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname);
const PORT = Number(process.env.PORT) || 3000;
const HOST = '0.0.0.0';

const types = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain; charset=utf-8',
};

http.createServer((req, res) => {
  let p;
  try {
    const u = new URL(req.url || '/', 'http://localhost');
    p = decodeURIComponent(u.pathname);
    // Emula o otimizador de imagens do Next.js (/_next/image?url=/arquivo.jpg)
    if (p === '/_next/image' && u.searchParams.get('url')) {
      p = u.searchParams.get('url');
    }
  } catch {
    res.writeHead(400);
    return res.end('Bad request');
  }

  if (p === '/') p = '/index.html';
  const normalized = p.startsWith('/') ? `.${p}` : p;
  const file = path.resolve(root, normalized);
  if (file !== root && !file.startsWith(root + path.sep)) {
    res.writeHead(403);
    return res.end('Forbidden');
  }

  fs.readFile(file, (err, data) => {
    if (err) {
      res.writeHead(404);
      return res.end('Not found');
    }
    const headers = {
      'Content-Type': types[path.extname(file).toLowerCase()] || 'application/octet-stream',
    };
    if (
      p === '/sw.js' ||
      p === '/index.html' ||
      p.startsWith('/i18n/') ||
      p.startsWith('/pwa/') ||
      p.startsWith('/_next/static/chunks/app/')
    ) {
      headers['Cache-Control'] = 'no-cache, no-store, must-revalidate';
      if (p === '/sw.js') {
        headers['Service-Worker-Allowed'] = '/';
      }
    } else if (p === '/manifest.webmanifest') {
      headers['Cache-Control'] = 'public, max-age=0, must-revalidate';
    }
    res.writeHead(200, headers);
    res.end(data);
  });
}).listen(PORT, HOST, () => {
  console.log(`Server running at http://${HOST}:${PORT}`);
});

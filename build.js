const fs = require('fs');
const path = require('path');

const root = __dirname;
const outDir = path.join(root, 'dist');

const STATIC_DIRS = ['_next', 'i18n', 'pwa', 'assets', 'accounts'];
const EXTRA_ROOT_FILES = ['sw.js'];
const STATIC_EXTS = new Set([
  '.html',
  '.png',
  '.jpg',
  '.jpeg',
  '.webp',
  '.gif',
  '.svg',
  '.ico',
  '.woff',
  '.woff2',
  '.css',
  '.txt',
  '.webmanifest',
]);

// Clean and recreate dist/
fs.rmSync(outDir, { recursive: true, force: true });
fs.mkdirSync(outDir, { recursive: true });

// Copy static directories
for (const dir of STATIC_DIRS) {
  const src = path.join(root, dir);
  if (fs.existsSync(src)) {
    fs.cpSync(src, path.join(outDir, dir), { recursive: true });
  }
}

// Copy root HTML and static asset files (including any extra images present in the repo)
for (const entry of fs.readdirSync(root, { withFileTypes: true })) {
  if (!entry.isFile()) continue;
  const ext = path.extname(entry.name).toLowerCase();
  if (STATIC_EXTS.has(ext) || EXTRA_ROOT_FILES.includes(entry.name)) {
    fs.copyFileSync(path.join(root, entry.name), path.join(outDir, entry.name));
  }
}

console.log('Static build complete -> dist/');

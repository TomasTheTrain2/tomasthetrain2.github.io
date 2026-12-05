'use strict';

// Local-only admin tool and preview server for the portfolio.
//
// Run with:  node admin/server.js
//   Website preview:  http://localhost:3000/
//   Admin tool:       http://localhost:3000/admin/
//
// Uses only Node's built-in modules — no npm install required. GitHub Pages
// never runs this file (it only serves static files), so the admin tool only
// ever exists on your own computer. It stores no passwords: "Publish" just
// runs `git` using whatever GitHub sign-in this computer already has.

const http = require('http');
const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');

const REPO_ROOT = path.join(__dirname, '..');
const ASSETS_ROOT = path.join(REPO_ROOT, 'assets');
const CONTENT_DIR = path.join(REPO_ROOT, 'content');
const PUBLIC_DIR = path.join(__dirname, 'public');
const PREPARE_IMAGES = path.join(REPO_ROOT, 'tools', 'prepare-images.js');

const PORT = Number(process.env.PORT) || 3000;
const HOST = '127.0.0.1';
const MAX_UPLOAD_BYTES = 90 * 1024 * 1024; // GitHub refuses files over 100 MB

// Content files the admin may read and write.
const CONTENT_FILES = ['site', 'animation', 'projects', 'films', 'visual-art', 'research', 'writing', 'about'];

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.md': 'text/plain; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.gif': 'image/gif',
  '.webp': 'image/webp',
  '.mp4': 'video/mp4',
  '.mov': 'video/quicktime',
  '.m4v': 'video/x-m4v',
  '.webm': 'video/webm',
  '.pdf': 'application/pdf',
  '.ico': 'image/x-icon',
};

function mimeFor(filePath) {
  return MIME_TYPES[path.extname(filePath).toLowerCase()] || 'application/octet-stream';
}

function sendJson(res, statusCode, payload) {
  res.writeHead(statusCode, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end(JSON.stringify(payload));
}

function readBody(req, maxBytes) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let total = 0;
    req.on('data', (chunk) => {
      total += chunk.length;
      if (maxBytes && total > maxBytes) {
        reject(Object.assign(new Error('Payload too large'), { statusCode: 413 }));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => resolve(Buffer.concat(chunks)));
    req.on('error', reject);
  });
}

async function readJsonBody(req) {
  const body = await readBody(req, 5 * 1024 * 1024);
  return JSON.parse(body.toString('utf8') || '{}');
}

// ---------------------------------------------------------------------------
// Minimal multipart/form-data parser (Node's http module doesn't parse this
// itself). Works on Buffers so binary file data is never corrupted.
// ---------------------------------------------------------------------------
function parseMultipart(buffer, contentType) {
  const boundaryMatch = /boundary=(?:"([^"]+)"|([^;]+))/i.exec(contentType || '');
  if (!boundaryMatch) return [];
  const boundary = boundaryMatch[1] || boundaryMatch[2];
  const boundaryBuf = Buffer.from('--' + boundary);

  const parts = [];
  let start = buffer.indexOf(boundaryBuf);
  while (start !== -1) {
    const nextStart = buffer.indexOf(boundaryBuf, start + boundaryBuf.length);
    if (nextStart === -1) break;

    let partBuf = buffer.slice(start + boundaryBuf.length, nextStart);
    if (partBuf.slice(0, 2).toString('latin1') === '\r\n') partBuf = partBuf.slice(2);
    if (partBuf.slice(-2).toString('latin1') === '\r\n') partBuf = partBuf.slice(0, -2);

    if (partBuf.length > 0) {
      const headerEnd = partBuf.indexOf('\r\n\r\n');
      if (headerEnd !== -1) {
        const headerStr = partBuf.slice(0, headerEnd).toString('utf8');
        const data = partBuf.slice(headerEnd + 4);
        const nameMatch = /name="([^"]*)"/i.exec(headerStr);
        const filenameMatch = /filename="([^"]*)"/i.exec(headerStr);
        parts.push({
          name: nameMatch ? nameMatch[1] : null,
          filename: filenameMatch ? filenameMatch[1] : null,
          data,
        });
      }
    }
    start = nextStart;
  }
  return parts;
}

function fieldValue(parts, name) {
  const part = parts.find((p) => p.name === name && p.filename == null);
  return part ? part.data.toString('utf8') : '';
}

// ---------------------------------------------------------------------------
// Paths and file names
// ---------------------------------------------------------------------------
function slugifyBase(name) {
  const stripped = name.normalize('NFKD').replace(/[̀-ͯ]/g, '');
  const slug = stripped.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
  return slug || 'file';
}

function uniqueFilename(dir, originalName) {
  const ext = path.extname(originalName).toLowerCase();
  const base = slugifyBase(path.basename(originalName, path.extname(originalName)));
  let candidate = `${base}${ext}`;
  let n = 2;
  while (fs.existsSync(path.join(dir, candidate))) {
    candidate = `${base}-${n}${ext}`;
    n += 1;
  }
  return candidate;
}

// Resolves a repo-relative folder like "assets/visual-art/photography/",
// refusing anything outside assets/ (and the generated resized/ copies).
function safeAssetDir(relDir) {
  const resolved = path.resolve(REPO_ROOT, String(relDir || ''));
  const inAssets = resolved === ASSETS_ROOT || resolved.startsWith(ASSETS_ROOT + path.sep);
  const inResized = resolved.startsWith(path.join(ASSETS_ROOT, 'resized'));
  return inAssets && !inResized ? resolved : null;
}

function toRepoPath(abs) {
  return path.relative(REPO_ROOT, abs).split(path.sep).join('/');
}

function listAssetFolders() {
  const out = [];
  function walk(dir, depth) {
    if (depth > 3) return;
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      if (!entry.isDirectory() || entry.name.startsWith('.') || entry.name === 'resized') continue;
      const full = path.join(dir, entry.name);
      out.push(toRepoPath(full) + '/');
      walk(full, depth + 1);
    }
  }
  if (fs.existsSync(ASSETS_ROOT)) walk(ASSETS_ROOT, 0);
  return out.sort();
}

function listFiles(relDir) {
  const dir = safeAssetDir(relDir);
  if (!dir || !fs.existsSync(dir)) return [];
  return fs.readdirSync(dir, { withFileTypes: true })
    .filter((e) => e.isFile() && !e.name.startsWith('.'))
    .map((e) => e.name)
    .sort();
}

function prepareImages(onlyPaths = []) {
  const r = spawnSync(process.execPath, [PREPARE_IMAGES, ...onlyPaths], { cwd: REPO_ROOT, encoding: 'utf8' });
  return { ok: r.status === 0, output: (r.stdout || '') + (r.stderr || '') };
}

// ---------------------------------------------------------------------------
// API
// ---------------------------------------------------------------------------
function handleGetContent(res, name) {
  if (!CONTENT_FILES.includes(name)) return sendJson(res, 404, { ok: false, error: 'Unknown content file' });
  const file = path.join(CONTENT_DIR, `${name}.json`);
  try {
    const text = fs.readFileSync(file, 'utf8');
    sendJson(res, 200, { ok: true, name, text, data: JSON.parse(text) });
  } catch (err) {
    sendJson(res, 500, { ok: false, error: err.message });
  }
}

async function handlePutContent(req, res, name) {
  if (!CONTENT_FILES.includes(name)) return sendJson(res, 404, { ok: false, error: 'Unknown content file' });
  let data;
  try {
    const payload = await readJsonBody(req);
    data = typeof payload.text === 'string' ? JSON.parse(payload.text) : payload.data;
    if (data == null || typeof data !== 'object') throw new Error('Content must be a JSON object');
  } catch (err) {
    return sendJson(res, 400, { ok: false, error: `Not saved — this isn't valid JSON: ${err.message}` });
  }
  const file = path.join(CONTENT_DIR, `${name}.json`);
  fs.writeFileSync(file, JSON.stringify(data, null, 2) + '\n', 'utf8');
  sendJson(res, 200, { ok: true });
}

async function handleUpload(req, res) {
  const contentType = req.headers['content-type'] || '';
  if (!contentType.startsWith('multipart/form-data')) {
    return sendJson(res, 400, { ok: false, error: 'Expected multipart/form-data' });
  }

  let body;
  try {
    body = await readBody(req, MAX_UPLOAD_BYTES);
  } catch (err) {
    return sendJson(res, err.statusCode || 500, {
      ok: false,
      error: err.statusCode === 413
        ? `File is bigger than ${MAX_UPLOAD_BYTES / (1024 * 1024)} MB — host big videos on Vimeo or YouTube instead`
        : 'Failed to read upload',
    });
  }

  const parts = parseMultipart(body, contentType);
  const files = parts.filter((p) => p.name === 'file' && p.filename && p.data.length);
  if (!files.length) return sendJson(res, 400, { ok: false, error: 'No file provided' });

  const dir = safeAssetDir(fieldValue(parts, 'folder'));
  if (!dir) return sendJson(res, 400, { ok: false, error: 'Files can only be uploaded into the assets/ folder' });

  // "replace" keeps a fixed name, e.g. assets/resume/resume.pdf
  const replaceName = path.basename(fieldValue(parts, 'replaceName') || '');
  fs.mkdirSync(dir, { recursive: true });

  const saved = files.map((f) => {
    const name = replaceName || uniqueFilename(dir, f.filename);
    const dest = path.join(dir, name);
    fs.writeFileSync(dest, f.data);
    return { file: toRepoPath(dest), name };
  });

  const images = saved.filter((s) => /\.(jpe?g|png|webp|tiff?|heic)$/i.test(s.name)).map((s) => path.join(REPO_ROOT, s.file));
  const prep = images.length ? prepareImages(images) : null;

  sendJson(res, 200, { ok: true, saved, prepare: prep });
}

function runGit(args) {
  const result = spawnSync('git', args, { cwd: REPO_ROOT, encoding: 'utf8' });
  return {
    command: 'git ' + args.join(' '),
    ok: result.status === 0,
    stdout: result.stdout || '',
    stderr: result.stderr || '',
  };
}

async function handlePublish(req, res) {
  let payload = {};
  try { payload = await readJsonBody(req); } catch (err) { /* treated as not confirmed */ }
  if (payload.confirmed !== true) {
    return sendJson(res, 400, { ok: false, error: 'Publish requires confirmation' });
  }

  const steps = [];
  const prep = prepareImages();
  steps.push({ command: 'node tools/prepare-images.js', ok: prep.ok, stdout: prep.output, stderr: '' });

  const addResult = runGit(['add', '-A']);
  steps.push(addResult);
  if (!addResult.ok) return sendJson(res, 500, { ok: false, steps });

  const message = (payload.message || '').trim() || 'Update portfolio content';
  const commitResult = runGit(['commit', '-m', message]);
  const nothingToCommit = /nothing to commit/i.test(commitResult.stdout + commitResult.stderr);
  if (nothingToCommit) commitResult.note = 'No new changes to commit.';
  steps.push(commitResult);
  if (!commitResult.ok && !nothingToCommit) return sendJson(res, 500, { ok: false, steps });

  const pushResult = runGit(['push']);
  steps.push(pushResult);
  if (!pushResult.ok) return sendJson(res, 500, { ok: false, steps });

  sendJson(res, 200, { ok: true, steps });
}

function handleStatus(res) {
  const r = runGit(['status', '--short']);
  sendJson(res, 200, { ok: r.ok, changes: r.stdout.split('\n').filter(Boolean) });
}

// ---------------------------------------------------------------------------
// Static files: the site itself (for previewing) and the admin pages.
// ---------------------------------------------------------------------------
function serveFile(res, filePath) {
  fs.stat(filePath, (err, stat) => {
    if (err || !stat.isFile()) {
      res.writeHead(404, { 'Content-Type': 'text/plain' });
      res.end('Not found');
      return;
    }
    res.writeHead(200, {
      'Content-Type': mimeFor(filePath),
      'Content-Length': stat.size,
      'Cache-Control': 'no-cache',
    });
    fs.createReadStream(filePath).pipe(res);
  });
}

function serveStatic(req, res, urlPath) {
  let rel = decodeURIComponent(urlPath);
  let base = REPO_ROOT;

  if (rel === '/admin' || rel === '/admin/') rel = '/admin/index.html';
  if (rel.startsWith('/admin/')) {
    base = PUBLIC_DIR;
    rel = rel.slice('/admin'.length);
  } else if (rel.endsWith('/')) {
    rel += 'index.html';
  }

  const resolved = path.resolve(base, '.' + rel);
  const inside = resolved === base || resolved.startsWith(base + path.sep);
  const hiddenPart = rel.split('/').some((seg) => seg.startsWith('.'));
  if (!inside || hiddenPart) {
    res.writeHead(403, { 'Content-Type': 'text/plain' });
    res.end('Forbidden');
    return;
  }
  serveFile(res, resolved);
}

const server = http.createServer(async (req, res) => {
  const [urlPath] = req.url.split('?');

  try {
    if (urlPath === '/api/folders' && req.method === 'GET') return sendJson(res, 200, { ok: true, folders: listAssetFolders() });
    if (urlPath === '/api/status' && req.method === 'GET') return handleStatus(res);
    if (urlPath === '/api/files' && req.method === 'GET') {
      const folder = new URL(req.url, 'http://localhost').searchParams.get('folder') || '';
      return sendJson(res, 200, { ok: true, files: listFiles(folder) });
    }
    if (urlPath === '/api/upload' && req.method === 'POST') return await handleUpload(req, res);
    if (urlPath === '/api/prepare-images' && req.method === 'POST') {
      const r = prepareImages();
      return sendJson(res, r.ok ? 200 : 500, r);
    }
    if (urlPath === '/api/publish' && req.method === 'POST') return await handlePublish(req, res);

    const contentMatch = /^\/api\/content\/([\w-]+)$/.exec(urlPath);
    if (contentMatch && req.method === 'GET') return handleGetContent(res, contentMatch[1]);
    if (contentMatch && req.method === 'PUT') return await handlePutContent(req, res, contentMatch[1]);

    if (req.method === 'GET' || req.method === 'HEAD') return serveStatic(req, res, urlPath);
  } catch (err) {
    console.error(err);
    return sendJson(res, 500, { ok: false, error: err.message });
  }

  res.writeHead(404, { 'Content-Type': 'text/plain' });
  res.end('Not found');
});

server.listen(PORT, HOST, () => {
  console.log('');
  console.log(`  Website preview:  http://localhost:${PORT}/`);
  console.log(`  Admin tool:       http://localhost:${PORT}/admin/`);
  console.log('');
  console.log('  Press Ctrl+C to stop.');
});

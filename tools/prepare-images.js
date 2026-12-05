#!/usr/bin/env node
'use strict';

// Makes web-sized copies of every image under assets/ and records each
// image's real width/height in content/media.json.
//
//   node tools/prepare-images.js
//
// Why: the original photos and artwork files are very large (some are
// 5000+ px and 10+ MB). The site shows the small copy in galleries and the
// large copy in the lightbox, so pages load quickly without touching your
// originals. Knowing each image's size ahead of time also lets the page lay
// out galleries before the images finish loading (no jumping around).
//
// Safe to run as often as you like: images that haven't changed are skipped.
// Replaced images (same filename, new picture) are detected and redone.
// Your original files are never modified.
//
// Uses `sips` (built into every Mac) or ImageMagick (`magick` / `convert`)
// if it's installed. No npm install needed.

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { spawnSync } = require('child_process');

const REPO_ROOT = path.join(__dirname, '..');
const ASSETS = path.join(REPO_ROOT, 'assets');
const RESIZED = path.join(ASSETS, 'resized');
const MANIFEST = path.join(REPO_ROOT, 'content', 'media.json');

// Widths of the web copies. "small" is used in galleries, "large" in the
// lightbox and for full-width images on big screens.
const SIZES = { small: 800, large: 2000 };
const JPEG_QUALITY = 82;
const IMAGE_EXT = /\.(jpe?g|png|webp|tiff?|heic)$/i;

function run(cmd, args) {
  const r = spawnSync(cmd, args, { encoding: 'utf8' });
  return { ok: r.status === 0, out: (r.stdout || '').trim(), err: (r.stderr || '').trim() };
}

function has(cmd) {
  return spawnSync('sh', ['-c', `command -v ${cmd}`]).status === 0;
}

// ---------------------------------------------------------------------------
// Image tool back-ends
// ---------------------------------------------------------------------------
function imageMagickBackend(bin) {
  const identifyCmd = bin === 'magick' ? 'magick' : 'identify';
  const identifyArgs = (f, fmt) => (bin === 'magick' ? ['identify', '-format', fmt, f] : ['-format', fmt, f]);
  return {
    name: bin === 'magick' ? 'ImageMagick (magick)' : 'ImageMagick (convert)',
    info(file) {
      // %[orientation] lets us report the size the image is *displayed* at.
      const r = run(identifyCmd, identifyArgs(file + '[0]', '%w %h %[orientation] %[opaque]'));
      if (!r.ok) return null;
      const [w, h, orient, opaque] = r.out.split(/\s+/);
      const rotated = /^(LeftTop|RightTop|RightBottom|LeftBottom)$/.test(orient);
      return {
        w: rotated ? +h : +w,
        h: rotated ? +w : +h,
        transparent: /png$/i.test(file) && String(opaque).toLowerCase() === 'false',
      };
    },
    resize(src, dest, width, format) {
      const args = [src + '[0]', '-auto-orient', '-resize', `${width}x>`, '-strip'];
      if (format === 'jpg') args.push('-background', 'white', '-flatten', '-quality', String(JPEG_QUALITY));
      args.push(dest);
      return bin === 'magick' ? run('magick', args) : run('convert', args);
    },
  };
}

function sipsBackend() {
  return {
    name: 'sips (macOS)',
    info(file) {
      const r = run('sips', ['-g', 'pixelWidth', '-g', 'pixelHeight', '-g', 'hasAlpha', file]);
      if (!r.ok) return null;
      const w = +(/pixelWidth:\s*(\d+)/.exec(r.out) || [])[1];
      const h = +(/pixelHeight:\s*(\d+)/.exec(r.out) || [])[1];
      const alpha = /hasAlpha:\s*yes/i.test(r.out);
      if (!w || !h) return null;
      return { w, h, transparent: alpha && /png$/i.test(file) };
    },
    resize(src, dest, width, format) {
      const args = ['-s', 'format', format === 'jpg' ? 'jpeg' : 'png'];
      if (format === 'jpg') args.push('-s', 'formatOptions', String(JPEG_QUALITY));
      args.push('--resampleWidth', String(width), src, '--out', dest);
      return run('sips', args);
    },
  };
}

function pickBackend() {
  if (process.platform === 'darwin' && has('sips')) return sipsBackend();
  if (has('magick')) return imageMagickBackend('magick');
  if (has('convert') && has('identify')) return imageMagickBackend('convert');
  if (has('sips')) return sipsBackend();
  return null;
}

// ---------------------------------------------------------------------------
function walk(dir, out = []) {
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name.startsWith('.')) continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (path.resolve(full) === path.resolve(RESIZED)) continue;
      walk(full, out);
    } else if (IMAGE_EXT.test(entry.name)) {
      out.push(full);
    }
  }
  return out;
}

function fingerprint(file) {
  const hash = crypto.createHash('sha1');
  hash.update(fs.readFileSync(file));
  return hash.digest('hex').slice(0, 12);
}

function toWebPath(abs) {
  return path.relative(REPO_ROOT, abs).split(path.sep).join('/');
}

function readManifest() {
  try {
    return JSON.parse(fs.readFileSync(MANIFEST, 'utf8'));
  } catch (e) {
    return { images: {} };
  }
}

function main() {
  const backend = pickBackend();
  if (!backend) {
    console.error('No image tool found. On a Mac, `sips` is built in; elsewhere install ImageMagick.');
    process.exit(1);
  }

  const onlyArgs = process.argv.slice(2).map((p) => path.resolve(p));
  const manifest = readManifest();
  const old = manifest.images || {};
  const next = {};
  let made = 0;
  let skipped = 0;
  let failed = 0;

  const files = walk(ASSETS);
  console.log(`Checking ${files.length} images with ${backend.name}...`);

  for (const file of files) {
    const key = toWebPath(file);
    const only = onlyArgs.length && !onlyArgs.some((p) => file.startsWith(p));
    const fp = fingerprint(file);
    const prev = old[key];

    const outputsExist = prev && Object.keys(SIZES).every((k) => !prev[k] || fs.existsSync(path.join(REPO_ROOT, prev[k])));
    if ((prev && prev.hash === fp && outputsExist) || (only && prev)) {
      next[key] = prev;
      skipped += 1;
      continue;
    }

    const info = backend.info(file);
    if (!info) {
      console.warn(`  ! could not read ${key}`);
      failed += 1;
      continue;
    }

    const format = info.transparent ? 'png' : 'jpg';
    const rel = path.relative(ASSETS, file);
    const entry = { w: info.w, h: info.h, hash: fp };

    for (const [label, width] of Object.entries(SIZES)) {
      if (info.w <= width) continue; // the original is already small enough
      const dest = path.join(RESIZED, String(width), rel.replace(/\.[^.]+$/, '.' + format));
      fs.mkdirSync(path.dirname(dest), { recursive: true });
      const r = backend.resize(file, dest, width, format);
      if (!r.ok || !fs.existsSync(dest)) {
        console.warn(`  ! resize failed for ${key}: ${r.err}`);
        failed += 1;
        continue;
      }
      entry[label] = toWebPath(dest);
    }

    next[key] = entry;
    made += 1;
    console.log(`  + ${key}  (${info.w}×${info.h})`);
  }

  const sorted = {};
  Object.keys(next).sort().forEach((k) => { sorted[k] = next[k]; });
  const out = {
    _note: 'Generated by `node tools/prepare-images.js`. Do not edit by hand.',
    images: sorted,
  };
  fs.mkdirSync(path.dirname(MANIFEST), { recursive: true });
  fs.writeFileSync(MANIFEST, JSON.stringify(out, null, 1) + '\n');

  console.log(`Done: ${made} prepared, ${skipped} unchanged${failed ? `, ${failed} problems` : ''}.`);
  if (failed) process.exitCode = 1;
}

if (require.main === module) main();
module.exports = { main };

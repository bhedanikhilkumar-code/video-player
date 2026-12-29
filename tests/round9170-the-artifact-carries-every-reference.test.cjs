// Run with: node tests/round9170-the-artifact-carries-every-reference.test.cjs
//
// The site is published from dist/ (Cloudflare Pages builds it with scripts/package-static.mjs), so every local path the
// page advertises has to exist inside dist. On 2026-12-15 one did not: index.html's og:image points at
// /assets/4-screenshot-desktop.png and the allowlist had never carried assets/, so switching the deploy to dist would
// have 404'd the preview image on every shared link while the page itself booted and played - nothing would have
// noticed. This test is the thing that notices.
//
// It reads the references out of the shipped files rather than a list written here: attributes and url() in index.html,
// every icon and image path in the manifest, the worker's own shell list, and asset-shaped literals in the app scripts.
// Any reference with no file behind it fails, and the failure names the file and the reference.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const root = path.join(__dirname, '..');
execFileSync('node', [path.join(root, 'scripts', 'package-static.mjs')], { cwd: root, stdio: 'pipe' });
const out = path.join(root, 'dist', 'video-player');
const ORIGINS = [/^https?:\/\/vp-player\.pages\.dev/i];
const ASSET = /\.(?:png|svg|jpe?g|webp|ico|gif|webmanifest|json|txt|xml|css|js|map)$/i;

function localPath(raw) {
  let value = String(raw || '').trim();
  if (!value) return null;
  for (const origin of ORIGINS) value = value.replace(origin, '');
  if (/^(?:[a-z]+:|\/\/|#)/i.test(value)) return null;
  if (/^(?:data|mailto|tel|javascript|blob):/i.test(value)) return null;
  value = value.split('#')[0].split('?')[0];
  if (!value || value === '/') return null;
  if (!ASSET.test(value)) return null;
  if (value.includes('${')) return null;
  return value.startsWith('/') ? value : '/' + value.replace(/^\.\//, '');
}

const refs = [];
const add = (file, raw, where) => {
  const p = localPath(raw);
  if (p) refs.push({ path: p, file, where });
};

// 1. index.html: attributes that name a file, and url() inside style blocks.
const html = fs.readFileSync(path.join(out, 'index.html'), 'utf8');
for (const m of html.matchAll(/\s(?:src|href|content|poster|data-src)\s*=\s*["']([^"']+)["']/gi)) add('index.html', m[1], 'attribute');
for (const m of html.matchAll(/url\(\s*["']?([^"')]+)["']?\s*\)/gi)) add('index.html', m[1], 'url() in a style');

// 2. The manifest: every string value that looks like a path, at any depth.
const manifest = JSON.parse(fs.readFileSync(path.join(out, 'manifest.webmanifest'), 'utf8'));
(function walk(node, where) {
  if (typeof node === 'string') { add('manifest.webmanifest', node, where); return; }
  if (Array.isArray(node)) { node.forEach((x, i) => walk(x, where + '[' + i + ']')); return; }
  if (node && typeof node === 'object') for (const k of Object.keys(node)) walk(node[k], where + '.' + k);
})(manifest, 'manifest');

// 3. The worker's own shell list: the files it fetches at install.
const sw = fs.readFileSync(path.join(out, 'sw.js'), 'utf8');
const shell = sw.match(/var SHELL\s*=\s*\[([^\]]*)\]/);
assert.ok(shell, 'sw.js still declares a SHELL list');
for (const m of shell[1].matchAll(/["']([^"']+)["']/g)) add('sw.js', m[1], 'SHELL');

// 4. The app scripts: asset-shaped literals that name a file from the site root.
for (const file of fs.readdirSync(out).filter(f => /^app-.*\.js$/.test(f))) {
  const text = fs.readFileSync(path.join(out, file), 'utf8');
  for (const m of text.matchAll(/["'`](\/[A-Za-z0-9._\/-]+\.(?:png|svg|jpe?g|webp|ico|gif|webmanifest|json|txt|xml))["'`]/g)) {
    // A bare name with no directory is almost always a fragment of someone else's URL - YouTube's /hqdefault.jpg and
    // friends are built by concatenation - so app code counts only paths with a directory, or a known root file.
    if (!/^\/[A-Za-z0-9._-]+\//.test(m[1]) && !/^\/(?:icon-|favicon|apple-touch|manifest)/.test(m[1])) continue;
    add(file, m[1], 'literal');
  }
}

assert.ok(refs.length >= 8, 'the scan found ' + refs.length + ' references, which is too few to be reading the files');

const missing = [];
for (const ref of refs) {
  const target = path.join(out, decodeURIComponent(ref.path));
  if (!fs.existsSync(target) || !fs.statSync(target).isFile()) missing.push(ref);
}
const unique = [...new Set(refs.map(r => r.path))].sort();
if (missing.length) {
  console.error('references with no file behind them in dist:');
  for (const m of missing) console.error('  ' + m.path + '  (' + m.where + ' in ' + m.file + ')');
}
assert.deepEqual(missing, [], 'every local reference the artifact advertises must exist in the artifact');
console.log('PASS the artifact carries every reference: ' + unique.length + ' local paths checked across index.html, manifest.webmanifest, sw.js and ' +
  fs.readdirSync(out).filter(f => /^app-.*\.js$/.test(f)).length + ' app scripts\n  ' + unique.join('\n  '));

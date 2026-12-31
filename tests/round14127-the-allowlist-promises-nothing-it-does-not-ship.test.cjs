// GUARD-BUDGET: 5 s - measured 0.3 s in this box's own pool on 2026-12-26, plus margin.
// Round 14127 (w22): the ZIP and the npm tarball carry the same files, and every one of them is allowlisted.
//
// Measured on v75.4 before this round: the two archives did agree - 26 files, identical sha256 for every one - but nothing
// in the release path checked it. check-packed-parity.sh compares the tarball against the built directory; the ZIP was
// compared to nothing, and no check asked whether a file in either archive is one the package is allowed to ship.
// package.json "files" named _redirects, a file this repository does not have - and nothing noticed, because every check
// asked what was present and none asked what the allowlist promised.
const test = require('node:test');
const assert = require('node:assert');
const { execFileSync, spawnSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');
const CHECK = path.join(ROOT, 'scripts', 'check-release-assets.py');
const PUBLISH = path.join(ROOT, 'scripts', 'publish-release.sh');

const FILES = {
  'index.html': '<!doctype html><script src="app-1.abcdef1234.js"></script>\n',
  'app-1.abcdef1234.js': 'console.log(1);\n',
  'sw.js': 'self.addEventListener("install", () => {});\n',
  'manifest.webmanifest': '{"name":"x"}\n',
  'package.json': JSON.stringify({ name: 'x', version: '1.0.0', files: ['index.html', 'app-*.js', 'sw.js', 'manifest.webmanifest'] }, null, 2) + '\n',
};

function tree(overrides = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'release-assets-'));
  const built = path.join(dir, 'video-player');
  fs.mkdirSync(built);
  for (const [name, body] of Object.entries(Object.assign({}, FILES, overrides))) {
    fs.writeFileSync(path.join(built, name), body);
  }
  const zip = path.join(dir, 'out.zip');
  const tgz = path.join(dir, 'out.tgz');
  const stage = path.join(dir, 'stage');
  fs.mkdirSync(path.join(stage, 'video-player'), { recursive: true });
  for (const name of fs.readdirSync(built)) fs.copyFileSync(path.join(built, name), path.join(stage, 'video-player', name));
  execFileSync('zip', ['-qr', zip, 'video-player'], { cwd: stage });
  fs.mkdirSync(path.join(stage, 'package'), { recursive: true });
  for (const name of fs.readdirSync(built)) fs.copyFileSync(path.join(built, name), path.join(stage, 'package', name));
  execFileSync('tar', ['czf', tgz, 'package'], { cwd: stage });
  return { dir, built, zip, tgz, stage };
}

function check(t, args = {}) {
  const r = spawnSync('python3', [path.join(ROOT, 'scripts', 'check-release-assets.py'),
    '--built', args.built || t.built,
    '--zip', args.zip || t.zip,
    '--tarball', args.tarball || t.tgz,
    '--package', path.join(t.built, 'package.json')], { cwd: t.dir, encoding: 'utf8' });
  return { code: r.status, out: (r.stdout || '') + (r.stderr || '') };
}

test('two archives that agree pass, and the sentence says how many files', () => {
  const t = tree();
  const r = check(t);
  assert.equal(r.code, 0, 'the assets agree: ' + r.out);
  assert.match(r.out, /the same 5 files/, 'and the count is the files they carry: ' + r.out);
});

test('a ZIP missing a file the tarball carries is refused, by name', () => {
  const t = tree();
  execFileSync('zip', ['-qd', t.zip, 'video-player/sw.js'], { cwd: t.dir });
  const r = check(t);
  assert.equal(r.code, 1, 'a ZIP that lost a file does not ship: ' + r.out);
  assert.match(r.out, /ZIP is missing sw\.js/, 'and the file is named: ' + r.out);
});

test('a file no allowlist pattern covers is refused, in both archives', () => {
  const t = tree({ 'secrets.txt': 'nothing to see\n' });
  const r = check(t);
  assert.equal(r.code, 1, 'an unlisted file does not ship: ' + r.out);
  assert.match(r.out, /ZIP carries secrets\.txt, which no pattern in/, 'and the ZIP is named: ' + r.out);
  assert.match(r.out, /npm tarball carries secrets\.txt/, 'and so is the tarball: ' + r.out);
});

test('a page asking for a bundle the archives lack is refused', () => {
  const t = tree({ 'index.html': '<!doctype html><script src="app-9.ffffffffff.js"></script>\n' });
  const r = check(t);
  assert.equal(r.code, 1, 'the page asks for a file neither archive carries: ' + r.out);
  assert.match(r.out, /index\.html asks for app-9\.ffffffffff\.js/, 'and the bundle is named: ' + r.out);
});

test('the release job runs that check before it creates the release', () => {
  const publish = fs.readFileSync(PUBLISH, 'utf8');
  const at = publish.indexOf('check-release-assets.py');
  assert.ok(at > 0, 'publish-release.sh calls check-release-assets.py');
  assert.ok(at < publish.indexOf('gh release create'), 'and it calls it before the release is created');
});

test('an allowlist pattern that matches no file is refused, by name', () => {
  const allowlist = { name: 'x', version: '1.0.0', files: ['index.html', 'app-*.js', 'sw.js', 'manifest.webmanifest', '_redirects'] };
  const t = tree({ 'package.json': JSON.stringify(allowlist, null, 2) + '\n' });
  const r = check(t);
  assert.equal(r.code, 1, 'an allowlist entry naming a file the package does not have does not ship: ' + r.out);
  assert.match(r.out, /"files" names _redirects, which neither archive carries/, 'and the entry is named: ' + r.out);
});

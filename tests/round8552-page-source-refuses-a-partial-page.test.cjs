#!/usr/bin/env node
// Round 8551 (worker 4, from worker 3 through main). tests/page-source.cjs assembles the page a browser sees: index.html with
// every external script inlined. It used to leave a script tag alone when the file it named was missing, so a tree missing the
// bundle the page loads came back as 2.0 MB instead of 11.0 MB, and about thirty guards that scan the assembled page went red
// with their own plausible assertion text - "only N translation keys read from null - the scan is not reading the file it
// thinks it is". Worker 3 produced around thirty of those in one worktree after deleting what it took for a stale leftover.
//
// A page that could not be assembled is not a page with fewer rows. It exits 2 and names the file.
const assert = require('node:assert');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const root = path.join(__dirname, '..');

// 1. An intact tree still assembles the whole page, and the size is the point: a page missing one script is still a string.
const whole = require('./page-source.cjs')();
assert.ok(whole.length > 11_000_000, 'the assembled page is the full 11 MB, not a fraction: ' + whole.length + ' chars');
// The bundle's own first line is in the page, inlined: a substring check, because a bounded repetition over 11 MB blows the
// stack - which is how this guard failed the first time it ran.
const bundle = fs.readdirSync(root).filter((f) => /^app-1\.[0-9a-f]{10}\.js$/.test(f))[0];
assert.ok(bundle, 'the tree has the bundle index.html names: ' + bundle);
assert.ok(whole.includes(fs.readFileSync(path.join(root, bundle), 'utf8').slice(0, 200)),
  'with the bundle inlined where the page loads it');
assert.ok(!/<script\b[^>]*\bsrc="[^"]+\.js"/.test(whole), 'and no external script tag left behind');

// 2. A tree whose page names a script it does not have: exit 2, and the name is in the message.
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'vp-8551-'));
fs.mkdirSync(path.join(tmp, 'tests'));
fs.writeFileSync(path.join(tmp, 'index.html'),
  '<!DOCTYPE html><html><body><script src="app-1.deadbeef00.js"></script></body></html>\n');
fs.copyFileSync(path.join(root, 'tests', 'page-source.cjs'), path.join(tmp, 'tests', 'page-source.cjs'));
const missing = spawnSync('node', ['-e', 'console.log(require("./tests/page-source.cjs")().length)'],
  { cwd: tmp, encoding: 'utf8', timeout: 60000 });
assert.equal(missing.status, 2, 'a partial page exits 2 rather than returning: ' + (missing.stdout || '') + (missing.stderr || ''));
assert.match(missing.stderr, /app-1\.deadbeef00\.js/, 'and names the script that is missing: ' + missing.stderr);
assert.match(missing.stderr, /Refusing to return a partial page/, 'and says what it refused to do');
assert.equal(missing.stdout.trim(), '', 'nothing was printed as if it were a page');

// 3. A page that is complete is not refused: the same tree with the script present assembles normally.
fs.writeFileSync(path.join(tmp, 'app-1.deadbeef00.js'), 'window.__ok = 1;\n');
const present = spawnSync('node', ['-e', 'process.stdout.write(String(require("./tests/page-source.cjs")().length))'],
  { cwd: tmp, encoding: 'utf8', timeout: 60000 });
assert.equal(present.status, 0, 'a complete tree assembles: ' + (present.stderr || ''));
assert.ok(Number(present.stdout) > 60, 'and returns the page: ' + present.stdout);

fs.rmSync(tmp, { recursive: true, force: true });
console.log('round8552: page-source assembles the whole page or exits 2 naming the script it could not read');

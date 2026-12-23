// Run with: node tests/round13521-a-patch-module-carries-the-change-not-the-file.test.cjs
//
// Round 13521 (w20): a patch module was the size of every file its round touched. It embedded each small file whole, as
// base64, on top of the hash pair that already authorised it - 1.16 MB for index.html, about 200 KB for the lane note a
// round appends to, and 1.35 MB at the median module since 2026-12-01, which is 748.7 MB of patch modules in 23 days and
// the reason a checkout on this box materialises 818 MB. Nothing reads a body: land.py builds the commit from the
// worktree, and the gate reads the declarations and the removed lines. So a module carries the CHANGE now, one comment
// line per diff line, and this holds that: a round that appends twenty lines to a big file costs kilobytes, names every
// path it changed, and still carries the removed line verbatim.
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const assert = require('node:assert/strict');

const root = path.resolve(__dirname, '..');
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mkpatch-change-'));
const git = (...args) => execFileSync('git', args, { cwd: dir, encoding: 'utf8' });
try {
  const doc = 'docs/lane-note.md';
  const guard = 'tests/round13521-a-guard.test.cjs';
  const bundle = 'app-1.0123456789.js';
  fs.mkdirSync(path.join(dir, 'docs'));
  fs.mkdirSync(path.join(dir, 'tests'));
  // A file the size of the lane note a round appends to, so the two formats can be compared on the same change.
  fs.writeFileSync(path.join(dir, doc), Array.from({ length: 4000 }, (_, i) => `line ${i} of a lane note that rounds append to`).join('\n') + '\n');
  fs.writeFileSync(path.join(dir, guard), '// a guard\nconst a = 1;\n');
  fs.writeFileSync(path.join(dir, bundle), 'var a = 1;\n');
  git('init', '-q');
  git('config', 'user.email', 't@example.com');
  git('config', 'user.name', 't');
  git('add', '-A');
  git('commit', '-qm', 'base');
  const base = git('rev-parse', 'HEAD').trim();
  const docBytes = fs.statSync(path.join(dir, doc)).size;

  // The round: twenty lines appended to the big file, one line changed in the guard, a relinked bundle.
  fs.appendFileSync(path.join(dir, doc), Array.from({ length: 20 }, (_, i) => `## Round 13521 (w20): appended line ${i}`).join('\n') + '\n');
  fs.writeFileSync(path.join(dir, guard), '// a guard\nconst a = 2;\n');
  fs.writeFileSync(path.join(dir, bundle), 'var a = 2;\n');

  const out = path.join(dir, 'patch.py');
  execFileSync('python3', [path.join(root, 'scripts', 'mkpatch.py'), out, base, doc, guard, bundle], { cwd: dir, encoding: 'utf8' });
  const text = fs.readFileSync(out, 'utf8');
  const moduleBytes = Buffer.byteLength(text);

  // The old format, measured on the same change: the whole of every file it does not declare away, base64'd.
  const oldBytes = [doc, guard].reduce((n, f) => n + Math.ceil(fs.statSync(path.join(dir, f)).size / 3) * 4, 0);

  assert.ok(!/base64\.b64decode/.test(text), 'no file is inlined as a body any more');
  assert.ok(/^# diff for docs\/lane-note\.md: \+20 -0 lines/m.test(text), 'the big file carries its twenty added lines and nothing else');
  assert.ok(/^# \+## Round 13521 \(w20\): appended line 19$/m.test(text), 'the change itself is readable in the module');
  assert.ok(/^# -const a = 1;$/m.test(text) && /^# \+const a = 2;$/m.test(text), 'and a changed line shows both sides');
  assert.ok(/^const a = 1;$/m.test(text), 'the removed line is still carried verbatim for the gate\'s line audit');
  assert.ok(new RegExp('WHOLEFILE_2 = "' + bundle.replace('.', '\\.') + ' [0-9a-f]{64} [0-9a-f]{64}"').test(text),
    'a bundle is still a declaration only, whose change its hashes cover');
  assert.ok(!/diff for app-1\.0123456789\.js/.test(text), 'and no diff is written for it');
  assert.ok(text.includes(doc) && text.includes(guard) && text.includes(bundle), 'every changed path is named, so the gate finds each one authored');
  assert.ok(moduleBytes < 8 * 1024, 'a round of this shape costs kilobytes: the module is ' + moduleBytes + ' bytes');
  assert.ok(moduleBytes * 10 < docBytes, 'and less than a tenth of the file it changed (' + moduleBytes + ' against ' + docBytes + ' bytes)');
  assert.ok(moduleBytes * 50 < oldBytes, 'against ' + oldBytes + ' bytes of base64 bodies the old format wrote for the same change');
  execFileSync('python3', ['-c', 'import ast,sys;ast.parse(open(sys.argv[1]).read())', out], { cwd: dir });

  console.log('PASS a patch module carries the change, not the file: ' + moduleBytes + ' bytes for a twenty-line change to a ' +
    docBytes + '-byte file plus a one-line guard change, against ' + oldBytes + ' bytes of bodies before.');
} finally {
  fs.rmSync(dir, { recursive: true, force: true });
}

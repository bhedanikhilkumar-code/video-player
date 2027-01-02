// Round 10041: the silent-line scan measured the page the way a static test used to - index.html read directly, then the
// bundle index.html names read directly - and round 9351's guard named it as the last source reader in the tree. That
// guard exists because a reader that measures the page alone measures a page with no script in it the moment the app's
// script moves out of the page, and reports the smaller answer as the truth. The scan now reads the page through
// tests/page-source.cjs, the way the static tests do. This drives the two ways it can still go wrong:
//   1. the page names a script the helper could not inline (a tree missing the bundle) - the scan must refuse rather
//      than measure a page with the script missing and report what it finds as the answer;
//   2. the tree it is given does have the script - the scan must say which script it measured and how big it is, so a
//      scan that assembled nothing is visible in its own output instead of looking like a clean page.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const root = path.join(__dirname, '..');
const scan = path.join(root, 'scripts', 'check-silent-answer-lines.cjs');

function run(file, cwd) {
  try {
    return { code: 0, out: execFileSync(process.execPath, [file], { cwd: cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }) };
  } catch (err) {
    return { code: err.status, out: (err.stdout || '') + (err.stderr || '') };
  }
}

// 1. This tree: the scan must name the script it measured, and that script must be the app's own.
const real = run(scan, root);
assert.equal(real.code, 0, 'the scan runs on this tree: ' + real.out.slice(-400));
const size = /the app script the page assembles \((\d+) chars\)/.exec(real.out);
assert.ok(size, 'the scan names the script it measured and its size, so a scan that assembled nothing is visible in its own output: ' + real.out.slice(0, 200));
assert.ok(Number(size[1]) > 1000000, 'the script it measured is the app bundle, not a bootstrap block (' + size[1] + ' chars)');

// 2. A tree whose page names a script the helper cannot inline: every script but the app's own is copied in.
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'round10041-'));
try {
  fs.mkdirSync(path.join(tmp, 'scripts'));
  fs.mkdirSync(path.join(tmp, 'tests'));
  fs.copyFileSync(path.join(root, 'index.html'), path.join(tmp, 'index.html'));
  fs.copyFileSync(scan, path.join(tmp, 'scripts', 'check-silent-answer-lines.cjs'));
  fs.copyFileSync(path.join(root, 'tests', 'page-source.cjs'), path.join(tmp, 'tests', 'page-source.cjs'));
  let skipped = '';
  for (const f of fs.readdirSync(root)) {
    if (!/^app-\d\.[0-9a-f]+\.js$/.test(f)) continue;
    if (/^app-1\./.test(f)) { skipped = f; continue; }
    fs.copyFileSync(path.join(root, f), path.join(tmp, f));
  }
  fs.symlinkSync(path.join(root, 'node_modules'), path.join(tmp, 'node_modules'));
  const missing = run(path.join(tmp, 'scripts', 'check-silent-answer-lines.cjs'), tmp);
  assert.equal(missing.code, 2, 'a page whose own script could not be inlined is refused, not measured: ' + missing.out.slice(-400));
  // Round 10043: round 8552 taught tests/page-source.cjs to refuse a partial page itself and throw before the scan's own
  // check can run, so which of the two refuses first is not what this test is for. What has to hold is that the run
  // exits 2 and names the bundle it could not read - either message is a correct refusal, and the file name is the part
  // a person needs to act on.
  assert.match(missing.out, /could not inline it|not in this tree/, 'the run refuses and says why: ' + missing.out.slice(0, 300));
  assert.ok(skipped && missing.out.includes(skipped), 'and names the bundle it could not read (' + skipped + '): ' + missing.out.slice(0, 300));
} finally {
  fs.rmSync(tmp, { recursive: true, force: true });
}
console.log('PASS the scan measures the page with its script in it, and refuses one it could not assemble');

// Round 13927 (w22): a patch module carries the change, not a copy of the file.
//
// On 2026-12-24 the tree was 1,034.5 MB and 958.6 MB of it was 919 patch modules: every module inlined the whole result
// file as base64 for any file under 2 MB, and index.html is 1.21 MB, so a one-line app round wrote a 1.9 MB module to say
// what one line became. The gate never reads that copy: prepush-check.sh authorises a file by its WHOLEFILE pair when both
// hashes hold. So a file of 4 KB or more is now declared by its diff, which is the same claim in the space the change
// takes, and which applies back onto the base blob.
//
// Proved here: a file over the line carries HUNKS_/HUNK_ and no base64 body and is a fraction of the file's size; the
// hunk applied to the base blob gives the worktree bytes exactly; the removed line is still in the module as a whole line
// for the gate's fallback audit; and a file under the line keeps the body it always had, so every existing mkpatch fixture
// is unchanged.
const test = require('node:test');
const assert = require('node:assert');
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');
const MKPATCH = path.join(ROOT, 'scripts', 'mkpatch.py');
const BIG_LINES = 200;          // about 8 KB: twice mkpatch's 4 KB line, so the size claim is not a rounding error

function run(cmd, args, cwd, input) {
  return execFileSync(cmd, args, { cwd, encoding: 'utf8', input, stdio: ['pipe', 'pipe', 'pipe'] });
}

function bigText(tag) {
  const lines = [];
  for (let i = 0; i < BIG_LINES; i++) lines.push('const value' + i + ' = ' + i + '; // ' + tag);
  return lines.join('\n') + '\n';
}

function tmpRepo() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mkpatch-diff-'));
  run('git', ['init', '-q'], dir);
  run('git', ['config', 'user.email', 'guard@example.invalid'], dir);
  run('git', ['config', 'user.name', 'guard'], dir);
  fs.writeFileSync(path.join(dir, 'big.js'), bigText('base'));
  fs.writeFileSync(path.join(dir, 'small.txt'), 'alpha\nbeta\n');
  run('git', ['add', '-A'], dir);
  run('git', ['commit', '-qm', 'base'], dir);
  return dir;
}

function mkpatch(dir, out, files) {
  run('python3', [MKPATCH, out, 'HEAD', ...files], dir);
  return fs.readFileSync(path.join(dir, out), 'utf8');
}

// Read the module the way land.py does: ast, not a regex. A diff body is a multi-line raw string, and a line reader
// sees only its opening quotes.
function constants(dir, out) {
  const py = [
    'import ast, json',
    'tree = ast.parse(open(' + JSON.stringify(path.join(dir, out)) + ', encoding="utf-8").read())',
    'vals = {}',
    'for n in tree.body:',
    '    if isinstance(n, ast.Assign) and isinstance(n.targets[0], ast.Name) and isinstance(n.value, ast.Constant):',
    '        vals[n.targets[0].id] = n.value.value',
    'print(json.dumps(vals))',
  ].join('\n');
  return JSON.parse(run('python3', ['-c', py], dir));
}

test('a file over 4 KB is declared by its diff, not by a copy of itself', () => {
  const dir = tmpRepo();
  const before = fs.readFileSync(path.join(dir, 'big.js'), 'utf8').split('\n');
  before[100] = 'const value100 = "changed"; // base';
  fs.writeFileSync(path.join(dir, 'big.js'), before.join('\n'));
  const mod = mkpatch(dir, 'mod.py', ['big.js']);
  const size = Buffer.byteLength(mod);
  const fileSize = fs.statSync(path.join(dir, 'big.js')).size;
  assert.match(mod, /^WHOLEFILE_0 = "big\.js [0-9a-f]{64} [0-9a-f]{64}"$/m,
    'the pair that authorises the file is still declared: ' + mod.slice(0, 200));
  assert.match(mod, /^HUNKS_0 = "big\.js 1 \d+"$/m, 'and the change is declared as its diff: ' + mod.slice(0, 200));
  assert.ok(mod.indexOf('F0 = base64') < 0, 'and no copy of the file is inlined');
  assert.ok(size * 4 < fileSize, 'the module is a fraction of the file it describes: ' + size + ' bytes for ' + fileSize);
});

test('the diff applies back onto the base blob and gives the file byte for byte', () => {
  const dir = tmpRepo();
  const lines = fs.readFileSync(path.join(dir, 'big.js'), 'utf8').split('\n');
  lines[100] = 'const value100 = "changed"; // base';
  lines.splice(150, 0, 'const inserted = true; // added by the round');
  fs.writeFileSync(path.join(dir, 'big.js'), lines.join('\n'));
  const mod = mkpatch(dir, 'mod.py', ['big.js']);
  const c = constants(dir, 'mod.py');
  assert.ok(c.HUNK_0, 'the module carries the diff body: ' + mod.slice(0, 200));
  const hunk = c.HUNK_0;
  assert.match(hunk, /^diff --git a\/big\.js b\/big\.js$/m, 'the body is the file\'s own diff, so git apply reads it as one: ' + hunk.slice(0, 120));
  assert.match(hunk, /^@@ /m, 'and it carries a hunk, not prose');
  const scratch = fs.mkdtempSync(path.join(os.tmpdir(), 'mkpatch-apply-'));
  run('git', ['init', '-q'], scratch);   // git apply wants a work tree, and the scratch copy is not the repo under test
  const base = execFileSync('git', ['cat-file', 'blob', 'HEAD:big.js'], { cwd: dir });
  fs.writeFileSync(path.join(scratch, 'big.js'), base);
  run('git', ['apply', '-'], scratch, hunk);
  const rebuilt = fs.readFileSync(path.join(scratch, 'big.js'));
  const want = fs.readFileSync(path.join(dir, 'big.js'));
  assert.ok(rebuilt.equals(want), 'the base blob plus the diff is the file the round wrote');
});

test('the removed line is still carried whole, for the gate and for a reader', () => {
  const dir = tmpRepo();
  const lines = fs.readFileSync(path.join(dir, 'big.js'), 'utf8').split('\n');
  const dropped = lines[42];
  lines[42] = 'const value42 = "rewritten"; // base';
  fs.writeFileSync(path.join(dir, 'big.js'), lines.join('\n'));
  const mod = mkpatch(dir, 'mod.py', ['big.js']);
  const c = constants(dir, 'mod.py');
  assert.ok(c.REMOVED, 'the module carries a removed-line record: ' + mod.slice(0, 200));
  assert.ok(c.REMOVED.split('\n').includes(dropped),
    'and the line the round removed is in it whole, which is what the gate greps for: ' + JSON.stringify(dropped));
});

test('a file under 4 KB keeps the body it always had', () => {
  const dir = tmpRepo();
  fs.writeFileSync(path.join(dir, 'small.txt'), 'alpha\nbeta\ngamma\n');
  const mod = mkpatch(dir, 'mod.py', ['small.txt']);
  assert.match(mod, /F0 = base64/, 'a small file is still carried whole: ' + mod.slice(0, 200));
  assert.ok(mod.indexOf('HUNKS_') < 0, 'and no diff is written for it');
});

// GUARD-BUDGET: 60 s - this guard builds a five-commit repository and runs land.py's move test against it; it finishes in
// about a second, and the budget is the sweep's default (5 s) lifted for a loaded box.
//
// Round 13055 (w4): the move test asks about lines, not paths.
//
// move_touches_ours asked whether origin/main moved a PATH this round also touches. index.html carries one script tag per
// bundle, so two rounds relinking different bundles edit different lines of one file and merge cleanly - and every such move
// refused the round that lost the race and cost it a five-minute window (w3's, tonight at 21:47).
//
// This builds a real repository, makes a real move on a branch, makes a real change in the tree, and asks the real function.
// The red is the case that matters: a moved tag that cannot conflict must not refuse.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const ROOT = path.resolve(__dirname, '..');

const HARNESS = [
  'import importlib.util, json, os, subprocess, sys, tempfile',
  'ROOT = sys.argv[1]',
  "spec = importlib.util.spec_from_file_location('land', os.path.join(ROOT, 'scripts', 'land.py'))",
  'land = importlib.util.module_from_spec(spec)',
  'spec.loader.exec_module(land)',
  'work = tempfile.mkdtemp()',
  'def git(*a):',
  '    r = subprocess.run([\'git\'] + list(a), cwd=work, capture_output=True, text=True)',
  '    assert r.returncode == 0, (a, r.stdout, r.stderr)',
  '    return r.stdout.strip()',
  'def put(name, body):',
  '    full = os.path.join(work, name)',
  '    os.makedirs(os.path.dirname(full), exist_ok=True) if os.path.dirname(full) else None',
  "    open(full, 'w').write(body)",
  "git('init', '-q', '-b', 'main', '.')",
  "git('config', 'user.email', 'probe@example.invalid')",
  "git('config', 'user.name', 'probe')",
  "PAGE = ['<!doctype html>', '<html>', '<head>', '<title>t</title>',",
  '        \'<script src="app-1.aaaa.js"></script>\',',
  "        '</head>', '<body>', '<div id=app></div>',",
  '        \'<script src="app-2.bbbb.js"></script>\',',
  "        '</body>', '</html>', '']",
  "put('index.html', '\\n'.join(PAGE))",
  "put('app-1.aaaa.js', 'var a = 1;\\n')",
  "put('rounds/NUMBERS.md', '| 1 | w4 |\\n')",
  "git('add', '-A')",
  "git('commit', '-q', '-m', 'base')",
  "BASE = git('rev-parse', 'HEAD')",
  "# theirs: on a branch, move the OTHER bundle's tag (line 9), the bundle file, and append a ledger row",
  "git('checkout', '-q', '-b', 'other')",
  "put('index.html', '\\n'.join(PAGE[:8] + ['<script src=\"app-2.cccc.js\"></script>'] + PAGE[9:]))",
  "put('rounds/NUMBERS.md', '| 1 | w4 |\\n| 2 | w3 |\\n')",
  "git('add', '-A')",
  "git('commit', '-q', '-m', 'move the other tag and append a row')",
  "UP_OTHER = git('rev-parse', 'HEAD')",
  "put('app-1.aaaa.js', 'var a = 2;\\n')",
  "git('add', '-A')",
  "git('commit', '-q', '-m', 'move the bundle we also change')",
  "UP_BUNDLE = git('rev-parse', 'HEAD')",
  "git('checkout', '-q', 'main')",
  '# ours, in the tree and uncommitted: our own tag (line 5) and our own bundle',
  "put('index.html', '\\n'.join(PAGE[:4] + ['<script src=\"app-1.dddd.js\"></script>'] + PAGE[5:]))",
  "put('app-1.aaaa.js', 'var a = 3;\\n')",
  "put('rounds/NUMBERS.md', '| 1 | w4 |\\n| 13055 | w4 |\\n')",
  'out = {}',
  "out['disjoint'] = land.move_touches_ours(work, BASE, UP_OTHER, ['index.html'])",
  "MO = getattr(land, 'move_overlaps_ours', None)",
  "out['disjoint_hits'] = MO(work, BASE, UP_OTHER, ['index.html']) if MO else 'no line-level test'",
  "out['bundle'] = land.move_touches_ours(work, BASE, UP_BUNDLE, ['index.html', 'app-1.aaaa.js'])",
  "out['untouched'] = land.move_touches_ours(work, BASE, UP_OTHER, ['docs/notes.md'])",
  "out['ledger'] = land.move_touches_ours(work, BASE, UP_OTHER, ['rounds/NUMBERS.md'])",
  '# the same line on both sides: theirs at line 5, which is where ours is',
  "git('checkout', '-q', '-b', 'same', BASE)",
  "put('index.html', '\\n'.join(PAGE[:4] + ['<script src=\"app-1.eeee.js\"></script>'] + PAGE[5:]))",
  "git('add', '-A')",
  "git('commit', '-q', '-m', 'move the same line')",
  "UP_SAME = git('rev-parse', 'HEAD')",
  "git('checkout', '-q', 'main')",
  "put('index.html', '\\n'.join(PAGE[:4] + ['<script src=\"app-1.dddd.js\"></script>'] + PAGE[5:]))",
  "out['same_line'] = land.move_touches_ours(work, BASE, UP_SAME, ['index.html'])",
  "out['same_line_hits'] = MO(work, BASE, UP_SAME, ['index.html']) if MO else 'no line-level test'",
  'print(json.dumps(out))',
].join('\n');

let failed = 0;
const check = (name, fn) => {
  try { fn(); console.log('PASS ' + name); }
  catch (e) { failed++; console.log('FAIL ' + name + ' :: ' + e.message); }
};

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'move-lines-'));
const harness = path.join(tmp, 'harness.py');
fs.writeFileSync(harness, HARNESS);
let result = null;
const behaviour = () => {
  if (result) return result;
  const out = execFileSync('python3', ['-B', harness, ROOT], { cwd: ROOT, encoding: 'utf8' });
  result = JSON.parse(out.trim().split('\n').pop());
  return result;
};

check('a moved tag that cannot conflict does not refuse', () => {
  const b = behaviour();
  assert.equal(b.disjoint, false, 'move_touches_ours refuses a moved index.html line that cannot conflict');
  assert.deepEqual(b.disjoint_hits, [], 'move_overlaps_ours still names a path whose lines do not overlap');
});

check('a real conflict still refuses', () => {
  const b = behaviour();
  assert.equal(b.same_line, true, 'the same line moved on both sides is not refused');
  assert.deepEqual(b.same_line_hits, ['index.html'], 'the overlapping line is not named: ' + JSON.stringify(b.same_line_hits));
});

check('a bundle moved on both sides still refuses', () => {
  const b = behaviour();
  assert.equal(b.bundle, true, 'a bundle this round also changes is not refused');
});

check('a path this round does not touch is not a conflict, and the ledger stays exempt', () => {
  const b = behaviour();
  assert.equal(b.untouched, false, 'a move in a path this round does not touch is treated as a conflict');
  assert.equal(b.ledger, false, 'the ledger is no longer exempt');
});

check('the landing still asks the move test', () => {
  const src = fs.readFileSync(path.join(ROOT, 'scripts', 'land.py'), 'utf8');
  assert.match(src, /not move_touches_ours\(root, args\.base, _stale\[0\], _ours\)/,
    'the re-apply path no longer asks move_touches_ours, so the test is not wired into a landing');
});

if (failed) { console.log(failed + ' check(s) failed'); process.exit(1); }
console.log('all checks passed');

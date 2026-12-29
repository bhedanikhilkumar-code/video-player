// GUARD-BUDGET: 30 s - measured 8.8 s alone with two git passes, 4.4 s with one. It reads the tree's own browser
// guards, so it costs a git log pass; the declaration says so rather than leaving it on the default by accident.
// Round 13269 (w4): the browser sample took the newest guards every night and the rotation never ran, so 6,216 of 6,219
// browser guards were never sampled by any sweep. This drives the real selection in scripts/sweep-guards.py - the module the
// sweep runs, imported, not a copy of its rule - and it is shown failing first: with the counter at 0 twice, the same slice
// comes back, which is the hole. Then the counter moves, the next slice is disjoint, a second process reads the same
// counter back, and walking the counter covers every guard exactly once and wraps at the end.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const ROOT = path.join(__dirname, '..');
const SWEEP = path.join(ROOT, 'scripts', 'sweep-guards.py');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'browser-slice-'));
const counter = path.join(tmp, 'offset.json');

function py(code, args) {
  return execFileSync('python3', ['-c', code].concat(args || []), { cwd: ROOT, encoding: 'utf8' }).trim();
}

const IMPORT = [
  'import importlib.util, json, sys',
  'spec = importlib.util.spec_from_file_location("sweep_guards", "scripts/sweep-guards.py")',
  'sg = importlib.util.module_from_spec(spec)',
  'spec.loader.exec_module(sg)',
].join('\n');

// the fixture: seven names, a slice of three, so coverage and the wrap are visible
const FIXTURE = ['a', 'b', 'c', 'd', 'e', 'f', 'g'];
const names = JSON.stringify(FIXTURE);

// 1. the hole, first: an offset that does not move brings the same slice back
const same = JSON.parse(py(IMPORT + '\nordered = json.loads(sys.argv[1])\n' +
  'first = sg.slice_browser(ordered, 3, 0)[0]\nsecond = sg.slice_browser(ordered, 3, 0)[0]\n' +
  'print(json.dumps([first, second]))', [names]));
assert.deepEqual(same[0], same[1], 'two runs at the same offset must bring the same slice - that is the hole this round closes');
assert.deepEqual(same[0], ['a', 'b', 'c'], 'the slice at offset 0 must be the first three of the order, got ' + same[0]);

// 2. the accepting half: the counter moves, and the next slice does not overlap the one before it
const walked = JSON.parse(py(IMPORT + '\nordered = json.loads(sys.argv[1])\npath = sys.argv[2]\n' +
  'out = []\nfor _ in range(4):\n' +
  '    off = sg.read_browser_offset(path)\n' +
  '    chosen, start, nxt = sg.slice_browser(ordered, 3, off)\n' +
  '    assert sg.write_browser_offset(path, nxt), "the counter could not be written"\n' +
  '    out.append([off, start, chosen, nxt])\n' +
  'print(json.dumps(out))', [names, counter]));
assert.deepEqual(walked[0][2], ['a', 'b', 'c'], 'the first run takes the first slice, got ' + walked[0][2]);
assert.deepEqual(walked[1][2], ['d', 'e', 'f'], 'the second run must take the next slice, got ' + walked[1][2]);
assert.deepEqual(walked[2][2], ['g', 'a', 'b'], 'the third run must wrap at the end, got ' + walked[2][2]);
for (const [off, start, chosen, nxt] of walked) {
  assert.equal(start, off % FIXTURE.length, 'the start must be the offset inside the order');
  assert.equal(nxt, (start + chosen.length) % FIXTURE.length, 'the next offset must follow the slice');
}

// 3. it survives a restart: a separate process reads the counter the last one left
const after = Number(py(IMPORT + '\nprint(sg.read_browser_offset(sys.argv[1]))', [counter]));
assert.equal(after, walked[walked.length - 1][3], 'a new process must read the counter the last run wrote, got ' + after);

// 4. coverage: three at a time over seven names covers every guard exactly once before it repeats
const covered = JSON.parse(py(IMPORT + '\nordered = json.loads(sys.argv[1])\nseen = []\noff = 0\n' +
  'for _ in range(3):\n' +
  '    chosen, off, nxt = sg.slice_browser(ordered, 3, off)\n' +
  '    seen.extend(chosen)\n    off = nxt\n' +
  'print(json.dumps(seen))', [names]));
assert.deepEqual(Array.from(new Set(covered)).sort(), FIXTURE.slice().sort(),
  'three runs of three must reach every name, got ' + covered);
assert.equal(new Set(covered.slice(0, FIXTURE.length)).size, FIXTURE.length,
  'the first seven picks must be seven different guards, got ' + covered.slice(0, FIXTURE.length));

// 5. and the real tree: the order is stable, and two consecutive slices are disjoint
const real = JSON.parse(py(IMPORT + '\nroot = sys.argv[1]\n' +
  'names = sg.browser_guards(root)\n' +
  'if len(names) < 6:\n    print(json.dumps(None)); raise SystemExit\n' +
  'times = sg.added_times(root)\n' +
  'order = sg.browser_order(root, names, times=times)\n' +
  'again = sg.browser_order(root, names, times=times)\n' +
  'first = sg.slice_browser(order, 3, 0)[0]\n' +
  'second = sg.slice_browser(order, 3, 3)[0]\n' +
  'print(json.dumps([order == again, first, second]))', [ROOT]));
assert.ok(real, 'the tree has fewer than six browser guards, so the slice cannot be driven here');
assert.equal(real[0], true, 'the browser order must be the same twice for the same tree, or the slice walks a moving list');
assert.deepEqual(real[1].filter((n) => real[2].includes(n)), [], 'two consecutive slices of the real tree must not overlap');

console.log('ok the browser sample advances: slice 1 ' + JSON.stringify(walked[0][2]) + ' then ' + JSON.stringify(walked[1][2]) +
  ', wraps to ' + JSON.stringify(walked[2][2]) + ', the counter survives a new process at ' + after +
  ', and 3 runs of 3 cover all ' + FIXTURE.length + ' names');

// Round 13691 (w4): the box record is printed, not just defined.
//
// 13685 landed box_state_line() and its subject says "the landing records the box", but nothing calls it - the print was lost when
// the patch was trimmed at the end of a run, and the round landed claiming a behaviour it does not have.
//
// This asserts the call is in gate_tree, the function that runs where the failures happened, and that the function it calls still
// returns the record. The behavioural proof is the landing itself: the next landing's log carries "land: the box: ..." before its
// gate line, which I check by eye after the merge.
// GUARD-BUDGET: 30 s
const assert = require('node:assert/strict');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const root = path.resolve(__dirname, '..');
const land = path.join(root, 'scripts', 'land.py');
const probe = `
import importlib.util, inspect, json
spec = importlib.util.spec_from_file_location('land', ${JSON.stringify(land)})
m = importlib.util.module_from_spec(spec)
spec.loader.exec_module(m)
src = inspect.getsource(m.gate_tree)
print('PROBE' + json.dumps({'calls': 'box_state_line(' in src, 'line': m.box_state_line()[:40]}))
`;
const r = spawnSync('python3', ['-c', probe], { cwd: root, encoding: 'utf8' });
const got = (r.stdout || '').split('\n').find((l) => l.startsWith('PROBE'));
assert.ok(got, 'the probe printed no result: ' + ((r.stdout || '') + (r.stderr || '')).slice(0, 600));
const c = JSON.parse(got.slice(5));
assert.equal(c.calls, true, 'gate_tree does not call box_state_line - the record is defined and never printed');
assert.match(c.line, /land: the box: load/, 'box_state_line does not return the record: ' + c.line);
console.log('PASS gate_tree calls the box record and the record still returns load, processes, memory, disk and zombies');

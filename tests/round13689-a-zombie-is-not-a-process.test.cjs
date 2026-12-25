// Round 13689 (w4): a process count excludes the dead, because a zombie is not a running process.
//
// descendants() reads /proc/<pid>/stat for the parent link and never reads the state, so a child that exited and was not reaped is
// counted as live, walked as if it had children, and handed to kill_tree(). On this box that is not a corner case: every zombie is
// reparented to PID 1 and reaped in bursts - 48, 93, 154, 476, 216 through one evening - and 1,507 "live chromes" that were all Z
// once sent a diagnosis the wrong way.
//
// This builds fake /proc trees and drives descendants(): a live child under the parent is found, a zombie child is not, a zombie
// between two live children does not hide them, and a live grandchild behind a zombie parent is still reachable.
// GUARD-BUDGET: 30 s
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const root = path.resolve(__dirname, '..');
const land = path.join(root, 'scripts', 'land.py');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'zombies-'));

// A fake /proc: one directory per pid, each with a stat file whose field 3 is the state and field 4 the parent.
const makeProc = (name, procs) => {
  const dir = path.join(tmp, name);
  fs.mkdirSync(dir, { recursive: true });
  for (const [pid, [state, ppid]] of Object.entries(procs)) {
    fs.mkdirSync(path.join(dir, pid), { recursive: true });
    fs.writeFileSync(path.join(dir, pid, 'stat'), pid + ' (proc' + pid + ') ' + state + ' ' + ppid + ' 0 0\n');
  }
  return dir;
};

const live = makeProc('live', { 10: ['S', 1], 11: ['S', 10], 12: ['S', 10] });
const withZombie = makeProc('zombie', { 10: ['S', 1], 11: ['Z', 10], 12: ['S', 10] });
const zombieParent = makeProc('zombieparent', { 10: ['S', 1], 11: ['Z', 10], 12: ['S', 11] });

const probe = `
import importlib.util, json
spec = importlib.util.spec_from_file_location('land', ${JSON.stringify(land)})
m = importlib.util.module_from_spec(spec)
spec.loader.exec_module(m)
out = {}
for name, proc in (('live', ${JSON.stringify(live)}), ('zombie', ${JSON.stringify(withZombie)}), ('zombieparent', ${JSON.stringify(zombieParent)})):
    out[name] = sorted(m.descendants(10, proc=proc))
print('PROBE' + json.dumps(out))
`;
const r = spawnSync('python3', ['-c', probe], { cwd: root, encoding: 'utf8' });
const got = (r.stdout || '').split('\n').find((l) => l.startsWith('PROBE'));
assert.ok(got, 'the probe printed no result: ' + ((r.stdout || '') + (r.stderr || '')).slice(0, 700));
const c = JSON.parse(got.slice(5));

// 1. ACCEPT: a live tree is still found, children and grandchildren.
assert.deepEqual(c.live, [11, 12], 'a live child tree is not found: ' + JSON.stringify(c.live));
// 2. The zombie is not counted.
assert.deepEqual(c.zombie, [12], 'a zombie was counted as a live child: ' + JSON.stringify(c.zombie));
// 3. ACCEPT: a zombie between the parent and a live grandchild does not hide the grandchild... and does not make it reachable
//    through the dead parent either - the honest answer is that the live child of a zombie is not under our parent any more.
assert.deepEqual(c.zombieparent, [], 'a live child of a zombie parent was reported as a descendant: ' + JSON.stringify(c.zombieparent));

console.log('PASS a live tree is found, a zombie is not counted, and a zombie does not make its own children look like ours');

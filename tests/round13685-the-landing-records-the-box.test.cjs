// Round 13685 (w4): a landing records what the box was doing while it gated and while it ran its guards.
//
// Tonight four guards were reported failing alone inside landings - 12602, 13332, 12825, 13097 - and all four passed by hand in a
// clean tree minutes later. No landing log carried a machine fact that could tell a red from a stall: the only one recorded all
// evening was a zombie count on the orphan-chrome line (48, 93, 154). This drives box_state_line and asserts the fields a lane
// needs to classify a failure afterwards are present and parseable, in one line.
// GUARD-BUDGET: 30 s
const assert = require('node:assert/strict');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const root = path.resolve(__dirname, '..');
const land = path.join(root, 'scripts', 'land.py');
const probe = `
import importlib.util, json
spec = importlib.util.spec_from_file_location('land', ${JSON.stringify(land)})
m = importlib.util.module_from_spec(spec)
spec.loader.exec_module(m)
line = m.box_state_line()
print('PROBE' + json.dumps({'line': line, 'lines': len(line.splitlines())}))
`;
const r = spawnSync('python3', ['-c', probe], { cwd: root, encoding: 'utf8' });
const got = (r.stdout || '').split('\n').find((l) => l.startsWith('PROBE'));
assert.ok(got, 'the probe printed no result: ' + ((r.stdout || '') + (r.stderr || '')).slice(0, 600));
const c = JSON.parse(got.slice(5));
assert.equal(c.lines, 1, 'the box record is not one line: ' + c.line);
assert.match(c.line, /load \d+\.\d+ \/ \d+\.\d+ \/ \d+\.\d+ on \d+ cpu\(s\)/, 'no load average: ' + c.line);
assert.match(c.line, /\d+ MB free of \d+ MB/, 'no memory: ' + c.line);
assert.match(c.line, /\d+ GB free of \d+ GB/, 'no disk: ' + c.line);
assert.match(c.line, /\d+ zombie\(s\)/, 'no zombie count: ' + c.line);
assert.match(c.line, /\d+ process\(es\)/, 'no process count: ' + c.line);
console.log('PASS the box record carries load, processes, memory, disk and zombies on one line');

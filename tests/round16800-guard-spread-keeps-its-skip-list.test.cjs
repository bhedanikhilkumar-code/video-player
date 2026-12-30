// GUARD-BUDGET: 30 s - it runs the spread script with --list and one fast unit guard, against a state file of its own.
// Round 16800 (w5), from the second lane to use this tool: the skip list did not survive the call, so the next lane in
// the same window got the same guards again and spent a round on one that had already been repaired. The list has to
// carry across calls, name the lane that ran each guard, and be cleared on demand.
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');
const STATE = path.join(os.tmpdir(), 'guard-spread-skip-' + process.pid + '.tsv');

function spread(args) {
  const r = spawnSync('sh', ['scripts/guard-spread.sh'].concat(args), {
    cwd: ROOT, encoding: 'utf8', timeout: 60000, env: Object.assign({}, process.env, { GUARD_SPREAD_STATE: STATE }),
  });
  return { code: r.status, out: (r.stdout || '') + (r.stderr || '') };
}

function listed(args) {
  return spread(args).out.trim().split('\n').filter((l) => /^tests\/.*\.(test|browser)\.cjs$/.test(l));
}

try {
  const reset = spread(['--reset']);
  assert.equal(fs.existsSync(STATE), false, '--reset clears the skip list: ' + JSON.stringify(reset.out.slice(0, 120)));

  const first = listed(['2', '--list', '--lane', 'w5']);
  assert.equal(first.length, 2, 'the first list offers two guards: ' + JSON.stringify(first));

  const ran = spread(['1', '--lane', 'w5']);
  assert.match(ran.out, /1 passed|1 red/, 'it ran one guard: ' + JSON.stringify(ran.out.slice(0, 200)));
  const state = fs.readFileSync(STATE, 'utf8').trim().split('\n').filter(Boolean);
  assert.equal(state.length, 1, 'the guard it ran is in the skip list: ' + JSON.stringify(state));
  assert.match(state[0], /^tests\/.*\.cjs\tw5\t\d+$/, 'and the list names the lane that ran it: ' + JSON.stringify(state[0]));

  const second = listed(['2', '--list', '--lane', 'w6']);
  assert.equal(second.indexOf(state[0].split('\t')[0]), -1,
    'the guard that already ran is skipped on the next call: ' + JSON.stringify(second));
  assert.match(spread(['2', '--list']).out, /skipped 1 guard\(s\) that already ran in this clone/,
    'and the skip is said out loud');

  const all = listed(['2', '--all', '--list']);
  assert.notEqual(all.indexOf(state[0].split('\t')[0]), -1, '--all runs it again: ' + JSON.stringify(all));

  spread(['--reset']);
  assert.equal(fs.existsSync(STATE), false, '--reset clears it again');
} finally {
  try { fs.unlinkSync(STATE); } catch (e) {}
}

console.log('PASS guard-spread-keeps-its-skip-list: the list carries across calls, names the lane, and --all or --reset undo it');

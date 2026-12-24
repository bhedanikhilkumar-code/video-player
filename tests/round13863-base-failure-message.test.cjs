#!/usr/bin/env node
// GUARD-BUDGET: 25 s - two python loads of the landed copy; no browser, no page load, no landing.
// Round 13863 (w4), tooling: a guard counted as failing on the base says why it failed there.
//
// The base pass runs every guard that failed on this tree against the base (12958) and throws the output away, so a lane reads
// "2 guard(s) fail on the base too" and cannot tell an inherited defect from a harness state that makes the guard red on any tree -
// which is w5's round8747, red on the base and on the round because it never routed the youtube-nocookie embed. The message is the
// discriminating fact; this guard drives the two functions that carry it.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const { spawnSync } = require('node:child_process');

const root = path.join(__dirname, '..');
function py(script) {
  const f = path.join(os.tmpdir(), 'round' + process.pid + '-' + Math.random().toString(36).slice(2) + '.py');
  fs.writeFileSync(f, script);
  const r = spawnSync('python3', [f], { cwd: root, encoding: 'utf8' });
  fs.unlinkSync(f);
  assert.equal(r.status, 0, 'the landed land.py ran: ' + String((r.stderr || '') + (r.stdout || '')).slice(-500));
  return JSON.parse(r.stdout.trim().split('\n').pop());
}

// 1. The line a guard printed is kept, and a stack frame is not mistaken for the reason.
const lines = py(`
import sys, json, types
sys.path.insert(0, 'scripts')
import land
def run(out='', err=''):
    return types.SimpleNamespace(stdout=out, stderr=err)
print(json.dumps({
  'assertion': land.failure_line(run('', 'AssertionError [ERR_ASSERTION]: the dock never docked\\n    at Object.<anonymous> (/tmp/x.test.cjs:12:3)\\n    at node:internal/main/run_main_module:28:49')),
  'stdout_only': land.failure_line(run('FAIL 1280x720: the dock never docked', '')),
  'empty': land.failure_line(run('', '')),
  'none': land.failure_line(None),
  'long': len(land.failure_line(run('x' * 500, ''))),
}))
`);
assert.equal(lines.assertion, 'AssertionError [ERR_ASSERTION]: the dock never docked',
  'the failure line is the message, not the frame below it: ' + JSON.stringify(lines.assertion));
assert.equal(lines.stdout_only, 'FAIL 1280x720: the dock never docked', 'a line on stdout counts too: ' + lines.stdout_only);
assert.equal(lines.empty, '', 'a guard that printed nothing gives an empty message rather than a crash');
assert.equal(lines.none, '', 'and no completed process gives an empty message');
assert.equal(lines.long, 200, 'a long line is cut to the sentence budget: ' + lines.long);

// 2. The sentence names the guard AND quotes what it said on the base - the fact that tells an inherited defect from a harness one.
const said = py(`
import sys, json
sys.path.insert(0, 'scripts')
import land
print(json.dumps({
  'with': land.inherited_sentence(['tests/round8747-the-dock-fits-a-short-window.browser.cjs'], '13a8dc00',
                                  {'tests/round8747-the-dock-fits-a-short-window.browser.cjs': 'FAIL 1280x720: the dock never docked'}),
  'without': land.inherited_sentence(['tests/round12896-every-vm-guard-answers-the-names-it-calls.test.cjs'], '13a8dc00'),
}))
`);
assert.match(said.with, /round8747-the-dock-fits-a-short-window\.browser\.cjs/, 'the guard is still named: ' + said.with);
assert.match(said.with, /FAIL 1280x720: the dock never docked/, 'and its reason is quoted beside it: ' + said.with);
assert.match(said.with, /not this landing's to fix/, 'the sentence still says what the fact means: ' + said.with);
assert.match(said.without, /round12896-every-vm-guard-answers-the-names-it-calls\.test\.cjs/,
  'a guard with no message is named anyway, so the case is not silently dropped: ' + said.without);
assert.match(said.without, /1 guard\(s\) fail on the base too/, 'and the count is unchanged: ' + said.without);

console.log('PASS a guard that fails on the base says why, and the sentence still names every one');

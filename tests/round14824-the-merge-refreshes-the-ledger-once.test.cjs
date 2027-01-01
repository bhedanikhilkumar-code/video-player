// Round ROUNDNUM (w22), from main: the ledger text is derived before the commit, and a row that lands between the commit and the
// merge is in neither copy - the pull request, the Pages check and the 405 retries are thirty to sixty seconds, and that is the
// window that took 14798's row. The text is derived once more immediately before the first merge ask, and the branch head is
// rebuilt with it.
//
// Two things matter and both are pinned here: the refresh happens exactly once (a second rebuild on a fleet that lands every
// ninety seconds is a loop), and a refresh that raises does not stop the merge - the post-merge audit names the row rather than
// the landing dying at its last step.
//
// Round 16630 (w4): the guard pinned the NUMBER OF ASKS as well - it read the wrapper's own default retry schedule, which round
// 16470 widened from three asks over seventeen seconds to five over sixty-one, so the guard went red while the property it
// exists for (one refresh, however many asks) held. It now hands the wrapper its own schedule, so the ask count is the guard's
// own, and it checks the default schedule separately and by name: a wrapper that stopped retrying a 405 would still be caught.
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const probe = `
import sys, urllib.error
sys.path.insert(0, 'scripts')
import land
calls = {'refresh': 0, 'merge': 0}
def http405():
    return urllib.error.HTTPError('u', 405, 'refused', None, None)
seq = [405, 405, 'merged']
def merge_once(pull, title):
    calls['merge'] += 1
    v = seq.pop(0)
    if v == 405:
        raise http405()
    return v
def refresh():
    calls['refresh'] += 1
print('A', land.merge_with_ledger_refresh(merge_once, {'number': 1}, 't', refresh, sleep=lambda s: None, pauses=(0, 0)),
      calls['refresh'], calls['merge'])
calls['refresh'] = 0; calls['merge'] = 0
def always405(pull, title):
    calls['merge'] += 1
    raise http405()
def refresh2():
    calls['refresh'] += 1
try:
    land.merge_with_ledger_refresh(always405, {'number': 2}, 't', refresh2, sleep=lambda s: None, pauses=(0, 0))
    print('B no-raise')
except urllib.error.HTTPError as e:
    print('B raised %s' % e.code, calls['refresh'], calls['merge'])
calls['refresh'] = 0; calls['merge'] = 0
def boom():
    calls['refresh'] += 1
    raise RuntimeError('the blob write failed')
print('C', land.merge_with_ledger_refresh(lambda p, t: 'merged', {'number': 3}, 't', boom, sleep=lambda s: None, pauses=(0, 0)),
      calls['refresh'], calls['merge'])
import inspect
_d = inspect.signature(land.merge_with_ledger_refresh).parameters['pauses'].default
print('D', len(_d) + 1)
`;

let out;
try {
  out = execFileSync('python3', ['-c', probe], { cwd: root, encoding: 'utf8', timeout: 60000, stdio: ['ignore', 'pipe', 'pipe'] });
} catch (e) {
  assert.fail('the merge wrapper could not be driven: ' + (e.stderr || e.message));
}
assert.match(out, /^A merged 1 3$/m,
  'the refresh runs exactly once and the 405 retries still ask three times, so a refresh cannot loop the merge: ' + out);
assert.match(out, /^B raised 405 1 3$/m,
  'a merge that is refused on every ask refreshes once, not once per ask: ' + out);
assert.match(out, /^C merged 1 0$/m,
  'a refresh that raises is reported and the merge still happens, so a failed rebuild does not kill a landing at its last step: '
  + out);
// the default schedule is the wrapper's own promise to a landing that meets a moved base: round 16470 widened it to five asks
// over sixty-one seconds, and a wrapper that quietly stopped retrying would pass A, B and C above on the guard's schedule.
const d = /^D (\d+)$/m.exec(out);
assert.ok(d, 'the probe should print the default schedule: ' + out);
assert.ok(Number(d[1]) >= 5,
  'the wrapper must still ask a 405 several times on its own default schedule (' + d[1] + ' ask(s)) - the guard hands it two '
  + 'pauses so its own assertions are stable, but the default is what a real landing gets');
console.log('PASS the merge refreshes the ledger once, and a failed refresh does not stop the merge');

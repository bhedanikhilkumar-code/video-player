// Round 13564 (w4): a gate refusal shows the gate's tail, and it says whether the tree was unreadable.
//
// Two refusals sent lanes the wrong way today. One printed "Its last lines:" and then nothing, because the gate died before
// printing and the tail was read from the run's own empty output; the gate log is written before the refusal is built, so it is
// the fallback. The other called an EIO tree "the static checks failed", and a lane spent four attempts on a disk.
//
// This drives both helpers and the sentence they feed, and it asserts the case that must ACCEPT as well: a gate that did speak
// is not replaced by its log, and an ordinary failing check is not called unreadable.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const root = path.resolve(__dirname, '..');
const land = path.join(root, 'scripts', 'land.py');
const tmp = '/tmp/vp-gatetail-' + process.pid;
fs.rmSync(tmp, { recursive: true, force: true });
fs.mkdirSync(tmp, { recursive: true });
const log = path.join(tmp, 'land-gate.log');
fs.writeFileSync(log, ['prepush-check: reading 4627 files', 'prepush-check: EIO on app-1.js',
  'prepush-check: NO the tree could not be read'].join('\n') + '\n');

const probe = `
import importlib.util, json, os
os.environ['VP_CALL_BUDGET'] = '900'
spec = importlib.util.spec_from_file_location('land', ${JSON.stringify(land)})
m = importlib.util.module_from_spec(spec)
spec.loader.exec_module(m)

class Run:
    def __init__(self, out='', err='', code=1):
        self.stdout, self.stderr, self.returncode = out, err, code

out = {}
# 1. the gate said nothing: the tail comes from the log it already wrote
out['from_log'] = m.gate_tail(Run('', ''), path=${JSON.stringify(log)})
# 2. the gate spoke: the tail is its own last twelve lines, and the log is not consulted
spoke = '\\n'.join('gate line %d' % i for i in range(1, 21)) + '\\n'
out['from_run'] = m.gate_tail(Run(spoke, ''), path=${JSON.stringify(log)})
# 3. nothing at all, not even a log: it says so instead of heading an empty list
out['no_log'] = m.gate_tail(Run('', ''), path=${JSON.stringify(path.join(tmp, 'absent.log'))})
# 4. an EIO tree is named as a filesystem error, not as a failing check
eio = '\\n'.join(['prepush-check: reading 4627 files', 'prepush-check: EIO app-1.js', 'prepush-check: NO unreadable'])
out['eio'] = m.gate_refusal_sentence('the prepared tree', 1, ['scripts/patch-1.py'], eio.splitlines()[-12:], output=eio)
# 5. an ordinary failing check keeps its own verdict, and still names the module
plain = '\\n'.join(['prepush-check: OK hashes', 'prepush-check: NO the tree has changes this patch did not make'])
out['plain'] = m.gate_refusal_sentence('the prepared tree', 1, ['scripts/patch-1.py'], plain.splitlines()[-12:], output=plain)
print('PROBE' + json.dumps(out))
`;

const run = spawnSync('python3', ['-c', probe], { cwd: root, encoding: 'utf8' });
assert.equal(run.status, 0, 'the probe failed: ' + (run.stderr || '').slice(0, 900));
const line = (run.stdout || '').split('\n').find((l) => l.startsWith('PROBE'));
assert.ok(line, 'the probe printed no result: ' + (run.stdout || '').slice(0, 400) + (run.stderr || '').slice(0, 400));
const out = JSON.parse(line.slice(5));

// 1. A gate that printed nothing still shows the log it wrote.
assert.equal(out.from_log.length, 3, 'the log the gate already wrote is the fallback tail: ' + JSON.stringify(out.from_log));
assert.ok(out.from_log.some((l) => l.indexOf('EIO') >= 0), 'and it is the log\'s own lines: ' + JSON.stringify(out.from_log));

// 2. A gate that spoke is not replaced by its log, and its tail is the last twelve lines.
assert.equal(out.from_run.length, 12, 'a tail is twelve lines: ' + JSON.stringify(out.from_run));
assert.ok(out.from_run[11].indexOf('gate line 20') >= 0, 'and it ends where the output ended: ' + JSON.stringify(out.from_run));
assert.ok(!out.from_run.some((l) => l.indexOf('EIO') >= 0), 'the log does not leak into a gate that spoke: '
  + JSON.stringify(out.from_run));

// 3. Nothing at all is said out loud rather than heading an empty list.
assert.equal(out.no_log.length, 1, 'an unreadable log is one line, not an empty list: ' + JSON.stringify(out.no_log));
assert.ok(/could not be read/.test(out.no_log[0]), 'and it names the file: ' + out.no_log[0]);

// 4. An unreadable tree is a filesystem error, not a failing check.
assert.ok(/filesystem I\/O error/.test(out.eio), 'an EIO refusal names the filesystem: ' + out.eio);
assert.ok(/could not read/.test(out.eio), 'and says the tree could not be read: ' + out.eio);
assert.ok(!/static checks failed/.test(out.eio), 'it does not call an unreadable tree a failing check: ' + out.eio);
assert.ok(/regenerating the patch module would not help/.test(out.eio),
  'and it sends the lane away from the module it would otherwise regenerate: ' + out.eio);

// 5. The ordinary refusal keeps its own verdict and still names the module - the case that must accept.
assert.ok(!/filesystem I\/O error/.test(out.plain), 'a failing check is not called a disk: ' + out.plain);
assert.ok(/the gate refused the prepared tree \(exit 1\)/.test(out.plain), 'and the refusal still says what refused: ' + out.plain);
assert.ok(/scripts\/patch-1\.py/.test(out.plain), 'and names the module: ' + out.plain);

fs.rmSync(tmp, { recursive: true, force: true });
console.log('PASS a gate refusal shows the tail it has, and an unreadable tree is not called a failing check');

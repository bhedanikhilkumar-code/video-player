// Round 13672 (w4): the bound that decides whether main's land.py is worth re-exec'ing into was ten times too tight.
//
// reexec_target_ok() refused a land.py whose main() did not end within 40 lines of EOF. 13656 added the entry point's own handler
// after main() - 43 lines - so from 18:14 every lane was told "origin/main's land.py does not run to the end of its own file" and
// ran a local copy. The file was complete: 9864 lines, parsing, ending in the entry block, 50 lines after main().
//
// This drives reexec_target_ok on real text: the real land.py in this tree must be judged complete (the regression), a swallowed
// body of 300 lines must still be refused (the case the check was written for), and a legitimate 200-line tail must be accepted -
// the case a new bound lies about in the other direction.
// GUARD-BUDGET: 30 s
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const root = path.resolve(__dirname, '..');
const land = path.join(root, 'scripts', 'land.py');

const probe = `
import importlib.util, json
spec = importlib.util.spec_from_file_location('land', ${JSON.stringify(land)})
m = importlib.util.module_from_spec(spec)
spec.loader.exec_module(m)

def tail(n):
    return ''.join('def swallowed_%d():\\n    return %d\\n' % (i, i) for i in range(n))

entry = "if __name__ == '__main__':\\n    main()\\n"
head = 'def main():\\n    return 1\\n'

cases = {}
cases['real'] = m.reexec_target_ok(open(${JSON.stringify(land)}, encoding='utf-8').read())
cases['swallowed_300'] = m.reexec_target_ok(head + tail(300) + entry)
cases['tail_200'] = m.reexec_target_ok(head + tail(98) + entry)
cases['tail_7'] = m.reexec_target_ok(head + "def helper():\\n    return 2\\n" + entry)
cases['bound'] = getattr(m, 'REEXEC_TAIL_MAX', None)
print('PROBE' + json.dumps(cases))
`;
const r = spawnSync('python3', ['-c', probe], { cwd: root, encoding: 'utf8' });
const line = (r.stdout || '').split('\n').find((l) => l.startsWith('PROBE'));
assert.ok(line, 'the probe printed no result: ' + ((r.stdout || '') + (r.stderr || '')).slice(0, 900));
const c = JSON.parse(line.slice(5));

// 1. The regression: the real land.py in this tree is complete and must be re-exec'd into. On the base this is false, which is
//    what every lane has been reading since 18:14.
assert.equal(c.real, true, 'the real land.py is still judged truncated - the bug this round exists for');
// 2. A swallowed body of 300 lines is still refused, entry block or not: the case 12829 was written for.
assert.equal(c.swallowed_300, false, 'a 300-line swallowed body was judged complete');
// 3. ACCEPT: a legitimate 200-line tail is not refused - the bound must not lie in the other direction.
assert.equal(c.tail_200, true, 'a legitimate 200-line tail was refused');
// 4. ACCEPT: the small tail a land.py normally has is accepted.
assert.equal(c.tail_7, true, 'a small legitimate tail was refused');
// 5. The bound is a named constant a future round can see and reason about, not a literal.
assert.equal(c.bound, 200, 'the bound is not the named constant this round set');

console.log('PASS a complete land.py is re-exec-able, a swallowed body is still refused, and a legitimate 200-line tail is not');

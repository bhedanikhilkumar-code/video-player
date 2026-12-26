// Round 13701 (w4): the re-exec refusal says which of the three faults it found.
//
// reexec_target_ok() answered a bool and reexec_from_main() printed one sentence for all three refusals: "does not run to the end
// of its own file". A file that does not parse and a file with no main() at column 0 are neither of those, and a lane reading that
// line goes looking for a truncated body that is not there - which is what every lane did from 18:14, when the real fault was a
// bound that had been set too tight. This drives the caller, not just the function: reexec_from_main() with a target it must refuse.
// GUARD-BUDGET: 40 s
const assert = require('node:assert/strict');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const root = path.resolve(__dirname, '..');
const land = path.join(root, 'scripts', 'land.py');

const probe = `
import contextlib, importlib.util, io, json, os
spec = importlib.util.spec_from_file_location('land', ${JSON.stringify(land)})
m = importlib.util.module_from_spec(spec)
spec.loader.exec_module(m)
root = ${JSON.stringify(root)}
real = open(${JSON.stringify(land)}, encoding='utf-8').read()
entry = "if __name__ == '__main__':\\n    main()\\n"
head = 'def main():\\n    return 1\\n'
def tail(n):
    return ''.join('def swallowed_%d():\\n    return %d\\n' % (i, i) for i in range(n))
swallowed = head + tail(300) + entry
garbage = 'def main(:\\n    return 1\\n'
nomain = 'def other():\\n    return 1\\n'
r = {}
r['real_reason'] = m.reexec_target_reason(real)
r['real_ok'] = m.reexec_target_ok(real)
r['swallowed_reason'] = m.reexec_target_reason(swallowed)
r['swallowed_ok'] = m.reexec_target_ok(swallowed)
r['garbage_reason'] = m.reexec_target_reason(garbage)
r['garbage_ok'] = m.reexec_target_ok(garbage)
r['nomain_reason'] = m.reexec_target_reason(nomain)
r['nomain_ok'] = m.reexec_target_ok(nomain)
r['tail200_reason'] = m.reexec_target_reason(head + tail(98) + entry)
r['tail200_ok'] = m.reexec_target_ok(head + tail(98) + entry)
saved = m.REEXEC_TAIL_MAX
m.REEXEC_TAIL_MAX = 10 ** 6
r['mutation_reason'] = m.reexec_target_reason(swallowed)
m.REEXEC_TAIL_MAX = saved
# THE CALLER: reexec_from_main(), handed a target it must refuse, once per fault, with the print captured.
os.environ.pop('VP_LAND_REEXEC', None)
def refusal(theirs):
    m.tooling_source = lambda _root: theirs
    m.needs_reexec = lambda mine, other: True
    buf = io.StringIO()
    with contextlib.redirect_stdout(buf):
        m.reexec_from_main(root, [])
    return buf.getvalue()
r['caller_garbage'] = refusal(garbage)
r['caller_swallowed'] = refusal(swallowed)
r['caller_nomain'] = refusal(nomain)
print('PROBE' + json.dumps(r))
`;
const r = spawnSync('python3', ['-c', probe], { cwd: root, encoding: 'utf8' });
const line = (r.stdout || '').split('\n').find((l) => l.startsWith('PROBE'));
assert.ok(line, 'the probe printed no result: ' + ((r.stdout || '') + (r.stderr || '')).slice(0, 800));
const c = JSON.parse(line.slice(5));

// ACCEPT: the real land.py in this tree is a target, and the predicate still answers a bool.
assert.equal(c.real_reason, null, 'the real land.py was refused: ' + c.real_reason);
assert.equal(c.real_ok, true, 'the real land.py is not a re-exec target');
// A swallowed body is refused, and its reason carries the numbers.
assert.equal(c.swallowed_ok, false, 'a 300-line swallowed body was judged complete');
assert.match(String(c.swallowed_reason), /main\(\) ends \d+ lines before the end of the file/,
  'the swallowed body is not named as a truncated body: ' + c.swallowed_reason);
assert.match(String(c.swallowed_reason), /200-line tail/,
  'the reason does not name the bound it broke: ' + c.swallowed_reason);
// A file that does not parse is named a parse error, not a truncated body. (Note: 'this is not python' is valid Python - it
// parses as a comparison - so a real syntax error is what this case needs.)
assert.equal(c.garbage_ok, false, 'a file that does not parse was judged a target');
assert.match(String(c.garbage_reason), /does not parse/, 'a parse error was not named a parse error: ' + c.garbage_reason);
assert.doesNotMatch(String(c.garbage_reason), /lines before the end/, 'a parse error was named a truncated body: ' + c.garbage_reason);
// No main() at column 0 is named as that.
assert.equal(c.nomain_ok, false, 'a file with no main() was judged a target');
assert.match(String(c.nomain_reason), /no main\(\) at column 0/, 'a missing main() was not named: ' + c.nomain_reason);
// THE INVARIANT: the three faults do not collapse into one sentence.
assert.equal(new Set([c.swallowed_reason, c.garbage_reason, c.nomain_reason]).size, 3,
  'two of the three faults print the same sentence');
// ACCEPT: a legitimate 200-line tail is a target.
assert.equal(c.tail200_reason, null, 'a legitimate 200-line tail was refused: ' + c.tail200_reason);
assert.equal(c.tail200_ok, true, 'a legitimate 200-line tail is not a re-exec target');
// THE MUTATION: raise the bound and the same swallowed body becomes a target, so the reason is computed from the constant.
assert.equal(c.mutation_reason, null, 'the bound is not what decides: ' + c.mutation_reason);
// THE CALLER, driven: reexec_from_main() prints the fault it found, and never the one sentence it used to print for all three.
for (const [name, out] of [['garbage', c.caller_garbage], ['swallowed', c.caller_swallowed], ['nomain', c.caller_nomain]]) {
  assert.ok(out.includes('not a target this copy re-execs into'), 'the caller printed nothing about a ' + name + ' target: ' + out);
}
assert.match(c.caller_garbage, /does not parse/, 'the caller did not print the parse error: ' + c.caller_garbage);
assert.match(c.caller_swallowed, /lines before the end of the file/, 'the caller did not print the truncated body: ' + c.caller_swallowed);
assert.match(c.caller_nomain, /no main\(\) at column 0/, 'the caller did not print the missing main(): ' + c.caller_nomain);
assert.equal(new Set([c.caller_garbage, c.caller_swallowed, c.caller_nomain]).size, 3,
  'the caller still prints one sentence for every fault');

console.log('PASS a parse error, a missing main() and a swallowed body are each named, the caller prints three different refusals, ' +
  'and a legitimate 200-line tail is still a target');

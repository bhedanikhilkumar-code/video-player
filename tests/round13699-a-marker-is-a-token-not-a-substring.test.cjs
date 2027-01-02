// Round 13699 (w4): a marker is matched as a whole token, not as a substring.
//
// 13694 gave the landing guard_verdict() so a guard that could not run would stop being printed as a failure. Its first real use
// named 13332 "the network was not reachable" when the cause was a missing yt-dlp: the network marker was the bare string
// "enotfound", and "ModuleNotFoundError" contains "enotfound". This guard carries that real output as its fixture and drives the
// path the landing drives: run_guard starts a guard, keeps what it printed, and guard_verdict names it.
// GUARD-BUDGET: 40 s
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const root = path.resolve(__dirname, '..');
const land = path.join(root, 'scripts', 'land.py');
const fixture = path.join(root, 'tests', 'fixtures', '13332-guard-output.txt');

const probe = `
import importlib.util, json, os, tempfile
spec = importlib.util.spec_from_file_location('land', ${JSON.stringify(land)})
m = importlib.util.module_from_spec(spec)
spec.loader.exec_module(m)
root = ${JSON.stringify(root)}
d = tempfile.mkdtemp()
def mk(name, body):
    p = os.path.join(d, name)
    with open(p, 'w') as fh:
        fh.write(body)
    return p
# The real entry path: run_guard starts a guard, keeps what it printed, and the verdict reads that.
p_mod = mk('mod.cjs', "console.error(\\"Error: ModuleNotFoundError: No module named 'flask'\\"); process.exit(1);\\n")
c1, t1 = m.run_guard(p_mod, root, 20, None)
out1 = m._LAST_GUARD_OUT
p_net = mk('net.cjs', "console.error('Error: getaddrinfo ENOTFOUND registry.npmjs.org'); process.exit(1);\\n")
c2, t2 = m.run_guard(p_net, root, 20, None)
out2 = m._LAST_GUARD_OUT
p_ok = mk('ok.cjs', 'process.exit(0);\\n')
c3, t3 = m.run_guard(p_ok, root, 20, None)
out3 = m._LAST_GUARD_OUT
fx = open(${JSON.stringify(fixture)}).read()
r = {}
r['real_code'] = c1
r['real_out_has_marker'] = 'modulenotfounderror' in out1.lower()
r['mod'] = m.guard_verdict('tests/mod.cjs', c1, t1, 60, out1)
r['net'] = m.guard_verdict('tests/net.cjs', c2, t2, 60, out2)
r['ok'] = m.guard_verdict('tests/ok.cjs', c3, t3, 60, out3)
r['fixture'] = m.guard_verdict('tests/round13332-a-runner-says-skip-not-red.test.cjs', 1, 2.1, 90, fx)
r['fixture_tight_budget'] = m.guard_verdict('tests/round13332-a-runner-says-skip-not-red.test.cjs', 1, 2.1, 2.0, fx)
r['assert'] = m.guard_verdict('tests/a.cjs', 1, 0.4, 60, 'AssertionError [ERR_ASSERTION]: expected 3 to equal 4')
r['port'] = m.guard_verdict('tests/b.cjs', 1, 0.4, 60, 'Error: listen EADDRINUSE: address already in use :::5173')
r['netword_in_module'] = m.guard_verdict('tests/c.cjs', 1, 0.4, 60, "Error: ModuleNotFoundError: No module named 'x'")
print('PROBE' + json.dumps(r))
`;
const probePath = path.join(os.tmpdir(), 'probe-guardmark-' + process.pid + '.py');
fs.writeFileSync(probePath, probe);
const run = spawnSync('python3', [probePath], { cwd: root, encoding: 'utf8' });
const line = (run.stdout || '').split('\n').find((l) => l.startsWith('PROBE'));
assert.ok(line, 'the probe printed no result: ' + ((run.stdout || '') + (run.stderr || '')).slice(0, 800));
const r = JSON.parse(line.slice(5));

// The fixture is the real thing: 13332's own output, captured on this box.
assert.ok(fs.readFileSync(fixture, 'utf8').includes('yt-dlp is installed'), 'the fixture is not 13332\'s real output');
// ACCEPT: a guard that exits 0 is a pass, whatever it printed.
assert.equal(r.ok[0], 'passed', 'a passing guard was not a pass: ' + JSON.stringify(r.ok));
// The real entry path kept what the guard printed.
assert.equal(r.real_code, 1, 'the module guard did not exit 1: ' + r.real_code);
assert.ok(r.real_out_has_marker, 'run_guard did not keep the guard\'s output for the verdict');
// A missing module is named a missing module, and never a network word.
assert.equal(r.mod[0], 'could-not-run', 'a missing module was not could-not-run: ' + JSON.stringify(r.mod));
assert.match(r.mod[1], /a module was not installed/, 'the sentence does not name the module: ' + r.mod[1]);
assert.doesNotMatch(r.mod[1], /network/, 'a missing module was named a network outage: ' + r.mod[1]);
// THE DEFECT: 13332's real output, red in 2.1 s, must be named for the module and not for the network.
assert.equal(r.fixture[0], 'could-not-run', '13332\'s real output was not could-not-run: ' + JSON.stringify(r.fixture));
assert.match(r.fixture[1], /a module was not installed/, '13332 was not named for the missing module: ' + r.fixture[1]);
assert.doesNotMatch(r.fixture[1], /network/, '13332 was still named a network outage: ' + r.fixture[1]);
// THE MUTATION: the same real output with a budget below what the run took is still named for the module - the evidence decides,
// not the shape of the numbers.
assert.match(r.fixture_tight_budget[1], /a module was not installed/,
  'a tight budget changed what the evidence says: ' + r.fixture_tight_budget[1]);
// A real network failure is still a network failure.
assert.equal(r.net[0], 'could-not-run', 'a real network failure was not could-not-run: ' + JSON.stringify(r.net));
assert.match(r.net[1], /network was not reachable/, 'a real ENOTFOUND was not named the network: ' + r.net[1]);
// The words alone, with no network word in it, stay a module.
assert.match(r.netword_in_module[1], /a module was not installed/, 'a module-only output was not named a module: ' + r.netword_in_module[1]);
// A taken port is still a taken port.
assert.match(r.port[1], /port it needs was taken/, 'EADDRINUSE was not named a port: ' + r.port[1]);
// An assertion failure with no environment evidence is a failure.
assert.equal(r.assert[0], 'failed', 'an assertion failure was not a failure: ' + JSON.stringify(r.assert));

console.log('PASS 13332\'s real output is named a missing module and not a network outage, a real ENOTFOUND is still the network, ' +
  'and a pass, an assertion failure and a taken port are each named for what they are');

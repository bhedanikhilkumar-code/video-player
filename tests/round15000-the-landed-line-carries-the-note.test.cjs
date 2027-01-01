// GUARD-BUDGET: 130 s
// Round w13, from main: the LANDED line carries the note lanes keep rediscovering, and the sweep reads twenty commits back.
//
// Two lanes aborted tonight by declaring package.json as a whole file in their module; the landing writes that version line, so
// the module must not carry a copy of the file. And the sweep that publishes a merge whose version nothing named read six
// commits back - two untagged merges (14958, 14966) sat further back than that between landings.
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { fixtureRepo } = require('./fixture-repo.cjs');

const ROOT = path.resolve(__dirname, '..');
const LAND = path.join(ROOT, 'scripts', 'land.py');

// the sweep's window, read from the landing itself
const probe = [
  'import importlib.util, inspect, sys',
  'spec = importlib.util.spec_from_file_location("land", sys.argv[1])',
  'land = importlib.util.module_from_spec(spec); spec.loader.exec_module(land)',
  'print("WINDOW %d" % inspect.signature(land.sweep_untagged_merges).parameters["limit"].default)',
  ''
].join('\n');
const windowOut = execFileSync('python3', ['-c', probe, LAND], { encoding: 'utf8', timeout: 30000 });
const window = Number((/WINDOW (\d+)/.exec(windowOut) || [])[1]);
assert.equal(window, 20,
  'the sweep must read twenty commits back - six was too few for the landings in between: ' + windowOut);

// the note, read from a landing that merges
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'r-landedhint-'));
const fx = fixtureRepo();
try {
  const msg = path.join(dir, 'm.txt'), title = path.join(dir, 't.txt'), body = path.join(dir, 'b.txt');
  const gate = path.join(dir, 'gate.sh'), mod = path.join(dir, 'mod.py'), prep = path.join(dir, 'prep.sh');
  fs.writeFileSync(msg, 'Round 99577 (w13): the landed line carries the note\n');
  fs.writeFileSync(title, 'Round 99577 (w13): the landed line carries the note\n');
  fs.writeFileSync(body, 'probe\n');
  fs.writeFileSync(gate, '#!/bin/sh\nprintf "prepush-check: OK stub gate\\n"\nexit 0\n');
  fs.chmodSync(gate, 0o755);
  fs.mkdirSync(path.join(fx.dir, 'assets'), { recursive: true });
  fs.writeFileSync(path.join(fx.dir, 'assets', 'probe-hint.js'), 'window.PROBE_HINT = 0;\n');
  fs.writeFileSync(path.join(fx.dir, 'tests', 'probe-hint.test.cjs'), 'console.log("probe ok");\n');
  fs.writeFileSync(prep, ['#!/bin/sh', 'set -e',
    'BASE="${VP_BASE:-$(git rev-parse HEAD)}"', 'git reset --hard -q "$BASE"',
    'printf "window.PROBE_HINT = 1;\\n" > assets/probe-hint.js',
    'python3 scripts/mkpatch.py ' + mod + ' "$BASE" assets/probe-hint.js tests/probe-hint.test.cjs',
    'printf "base %s\\n" "$BASE"', 'printf "files assets/probe-hint.js\\n"',
    'printf "files tests/probe-hint.test.cjs\\n"', 'printf "patch %s\\n" ' + mod, ''].join('\n'));
  fs.chmodSync(prep, 0o755);
  const out = fx.run(['--branch', 'w13/99577-hint', '--base', fx.head, '--lane', 'w13',
    '--message-file', msg, '--title-file', title, '--body-file', body,
    '--files', 'assets/probe-hint.js', 'tests/probe-hint.test.cjs', '--prep', 'sh ' + prep,
    '--test', 'tests/probe-hint.test.cjs', '--guards-subset'],
    { env: { ...fx.env, VP_GATE_CMD: gate, VP_GUARDS_PER_ROUND: '1', VP_BROWSER_SAMPLE: '0' }, timeout: 120000 });
  const said = String(out.stdout || '') + String(out.stderr || '');
  fs.writeFileSync(path.join(os.tmpdir(), 'r-landedhint-said.txt'), said);
  assert.match(said, /LANDED commit=/, 'the landing must merge for this guard to mean anything: ' + said.slice(-900));
  assert.match(said, /keep package\.json out of the module's whole-file declarations/,
    'the line a lane copies must carry the note - two lanes aborted tonight for the want of it: ' + said.slice(-1200));
} finally {
  try { fx.cleanup(); } catch (e) { /* already gone */ }
}

console.log('ok - the LANDED line carries the note, and the sweep reads twenty commits back');

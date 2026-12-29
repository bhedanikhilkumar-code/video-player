// GUARD-BUDGET: 180 s
// Round w13, from main and w24's 14996: the module the gate reads after a rebuild declares package.json, it does not copy it.
//
// 14984 swapped the rebuilt module's whole-file line for a base hash and the abort came back unchanged, because the line was
// never the problem: mkpatch writes a copy of package.json and a REMOVED block for the lines that copy drops, and the version
// line is the landing's own write. The guard drives a landing whose base moved (so the rebuild inside the lock runs), takes
// the module the gate was handed, and reads it: no copy of package.json and no removal of its version line may reach the gate.
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { fixtureRepo } = require('./fixture-repo.cjs');

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'r-rebuildpkg-'));
const fx = fixtureRepo();
try {
  const msg = path.join(dir, 'm.txt'), title = path.join(dir, 't.txt'), body = path.join(dir, 'b.txt');
  fs.writeFileSync(msg, 'Round 99583 (w13): the rebuilt module declares package.json, it does not copy it\n');
  fs.writeFileSync(title, 'Round 99583 (w13): the rebuilt module declares package.json, it does not copy it\n');
  fs.writeFileSync(body, 'probe\n');
  const mod = path.join(dir, 'mod.py'), prep = path.join(dir, 'prep.sh');
  const gate = path.join(dir, 'gate.sh'), atGate = path.join(dir, 'module-at-gate.py');
  const probe = 'assets/probe-rebuildpkg.js';
  // the stand-in gate writes down the module it is handed, then passes
  fs.writeFileSync(gate, '#!/bin/sh\nfor a in "$@"; do case "$a" in *.py) cp "$a" ' + atGate + ';; esac; done\n'
    + 'printf "prepush-check: OK stub gate\\n"\nexit 0\n');
  fs.chmodSync(gate, 0o755);
  fs.writeFileSync(path.join(fx.dir, 'tests', 'probe-rebuildpkg.test.cjs'), 'console.log("probe ok");\n');
  // the prep bumps the version the way every lane's prep does, and builds a module that declares package.json too
  fs.writeFileSync(prep, ['#!/bin/sh', 'set -e',
    'BASE="${VP_BASE:-$(git rev-parse HEAD)}"', 'git reset --hard -q "$BASE"',
    'printf "window.PROBE_REBUILDPKG = 1;\\n" > ' + probe,
    'python3 - <<\'PY\'',
    'import json',
    'p = json.load(open("package.json", encoding="utf-8"))',
    'p["version"] = "199.8.0"',
    'open("package.json", "w", encoding="utf-8").write(json.dumps(p, indent=2) + "\\n")',
    'PY',
    'python3 scripts/mkpatch.py ' + mod + ' "$BASE" ' + probe + ' tests/probe-rebuildpkg.test.cjs package.json',
    'printf "base %s\\n" "$BASE"',
    'printf "files %s\\n" ' + probe,
    'printf "files tests/probe-rebuildpkg.test.cjs\\n"',
    'printf "files package.json\\n"',
    'printf "patch %s\\n" ' + mod, ''].join('\n'));
  fs.chmodSync(prep, 0o755);
  // origin/main moves in a file this round does not touch, so the landing re-applies onto the new tip and rebuilds the module
  const git = (...a) => execFileSync('git', a, { cwd: fx.dir, encoding: 'utf8' }).trim();
  fs.writeFileSync(path.join(fx.dir, probe), 'window.PROBE_REBUILDPKG = 0; // another lane got here first\n');
  git('add', probe);
  git('commit', '-q', '-m', 'another lane: the same file, on main');
  const moved = git('rev-parse', 'HEAD');
  git('update-ref', 'refs/remotes/origin/main', moved);
  git('reset', '-q', '--hard', fx.head);
  const out = fx.run(['--branch', 'w13/99583-rebuildpkg', '--base', fx.head, '--lane', 'w13',
    '--message-file', msg, '--title-file', title, '--body-file', body,
    '--files', probe, 'tests/probe-rebuildpkg.test.cjs', 'package.json', '--prep', 'sh ' + prep,
    '--test', 'tests/probe-rebuildpkg.test.cjs', '--guards-subset'],
    { env: { ...fx.env, VP_LAND_API_STUB_MAIN: fx.head, VP_LAND_API_STUB_MAIN_ADVANCE: moved,
      VP_LAND_API_STUB_MAIN_ADVANCE_AFTER: '3', VP_GATE_CMD: gate, VP_GUARDS_PER_ROUND: '1', VP_BROWSER_SAMPLE: '0' },
      timeout: 170000 });
  const said = String(out.stdout || '') + String(out.stderr || '');
  fs.writeFileSync(path.join(os.tmpdir(), 'r-rebuildpkg-said.txt'), said);
  assert.ok(fs.existsSync(atGate), 'the gate must have been handed the module: ' + said.slice(-1200));
  const text = fs.readFileSync(atGate, 'utf8');
  const copy = /io\.open\('package\.json'/.test(text);
  const removal = /REMOVED\s*=\s*r?"""[\s\S]{0,300}?"version"[\s\S]{0,300}?"""/.test(text);
  assert.equal(copy, false, 'the module the gate reads must not carry a copy of package.json - the copy drops the base\'s '
    + 'version line, and the landing wrote that line itself (w24 on 14996): ' + said.slice(-800));
  assert.equal(removal, false, 'and it must not carry a REMOVED block for package.json\'s version line - no patch script '
    + 'accounts for that removal, which is the abort w24 hit: ' + said.slice(-800));
  const declared = /^(WHOLEFILE|BASEFILE)_\d+ = "package\.json [0-9a-f]{64}/m.test(text);
  assert.ok(declared, 'and package.json must still be declared, or the gate has no hash pair for it: ' + text.slice(0, 500));
} finally {
  try { fx.cleanup(); } catch (e) { /* already gone */ }
}

console.log('ok - the rebuilt module declares package.json and carries no copy of it');

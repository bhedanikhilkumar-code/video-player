#!/usr/bin/env python3
"""Round 13383 (w2): the push filter covers the secret-scanning guards. Re-apply onto the tree given.

No fetch, no reset: land.py takes the lock first and hands this the tree at the base the landing chose, then adopts the base
printed here. Tooling round: no bundle, no version, no tag.

13361 changed the Gitleaks guard's fixtures and produced no CI run at all. ci.yml's push trigger is path-filtered to the
gate's machinery and its security inputs, and it named tests/security_* and nothing under tests/gitleaks-* - so the round
that fixed the scan could not trigger the scan, and the scan only ran because 13341 had touched .gitleaks.toml itself. The
filter gains tests/gitleaks-*, and a guard reads the workflow and holds it there.
"""
import os, re, subprocess, sys

cwd = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else os.getcwd())
run = lambda c: subprocess.run(c, cwd=cwd, check=True, capture_output=True, text=True).stdout.strip()
base = run(['git', 'rev-parse', 'HEAD'])

WORKFLOW = '.github/workflows/ci.yml'
OLD = "      - 'tests/security_*'\n"
NEW = ("      - 'tests/security_*'\n"
       "      # 13383: the secret-scanning guards are a security input too. 13361 changed one and produced no run at\n"
       "      # all, because this filter named tests/security_* and nothing under tests/gitleaks-*.\n"
       "      - 'tests/gitleaks-*'\n")
path = os.path.join(cwd, WORKFLOW)
text = open(path, encoding='utf-8').read()
if NEW in text:
    print('prep: the push filter already covers the secret-scanning guards')
else:
    if text.count(OLD) != 1:
        raise SystemExit('prep: ci.yml: the security_* path was found %d times, expected 1' % text.count(OLD))
    open(path, 'w', encoding='utf-8', newline='\n').write(text.replace(OLD, NEW))
    print('prep: the push filter covers tests/gitleaks-* now')

GUARD = 'tests/gitleaks-paths-trigger-the-scan.test.cjs'
GUARD_TEXT = r"""// A round that changes a secret-scanning guard must trigger the gate that runs the scan.
//
// ci.yml's push trigger is path-filtered to the gate's own machinery and its security inputs. 13361 changed the Gitleaks
// guard's fixtures - the round that made the scan stop reporting a false positive - and produced no CI run at all,
// because the filter named tests/security_* and nothing under tests/gitleaks-*. The scan only ran because 13341 had
// touched .gitleaks.toml itself. A guard that is invisible to the gate is a guard nobody proves.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');
const WORKFLOW = path.join(ROOT, '.github/workflows/ci.yml');

// The push trigger's paths list, read from the workflow as written rather than from a copy of it.
function pushPaths() {
  const lines = fs.readFileSync(WORKFLOW, 'utf8').split('\n');
  const start = lines.findIndex((l) => /^  push:\s*$/.test(l));
  assert.ok(start >= 0, 'ci.yml still carries a push trigger');
  const pathsAt = lines.findIndex((l, i) => i > start && /^\s{4}paths:\s*$/.test(l));
  assert.ok(pathsAt > start, 'the push trigger still carries a paths filter, so a merge is not a gate per commit');
  const out = [];
  for (let i = pathsAt + 1; i < lines.length; i += 1) {
    // YAML allows a comment or a blank line inside a list, and this filter carries one: skip those, and stop at the
    // first line that is neither an entry nor a comment.
    if (/^\s*#/.test(lines[i]) || !lines[i].trim()) continue;
    const m = lines[i].match(/^\s{6}-\s*'?([^'\n]+?)'?\s*$/);
    if (!m) break;
    out.push(m[1]);
  }
  assert.ok(out.length, 'the paths filter still lists at least one path');
  return out;
}

const globToRe = (glob) => new RegExp('^' + glob.replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*\*/g, '.*').replace(/\*/g, '[^/]*') + '$');
const covers = (paths, rel) => paths.some((p) => globToRe(p).test(rel));

test('a round that changes a secret-scanning guard triggers the gate that runs the scan', () => {
  const paths = pushPaths();
  const guards = fs.readdirSync(path.join(ROOT, 'tests'))
    .filter((f) => /^gitleaks-.*\.test\.cjs$/.test(f))
    .map((f) => 'tests/' + f);
  assert.ok(guards.length, 'the tree carries at least one tests/gitleaks-* guard: ' + JSON.stringify(guards));
  for (const guard of guards) {
    assert.ok(covers(paths, guard), guard + ' is inside the push paths filter, so changing it runs the scan: ' + JSON.stringify(paths));
  }
});

test('the filter keeps the security inputs it already names', () => {
  const paths = pushPaths();
  for (const named of ['.github/workflows/ci.yml', '.gitleaks.toml', 'scripts/ci-regressions.py',
    'package.json', 'package-lock.json', 'server/**', 'tests/security_*']) {
    assert.ok(paths.includes(named), 'the push filter still names ' + named + ': ' + JSON.stringify(paths));
  }
});

test('the shape that covers the guards is the guard prefix, not the whole of tests/', () => {
  const paths = pushPaths();
  assert.ok(!paths.includes('tests/**') && !paths.includes('tests/'),
    'the filter does not become a gate per merge by covering every test file: ' + JSON.stringify(paths));
});
"""
gpath = os.path.join(cwd, GUARD)
have = open(gpath, encoding='utf-8').read() if os.path.exists(gpath) else None
if have == GUARD_TEXT:
    print('prep: the guard is already in place')
else:
    open(gpath, 'w', encoding='utf-8', newline='\n').write(GUARD_TEXT)
    subprocess.run(['node', '--check', gpath], check=True)
    print('prep: the guard is in place')

NOTE_HEAD = '## Round 13383 (w2, tooling): a round that changes the secret-scanning guard triggers the scan\n'
NOTE = NOTE_HEAD + "\nA round that changes a secret-scanning guard must trigger the gate that runs the scan, and until now it could not.\n\n13361 changed the Gitleaks guard's fixtures - the round that stopped the scan reporting a false positive - and produced no\nCI run at all: not cancelled, not queued, zero runs for that sha. `ci.yml`'s push trigger is path-filtered to the gate's own\nmachinery and its security inputs, and it named `tests/security_*` and nothing under `tests/gitleaks-*`. The scan ran on\n13341 only because that round touched `.gitleaks.toml` itself. A guard that is invisible to the gate is a guard nobody\nproves, and the one night it mattered it was the guard that decides whether a secret is reported.\n\nThe filter gains `tests/gitleaks-*`. The guard is `tests/gitleaks-paths-trigger-the-scan.test.cjs`, three cases: every\n`tests/gitleaks-*` guard in the tree is inside the push paths filter; the filter keeps the security inputs it already names;\nand it does not widen to `tests/**` or `tests/`, because a filter that covers every test file is a gate per merge again -\nwhich is the thing the filter exists to avoid. Red on the base at the first case, green with the entry.\n\nOne detail worth keeping: the parser skips comment and blank lines inside the list, because YAML allows them and this filter\nnow carries one. A guard that stops reading at the first comment would go quiet the day someone documents the entry beside\nit - the same failure as a guard whose success is unreadable.\n\nThis round's own merge touches `ci.yml`, so it triggers the run it is about: the push filter names that file already.\n"
note = os.path.join(cwd, 'docs/lane-notes/w2.md')
have = open(note, encoding='utf-8').read()
if NOTE_HEAD in have:
    print('prep: w2.md already carries this section')
else:
    open(note, 'w', encoding='utf-8', newline='\n').write(have.rstrip('\n') + '\n\n' + NOTE)
    print('prep: appended the section to docs/lane-notes/w2.md')

index = os.path.join(cwd, 'docs/lane-notes.md')
n = len(re.findall(r'^## ', open(note, encoding='utf-8').read(), re.M))
body = open(index, encoding='utf-8').read()
row = re.search(r'^(\| \[w2\.md\]\(lane-notes/w2\.md\) \| )(\d+)( \|.*)$', body, re.M)
if not row:
    raise SystemExit('prep: docs/lane-notes.md has no w2 row to raise')
if int(row.group(2)) == n:
    print('prep: the w2 row already states %d sections' % n)
else:
    body = body[:row.start(2)] + str(n) + body[row.end(2):]
    open(index, 'w', encoding='utf-8', newline='\n').write(body)
    print('prep: the w2 row now states %d sections (was %s)' % (n, row.group(2)))

files = [WORKFLOW, GUARD, 'docs/lane-notes/w2.md', 'docs/lane-notes.md',
         'scripts/prep-13383.py', 'scripts/land-13383.sh', 'scripts/patch-13383.py']
subprocess.run(['python3', 'scripts/mkpatch.py', 'scripts/patch-13383.py', base] +
               [f for f in files if f != 'scripts/patch-13383.py'], cwd=cwd, check=True)
print('base ' + base)
print('files ' + ' '.join(files))
print('patch scripts/patch-13383.py')

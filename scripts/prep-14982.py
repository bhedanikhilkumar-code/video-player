#!/usr/bin/env python3
"""Round 14982 (w12): a busy tree is retried - the edit is in this file."""
import re
import subprocess
import sys
from pathlib import Path

root = Path(sys.argv[1] if len(sys.argv) > 1 else '.').resolve()

def git(*args):
    return subprocess.check_output(['git', *args], cwd=root, text=True).strip()

N = '14982'
F = root / 'tests/fixture-repo.cjs'
s = F.read_text(encoding='utf-8')
HELPER = '''// Round %s (w12): a repository someone else is using is not a guard's finding.
//
// Measured on 2026-12-27: four guards that build this fixture went red with `Error: Command failed: git reset -q --hard
// main` while a landing ran in the same tree, and passed at the same sha minutes later when nothing else had it. Git packs a
// repository in the background after a fetch or a commit, and the pack holds the tree for a moment. The reset below is the
// step that trips on it, so it is retried for as long as the refusal says the tree is busy - and a refusal that says anything
// else is raised on the first attempt, because that one is a real finding.
const BUSY = /index\\.lock|another git process|unable to create|Unable to create|pack|lock file/i;
function retryBusy(fn, attempts = 8, wait = 200) {
  let last;
  for (let i = 0; i < attempts; i++) {
    try { return fn(i); } catch (e) {
      last = e;
      if (!BUSY.test(String((e && e.message) || e))) throw e;
      if (i + 1 < attempts) execFileSync('sleep', [String(wait / 1000)]);
    }
  }
  throw last;
}

''' % N
if 'function retryBusy(' not in s:
    anchor = 'function fixtureRepo(options = {}) {'
    if anchor not in s:
        raise SystemExit('prep: the fixture has no fixtureRepo to anchor on')
    s = s.replace(anchor, HELPER + anchor, 1)
    print('prep: the fixture carries the retry')
OLD = "  git('reset', '-q', '--hard', 'main');"
NEW = "  retryBusy(() => git('reset', '-q', '--hard', 'main'));"
if OLD in s:
    s = s.replace(OLD, NEW, 1)
    print('prep: the reset is the retried one')
if 'module.exports = { fixtureRepo, FIXTURE_PREFIX' in s and 'retryBusy, FIXTURE_PREFIX' not in s:
    s = s.replace('module.exports = { fixtureRepo, FIXTURE_PREFIX', 'module.exports = { fixtureRepo, retryBusy, FIXTURE_PREFIX', 1)
    print('prep: the retry is exported')
F.write_text(s, encoding='utf-8')
if 'function retryBusy(' not in F.read_text(encoding='utf-8'):
    raise SystemExit('prep: the retry did not land in the fixture')

G = root / ('tests/round%s-a-busy-tree-is-retried.test.cjs' % N)
if not G.exists():
    G.write_text(Path('/downloads/claim-retry/guard.tmpl.cjs').read_text(encoding='utf-8').replace('14982', N), encoding='utf-8')
    print('prep: the guard is written')

NOTE = root / 'docs/guard-health.md'
text = NOTE.read_text(encoding='utf-8')
OLD2 = "So the rule is narrower and it costs one line to follow: a red whose line is `git reset -q --hard main` is a red about the\ntree being busy"
if OLD2 in text and 'round %s put the retry' % N not in text:
    text = text.replace(OLD2, ("Round %s put the retry where the trip happens: tests/fixture-repo.cjs now retries its own reset while\n"
                               "the refusal says the tree is busy, and raises any other refusal at once. The 32 guards that build that\n"
                               "fixture no longer report a background pack as a finding.\n\n" % N) + OLD2, 1)
    NOTE.write_text(text, encoding='utf-8')
    print('prep: the register names the retry')

base = git('rev-parse', 'HEAD')
patch = 'scripts/patch-%s.py' % N
files = ['tests/fixture-repo.cjs', 'tests/' + G.name, 'docs/guard-health.md', 'scripts/prep-%s.py' % N, patch]
result = subprocess.run(['python3', 'scripts/mkpatch.py', patch, base, *files], cwd=root, capture_output=True, text=True)
if result.returncode:
    raise SystemExit('prep: mkpatch failed: ' + (result.stdout + result.stderr)[-600:])
manifest = (root / patch).read_text(encoding='utf-8')

def carried(name, text):
    if ("io.open('%s'" % name) in text:
        return True
    return any(line.startswith('HUNK') and ('"%s ' % name) in line for line in text.splitlines())

missing = [n for n in files if n != patch and not carried(n, manifest)]
if missing:
    raise SystemExit('prep: the patch names but does not carry: %s' % ', '.join(missing))
print('base ' + base)
print('files ' + ' '.join(files))
print('patch ' + patch)

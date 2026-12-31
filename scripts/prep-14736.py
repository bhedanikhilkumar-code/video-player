#!/usr/bin/env python3
"""Round 14736 (w22) prep: a lock delete recorded as an all-f value reads as gone."""
import os, re, subprocess, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
os.chdir(ROOT)
N = os.environ.get('VP_NUM') or '14736'
PATCH = 'scripts/patch-' + N + '.py'
GUARD = 'tests/round12837-lane13-a-killed-landing-gives-its-lock-back.browser.cjs'
NOTE = 'docs/lane-notes/w22.md'
PREP = 'scripts/prep-' + N + '.py'
LAND = 'scripts/land-' + N + '.sh'

NOTE_TEXT = """
## A lock delete recorded as an all-f value reads as gone

Round %s (w22). The killed-landing guard failed twice in a row under a night of five and six lanes landing at once, on a store
that read {"locks/land":"ffffffffffffffffffffffffffffffffffffffff"} - the stub's record of a delete, which is not the same thing as
the key being absent. The guard's check only knew the absent shape, so a delete it had actually performed read as a lock still
held, and the same test passed on an immediate re-run.

lockGone now answers the question the check was really asking: no locks/land key at all, or one whose value is all f's, is gone;
anything else is held. The guard pins both shapes directly as well as through the three signals, so the reading is tested even when
the stub writes its delete as a marker.
""" % N


def sh(*a):
    return subprocess.run(list(a), capture_output=True, text=True)


def write(path, text):
    with open(path, 'w', encoding='utf-8', newline='\n') as fh:
        fh.write(text)


BASE = os.environ.get('VP_BASE') or sh('git', 'rev-parse', 'origin/main').stdout.strip()
sh('git', 'reset', '--hard', BASE)
if sh('git', 'rev-parse', 'HEAD').returncode != 0:
    print('prep: could not reset to ' + BASE, file=sys.stderr)
    sys.exit(1)
if os.path.exists(PATCH):
    os.remove(PATCH)

live = open(GUARD, encoding='utf-8').read()

anchor = "async function killedWith(sig) {"
helper = '''// Round %s (w22), from main: a lock delete can reach the store as an all-f value rather than as an absent key - the stub
// records the delete either way - and a check that only knows the absent shape reads a lock it released as still held. A night of
// five and six lanes landing at once produced exactly that, twice, and the same guard passed on an immediate re-run.
function lockGone(store) {
  const keys = Object.keys(store || {}).filter((k) => /locks\\/land$/.test(k));
  if (!keys.length) return true;
  return keys.every((k) => /^f{40}$/.test(String(store[k] || '')));
}

async function killedWith(sig) {''' % N
if live.count(anchor) != 1:
    print('prep: the killedWith anchor is not there exactly once', file=sys.stderr)
    sys.exit(1)
live = live.replace(anchor, helper, 1)

old_check = """  const after = JSON.parse(fs.readFileSync(r.store, 'utf8'));
  assert.ok(!Object.keys(after).some((k) => /locks\\/land$/.test(k)),
    'the lock is gone after ' + sig + ', not just released in a line of log: ' + JSON.stringify(after));"""
new_check = """  // Round %s (w22): read the store until the delete has landed, because the stub writes it when the child's socket closes and a
  // busy box can be a moment behind. An all-f value is a delete, the same as an absent key.
  let after = {};
  const gone_by = Date.now() + 2000;
  do {
    after = JSON.parse(fs.readFileSync(r.store, 'utf8'));
    if (lockGone(after)) break;
    await new Promise((res) => setTimeout(res, 50));
  } while (Date.now() < gone_by);
  assert.ok(lockGone(after),
    'the lock is gone after ' + sig + ', not just released in a line of log: ' + JSON.stringify(after));""" % N
if live.count(old_check) != 1:
    print('prep: the lock check is not there exactly once', file=sys.stderr)
    sys.exit(1)
live = live.replace(old_check, new_check, 1)

harness = "require('./round538-harness.cjs')(async () => {"
pin = '''// Round %s (w22): the reading itself, both shapes, before the three signals that depend on it.
assert.equal(lockGone({ 'locks/land': 'f'.repeat(40) }), true, 'a delete recorded as an all-f value is gone');
assert.equal(lockGone({}), true, 'and an absent key is gone');
assert.equal(lockGone({ 'locks/land': 'a'.repeat(40) }), false, 'a real sha is held');

require('./round538-harness.cjs')(async () => {''' % N
if live.count(harness) != 1:
    print('prep: the harness anchor is not there exactly once', file=sys.stderr)
    sys.exit(1)
live = live.replace(harness, pin, 1)
write(GUARD, live)
print('prep: the guard reads a delete either way')

note = open(NOTE, encoding='utf-8').read()
write(NOTE, note.rstrip('\n') + '\n' + NOTE_TEXT)

index = open('docs/lane-notes.md', encoding='utf-8').read()
row = re.search(r'\[w22\.md\]\(lane-notes/w22\.md\) \| (\d+) \|', index)
if not row:
    print('prep: no w22 row in docs/lane-notes.md - read it', file=sys.stderr)
    sys.exit(1)
index = index[:row.start(1)] + str(int(row.group(1)) + 1) + index[row.end(1):]
write('docs/lane-notes.md', index)

base = sh('git', 'rev-parse', 'HEAD').stdout.strip()
files = [GUARD, NOTE, 'docs/lane-notes.md', PREP, LAND]
r = sh('python3', 'scripts/mkpatch.py', PATCH, base, *files)
sys.stdout.write(r.stdout)
if r.returncode != 0:
    sys.stderr.write(r.stderr)
    sys.exit(1)
print('base ' + base)
print('files ' + ' '.join(files + [PATCH]))

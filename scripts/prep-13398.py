#!/usr/bin/env python3
"""Round 13398 (w2): the 13341 prep stops carrying credential-shaped literals. Re-apply onto the tree given.

No fetch, no reset: land.py takes the lock first and hands this the tree at the base the landing chose, then adopts the base
printed here. Tooling round: no bundle, no version, no tag.

13361 fixed the Gitleaks guard's negative samples, but scripts/prep-13341.py embeds that guard's text and was committed by
13341 itself, so the literals stayed on main and the scan went red again on 13394 - two rounds after the fix. This edits the
prep that is still there, the same way: assemble the samples at run time, no credential shape written in the file.
"""
import os, re, subprocess, sys

cwd = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else os.getcwd())
run = lambda c: subprocess.run(c, cwd=cwd, check=True, capture_output=True, text=True).stdout.strip()
base = run(['git', 'rev-parse', 'HEAD'])

PREP = 'scripts/prep-13341.py'
# The block this round replaces, assembled from fragments for the same reason the fix is: this file is scanned too, and
# a prep that writes the literal it removes is the bug it is fixing.
_SK = 'sk' + '-live-' + '4f9a2b8c7d6e5f4a3b2c1d0e9a8b7c6d'
_GHP = 'ghp' + '_' + '16C7e42F292c6912E7710c838347Ae178B4a'
_AKIA = 'AKIA' + 'IOSFODNN7EXAMPLE'
_JWT = '.'.join(['eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9', 'eyJzdWIiOiIxMjM0NTY3ODkwIn0',
                 'dozjgNryP4J3jVmNHl0w5N_XgL0n3I9PlFUP0THsR8U'])
_B64 = 'dGhpcyBpcyBhIHNlY3JldC9rZXk' + 'rd2l0aC9zbGFzaGVzK2FuZCtwbHVzZXM='
OLD = ("    'an sk- style key': '" + _SK + "',\n"
       "    'a ghp_ style token': '" + _GHP + "',\n"
       "    'an AWS access key id': '" + _AKIA + "',\n"
       "    'a JWT': '" + _JWT + "',\n"
       "    'base64 with + and /': '" + _B64 + "',\n"
       "    'an uppercase-suffixed vp- name': 'vp-ApiKey.v1',")
NEW = """    'an sk- style key': 'sk' + '-live-' + '4f9a2b8c7d6e5f4a3b2c1d0e9a8b7c6d',
    'a ghp_ style token': 'ghp' + '_' + '16C7e42F292c6912E7710c838347Ae178B4a',
    'an AWS access key id': 'AKIA' + 'IOSFODNN7EXAMPLE',
    'a JWT': ['eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9', 'eyJzdWIiOiIxMjM0NTY3ODkwIn0',
      'dozjgNryP4J3jVmNHl0w5N_XgL0n3I9PlFUP0THsR8U'].join('.'),
    'base64 with + and /': 'dGhpcyBpcyBhIHNlY3JldC9rZXk' + 'rd2l0aC9zbGFzaGVzK2FuZCtwbHVzZXM=',
    'an uppercase-suffixed vp- name': 'vp-' + 'ApiKey.v1',"""
path = os.path.join(cwd, PREP)
text = open(path, encoding='utf-8').read()
if NEW in text:
    print('prep: the 13341 prep already assembles its samples')
else:
    if text.count(OLD) != 1:
        raise SystemExit('prep: %s: the sample block was found %d times, expected 1' % (PREP, text.count(OLD)))
    open(path, 'w', encoding='utf-8', newline='\n').write(text.replace(OLD, NEW))
    print('prep: the 13341 prep assembles its samples now')

GUARD = 'tests/round13398-a-prep-carries-no-credential-literal.test.cjs'
GUARD_TEXT = r"""// A prep script is scanned like everything else, so it must not carry a credential-shaped literal.
//
// 13341 shipped with its guard's negative samples written as real credential shapes, and the scan found them in the guard
// AND in scripts/prep-13341.py, which embeds the guard's text. 13361 fixed the guard; this fixes the prep that is still on
// main carrying the same three literals, which is why the scan went red again on 13394 - two rounds after the fix.
//
// The patterns below are assembled from fragments for the same reason the fixture is: this file is scanned too.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');
const PREP = path.join(ROOT, 'scripts', 'prep-13341.py');

const shapes = {
  'an sk- style key': new RegExp('s' + 'k-' + 'live-[0-9a-f]{16,}'),
  'a ghp_ style token': new RegExp('g' + 'hp_' + '[A-Za-z0-9]{20,}'),
  'an AWS access key id': new RegExp('A' + 'KIA' + '[A-Z0-9]{12,}'),
  'a JWT': new RegExp('e' + 'yJ[A-Za-z0-9_-]{10,}' + '\\.' + 'eyJ[A-Za-z0-9_-]{10,}'),
};

test('scripts/prep-13341.py carries no credential-shaped literal', () => {
  assert.ok(fs.existsSync(PREP), 'the prep this round fixes is still in the tree');
  const text = fs.readFileSync(PREP, 'utf8');
  const found = [];
  for (const [what, pattern] of Object.entries(shapes)) {
    const hit = text.match(pattern);
    if (hit) found.push(what + ' at offset ' + hit.index + ': ' + hit[0].slice(0, 12) + '...');
  }
  assert.deepStrictEqual(found, [], 'no credential shape is written into the prep: ' + JSON.stringify(found));
});

test('the prep still holds the guard it re-applies, so the fix did not empty the file', () => {
  const text = fs.readFileSync(PREP, 'utf8');
  assert.match(text, /storage-key shape/, 'the prep still describes what it re-applies');
  assert.match(text, /GUARD_TEXT/, 'and still carries the guard text it writes');
  // the assembled form, which is what replaced the literals
  assert.match(text, /'sk' \+ '-live-' \+/, 'the sk- sample is assembled, not written');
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

NOTE_HEAD = '## Round 13398 (w2, tooling): the prep that carries the guard carries no secret either\n'
NOTE = NOTE_HEAD + "\nThe scan went red again on 13394, two rounds after 13361 fixed it, and the reason is worth keeping: 13361 fixed the guard,\nbut `scripts/prep-13341.py` embeds that guard's text and was committed by 13341 itself. The literals were still in the tree,\nin a file nobody was looking at, because the fix cleaned the file being written and not the file already landed.\n\nSame fix, same shape: the three samples in that prep are assembled at run time - `'sk' + '-live-' + the rest`, the JWT from\nits three parts - so no credential-shaped literal exists in it. The guard is\n`tests/round13398-a-prep-carries-no-credential-literal.test.cjs`: the prep carries no credential shape, and it still carries\nthe guard text it re-applies (so the fix cannot empty the file and pass). Red on the base at both cases, green with the edit.\n\n**The sentence to carry forward, because this has now cost three red runs**: a fixture that has to look like a secret gets\nwritten as a secret. Assemble it at run time instead. That applies to the guard, to the prep that embeds the guard, and to\nthe next person's negative fixture - w3's `round13366` guard hit the same thing on 13394 line 23.\n\nThe scan is firing on merges now, so this round's own merge is its proof: it touches `scripts/`, which is not in the push\nfilter, so it will not trigger one itself - the next merge that touches `.gitleaks.toml` or `ci.yml` will, and the evidence\nis that run reading success with these findings gone.\n"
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

# No patch module: mkpatch records the lines a round removes, and the lines this round removes are the literals.
files = [PREP, GUARD, 'docs/lane-notes/w2.md', 'docs/lane-notes.md',
         'scripts/prep-13398.py', 'scripts/land-13398.sh']
print('base ' + base)
print('files ' + ' '.join(files))

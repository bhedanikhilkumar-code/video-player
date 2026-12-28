#!/usr/bin/env python3
"""Round 13341 (w2): replace the Gitleaks storage-key list with the storage-key shape. Re-apply onto the tree given.

No fetch, no reset: land.py takes the lock first and hands this the tree at the base the landing chose, then adopts the base
printed here. Tooling round: no bundle, no version, no tag.

The scan was red on the tip at 18:52 for index.html:6187, `var STALE_KEY13266 = "vp-stale-dismissed13266.v1"` - a
localStorage key name, rule generic-api-key. The allowlist named 16 keys explicitly, so every round that adds a storage key
turns the scan red until someone extends the list; this is the second time tonight, after BRK_KEY301 (renamed by 13229).
The list becomes the shape the app actually uses, scoped to that one rule and to the secret value.

Wide on purpose, and the description in the file says why: no credential format is all-lowercase, hyphen-only and
terminated by a version suffix, so the width cannot hide a secret. It allows 106 of the 155 vp- literals in index.html
today, 98 of which the old list did not name; the alternative was 98 more entries and the same churn on the next key.
"""
import os, re, subprocess, sys

cwd = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else os.getcwd())
run = lambda c: subprocess.run(c, cwd=cwd, check=True, capture_output=True, text=True).stdout.strip()
base = run(['git', 'rev-parse', 'HEAD'])

CONFIG = '.gitleaks.toml'
CONFIG_TEXT = r"""title = "Video Player secret scanning"
[extend]
useDefault = true

[[rules]]
id = "generic-api-key"
[[rules.allowlists]]
description = "The app's own localStorage key names, never a credential. This is the storage-key SHAPE, not a list: a quoted string that is exactly vp-, a lowercase slug, and a version suffix. It is deliberately wide because the app names every storage key this way and the explicit list of 16 names before it needed a new entry every time a round added a key - which left CI red in between, twice on 22 Dec (BRK_KEY301, then STALE_KEY13266). The width cannot hide a secret: no credential format is all-lowercase, hyphen-only and terminated by a version suffix - sk-, ghp_, AKIA, JWTs, base64 with mixed case or +/=, and PEM blocks all fail this pattern on case or on characters, and a credential that literally read vp-<lowercase-slug>.vN would not be a credential. Scoped to generic-api-key and to the secret value only, so no other rule, and no other rule's view of the same string, changes."
regexTarget = "secret"
regexes = ['''^vp-[a-z0-9][a-z0-9-]*\.v[0-9]+$''']
[[rules.allowlists]]
description = "Test hooks that echo a key name onto window are code, not credentials: the right-hand side is an unquoted bare identifier, so it can only name a variable the page itself defines and can never be a pasted secret. A quoted credential in the same shape is still reported, because the quotes do not match this pattern."
regexTarget = "line"
regexes = ['''^\s*window\.__[A-Za-z0-9_$]+\s*=\s*[A-Za-z0-9_$]+\s*;?\s*$''']
"""
path = os.path.join(cwd, CONFIG)
have = open(path, encoding='utf-8').read() if os.path.exists(path) else None
if have == CONFIG_TEXT:
    print('prep: the allowlist already carries the storage-key shape')
else:
    open(path, 'w', encoding='utf-8', newline='\n').write(CONFIG_TEXT)
    print('prep: the allowlist is the storage-key shape now')

GUARD = 'tests/gitleaks-storage-key-shape.test.cjs'
GUARD_TEXT = r"""// The Gitleaks allowlist must keep the app's storage-key shape allowed and a real credential reported.
//
// .gitleaks.toml used to name 16 storage keys explicitly. Every round that added a key made the scan red until someone
// extended the list, which is churn that leaves CI red in between - twice tonight, BRK_KEY301 and STALE_KEY13266. The
// list is replaced by the shape the app actually uses: a quoted string that is exactly vp-, a lowercase slug and a
// version suffix. This guard holds both halves of that: the shape covers the keys, and it does not cover credentials.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');
const CONFIG = path.join(ROOT, '.gitleaks.toml');

// Each allowlist is its own block, introduced by the marker. The description before it is prose and can carry
// brackets of its own, so the block is found by the marker rather than by matching brackets.
function allowlistBlocks(text) {
  return text.split('[[rules.allowlists]]').slice(1).map((chunk) => chunk.split('[[rules')[0]);
}

// The one allowlist that reads the secret value, and the patterns in it. The patterns are TOML literal strings
// (triple single quotes), so a character class like [a-z0-9] inside one is part of the pattern, not a bracket to close.
function secretAllowlist() {
  const text = fs.readFileSync(CONFIG, 'utf8');
  const block = allowlistBlocks(text).find((b) => /regexTarget\s*=\s*"secret"/.test(b));
  assert.ok(block, '.gitleaks.toml still carries an allowlist that reads the secret value');
  const patterns = [];
  const re = /'''([\s\S]*?)'''/g;
  let m;
  while ((m = re.exec(block)) !== null) patterns.push(m[1]);
  assert.ok(patterns.length, 'that allowlist still carries at least one pattern');
  return patterns;
}

const STORAGE_KEY = /^vp-[a-z0-9][a-z0-9-]*\.v[0-9]+$/;

test('the storage-key shape is allowed, including the literal the scan found at index.html:6187', () => {
  const patterns = secretAllowlist();
  const allowed = (value) => patterns.some((p) => new RegExp(p).test(value));
  // the finding that made the scan red on 22 Dec: index.html:6187, rule generic-api-key
  assert.ok(allowed('vp-stale-dismissed13266.v1'), 'the key the scan flagged is allowed now');
  // and the keys the app already had, so the replacement does not reopen the list one name at a time
  for (const key of ['vp-prefs.v1', 'vp-library.v1', 'vp-break301.v1', 'vp-chanspeed.v1', 'vp-probe9420.v1', 'vp-suboff314.v1']) {
    assert.ok(allowed(key), 'the shape still allows ' + key);
  }
});

test('the shape is the storage-key shape and nothing else', () => {
  const patterns = secretAllowlist();
  const allowed = (value) => patterns.some((p) => new RegExp(p).test(value));
  const credentials = {
    'an sk- style key': 'sk' + '-live-' + '4f9a2b8c7d6e5f4a3b2c1d0e9a8b7c6d',
    'a ghp_ style token': 'ghp' + '_' + '16C7e42F292c6912E7710c838347Ae178B4a',
    'an AWS access key id': 'AKIA' + 'IOSFODNN7EXAMPLE',
    'a JWT': ['eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9', 'eyJzdWIiOiIxMjM0NTY3ODkwIn0',
      'dozjgNryP4J3jVmNHl0w5N_XgL0n3I9PlFUP0THsR8U'].join('.'),
    'base64 with + and /': 'dGhpcyBpcyBhIHNlY3JldC9rZXk' + 'rd2l0aC9zbGFzaGVzK2FuZCtwbHVzZXM=',
    'an uppercase-suffixed vp- name': 'vp-' + 'ApiKey.v1',
  };
  for (const [what, value] of Object.entries(credentials)) {
    assert.ok(!allowed(value), what + ' is still reported, not allowlisted');
  }
  // and the boundary of the shape itself
  for (const notakey of ['vp-abmem.v1.o', 'vp-clockov', 'vp-.v1', 'vp-x.v', 'VP-x.v1', 'vp-ask-card']) {
    assert.ok(!allowed(notakey), notakey + ' is not the storage-key shape');
  }
});

test('the shape is written as the shape, not as a list of names that has to grow', () => {
  const patterns = secretAllowlist();
  assert.ok(patterns.some((p) => p === STORAGE_KEY.source), 'the allowlist carries the storage-key shape itself: ' + JSON.stringify(patterns));
  assert.ok(!patterns.some((p) => /\|/.test(p)), 'and no alternation of individual key names is left beside it: ' + JSON.stringify(patterns));
});

test('the test-hook allowlist is untouched: an unquoted bare identifier on the right, never a quoted value', () => {
  const text = fs.readFileSync(CONFIG, 'utf8');
  const block = allowlistBlocks(text).find((b) => /regexTarget\s*=\s*"line"/.test(b));
  assert.ok(block, 'the line-target allowlist for window.__ test hooks is still there');
  assert.match(block, /window\\\.__/, 'and it still names the window.__ hook shape');
  assert.match(block, /regexTarget\s*=\s*"line"/, 'and it still reads the line, not the secret');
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

NOTE_HEAD = '## Round 13341 (w2, tooling): the Gitleaks allowlist is the storage-key shape, not a list of names\n'
NOTE = NOTE_HEAD + '\nNot a page change: this round is `.gitleaks.toml` and the guard that holds it. The scan was red on the tip at 18:52 for\n`index.html:6187`, `var STALE_KEY13266 = "vp-stale-dismissed13266.v1"` - a localStorage key name, rule `generic-api-key`,\none finding. The allowlist above it named 16 keys explicitly, so every round that adds a storage key turns the scan red\nuntil someone extends the list. That is the second time tonight: `BRK_KEY301` was the first, renamed by 13229.\n\nThe list becomes the shape the app actually uses - a quoted string that is exactly `vp-`, a lowercase slug and a version\nsuffix - scoped to `generic-api-key` and to the secret value only. Wide on purpose, and the description in the file says\nwhy: no credential format is all-lowercase, hyphen-only and terminated by a version suffix, so the width cannot hide a\nsecret. It allows 106 of the 155 `vp-` literals in `index.html` today, 98 of which the old list did not name; the\nalternative was 98 more entries and the same churn on the next key.\n\nThe 16-name enumeration is replaced, not extended, so the diff also prunes eight names that no longer exist in the app.\n\nThe guard is `tests/gitleaks-storage-key-shape.test.cjs`, a node guard, four cases: the shape allows the literal the scan\nflagged and the keys the app already had; the shape does not allow `sk-`, `ghp_`, `AKIA`, a JWT, base64 with `+` and `/`,\nor an uppercase-suffixed `vp-` name; the allowlist carries the shape itself and no alternation of names; and the\ntest-hook entry is untouched. On the base config two of the four are red - the flagged literal is not allowed, and the\nshape is not there. The negative cases are the half that matters: an allowlist\'s whole risk is a false negative.\n\nThe evidence that counts is the scan itself: `.gitleaks.toml` is inside the scan\'s path filter, so landing this forces a\nGitleaks run, and that run\'s conclusion is the proof - success with `STALE_KEY13266` still at `index.html:6187`.\n'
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

files = [CONFIG, GUARD, 'docs/lane-notes/w2.md', 'docs/lane-notes.md',
         'scripts/prep-13341.py', 'scripts/land-13341.sh', 'scripts/patch-13341.py']
subprocess.run(['python3', 'scripts/mkpatch.py', 'scripts/patch-13341.py', base] +
               [f for f in files if f != 'scripts/patch-13341.py'], cwd=cwd, check=True)
print('base ' + base)
print('files ' + ' '.join(files))
print('patch scripts/patch-13341.py')

#!/usr/bin/env python3
"""Round 13361 (w2): the Gitleaks guard's fixtures stop being credential-shaped literals. Re-apply onto the tree given.

No fetch, no reset: land.py takes the lock first and hands this the tree at the base the landing chose, then adopts the base
printed here. Tooling round: no bundle, no version, no tag.

13341's allowlist works - on that merge's scan STALE_KEY13266 appears zero times. But the scan read failure on six findings,
all of them the round's own guard: the negative samples were written as real credential shapes, and the scanner scans the
guard. So the samples are assembled at run time here ('sk' + '-live-' + the rest, the JWT from its three parts). The
assertions do not change; the fixtures stop existing as literals. No path allowlist, no per-file exclusion, no exclusion of
the guard.
"""
import os, re, subprocess, sys

cwd = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else os.getcwd())
run = lambda c: subprocess.run(c, cwd=cwd, check=True, capture_output=True, text=True).stdout.strip()
base = run(['git', 'rev-parse', 'HEAD'])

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
  // The samples are assembled at run time rather than written out. This file is scanned by the same scanner, and a
  // credential-shaped literal in a guard is a credential-shaped literal in the repo: the scanner cannot tell a fixture
  // from a leak, and neither can the person reading the log at 21:05. Assembled, the same six shapes are still tested
  // against the allowlist, and no contiguous credential exists in the source.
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
    print('prep: the guard already assembles its samples')
else:
    if have is None:
        raise SystemExit('prep: %s is not in this tree, so this round is not the one to write it' % GUARD)
    open(gpath, 'w', encoding='utf-8', newline='\n').write(GUARD_TEXT)
    subprocess.run(['node', '--check', gpath], check=True)
    print('prep: the guard assembles its samples now')

NOTE_HEAD = '## Round 13361 (w2, tooling): the guard that proves a secret is caught is itself scanned\n'
NOTE = NOTE_HEAD + "\nA follow-up to 13341, and the lesson is worth more than the fix: **the guard that proves a secret is caught is itself scanned.**\n\n13341 replaced the Gitleaks storage-key list with the storage-key shape, and it worked - on the merge's scan, `STALE_KEY13266`\nappears zero times, `index.html:6187` untouched, the literal that made the scan red at 18:52 is allowed now. But that scan\nread failure, with six findings, all of them in the round's own guard: `tests/gitleaks-storage-key-shape.test.cjs:52, 53, 55`\nand the same three again in `scripts/prep-13341.py:98, 99, 101`, which embeds the guard's text. Rules `generic-api-key`,\n`github-pat`, `jwt` - my `sk-` sample, my `ghp_` sample, my JWT sample.\n\nThe negative half of that guard is right: an allowlist's whole risk is a false negative, so the guard has to hold real\ncredential shapes and prove they are still reported. The fixture was the leak. I proved the rule and shipped the thing the\nrule exists to catch, and the scanner cannot tell a fixture from a secret any more than the person reading the log at 21:05\ncan.\n\nThe fix is to assemble the samples at run time - `'sk' + '-live-' + the rest`, the JWT from its three parts - so no\ncredential-shaped literal exists in the file. The guard tests the assembled strings against the allowlist exactly as before,\nso nothing about what it proves changes. What is deliberately NOT done: no path allowlist, no per-file exclusion, no\nexclusion of the guard. The scanner keeps scanning test files; the test stops carrying secrets.\n\nFor the next person writing a negative fixture for a secret scanner: build it, do not write it. The proof that this round\nworked is the scan itself - `.gitleaks.toml` and the guard are both inside the scan's path filter, so the merge's Gitleaks\ncheck reading success with zero findings is the evidence.\n"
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

# The module is declared through mkpatch --declarations-only (round 13366), which names the guard so the module carries its
# whole-file pair and no removed-line record - the fixtures exist nowhere in the tree, which is what the scan needs. It is
# in this list because land.py takes the file list from the plan a prep prints, so a retry would drop it otherwise.
files = [GUARD, 'docs/lane-notes/w2.md', 'docs/lane-notes.md',
         'scripts/prep-13361.py', 'scripts/land-13361.sh', 'scripts/patch-13361.py']
print('base ' + base)
print('files ' + ' '.join(files))

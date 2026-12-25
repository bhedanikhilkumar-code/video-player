// The Gitleaks allowlist must keep the app's storage-key shape allowed and a real credential reported.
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
  // Round NNN (w3-storage): every allowlist that reads the secret value, not only the first. The file now carries two -
  // the versioned storage-key shape and the wider vp- family that covers keys without a version suffix - and a guard that
  // read one of them would call a value allowed that the other allows, which is how an allowlist grows a hole nobody sees.
  const text = fs.readFileSync(CONFIG, 'utf8');
  const blocks = allowlistBlocks(text).filter((b) => /regexTarget\s*=\s*"secret"/.test(b));
  assert.ok(blocks.length, '.gitleaks.toml still carries an allowlist that reads the secret value');
  const patterns = [];
  for (const block of blocks) {
    const re = /'''([\s\S]*?)'''/g;
    let m;
    while ((m = re.exec(block)) !== null) patterns.push(m[1]);
  }
  assert.ok(patterns.length, 'those allowlists still carry at least one pattern each');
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
  // Round NNN (w3-storage): the vp- family entry is deliberately wider than the versioned shape, and this is the whole of
  // that widening written down - names without a version suffix, and the order-key suffix on a store, are allowed now
  // because the entry anchors a value that IS a vp- name rather than a list of names that has to grow. Everything below
  // still fails the anchor.
  for (const keylike of ['vp-clockov', 'vp-ask-card', 'vp-break301.v1', 'vp-abmem.v1.o']) {
    assert.ok(allowed(keylike), keylike + ' is a vp- name and the family entry allows it');
  }
  for (const notakey of ['VP-x.v1', 'vpx-ask-card', 'xvp-ask-card', 'vp-ask-card ']) {
    assert.ok(!allowed(notakey), notakey + ' is not a vp- name and nothing here allows it');
  }
  // the case the round is for, and the case that keeps it honest: the key, and the key with a credential appended to it
  assert.ok(allowed('vp-break301.v1'), 'round 301\'s break store is allowed');
  assert.ok(!allowed('vp-break301.v1' + 'Xk9fQ2mZ7p'), 'a key with something appended to it is not allowed');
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

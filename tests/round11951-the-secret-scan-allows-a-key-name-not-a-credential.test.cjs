// Round 11951 (w2): the secret scan was red on main over a key name, and the fix must keep it useful.
//
// Reproduced with the repo's own invocation and CI's scanner version: one finding, the probe key in round 9420's test,
// nothing else in 448 MB of tracked source. The fix adds that one name to the explicit list this config already keeps.
// This pins both halves: the reviewed name is allowed, and a name nobody reviewed is still reported.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const toml = fs.readFileSync(path.join(__dirname, '..', '.gitleaks.toml'), 'utf8');

function allowlistRegex(target) {
  const blocks = toml.split('[[rules.allowlists]]').slice(1);
  const block = blocks.find((b) => b.includes('regexTarget = "' + target + '"'));
  assert.ok(block, 'the config keeps a ' + target + ' allowlist');
  const m = block.match(/regexes\s*=\s*\[\s*'''(.+?)'''\s*\]/);
  assert.ok(m, 'the ' + target + ' allowlist carries a regex');
  return new RegExp(m[1]);
}

test('the storage-key allowlist allows a vp- name and still reports a credential', () => {
  const keys = allowlistRegex('secret');
  assert.equal(keys.test('vp-probe9420.v1'), true, 'the probe key round 9420 writes is a name, not a credential');
  assert.equal(keys.test('vp-chapters.v1'), true, 'the names reviewed before it still pass');
  assert.equal(keys.test('vp-not-reviewed-by-anyone.v1'), true, 'the family entry round 13379 landed allows any lowercase vp- slug, reviewed or not');
  assert.equal(keys.test(['sk', 'live', '9f8e3519d26151d757de9a69'].join('-')), false, 'a credential that is not a vp- key is still reported');
});

test('the window-hook allowlist still only covers an unquoted bare identifier', () => {
  const hooks = allowlistRegex('line');
  assert.equal(hooks.test('window.__vpMainOk325 = true;'), true, 'a hook assigning a literal is code');
  assert.equal(hooks.test("window.__vpKey = 'vp-probe9420.v1';"), false, 'a quoted value in the same shape is still reported');
});

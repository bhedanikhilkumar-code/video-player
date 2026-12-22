// A negative fixture that has to look like a secret is assembled at run time, never written as one.
//
// Round 13366 needed a string the secret scan reads as a credential, and wrote it into its guard as a literal, so the scan
// reported the guard itself - generic-api-key on the fixture at line 23 - and the round that existed to keep the scan green
// was the one keeping it red. The fix is one line, and this guard is what turns it into a rule: the file carries no
// contiguous credential, and the value it assembles is the value the round was written against.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');
const SUBJECT = path.join(ROOT, 'tests', 'round13366-mkpatch-declares-a-file-as-only-its-pair.test.cjs');

// Every fragment here is assembled, so this guard is not the next instance of the thing it checks for.
const CREDENTIAL = new RegExp(['sk', 'live', '[0-9a-f-]{16,}'].join('-'));
const WANTED = ['sk', 'live', '4f9a2b8c7d6e', '5f4a3b2c1d0e', '9a8b7c6d'].join('-');

function secretLine(src) {
  const line = src.split('\n').find((l) => l.startsWith('const SECRET = '));
  assert.ok(line, 'the guard still declares SECRET');
  return line;
}

test('the guard that needs a credential-shaped fixture assembles it at run time', () => {
  const src = fs.readFileSync(SUBJECT, 'utf8');
  assert.equal(CREDENTIAL.test(src), false, 'the file carries no contiguous credential');
  assert.equal(secretLine(src).indexOf('sk' + '-') < 0, true, 'and the value is not spelled out behind a keyword either');
});

test('and it still assembles the credential the round was written against', () => {
  const src = fs.readFileSync(SUBJECT, 'utf8');
  const expr = secretLine(src).replace(/^const SECRET = /, 'return ').replace(/;\s*$/, '');
  // eslint-disable-next-line no-new-func
  const value = new Function(expr)();
  assert.equal(value, WANTED, 'the assembled value is the same credential, so the round still tests what it tested');
  assert.equal(CREDENTIAL.test(value), true, 'and the value itself is still credential-shaped');
});

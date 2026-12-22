// A fixture that has to look like a secret is assembled at run time, and no file under tests/ writes one as a literal.
//
// Round 13366's guard fed mkpatch a credential-shaped string as a literal, so the scan reported the guard itself. Round
// 11951's guard does the same thing with a negative sample for the allowlist regex. Two instances, one class: the scan
// reads text, so any file that spells a credential out is a finding waiting for the next scan that actually runs.
//
// The shapes below are anchored to a quoted value that STARTS with the credential prefix, and the anchor is the whole
// point. An unanchored grep for the sk- prefix matches the words "ask-..." and "task-..." in this repository's own file
// names, and a sweep that reports those as debt costs somebody a round. Four non-findings, checked on 2026-12-23, are
// written down here so the next person running a broad grep finds the explanation instead of raising them again:
//   tests/round12745-the-typed-chapter-list-does-not-ask-for-lines-it-read.browser.cjs:1   "ask-for-lines-it-read"
//   tests/round12831-a-moments-list-past-the-end-does-not-ask-for-the-lines-again.browser.cjs:1   "ask-for-the-lines"
//   tests/round13314-a-retained-task-without-a-timestamp-still-refuses-cleanly.test.cjs:6   "task-without-a-timestamp"
//   tests/round8851-percent-chips-ask-where-not-how-long.browser.cjs:11   "ask-where-not-how-long"
// Each one is the word "ask" or "task" inside a comment, and none of them is a quoted value.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');
const TESTS = path.join(ROOT, 'tests');
const SUBJECT = path.join(TESTS, 'round13366-mkpatch-declares-a-file-as-only-its-pair.test.cjs');

// Assembled from fragments, so this guard is not the next instance of the thing it checks for.
const CREDENTIAL = new RegExp(['sk', 'live', '[0-9a-f-]{16,}'].join('-'));
const WANTED = ['sk', 'live', '4f9a2b8c7d6e', '5f4a3b2c1d0e', '9a8b7c6d'].join('-');
const SHAPES = [
  ['s' + 'k-live-', '[A-Za-z0-9-]{16,}'],
  ['g' + 'hp_', '[A-Za-z0-9]{20,}'],
  ['A' + 'KIA', '[A-Z0-9]{16}'],
  ['e' + 'yJ', '[A-Za-z0-9_-]{10,}\\.e' + 'yJ[A-Za-z0-9_-]{10,}'],
].map(([prefix, rest]) => ({ prefix, pattern: new RegExp('[\'"]' + prefix + rest) }));

function sources(dir) {
  const out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...sources(full));
    else if (/\.(cjs|mjs|js)$/.test(entry.name)) out.push(full);
  }
  return out;
}

function secretLine(src) {
  const line = src.split('\n').find((l) => l.startsWith('const SECRET = '));
  assert.ok(line, 'the guard still declares SECRET');
  return line;
}

test('no file under tests/ writes a credential-shaped value as a literal', () => {
  const found = [];
  for (const file of sources(TESTS)) {
    const lines = fs.readFileSync(file, 'utf8').split('\n');
    lines.forEach((line, i) => {
      for (const { prefix, pattern } of SHAPES) {
        if (pattern.test(line)) found.push(path.relative(ROOT, file) + ':' + (i + 1) + ' starts a quoted ' + prefix + ' value');
      }
    });
  }
  assert.deepStrictEqual(found, [], 'every credential-shaped fixture is assembled at run time: ' + JSON.stringify(found));
});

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

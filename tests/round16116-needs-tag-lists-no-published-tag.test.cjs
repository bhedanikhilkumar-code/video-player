// Round 16116 (w19): rounds/needs-tag.md lists no version that is really tagged.
//
// The file recorded fifteen versions whose tags had in fact been published - land.py writes a row from the HTTPError of
// its tag POST, and a 422 there means the reference already exists, not that the tag is missing. Every one of those tags
// was on origin, each dereferencing to the sha the row named, and each had a GitHub Release. The rule now: a row is only
// a row if the tag is really absent, checked with git before it is written.
const test = require('node:test');
const assert = require('node:assert');
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');
const FILE = path.join(ROOT, 'rounds', 'needs-tag.md');

function rowsOf(text) {
  return text.split('\n').filter((l) => /^\|\s*v\d/.test(l));
}

function tagExists(tag) {
  try {
    const out = execFileSync('git', ['tag', '-l', tag], { cwd: ROOT, encoding: 'utf8' }).trim();
    return out !== '';
  } catch (e) {
    return false;
  }
}

// The rule, applied to any text: a row whose tag exists in this repository is a false record.
function falseRows(text, exists) {
  return rowsOf(text).filter((line) => {
    const tag = line.split('|')[1].trim();
    return exists(tag);
  });
}

test('no row in the file names a tag this repository already has', () => {
  const text = fs.readFileSync(FILE, 'utf8');
  const bad = falseRows(text, tagExists);
  assert.deepEqual(bad, [], 'every row here names a version that is really untagged: ' + bad.join(' / '));
});

test('the file is heading-only until a row is really owed', () => {
  const text = fs.readFileSync(FILE, 'utf8');
  assert.deepEqual(rowsOf(text), [], 'the fifteen stale rows are gone');
  assert.match(text, /A row is only a row if the tag is really absent/,
    'and the file says how a row is checked before it is written');
  assert.match(text, /\| tag \| version \| merge \| why \| day \|/, 'the table is still there for the next real row');
});

test('the rule has teeth: a row for a tag that exists is flagged', () => {
  const real = execFileSync('git', ['tag', '-l'], { cwd: ROOT, encoding: 'utf8' }).split('\n').filter(Boolean)[0];
  assert.ok(real, 'premise: this checkout has tags to test the rule with');
  const fixture = '# x\n\n| tag | version | merge | why | day | lane | round |\n| --- | --- | --- | --- | --- | --- | --- |\n'
    + '| ' + real + ' | 1.0.0 | deadbeef | the tag could not be published (http 422) | 2026-12-29 |\n';
  const flagged = falseRows(fixture, tagExists);
  assert.equal(flagged.length, 1, 'a row for a tag that exists is a false record and the rule catches it: ' + JSON.stringify(flagged));
});

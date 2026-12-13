// Round 9278: every string the app translates has a row in the string table, and the exception list cannot rot.
//
// The translator is an exact lookup with no fallback (index.html, function T): a key with no TR_MSG row renders the
// English text on a Hindi or Gujarati screen. Measured on the merged tree there were 260 such keys - strings a
// person meets in English on a Hindi screen - and nothing in the tree noticed.
//
// This guard compares the two sets in both directions:
//   - every T() call-site string that has no row must be on the exception list, and
//   - every string on the exception list must still have no row.
// So the list can only shrink by someone adding rows and deleting their keys, and a key left on it after its row
// landed fails here instead of becoming a permanent exemption.
//
// The two entries that are not sentences - a die glyph and the font-size sample - are on the list on purpose: they
// are not words and never get rows. Anything else on the list is work still owed.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const src = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
const allow = JSON.parse(fs.readFileSync(path.join(__dirname, 'round9278-missing-i18n-rows.json'), 'utf8')).keys;

const blockAt = (start) => {
  const open = src.indexOf('{', start);
  let depth = 0;
  for (let k = open; k < src.length; k += 1) {
    if (src[k] === '{') depth += 1;
    else if (src[k] === '}') {
      depth -= 1;
      if (depth === 0) return src.slice(open, k + 1);
    }
  }
  return '';
};
const keysOf = (block) => {
  const out = new Set();
  const re = /"((?:[^"\\]|\\.)*)"\s*:/g;
  let m;
  while ((m = re.exec(block))) out.add(JSON.parse('"' + m[1] + '"'));
  return out;
};

const rows = new Set();
let at = src.indexOf('var TR_MSG = {');
while (at !== -1) {
  const block = blockAt(at);
  for (const k of keysOf(block)) rows.add(k);
  at = src.indexOf('var TR_MSG = {', at + block.length);
}
const assign = /Object\.assign\(TR_MSG,\s*\{/g;
let a;
while ((a = assign.exec(src))) for (const k of keysOf(blockAt(a.index))) rows.add(k);

const calls = new Set();
const callRe = /(?<![\w.$])T\(\s*("((?:[^"\\]|\\.)*)"|'((?:[^'\\]|\\.)*)')/g;
const litRe = /(?<![\w.$])T\(\s*("((?:[^"\\]|\\.)*)"|'((?:[^'\\]|\\.)*)')/;
for (const line of src.split('\n')) {
  const s = line.trim();
  if (s.startsWith('//') || s.startsWith('*') || s.startsWith('/*')) continue;
  const m = litRe.exec(line);
  if (!m) continue;
  let rest = line;
  let mm;
  const re = new RegExp(callRe.source, 'g');
  while ((mm = re.exec(rest))) calls.add(mm[2] !== undefined ? JSON.parse('"' + mm[2] + '"') : mm[3]);
}

const missing = new Set([...calls].filter((k) => !rows.has(k)));
const allowSet = new Set(allow);

const unlisted = [...missing].filter((k) => !allowSet.has(k)).sort();
const stale = [...allowSet].filter((k) => !missing.has(k)).sort();

assert.deepEqual(
  unlisted,
  [],
  unlisted.length + ' translated string(s) have no row and are not on the exception list, so they render English on a Hindi screen: ' +
    JSON.stringify(unlisted.slice(0, 12)) + (unlisted.length > 12 ? ' and ' + (unlisted.length - 12) + ' more' : '')
);
assert.deepEqual(
  stale,
  [],
  stale.length + ' key(s) are on the exception list but already have a row - delete them from tests/round9278-missing-i18n-rows.json: ' +
    JSON.stringify(stale.slice(0, 12)) + (stale.length > 12 ? ' and ' + (stale.length - 12) + ' more' : '')
);

console.log('PASS every translated string has a row except ' + allowSet.size + ' listed keys, and every listed key is still missing (' + rows.size + ' rows, ' + calls.size + ' call-site strings)');

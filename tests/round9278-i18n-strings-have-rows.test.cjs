// Round 9278: every string the app translates has a row in the string table, and the exception list cannot rot.
//
// The translator is an exact lookup with no fallback (index.html, function T): a key with no TR_MSG row renders the
// English text on a Hindi or Gujarati screen. Nothing in the tree noticed such keys.
//
// Round 9279 corrected the extraction this guard uses. The first version counted two kinds of string that are not
// keys at all: the leading literal of a concatenation (`T("🎲 " + T("Surprise anywhere"))` never looks up "🎲 "),
// and the keys of a local table merged into TR_MSG at runtime (`Object.keys(add).forEach(k => TR_MSG[k] = add[k])`
// - "Aa 123" has a row that way). Only a literal that is the whole argument of T(...) is a key, and a local table
// merged at runtime counts as rows. That took the count from 260 to 228, and the die glyph's T() wrapper is gone
// with it: it is not a sentence, so it never goes through the translator.
//
// Five ways a row gets written, each one invisible to the measurement before it - the app never changed once while
// this count fell from 261 to 0:
//   1. a string inside a comment line is not a call site;
//   2. the leading literal of a concatenation (T("🎲 " + x)) is not a key - only a literal that is the whole
//      argument of T(...) is looked up;
//   3. keys of a local table merged into TR_MSG at runtime (Object.keys(t).forEach(k => TR_MSG[k] = t[k]));
//   4. rows written with single quotes ('Balance': [...]) as well as double quotes;
//   5. rows added through window.vpTrAdd({...}), which is Object.assign(TR_MSG, o);
//   6. rows written as TR_MSG["key"] = [...], which round 9593 found after this guard called three translated
//      strings missing while the page rendered them in Hindi.
// If a sixth way appears, the count will jump up again and the fix belongs here, not in a batch of rows.
//
// The guard compares the two sets in both directions:
//   - every T() call-site string with no row must be on the exception list, and
//   - every string on the exception list must still have no row.
// So the list can only shrink by someone adding rows and deleting their keys, and a key left on it after its row
// landed fails here instead of becoming a permanent exemption.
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
// Round 9284 (w2): this only counted double-quoted keys, and 155 of the rows it called missing are written with
// single quotes ('Apply offset': [...], 'Balance': [...]) - the same table, a different quoting style. It reads both
// now, which took the count from 227 to 72.
const keysOf = (block) => {
  const out = new Set();
  const re = /(?:'((?:[^'\\]|\\.)*)'|"((?:[^"\\]|\\.)*)")\s*:/g;
  let m;
  while ((m = re.exec(block))) {
    if (m[1] !== undefined) out.add(m[1].replace(/\\'/g, "'").replace(/\\\\/g, '\\'));
    else out.add(JSON.parse('"' + m[2] + '"'));
  }
  return out;
};

const rows = new Set();
let at = src.indexOf('var TR_MSG = {');
while (at !== -1) {
  const block = blockAt(at);
  for (const k of keysOf(block)) rows.add(k);
  at = src.indexOf('var TR_MSG = {', at + block.length);
}
let a;
// Round 9288 (w2): rows also arrive through window.vpTrAdd({...}), which is Object.assign(TR_MSG, o) - 20 blocks
// of them. Without this the guard called those keys missing when they had been translated for rounds.
const assign = /(?:Object\.assign\(TR_MSG,\s*\{|window\.vpTrAdd\(\s*\{)/g;
while ((a = assign.exec(src))) for (const k of keysOf(blockAt(a.index))) rows.add(k);
// A local table merged into TR_MSG at runtime supplies real rows: Object.keys(t).forEach(... TR_MSG[k] = t[k] ...)
const merged = /Object\.keys\((\w+)\)\.forEach\(/g;
let g;
while ((g = merged.exec(src))) {
  if (src.slice(g.index + g[0].length, g.index + g[0].length + 400).indexOf('TR_MSG[') === -1) continue;
  const decl = new RegExp('(?:var|let|const)\\s+' + g[1] + '\\s*=\\s*\\{', 'g');
  let d;
  while ((d = decl.exec(src))) for (const k of keysOf(blockAt(d.index + d[0].length - 1))) rows.add(k);
}

// Round 9593 (w2): the sixth way - a row written as TR_MSG["key"] = ["hindi", "gujarati"]. This guard read the
// literal, the Object.assign merges, vpTrAdd and the runtime-merged local tables, but not a bracket row, so three
// keys whose only row is a bracket row were reported missing. Measured on the page in Hindi before changing this:
// all three render in Hindi, so the app was right and this reader was narrow.
const bracket = /TR_MSG\[\s*(?:"((?:[^"\\]|\\.)*)"|'((?:[^'\\]|\\.)*)')\s*\]\s*=/g;
let b;
while ((b = bracket.exec(src))) rows.add(b[1] !== undefined ? JSON.parse('"' + b[1] + '"') : b[2].replace(/\\'/g, "'"));

// Only a literal that is the whole argument of T(...) is a key; T("a " + b) looks up the joined string.
const calls = new Set();
const litRe = /(?<![\w.$])T\(\s*(?:"((?:[^"\\]|\\.)*)"|'((?:[^'\\]|\\.)*)')\s*\)/g;
for (const line of src.split('\n')) {
  const s = line.trim();
  if (s.startsWith('//') || s.startsWith('*') || s.startsWith('/*')) continue;
  const re = new RegExp(litRe.source, 'g');
  let m;
  while ((m = re.exec(line))) calls.add(m[1] !== undefined ? JSON.parse('"' + m[1] + '"') : m[2]);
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

// Translation census: every string the app shows goes through T(key), which reads one table, TR_MSG.
// A key with no row falls back to English silently, so a Hindi or Gujarati reader meets English in the
// middle of their own sentence. This test rebuilds the table the way the app builds it and fails if any
// word-bearing key the app asks for has no row with both languages filled.
//
// Two limits, stated so the guard does not overstate itself: keys passed to T() as a variable (956 sites
// at the time of writing) cannot be enumerated statically, and rows added at runtime by TR_MSG[k] = ...
// inside a loop are not in this parse. What this covers is every key asked for as a literal string.
//
// A key is word-bearing when it contains a letter. That is the whole rule: "..." and "🎲 " hold no letter,
// so they are not sentences anyone can be left reading in English, and no exception list is needed.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const src = fs.readFileSync(process.env.VP_TEST_HTML || path.join(__dirname, '..', 'index.html'), 'utf8');

function literalAt(s, i) {
  if (s[i] !== '{') return null;
  let depth = 0, q = null;
  for (let j = i; j < s.length; j++) {
    const c = s[j], prev = s[j - 1];
    if (q) { if (c === q && prev !== '\\') q = null; continue; }
    if (c === '"' || c === "'") { q = c; continue; }
    if (c === '/' && s[j + 1] === '/') { while (j < s.length && s[j] !== '\n') j++; continue; }
    if (c === '/' && s[j + 1] === '*') { j = s.indexOf('*/', j + 2); if (j < 0) return null; j++; continue; }
    if (c === '{') depth++;
    else if (c === '}') { depth--; if (!depth) return s.slice(i, j + 1); }
  }
  return null;
}
function nearestVar(id, before) {
  const re = new RegExp('(?:var|let|const)\\s+' + id + '\\s*=\\s*(?=\\{)', 'g');
  let best = null, m;
  while ((m = re.exec(src))) { if (m.index < before) best = m; else break; }
  return best ? best.index + best[0].length : -1;
}

const table = {};
const add = (lit) => { try { Object.assign(table, vm.runInNewContext('(' + lit + ')')); } catch (e) { /* a literal the sandbox cannot evaluate is skipped, never guessed */ } };
let m;
const reAssign = /Object\.assign\(\s*TR_MSG\s*,\s*(?=\{)/g;
while ((m = reAssign.exec(src))) { const lit = literalAt(src, m.index + m[0].length); if (lit) add(lit); }
const reBase = /(?:var\s+)?(?:window\.)?TR_MSG\s*=\s*(?=\{)/g;
while ((m = reBase.exec(src))) { const lit = literalAt(src, m.index + m[0].length); if (lit) add(lit); }
const reAdd = /vpTrAdd\(\s*([A-Za-z_$][\w$]*|\{)/g;
while ((m = reAdd.exec(src))) {
  const arg = m[1];
  const lit = arg === '{' ? literalAt(src, m.index + m[0].length - 1) : (() => { const at = nearestVar(arg, m.index); return at >= 0 ? literalAt(src, at) : null; })();
  if (lit) add(lit);
}
const reKeys = /Object\.keys\(\s*([A-Za-z_$][\w$]*)\s*\)\.forEach/g;
while ((m = reKeys.exec(src))) {
  const tail = src.slice(m.index, m.index + 400);
  if (!/TR_MSG\s*\[/.test(tail)) continue;
  const at = nearestVar(m[1], m.index);
  const lit = at >= 0 ? literalAt(src, at) : null;
  if (lit) add(lit);
}
const reDirect = /TR_MSG\[\s*("(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*')\s*\]\s*=\s*(\[[^\]]*\])/g;
while ((m = reDirect.exec(src))) {
  try { table[vm.runInNewContext(m[1])] = vm.runInNewContext(m[2]); } catch (e) {}
}

const asked = new Set();
const reT = /\bT\(\s*("(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*')\s*\)/g;
while ((m = reT.exec(src))) {
  try { asked.add(vm.runInNewContext(m[1])); } catch (e) {}
}

assert.ok(Object.keys(table).length > 10000, 'the table was rebuilt (' + Object.keys(table).length + ' rows)');
assert.ok(asked.size > 4000, 'the keys the app asks for were found (' + asked.size + ')');

const wordBearing = (k) => /\p{L}/u.test(k);
const noRow = [], blank = [];
asked.forEach((k) => {
  if (!wordBearing(k)) return;
  const row = table[k];
  if (row === undefined) { noRow.push(k); return; }
  if (!Array.isArray(row) || !String(row[0] || '').trim() || !String(row[1] || '').trim()) blank.push(k);
});

assert.deepEqual(noRow, [], 'every word-bearing key the app asks for has a row in the table: ' + JSON.stringify(noRow.slice(0, 12)));
assert.deepEqual(blank, [], 'and every one of those rows has both Hindi and Gujarati filled: ' + JSON.stringify(blank.slice(0, 12)));

console.log('PASS all ' + asked.size + ' keys the app asks for by name are word-bearing-or-not as counted, and every word-bearing one has a full row (' + Object.keys(table).length + ' rows in the table)');

// GUARD-BUDGET: 120 s
// Round 16185 (w4): the sentences a Hindi or Gujarati reader meets are written in that language, not in English.
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const root = path.join(__dirname, '..');
console.log('tree ' + root);
const ROWS = {};
const ALLOW = ['YouTube', '<1%', 'Nightcore', 'BPM', 'RMS (dBFS)'];
let bundle = '';
for (const f of fs.readdirSync(root).filter((n) => /^app-.*\.js$/.test(n))) bundle += fs.readFileSync(path.join(root, f), 'utf8');
const ENTRY = /"((?:[^"\\]|\\.){3,200})"\s*:\s*\[\s*"((?:[^"\\]|\\.)*)"\s*,\s*"((?:[^"\\]|\\.)*)"\s*\]/g;
const BRACKET = /TR_MSG\[\s*"((?:[^"\\]|\\.){2,300})"\s*\]\s*=\s*\[\s*"((?:[^"\\]|\\.)*)"\s*,\s*"((?:[^"\\]|\\.)*)"\s*\]/g;
const unq = (s) => { try { return JSON.parse('"' + s + '"'); } catch (e) { return s; } };
const table = new Map();
for (const m of bundle.matchAll(BRACKET)) table.set(unq(m[1]), [unq(m[2]), unq(m[3])]);
for (const m of bundle.matchAll(ENTRY)) if (!table.has(unq(m[1]))) table.set(unq(m[1]), [unq(m[2]), unq(m[3])]);
const holes = (s) => (s.match(/\{[a-z]+\}/g) || []).sort().join(',');
function problems(t, keys) {
  const out = [];
  for (const k of keys) {
    const row = t.get(k);
    if (!row) { out.push('no row: ' + k.slice(0, 50)); continue; }
    const [hi, gu] = row;
    if (!hi.trim()) out.push('empty hindi: ' + k.slice(0, 50));
    if (!gu.trim()) out.push('empty gujarati: ' + k.slice(0, 50));
    if (hi.trim() === k.trim()) out.push('hindi is the english line: ' + k.slice(0, 50));
    if (gu.trim() === k.trim()) out.push('gujarati is the english line: ' + k.slice(0, 50));
    if (holes(hi) !== holes(k)) out.push('hindi placeholders differ: ' + k.slice(0, 50));
    if (holes(gu) !== holes(k)) out.push('gujarati placeholders differ: ' + k.slice(0, 50));
  }
  return out;
}
// the accept case: rows written right pass, so a green run is not a checker that refuses everything
{
  const ok = new Map([['Chapter {t} is past the end', ['चैप्टर {t} अंत से आगे है', 'ચેપ્ટર {t} અંતની આગળ છે']]]);
  assert.deepEqual(problems(ok, ['Chapter {t} is past the end']), [], 'the checker accepts a row written right');
  const bad = new Map([['Could not play', ['Could not play', 'ચાલી શક્યું નહીં']]]);
  assert.ok(problems(bad, ['Could not play']).length > 0, 'the checker catches the english line copied into hindi');
}
const keys = Object.keys(ROWS);
const found = problems(table, keys);
assert.deepEqual(found, [], 'every sentence this round writes is in its own language: ' + JSON.stringify(found.slice(0, 8)));
// and the table as a whole: no empty cell, and the only rows still in English are the ones that cannot be translated
const whole = [];
for (const [k, [hi, gu]] of table) {
  if (!hi.trim() || !gu.trim()) whole.push('empty cell: ' + k.slice(0, 40));
  if (ALLOW.indexOf(k.trim()) === -1) {
    if (hi.trim() === k.trim() && /[a-z]{3}/.test(k)) whole.push('hindi still english: ' + k.slice(0, 40));
    if (gu.trim() === k.trim() && /[a-z]{3}/.test(k)) whole.push('gujarati still english: ' + k.slice(0, 40));
  }
}
assert.deepEqual(whole, [], 'no row is left blank or in English: ' + JSON.stringify(whole.slice(0, 8)));
console.log('PASS ' + keys.length + ' sentence(s) carry Hindi and Gujarati, placeholders kept, and no row in the table is blank or English');

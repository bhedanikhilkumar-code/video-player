// Run: node tests/round7458-library-toast-ratchet.test.cjs
// Round 7458: guarding the History size chip takes the unguarded saveLib() toast count from 11 to 10, so the
// cap follows it down (this file supersedes the 11 cap in tests/round7457-library-toast-ratchet.test.cjs, which
// still passes). The history Remove claim from round 7457 and this round's history size claim stay guarded.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const lines = fs.readFileSync(path.join(__dirname, '../index.html'), 'utf8').split('\n');
const TOK = /toastUndo\(|toast\(/;
let sites = 0;
const unguarded = [];
lines.forEach(function (line, i) {
  const p = line.indexOf('saveLib()');
  if (p < 0) return;
  sites++;
  const win = [line, lines[i + 1] || '', lines[i + 2] || ''];
  for (let k = 0; k < 3; k++) {
    const text = win[k];
    const from = k === 0 ? p + 9 : 0;
    const m = text.slice(from).search(TOK);
    if (m < 0) continue;
    const at = from + m;
    if (text.slice(0, at).indexOf('!== false) ') < 0) unguarded.push((i + 1) + ': ' + text.slice(at, at + 60));
    break;
  }
});
assert.ok(sites > 300, 'expected the library write paths to be present, saw ' + sites);
assert.ok(unguarded.length <= 10, 'new unguarded library toast(s): ' + unguarded.slice(0, 8).join(' | '));
[
  'toastUndo(T("Removed from history.")',
  'toast(T("History trimmed to the newest {n}")'
].forEach(function (claim) {
  const hits = lines.filter(function (l) { return l.indexOf(claim) >= 0; });
  assert.ok(hits.length, 'claim not found: ' + claim);
  hits.forEach(function (line) {
    const at = line.indexOf(claim);
    assert.ok(line.slice(0, at).indexOf('!== false) ') >= 0, 'claim lost its guard: ' + claim + ' | ' + line.trim().slice(0, 90));
  });
});
console.log('round 7458 ok: ' + unguarded.length + ' library toasts still unchecked (cap 10), both claims stay guarded');

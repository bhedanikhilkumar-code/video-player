// Run: node tests/round7457-library-toast-ratchet.test.cjs
// Round 7457: the round 7433 ratchet came down to 12 unguarded saveLib() toasts, all of them failure or
// duplicate messages. Guarding the history row's Remove chip takes it to 11, so the cap comes down with it
// and a new unguarded success claim fails here. The claim fixed this round stays guarded.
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
assert.ok(unguarded.length <= 11, 'new unguarded library toast(s): ' + unguarded.slice(0, 8).join(' | '));
['toastUndo(T("Removed from history.")'].forEach(function (claim) {
  const hits = lines.filter(function (l) { return l.indexOf(claim) >= 0; });
  assert.ok(hits.length, 'claim not found: ' + claim);
  hits.forEach(function (line) {
    const at = line.indexOf(claim);
    assert.ok(line.slice(0, at).indexOf('!== false) ') >= 0, 'claim lost its guard: ' + claim + ' | ' + line.trim().slice(0, 80));
  });
});
console.log('round 7457 ok: ' + unguarded.length + ' library toasts still unchecked (cap 11), the history Remove claim stays guarded');

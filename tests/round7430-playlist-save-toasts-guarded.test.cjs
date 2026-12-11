// Run: node tests/round7430-playlist-save-toasts-guarded.test.cjs
// Round 7430: savePlaylists() reports a refused write since round 7345, and the panel's inline
// line already goes quiet through plFail7345 (plSay). The toasts do not: "Added to <list>",
// "Playlist saved", "Playlist restored" and "Saved the playlist" still fired on a full device
// for a list that was never written. This checks every savePlaylists() call site: each toast in
// the same statement or the next two lines must be guarded by the stored result.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const lines = fs.readFileSync(path.join(__dirname, '../index.html'), 'utf8').split('\n');
const bad = [];
let sites = 0;
lines.forEach(function (line, i) {
  if (line.indexOf('savePlaylists()') < 0) return;
  sites++;
  const window = [line, lines[i + 1] || '', lines[i + 2] || ''].join(' ');
  const toasts = (window.match(/toast\(/g) || []).length;
  if (!toasts) return;
  const keep = line.match(/var (\w+) = savePlaylists\(\)/);
  if (!keep) { bad.push((i + 1) + ': no result kept, ' + toasts + ' toast(s)'); return; }
  const guard = new RegExp('if \\(' + keep[1] + ' !== false\\) toast\\(', 'g');
  const guarded = (window.match(guard) || []).length;
  if (guarded < toasts) bad.push((i + 1) + ': ' + (toasts - guarded) + ' toast(s) not guarded by ' + keep[1]);
});
assert.ok(sites >= 30, 'expected the playlist write paths to be present, saw ' + sites);
assert.deepEqual(bad, [], 'playlist toasts that speak without checking the write: ' + bad.join(' | '));
console.log('round7430 ok: all ' + sites + ' savePlaylists() sites keep their result, every success toast is guarded');

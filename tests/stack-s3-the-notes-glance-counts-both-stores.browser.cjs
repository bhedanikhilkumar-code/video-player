// GUARD-BUDGET: 90 s
// Stack guard 3: the notes glance line counts both note stores and names the longest.
//
// Measured on the tree at 16790 with one written note and one timed note on the same video: the line under the card
// reads "2 notes · 1 video · 5 words · Longest: fixture". Round 14915 made this line sum both stores after it had
// counted only the typed one, so a regression here reads as a smaller number, not as an error.
const assert = require('node:assert/strict');
const ID = 'dQw4w9WgXcQ';

require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.evaluate((ID) => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [{ id: ID, title: 'fixture' }], favs: [], later: [], hist: [], playlists: [] }));
    localStorage.setItem('vp-notes.v1', JSON.stringify({ [ID]: 'a written note' }));
    localStorage.setItem('vp-tnotes306.v1', JSON.stringify({ [ID]: [{ t: 5, x: 'timed note', w: 1 }] }));
  }, ID);
  await boot();
  await p.waitForTimeout(1500);
  const line = await p.evaluate(() => { const e = document.getElementById('notesGlance'); return e ? (e.innerText || e.textContent || '').replace(/\s+/g, ' ').trim() : null; });
  assert.ok(typeof line === 'string' && line.length > 0, 'premise: the glance line is shown: ' + JSON.stringify(line));
  assert.match(line, /2 notes/, 'it counts both stores (one written, one timed): ' + JSON.stringify(line));
  assert.match(line, /1 video/, 'it counts the video once: ' + JSON.stringify(line));
  assert.match(line, /5 words/, 'it counts the words of both notes: ' + JSON.stringify(line));
  assert.match(line, /Longest: fixture/, 'it names the video with the longest note: ' + JSON.stringify(line));
  assert.deepEqual(errors, [], 'the page threw nothing: ' + JSON.stringify(errors));
  console.log('PASS the notes glance line counts both stores');
}).catch(e => { console.error('FAIL', e && e.message); process.exit(1); });

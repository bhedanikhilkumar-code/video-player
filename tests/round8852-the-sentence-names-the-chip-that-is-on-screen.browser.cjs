// Round 8852: these sentences tell a person which chip to press, and nothing tied the sentence to the chip's label -
// several of those chips are built at runtime, so a later rename would leave the sentence pointing at a name that no
// longer exists on screen and no test would notice. The property this test holds: every sentence listed below contains
// the words the chip it names actually shows, read from the DOM in the state that prints it. This test reads each chip's label out of the DOM in the state
// that prints the sentence, and requires the sentence to contain the words that chip shows.
//
// The four, and the state each one is printed in:
//   #lyricsAutoBtn  ("✨ Auto lyrics")  - a video loaded whose title the app cannot name, so the search has no words
//   #nextBtn        ("Next ⏭")          - auto-next cancelled, which writes the line above the queue
//   #lyricsSyncBtn  ("🎯 Sync lines")   - a lyrics search that comes back with plain words only
//   #playerRetryBtn ("↻ Try again")     - the slow-load watchdog firing
//
// One key, every caller: 8264 came from re-keying a sentence in 8263 and moving only one of its two call sites, so the
// other kept asking for a key that no longer had a row and round373 caught it. The lesson is in the test that follows
// too - it reads the label the chip actually shows, so a rename cannot leave a sentence pointing at an old name.
//
// The chip label carries a leading glyph and, for Next, a trailing arrow; the sentence names the words only. So the
// test compares the label's letters and digits against the sentence, which is the relationship, not the wording.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  const words = (s) => String(s || '').replace(/[^\p{L}\p{N} ]/gu, ' ').replace(/\s+/g, ' ').trim();
  const textOf = (sel) => p.evaluate((q) => { const el = document.querySelector(q); return el ? el.textContent : null; }, sel);
  const load = async (id) => {
    // a DOM click on the load chip: the pointer path stalls when a toast or the lyrics card sits over the row
    await p.evaluate((v) => { document.getElementById('linkInput').value = v; document.getElementById('loadBtn').click(); }, 'https://www.youtube.com/watch?v=' + id);
    await p.locator('#controls').waitFor({ state: 'visible' });
    await p.waitForTimeout(400);
  };

  // one titled video in the library, so a search has words to look up, and one id that the app cannot name
  await p.evaluate(() => {
    localStorage.setItem('vp-library.v1', JSON.stringify({ favs: [], later: [], queue: [], hist: [{ id: 'aaaaaaaaaaa', title: 'Known Song', ts: Date.now() }], playlists: {} }));
  });
  await boot();

  console.log('step 1: lyrics card, no video');
  // 1. a video loaded but not nameable: pressing Auto lyrics says to load a video first
  const autoChip = await textOf('#lyricsAutoBtn');
  assert.ok(autoChip, 'the Auto lyrics chip is on the page');
  await load('bbbbbbbbbbb');
  await p.evaluate(() => { const b = document.getElementById('lyricsAutoBtn'); if (b) b.click(); });
  await p.waitForTimeout(300);
  const autoLine = await textOf('#lyricsStatus');
  assert.match(String(autoLine), /Load a video first/, 'the line says to load a video first: ' + JSON.stringify(autoLine));
  assert.ok(words(autoLine).indexOf(words(autoChip)) >= 0,
    'and names the chip by the words it shows (' + words(autoChip) + '): ' + JSON.stringify(autoLine));

  console.log('step 2: auto-next cancelled');
  // 2. auto-next cancelled: the line above the queue says to press Next
  const nextChip = await textOf('#nextBtn');
  assert.ok(nextChip, 'the Next chip is on the page');
  await p.evaluate(() => { const b = document.getElementById('upnextCancel'); if (b) b.click(); });
  await p.waitForTimeout(200);
  const nextLine = await textOf('#queueModeMsg');
  assert.match(String(nextLine), /Auto-next stopped/, 'the queue line says auto-next stopped: ' + JSON.stringify(nextLine));
  assert.ok(words(nextLine).indexOf(words(nextChip)) >= 0,
    'and names the chip by the words it shows (' + words(nextChip) + '): ' + JSON.stringify(nextLine));
  const nextUsable = await p.evaluate(() => { const b = document.getElementById('nextBtn'); return !!b && !b.disabled; });
  assert.ok(nextUsable, 'the chip it names can be pressed in that state');

  console.log('step 3: lyrics search');
  // 3. a lyrics search that comes back with plain words: the line says to press Sync lines
  await p.evaluate(() => {
    // only the lyrics library is answered: a stub that answers every request with a lyrics array leaves the app's own
    // title lookups parsing the wrong shape, and the page stops answering
    const origFetch = window.fetch;
    window.fetch = function (u) {
      if (String(u).indexOf('lrclib') < 0) return origFetch.apply(window, arguments);
      return Promise.resolve({ ok: true, json: function () { return Promise.resolve([{ trackName: 'Known Song', artistName: 'test', plainLyrics: 'one\ntwo\nthree' }]); } });
    };
  });
  await load('aaaaaaaaaaa');
  await p.evaluate(() => { const b = document.getElementById('lyricsAutoBtn'); if (b) b.click(); });
  await p.waitForFunction(() => { const el = document.getElementById('lyricsStatus'); return el && /Lyrics found/.test(el.textContent); }, null, { timeout: 8000 });
  const syncChip = await textOf('#lyricsSyncBtn');
  assert.ok(syncChip, 'the Sync lines chip is on the page');
  const syncLine = await textOf('#lyricsStatus');
  assert.ok(words(syncLine).indexOf(words(syncChip)) >= 0,
    'the line names the chip by the words it shows (' + words(syncChip) + '): ' + JSON.stringify(syncLine));

  console.log('step 4: slow-load watchdog');
  // 4. the slow-load watchdog: the message says to press Try again
  await p.evaluate(() => { window.__vpWatchMs = 300; });
  await load('ccccccccccc');
  await p.waitForFunction(() => { const el = document.getElementById('playerError'); return el && !el.hidden && /too long to load/.test(el.textContent); }, null, { timeout: 12000 });
  const retryChip = await textOf('#playerRetryBtn');
  assert.ok(retryChip, 'the Try again chip is on the page');
  const slowLine = await textOf('#playerError');
  assert.ok(words(slowLine).indexOf(words(retryChip)) >= 0,
    'the message names the chip by the words it shows (' + words(retryChip) + '): ' + JSON.stringify(slowLine));

  assert.deepEqual(errors, []);
  console.log('PASS four sentences name their chip by the words the chip shows, read out of the DOM in the state that prints them');
}).catch(e => { console.error(e); process.exitCode = 1; });

// Round 17265 (w9-notes): the voice-notes library row names an unknown length instead of printing "(?s)".
//
// The row is built as title + " (" + (m.s || "?") + "s)", so a memo whose length the app does not have - an older
// save, or a store written by another build - read "(?s)": a question mark and a bare "s", which looks like a broken
// template rather than a fact about the memo. The app already carries the sentence for this ("Length not known yet",
// with its Hindi and Gujarati rows), so the row says that instead, and a memo with a known length still says it.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  const ID = 'dQw4w9WgXcQ';
  await p.evaluate((ID) => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [{ id: ID, title: 'fixture' }], favs: [], later: [], hist: [], playlists: [] }));
    // one memo with a length, one without
    localStorage.setItem('vp-vnotes.v1', JSON.stringify({
      [ID]: { d: 'data:audio/webm;base64,AAAA', t: 2, s: 3 },
      zzzz0000000: { d: 'data:audio/webm;base64,BBBB', t: 1 }
    }));
  }, ID);
  await boot();
  await p.waitForSelector('#queueList .lib-open', { timeout: 20000 });
  await p.evaluate(() => { const r = document.querySelector('#queueList .lib-open'); if (r) r.click(); });
  await p.waitForTimeout(1500);
  const panel = await p.evaluate(() => {
    const c = document.getElementById('ctl-notes');
    return c ? (c.textContent || '').replace(/\s+/g, ' ') : '';
  });
  assert.doesNotMatch(panel, /\(\?s\)/, 'no row prints (?s): ' + JSON.stringify(panel.match(/Voice notes library.{0,160}/) || panel.slice(0, 200)));
  assert.match(panel, /Length not known yet/, 'the row whose length the app does not have says so');
  assert.match(panel, /fixture \(3s\)/, 'the row with a known length still says it: ' + JSON.stringify(panel.match(/fixture \([^)]*\)/g)));
  assert.deepEqual(errors, []);
  console.log('PASS the voice-notes library row says the length is not known instead of (?s)');
}).catch(e => { console.error('FAIL', e && e.message); process.exit(1); });

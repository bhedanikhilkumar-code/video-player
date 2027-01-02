// Round 17599 (w9-notes): the notes text file says the download started and how many notes it saved, in words.
//
// Two things were wrong in one sentence: it said the notes were saved although a browser can swallow the download
// (round 16469's finding, fixed for the other exports), and the count landed in bare brackets - "Written notes saved as
// a text file (2)" - naming nothing, in any language.
const assert = require('node:assert/strict');
const fs = require('node:fs');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  const A = 'dQw4w9WgXcQ', B = 'aaaaaaaaaaa';
  await p.evaluate(([A, B]) => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [{ id: A, title: 'first video' }, { id: B, title: 'second video' }], favs: [], later: [], hist: [] }));
    localStorage.setItem('vp-notes.v1', JSON.stringify({ [A]: 'a note about the first video', [B]: 'a note about the second video' }));
  }, [A, B]);
  await boot();
  await p.waitForTimeout(1500);
  let path = 'locator';
  try {
    await p.locator('#noteTxtBtn').first().click({ force: true, timeout: 4000 });
  } catch (e) {
    path = 'el.click (chip not visible without opening the card)';
    await p.evaluate(() => { const b = document.getElementById('noteTxtBtn'); if (!b) throw new Error('no notes text-file chip'); b.click(); });
  }
  await p.waitForFunction(() => {
    const t = document.getElementById('vpToast');
    return t && t.className.indexOf('show') >= 0 && (t.textContent || '').trim().length > 0;
  }, null, { timeout: 8000 });
  const said = await p.evaluate(() => (document.getElementById('vpToast').textContent || '').trim());
  console.log('pressed through: ' + path);
  assert.match(said, /Started the text file download\./, 'the sentence says the download started, not that the notes were saved: "' + said + '"');
  assert.match(said, /(^|[\s.])2\s*(notes|नोट|નોંધ)\./, 'the sentence says how many notes it saved, in words: "' + said + '"');
  assert.match(said, /Copy list/, 'the sentence names the copy chip as the fallback: "' + said + '"');
  assert.deepEqual(errors, []);
  console.log('PASS the notes text file says the download started and names how many notes it saved');
}).catch(e => { console.error('FAIL', e && e.message); process.exit(1); });

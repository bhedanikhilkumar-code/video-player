// Round 17538 (w9-notes): one playlist's text file says the download started, like the all-playlists chip beside it.
//
// A browser can swallow a download click with no throw and no file (round 16469 measured it), so the all-playlists chip
// says "Started the text file download." and names the copy chip as the fallback. The row's own "Save as text file" chip
// still says the playlist was saved, which is a confident claim about a file that may not exist.
const assert = require('node:assert/strict');
const fs = require('node:fs');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  const A = 'dQw4w9WgXcQ', B = 'aaaaaaaaaaa';
  await p.evaluate(([A, B]) => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [{ id: A, title: 'first video' }, { id: B, title: 'second video' }], favs: [], later: [], hist: [] }));
    localStorage.setItem('vp-playlists.v1', JSON.stringify([{ name: 'Morning', items: [{ id: A, title: 'first video' }, { id: B, title: 'second video' }] }]));
  }, [A, B]);
  await boot();
  await p.waitForSelector('#plList', { timeout: 20000 });
  await p.waitForTimeout(1200);
  const pressed = await p.evaluate(() => {
    const rows = Array.from(document.querySelectorAll('#plList button, #plList .chip'));
    const b = rows.filter(e => (e.textContent || '').trim() === 'Save as text file')[0];
    if (!b) return false;
    b.click();
    return true;
  });
  assert.ok(pressed, 'premise: the playlist row carries a Save as text file chip');
  await p.waitForFunction(() => {
    const m = document.getElementById('plMsg');
    return m && (m.textContent || '').trim().length > 0;
  }, null, { timeout: 8000 });
  const said = await p.evaluate(() => (document.getElementById('plMsg').textContent || '').trim());
  assert.match(said, /Started the text file download\./, 'the sentence says the download started, not that the file was saved: "' + said + '"');
  assert.match(said, /Copy list/, 'the sentence names the copy chip as the fallback: "' + said + '"');
  assert.deepEqual(errors, []);
  console.log('PASS one playlist\'s text file says the download started and names the copy chip');
}).catch(e => { console.error('FAIL', e && e.message); process.exit(1); });

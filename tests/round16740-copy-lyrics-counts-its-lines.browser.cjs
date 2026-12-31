// GUARD-BUDGET: 90 s
// Round 16740: Copy lyrics says how many lines it copied.
//
// Measured on the tree at 16733 with three lines in the lyrics box: pressing "Copy lyrics" answered "Lyrics copied"
// and nothing else, while the notes copy chip counts its own list ("Written notes copied (2)", round 16627). The box
// the chip reads holds the lines, so the count was in hand. Pinned because a person copying a long lyric to a chat
// cannot tell from the toast whether the whole song made it.
const assert = require('node:assert/strict');
const ID = 'dQw4w9WgXcQ';

require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.evaluate((ID) => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [{ id: ID, title: 'fixture' }], favs: [], later: [], hist: [], playlists: [] }));
    localStorage.setItem('vp-lyrics.v1', JSON.stringify({ [ID]: 'line one\nline two' }));
  }, ID);
  await boot();
  await p.waitForSelector('#queueList .lib-open', { timeout: 20000 });
  await p.evaluate(() => { const r = document.querySelector('#queueList .lib-open'); if (r) r.click(); });
  await p.waitForTimeout(2500);

  // Lane w2, guard triage: the copy note was read 900 ms after the press, and the app clears a note's words shortly
  // after showing them - so a loaded box could read an empty note and blame the chip. Every note this page writes is
  // recorded as it passes, and the assertions read the recorded one.
  await p.evaluate(() => {
    window.__notes16740 = [];
    setInterval(() => {
      const t = document.getElementById('vpToast');
      const s = t ? (t.textContent || '').replace(/\s+/g, ' ').trim() : '';
      if (s && window.__notes16740.indexOf(s) < 0) window.__notes16740.push(s);
    }, 20);
  });
  const toast = () => p.evaluate(() => {
    const said = (window.__notes16740 || []).filter((s) => /Lyrics copied/i.test(s));
    return said.length ? said[said.length - 1] : ((document.getElementById('vpToast') || {}).textContent || '');
  });
  const clickCopy = () => p.evaluate(() => {
    const b = document.getElementById('lyricsCopyBtn');
    if (!b) return 'no chip';
    if (b.hidden || b.disabled) return 'hidden/disabled';
    b.click(); return 'clicked';
  });

  const box = await p.evaluate(() => { const b = document.getElementById('lyricsBox'); return b ? b.value : ''; });
  assert.equal(box.split('\n').filter(l => l.trim()).length, 2, 'premise: the box holds two lines: ' + JSON.stringify(box));

  assert.equal(await clickCopy(), 'clicked', 'premise: the copy chip was there and enabled');
  await p.waitForFunction(() => (window.__notes16740 || []).some((s) => /Lyrics copied/i.test(s)), null, { timeout: 12000, polling: 100 }).catch(() => {});
  const t3 = await toast();
  assert.match(t3, /Lyrics copied/, 'it still says the lyrics were copied: ' + JSON.stringify(t3));
  assert.match(t3, /\(2\)/, 'the toast says how many lines it copied: ' + JSON.stringify(t3));

  assert.deepEqual(errors, [], 'the page threw nothing: ' + JSON.stringify(errors));
  console.log('PASS Copy lyrics counts the lines it copied');
}).catch(e => { console.error('FAIL', e && e.message); process.exit(1); });

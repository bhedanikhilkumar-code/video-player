// Round 13715 (w9-notes): a person who pastes lyrics into their own file is told why the Sync lines chip is greyed.
//
// Measured on the base with a real clip loaded through #lpFile (tests/round548-video-fixture.cjs): four lines pasted into
// the lyrics box saved under the file's own key with the counter reading "45 / 4000", and the Sync lines chip beside them
// was disabled with the hint beside it empty - no sentence anywhere saying why. The sync is keyed on a saved video by
// design (it drives the video's own timeline); the card now says so where the person is looking.
//
// What this file does not cover: the sync itself. It needs a saved video and a player that reports its position, and this
// harness has the timeline (the device fixture) without a library id, and the library id (the iframe) without a timeline.
const assert = require('node:assert/strict');
const video = require('./round548-video-fixture.cjs');

require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.evaluate(() => {
    localStorage.clear();
    try { sessionStorage.clear(); } catch (e) {}
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
  });
  await boot();
  await p.locator('#lpFile').setInputFiles(video());
  await p.waitForFunction(() => { const v = document.getElementById('lpVideo'); return v && v.readyState >= 2 && v.duration > 0; }, null, { timeout: 25000 });
  await p.evaluate(() => {
    const c = document.getElementById('ctl-lyrics');
    if (c) { const d = c.closest('details'); if (d) d.open = true; else c.click(); }
  });
  await p.waitForTimeout(700);
  const empty = await p.evaluate(() => ({
    hint: (document.getElementById('lyricsSyncHint') || {}).textContent || '',
    chip: (document.getElementById('lyricsSyncBtn') || {}).disabled,
  }));
  assert.equal(empty.hint, '', 'premise: with no words there is nothing to explain: ' + JSON.stringify(empty.hint));
  await p.evaluate(() => {
    const b = document.getElementById('lyricsBox');
    b.value = 'first line\nsecond line\nthird line\nfourth line';
    b.dispatchEvent(new Event('input', { bubbles: true }));
  });
  await p.waitForTimeout(1500);
  const after = await p.evaluate(() => ({
    stored: Object.keys(JSON.parse(localStorage.getItem('vp-lyrics.v1') || '{}')).length,
    chip: (document.getElementById('lyricsSyncBtn') || {}).disabled,
    hint: (document.getElementById('lyricsSyncHint') || {}).textContent || '',
    count: (document.getElementById('lyricsCount') || {}).textContent,
  }));
  assert.equal(after.stored, 1, 'premise: the words saved under the file\'s own key: ' + JSON.stringify(after));
  assert.equal(after.chip, true, 'the chip is still greyed for a device file: ' + JSON.stringify(after.chip));
  assert.match(after.hint, /saved video/i, 'the hint says what sync needs: ' + JSON.stringify(after.hint));
  assert.match(after.hint, /file from your device/i, 'and names what this is: ' + JSON.stringify(after.hint));
  assert.deepEqual(errors.filter((e) => !/favicon|net::ERR/i.test(String(e))), [], 'the page logged no errors: ' + JSON.stringify(errors.slice(0, 3)));
  console.log('round13715: the lyrics card says why line sync needs a saved video when the words belong to a device file');
});

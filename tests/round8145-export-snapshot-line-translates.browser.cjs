/* Round 8145 (w2): the Export media playlists card ends with a line saying the selection is a snapshot, and
   when the list behind it changes, a second sentence in front of it saying so. Both sentences have Hindi and
   Gujarati rows - every other label on that card translates - but the card built the line by joining the two
   with a space and handing the result to T() as one key, which matches no row, so a reader in Hindi or
   Gujarati got that line in English, in both its states. Each half is looked up now.
   Driven in the app: the shelf is seeded before boot, the card's own Refresh takes the selection, a second
   link is added through the shelf card's own form so the selection goes out of date, and the line is read in
   Hindi, then Gujarati, then back in English.
   Not covered here: the line's wording, which is the two rows as written, and the other cards on the panel. */
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, c, boot, errors }) => {
  await c.addInitScript(() => {
    try {
      const k = 'vp-prefs.v1', v = JSON.parse(localStorage.getItem(k) || '{}');
      v.lang = 'hi'; localStorage.setItem(k, JSON.stringify(v));
      localStorage.setItem('vp-media-shelf346.v1', JSON.stringify([{ url: 'https://a.example/s0.mp3', name: 'S0' }]));
    } catch (e) {}
  });
  await boot();

  const note = () => p.evaluate(() => (document.getElementById('mediaExportSnapshot349') || {}).textContent || '');
  const tr = (s) => p.evaluate((x) => window.T ? window.T(x) : null, s);
  const SNAP = 'Link selection is a snapshot. Refresh after editing a list.';
  const STALE = 'This list changed since the selection was taken. Refresh to pick from the current list.';
  const latin = (s) => /[A-Za-z]{3}/.test(s);
  const deva = (s) => /[\u0900-\u097F]/.test(s);
  const guja = (s) => /[\u0A80-\u0AFF]/.test(s);

  await p.evaluate(() => { document.getElementById('mediaExport349').open = true; document.getElementById('mediaExportRefresh349').click(); });
  await p.waitForTimeout(400);

  // Hindi, a fresh selection: one sentence, and it is the Hindi row rather than the English text.
  let n = (await note()).trim();
  assert.equal(n, await tr(SNAP), 'the standing note is the sentence the app translates: ' + JSON.stringify(n));
  assert.ok(deva(n), 'the standing note reads in Hindi: ' + JSON.stringify(n));
  assert.ok(!latin(n), 'and carries no English words: ' + JSON.stringify(n));

  // The list behind the selection changes, through the shelf card's own form.
  await p.evaluate(() => {
    document.getElementById('mediaShelfName346').value = 'S1';
    document.getElementById('mediaShelfUrl346').value = 'https://b.example/s1.mp3';
    document.getElementById('mediaShelfSave346').click();
  });
  await p.waitForTimeout(500);
  assert.equal(await p.evaluate(() => JSON.parse(localStorage.getItem('vp-media-shelf346.v1') || '[]').length), 2, 'the shelf holds two links');

  // Out of date: both sentences, both in Hindi.
  n = (await note()).trim();
  const hiStale = (await tr(STALE)).trim(), hiSnap = (await tr(SNAP)).trim();
  assert.equal(n, hiStale + ' ' + hiSnap, 'the out-of-date note is the two Hindi sentences, in that order: ' + JSON.stringify(n));
  assert.ok(deva(n) && !latin(n), 'and it carries no English words: ' + JSON.stringify(n));

  // Gujarati, still out of date.
  await p.evaluate(() => document.getElementById('langBtn').click());
  await p.waitForFunction(() => document.documentElement.lang === 'gu', null, { timeout: 10000 });
  await p.waitForTimeout(600);
  n = (await note()).trim();
  assert.ok(guja(n), 'the out-of-date note reads in Gujarati: ' + JSON.stringify(n));
  assert.ok(!latin(n), 'with no English words left in it: ' + JSON.stringify(n));

  // Back in English the line is the words it always was.
  await p.evaluate(() => document.getElementById('langBtn').click());
  await p.waitForFunction(() => document.documentElement.lang === 'en', null, { timeout: 10000 });
  await p.waitForTimeout(600);
  n = (await note()).trim();
  assert.equal(n, STALE + ' ' + SNAP, 'in English the line is unchanged: ' + JSON.stringify(n));
});

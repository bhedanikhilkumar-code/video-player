// Run: node tests/round14467-the-downloads-cap-says-what-it-dropped.browser.cjs
// Round 14467 (w19): the recent downloads list holds ten rows, and a restore that overflows it drops the rest in
// silence - while every other capped list on this card names its cap and its count.
//
// Measured before this round, on today's tree: a device holding eight download rows imports a backup carrying ten
// different ones, two rows land, and the card reads "Imported 0 queued, 0 favourites and 0 playlists. One more kind of
// saved data restored." - no number for the downloads, and no word that eight rows were left out because the list
// holds ten. The rule this guard holds: the downloads are named with their count, and a restore that hit the ten-row
// cap says how many rows it could not keep.
const assert = require('node:assert/strict');
const R = __dirname + '/';
require(R + 'round538-harness.cjs')(async ({ p, boot }) => {
  await p.setViewportSize({ width: 390, height: 844 });
  await boot();
  const rows = (pre, n, t0) => Array.from({ length: n }, (_, i) => ({ url: 'https://example.com/' + pre + i + '.mp4', kind: 'video', t: t0 + i * 1000 }));
  await p.evaluate((r) => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], later: [], hist: [] }));
    localStorage.setItem('vp-dl-hist', JSON.stringify(r));
  }, rows('a', 10, 1798185000000));
  await boot();
  const held = () => p.evaluate(() => { try { return (JSON.parse(localStorage.getItem('vp-dl-hist') || '[]') || []).length; } catch (e) { return 'unparsable'; } });
  const said = () => p.evaluate(() => { const m = document.getElementById('libBackupMsg'); return m ? m.textContent.trim() : ''; });
  const fs = require('fs');
  const [d1] = await Promise.all([p.waitForEvent('download', { timeout: 15000 }), p.evaluate(() => document.getElementById('libExport').click())]);
  const text = fs.readFileSync(await d1.path(), 'utf8');
  assert.ok(text.indexOf('a9.mp4') !== -1, 'the backup carries the ten download rows it was taken with');

  // the device now holds eight different rows, so the restore can keep only two of the ten
  await p.evaluate((r) => { localStorage.setItem('vp-dl-hist', JSON.stringify(r)); }, rows('b', 8, 1798195000000));
  await boot();
  assert.equal(await held(), 8, 'the device holds its own eight download rows before the import');

  const [chooser] = await Promise.all([p.waitForEvent('filechooser', { timeout: 15000 }), p.click('#libImport')]);
  await chooser.setFiles({ name: 'backup.json', mimeType: 'application/json', buffer: Buffer.from(text) });
  const chip = await p.waitForSelector('#vpAskBg .vp-ask-row .chip', { state: 'visible', timeout: 8000 }).catch(() => null);
  if (chip) await p.evaluate(() => { const c = Array.from(document.querySelectorAll('#vpAskBg .vp-ask-row .chip')); c[c.length - 1].click(); });
  await p.waitForTimeout(400);
  /* Round 17311 (w3-storage): this slept 2.5 s and read #libBackupMsg once, and a settings restore reloads the page, so the
     read landed on the new document with the line not rebuilt yet - the guard called the card silent over an app that
     had said it all. Measured on the tip: the line reads "...full at 10: 8. Downloads restored: 2..." at 600 ms, and the
     same sentence is in vp-lastrestore.v1, which is the record the reload rebuilds from. It polls both through the
     reload, and only then reads the store. */
  let line = '';
  for (let i = 0; i < 40; i++) {
    try {
      const seen = await p.evaluate(() => {
        const m = document.getElementById('libBackupMsg');
        let last = '';
        try { const r = JSON.parse(localStorage.getItem('vp-lastrestore.v1') || 'null'); last = r ? String(r.line || '') + ' ' + String(r.text || '') : ''; } catch (e) {}
        return ((m ? m.textContent : '') + ' ' + last).replace(/\s+/g, ' ').trim();
      });
      if (seen && seen.length > line.length) line = seen;
      if (/Downloads restored: 2\./.test(line)) break;
    } catch (e) { /* the reload can destroy the context mid-read */ }
    await p.waitForTimeout(250);
  }
  await p.waitForTimeout(600);
  const after = await held().catch(() => -1);
  const problems = [];
  if (after !== 10) problems.push('the restore did not fill the ten-row list: ' + JSON.stringify(after));
  if (!/Downloads restored: 2\./.test(line)) problems.push('the card did not name the downloads with their count: ' + JSON.stringify(line));
  if (!/full at 10/.test(line) || !/\b8\b/.test(line)) problems.push('the card did not say how many rows the ten-row cap dropped: ' + JSON.stringify(line));
  if (problems.length) {
    console.error('Round 14467: FAIL - the downloads cap does not say what it dropped:\n  ' + problems.join('\n  '));
    process.exit(1);
  }
  console.log('PASS the downloads cap says what it dropped (' + JSON.stringify(line) + ')');
  process.exit(0);
}).catch((e) => { console.error('Round 14467: FAIL - ' + (e && e.message || e)); process.exit(1); });

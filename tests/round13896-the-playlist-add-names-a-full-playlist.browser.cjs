// Round 13896 (playlists lane, UI): the add-to-playlist popover answers a full playlist with "skipped (already there or full)",
// so a person whose playlist is at its cap cannot tell the cap from a duplicate. The full case gets the app's own words.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true, plMany333: true }));
    const full = [];
    for (let i = 1; i <= 50; i++) full.push({ id: 'm' + String(i).padStart(10, '0'), title: 'Mine ' + i });
    const mix = [
      { id: 'xnewone0001', title: 'New One' },
      { id: 'xnewtwo0001', title: 'New Two' },
      { id: 'xnewthree01', title: 'New Three' }
    ];
    localStorage.setItem('vp-playlists.v1', JSON.stringify([{ name: 'Mine', items: full }, { name: 'Mix', items: mix }]));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], later: [], hist: [] }));
  });
  await boot();
  await p.waitForFunction(() => window.__vpMainOk325);
  await p.waitForTimeout(600);
  await p.evaluate(() => {
    const b = Array.prototype.slice.call(document.querySelectorAll('#plList button'))
      .filter(x => (x.getAttribute('aria-label') || '').indexOf('Show the videos in this playlist: Mix') >= 0)[0];
    if (b) b.click();
  });
  await p.waitForFunction(() => document.querySelectorAll('#plList .plv-box .plv-row[data-vid]').length > 0, null, { timeout: 5000 });
  await p.waitForTimeout(600);
  await p.evaluate(() => { const b = document.getElementById('plManyAll333'); if (b) b.click(); });
  await p.waitForTimeout(300);
  await p.evaluate(() => { const b = document.getElementById('plManyPl333'); if (b) b.click(); });
  await p.waitForTimeout(500);
  const opened = await p.evaluate(() => document.querySelectorAll('.pl-pop').length);
  assert.equal(opened, 1, 'the add-to-playlist popover opens from the bar');
  const clicked = await p.evaluate(() => {
    const rows = Array.prototype.slice.call(document.querySelectorAll('.pl-pop-row'));
    const row = rows.filter(r => /Mine/.test(r.textContent || ''))[0];
    if (!row) return 'no row';
    row.click();
    return 'clicked';
  });
  assert.equal(clicked, 'clicked', 'the popover lists the playlist that is full: ' + clicked);
  await p.waitForTimeout(800);
  const after = await p.evaluate(() => {
    const t = document.getElementById('vpToast');
    const mine = (JSON.parse(localStorage.getItem('vp-playlists.v1') || '[]') || []).filter(x => x.name === 'Mine')[0];
    return { toast: t ? (t.textContent || '').trim() : '', mine: mine ? mine.items.length : -1 };
  });
  console.log('READING after: ' + JSON.stringify(after));
  assert.equal(after.mine, 50, 'the full playlist stays at its cap: ' + JSON.stringify(after));
  assert.match(after.toast, /A playlist holds up to 50 videos - the other 3 were left out\./, 'and names the videos the cap kept out: ' + JSON.stringify(after.toast));
  assert.doesNotMatch(after.toast, /already there or full/, 'and does not offer two causes at once: ' + JSON.stringify(after.toast));
});

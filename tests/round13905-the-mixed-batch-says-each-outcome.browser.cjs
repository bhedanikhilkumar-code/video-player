// Round 13905 (playlists lane, UI): a mixed batch says each outcome by name. Two videos went in, one was already there,
// one did not fit - and the duplicate clause must not keep offering "or full" once the cap has its own sentence.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true, plMany333: true }));
    const mine = [];
    for (let i = 1; i <= 47; i++) mine.push({ id: 'm' + String(i).padStart(10, '0'), title: 'Mine ' + i });
    mine.push({ id: 'xnewone0001', title: 'New One' });
    const mix = [
      { id: 'xnewone0001', title: 'New One' },
      { id: 'xnewtwo0001', title: 'New Two' },
      { id: 'xnewthree01', title: 'New Three' },
      { id: 'xnewfour001', title: 'New Four' }
    ];
    localStorage.setItem('vp-playlists.v1', JSON.stringify([{ name: 'Mine', items: mine }, { name: 'Mix', items: mix }]));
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
  const clicked = await p.evaluate(() => {
    const rows = Array.prototype.slice.call(document.querySelectorAll('.pl-pop-row'));
    const row = rows.filter(r => /Mine/.test(r.textContent || ''))[0];
    if (!row) return 'no row';
    row.click();
    return 'clicked';
  });
  assert.equal(clicked, 'clicked', 'the popover lists the playlist: ' + clicked);
  await p.waitForTimeout(800);
  const after = await p.evaluate(() => {
    const mine = ((JSON.parse(localStorage.getItem('vp-playlists.v1') || '[]') || []).filter(x => x.name === 'Mine')[0] || {});
    return { toast: (document.getElementById('vpToast') || {}).textContent || '', mine: (mine.items || []).length };
  });
  console.log('READING after: ' + JSON.stringify(after));
  assert.equal(after.mine, 50, 'the playlist stops at its cap: ' + JSON.stringify(after));
  assert.match(after.toast, /Added to "Mine": 2 videos added/, 'it says how many went in: ' + JSON.stringify(after.toast));
  assert.match(after.toast, /, 1 was already here/, 'and names the duplicate: ' + JSON.stringify(after.toast));
  assert.match(after.toast, /A playlist holds up to 50 videos - the other 1 was left out\./, 'and names the one the cap kept out: ' + JSON.stringify(after.toast));
  assert.doesNotMatch(after.toast, /already there or full/, 'and the duplicate clause no longer offers two causes: ' + JSON.stringify(after.toast));
});

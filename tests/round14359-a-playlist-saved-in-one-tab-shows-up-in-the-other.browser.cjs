/* Round 14359 (w12): a playlist saved in one tab shows up in the other, and neither save takes the other's away.
 *
 * The playlists store is written whole on every save, so two tabs on it are the shape where one tab's write can quietly
 * drop the other's playlist. Measured with two real tabs on one store: tab A saves the queue as "MixA" and tab B shows it
 * without a reload; tab B then saves its own "MixB" and both tabs hold both, before and after a reload of the tab that
 * saved first.
 *
 * Proved able to fail: with the playlists storage listener ignoring its key (`if (e.key !== PL_KEY) return;` disabled), the
 * guard goes red on "the other tab paints the row for the playlist this one saved" with 0 rows - the store is shared, so a
 * tab that never hears the change still reads it, and the row on screen is what tells the two apart.
 */
const assert = require('node:assert/strict');
const path = require('node:path');
const harness = require('./round538-harness.cjs');
const fake = require('./fake-player-iframe.cjs');
process.chdir(path.join(__dirname, '..'));

const G = { id: 'ccccccccccc', title: 'Gamma', url: 'https://www.youtube.com/watch?v=ccccccccccc' };

const ready = async (q) => {
  await q.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
  await q.waitForTimeout(400);
  await q.evaluate(() => {
    document.querySelectorAll('details').forEach((d) => { d.open = true; });
    const c = document.getElementById('controls');
    if (c) { c.hidden = false; c.removeAttribute('hidden'); c.style.display = 'flex'; }
  });
  await q.waitForTimeout(3000);
  await q.evaluate(() => { try { sessionStorage.removeItem('vp-undo-keep.v1'); } catch (e) {} const t = document.getElementById('vpToast'); if (t) t.classList.remove('show'); });
  await q.waitForTimeout(200);
};
const names = (q) => q.evaluate(() => {
  try {
    const pl = JSON.parse(localStorage.getItem('vp-playlists.v1') || '[]');
    const arr = Array.isArray(pl) ? pl : (Array.isArray(pl.playlists) ? pl.playlists : []);
    return arr.map((p) => p && (p.name || p.title));
  } catch (e) { return ['unreadable']; }
});
const rows = (q) => q.evaluate(() => [...document.querySelectorAll('#plList .pl-item')].length);

(async () => {
  await harness(async ({ p, c, origin }) => {
    await fake.install(p);
    await p.evaluate((g) => {
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en' }));
      localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [g], favs: [], later: [], hist: [] }));
      localStorage.removeItem('vp-playlists.v1');
    }, G);
    await p.reload({ waitUntil: 'domcontentloaded' });
    await ready(p);

    const B = await c.newPage();
    B.setDefaultTimeout(8000);
    await fake.install(B);
    await B.goto(origin + '/', { waitUntil: 'domcontentloaded', timeout: 60000 });
    await ready(B);
    assert.deepEqual(await names(p), [], 'there is no playlist to begin with');

    // tab A saves the queue as a playlist
    await p.fill('#plName', 'MixA');
    await p.click('#plSaveBtn');
    await p.waitForTimeout(900);
    assert.deepEqual(await names(p), ['MixA'], 'the first tab saved its playlist: ' + JSON.stringify(await names(p)));
    /* The row in the other tab is waited for, not read once after a sleep: measured on the tip at 2026-01-01 03:53 IST, the
       assertion compared 0 rows while the message it built one read later said "1 row(s)" - the paint arrives just after the
       900 ms sleep. The claim is that the other tab paints the row, so the guard waits for the paint and then asserts it. */
    try { await B.waitForFunction(() => document.querySelectorAll('#plList .pl-item').length >= 1, null, { timeout: 8000 }); } catch (e) {}
    const painted = await rows(B);
    assert.equal(painted, 1,
      'the other tab paints the row for the playlist this one saved: ' + painted + ' row(s)');
    assert.deepEqual(await names(B), ['MixA'],
      'and reads it from the store without a reload: ' + JSON.stringify(await names(B)));

    // tab B saves one of its own
    await B.fill('#plName', 'MixB');
    await B.click('#plSaveBtn');
    await B.waitForTimeout(900);
    assert.deepEqual((await names(B)).slice().sort(), ['MixA', 'MixB'], 'the second tab holds both: ' + JSON.stringify(await names(B)));
    assert.deepEqual((await names(p)).slice().sort(), ['MixA', 'MixB'],
      'and the first tab does not lose its own or the other one: ' + JSON.stringify(await names(p)));

    await p.waitForTimeout(1500);
    assert.deepEqual((await names(p)).slice().sort(), ['MixA', 'MixB'], 'still both a moment later');
    assert.equal(await rows(p), 2, 'both rows are painted in the first tab: ' + (await rows(p)));
    assert.equal(await rows(B), 2, 'and in the second: ' + (await rows(B)));

    await p.reload({ waitUntil: 'domcontentloaded' });
    await ready(p);
    assert.deepEqual((await names(p)).slice().sort(), ['MixA', 'MixB'], 'both survive a reload of the tab that saved first');

    console.log('PASS a playlist saved in one tab shows up in the other, and two saves leave both playlists in place');
  });
})();

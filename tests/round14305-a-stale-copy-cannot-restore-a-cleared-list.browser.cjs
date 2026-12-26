/* Round 14305 (w12): a tab that never saw a clear still cannot put the cleared rows back.
 *
 * The ten-second reassert in the library's storage listener is what makes a clear stick across tabs (round 14221), and round
 * 14298 taught it to keep a row another tab saved on purpose. That leaves the other half load-bearing and untested: a copy
 * written by a tab that never saw the clear must still lose the cleared rows. This guard writes exactly that copy - the
 * library's own bytes with the rows back and no clear mark in them - from the second tab, and checks that the first tab drops
 * them and that the store ends up empty.
 *
 * Measured red on a tree with the reassert block removed: the store keeps the row the stale copy carried. */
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
  await q.waitForTimeout(3200);
  await q.evaluate(() => { try { sessionStorage.removeItem('vp-undo-keep.v1'); } catch (e) {} const t = document.getElementById('vpToast'); if (t) t.classList.remove('show'); });
  await q.waitForTimeout(300);
};
const favs = (q) => q.evaluate(() => { try { const s = JSON.parse(localStorage.getItem('vp-library.v1') || '{}'); return (s.favs || []).map((x) => x.id); } catch (e) { return ['unreadable']; } });

(async () => {
  await harness(async ({ p, c, origin }) => {
    await fake.install(p);
    await p.evaluate((g) => {
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en' }));
      localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [g], later: [], hist: [] }));
    }, G);
    await p.reload({ waitUntil: 'domcontentloaded' });
    await ready(p);

    const B = await c.newPage();
    B.setDefaultTimeout(8000);
    await fake.install(B);
    await B.goto(origin + '/', { waitUntil: 'domcontentloaded', timeout: 60000 });
    await ready(B);
    assert.deepEqual(await favs(p), [G.id], 'the favourite is there to begin with');

    // tab A removes the last favourite: the list is empty, which the library records as a clear
    await p.locator('#favList').locator('button', { hasText: /^Remove$/ }).first().click();
    await p.waitForTimeout(700);
    assert.deepEqual(await favs(p), [], 'the list is empty');
    const marked = await p.evaluate(() => { try { return JSON.parse(localStorage.getItem('vp-library.v1') || '{}').cleared7472 || null; } catch (e) { return null; } });
    assert.ok(marked && typeof marked.favs === 'number', 'the clear is written into the store: ' + JSON.stringify(marked));

    // a tab that never saw the clear writes the list back: the same bytes without the clear mark in them
    await B.evaluate((g) => {
      const cur = JSON.parse(localStorage.getItem('vp-library.v1') || '{}');
      const stale = { queue: [], favs: [g], later: [], hist: [] };
      if (cur && typeof cur === 'object' && cur.qcur !== undefined) stale.qcur = cur.qcur;
      localStorage.setItem('vp-library.v1', JSON.stringify(stale));
    }, G);
    await p.waitForTimeout(1500);

    assert.deepEqual(await favs(p), [], 'the first tab drops the rows a copy that never saw the clear carried: ' + JSON.stringify(await favs(p)));
    assert.deepEqual(await favs(B), [], 'and the store the second tab reads says the same');
    const painted = await p.evaluate(() => /Gamma/.test((document.getElementById('favList') || {}).textContent || ''));
    assert.equal(painted, false, 'and the cleared row is not painted in the first tab');

    console.log('PASS a copy from a tab that never saw the clear still loses the cleared rows, and the store stays empty');
  });
})();

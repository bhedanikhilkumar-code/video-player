/* Round 14381 (w12): a clear in one tab and an import in the other both stand, and the clear's Undo does not take the
 * imported rows with it.
 *
 * The clear is a decision about the shared list and the import is a write of its own rows; both land in the same store in
 * the same instant. Measured with two real tabs: tab A clears a 2-row queue while tab B imports a 20-row backup. The queue
 * ends up holding the 20 imported rows in both tabs, A says "Queue cleared - Undo", B says "Imported 20 queued", and when
 * the person presses that Undo the two cleared rows come back in front of the imported ones - 22 rows, in both tabs, still
 * there after a reload.
 *
 * Nothing was broken; this is the pin, because the same shape has gone wrong elsewhere in this seam (a snapshot write that
 * replaced the list rather than merging into it).
 *
 * Proved able to fail: with the clear's own undo made to restore nothing, it goes red on "the cleared rows come back
 * first". A snapshot write there did NOT make it fail, because the other tab repairs the list back - the same repair that
 * makes several guards in this seam pin the visible outcome rather than the write. */
const assert = require('node:assert/strict');
const path = require('node:path');
const harness = require('./round538-harness.cjs');
const fake = require('./fake-player-iframe.cjs');
process.chdir(path.join(__dirname, '..'));

const G = { id: 'ccccccccccc', title: 'Gamma', url: 'https://www.youtube.com/watch?v=ccccccccccc' };
const D = { id: 'ddddddddddd', title: 'Delta', url: 'https://www.youtube.com/watch?v=ddddddddddd' };
const IMPORTED = 20;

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
const read = (q) => q.evaluate(() => {
  const out = {};
  try { const lib = JSON.parse(localStorage.getItem('vp-library.v1') || '{}'); out.queue = (lib.queue || []).map((x) => (x && x.id) || null); } catch (e) { out.queue = 'x'; }
  try { const t = document.getElementById('vpToast'); out.note = t ? (t.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 90) : null; } catch (e) {}
  try { const m = document.getElementById('libBackupMsg'); out.line = m ? (m.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 90) : null; } catch (e) {}
  try { out.painted = document.querySelectorAll('#queueList li').length; } catch (e) {}
  return out;
});

(async () => {
  await harness(async ({ p, c, origin }) => {
    await fake.install(p);
    await p.evaluate((o) => {
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en' }));
      localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [o.g, o.d], favs: [], later: [], hist: [] }));
    }, { g: G, d: D });
    await p.reload({ waitUntil: 'domcontentloaded' });
    await ready(p);

    const B = await c.newPage();
    B.setDefaultTimeout(8000);
    await fake.install(B);
    await B.goto(origin + '/', { waitUntil: 'domcontentloaded', timeout: 60000 });
    await ready(B);
    assert.deepEqual((await read(p)).queue, [G.id, D.id], 'the queue starts with its two rows');

    await p.evaluate(() => { window.vpConfirm = async () => true; });
    await B.evaluate(() => { window.vpConfirm = async () => true; });
    const rows = [];
    for (let i = 0; i < IMPORTED; i++) rows.push({ id: 'zz' + String(i).padStart(9, '0'), title: 'Imported ' + i, ts: Date.now() - i * 1000 });
    const buf = Buffer.from(JSON.stringify({ queue: rows, favourites: [], later: [], hist: [] }), 'utf8');

    // A clears the queue and B imports its backup in the same instant
    await Promise.all([
      p.evaluate(() => { const b = document.getElementById('clearQueueBtn'); if (b) b.click(); }),
      B.setInputFiles('#libImportFile', { name: 'backup.json', mimeType: 'application/json', buffer: buf }),
    ]);
    await p.waitForTimeout(1000);
    await p.evaluate(() => {
      const bg = document.getElementById('vpAskBg');
      const b = bg && [...bg.querySelectorAll('button')].find((x) => /^(clear|delete|remove|yes|ok)\b/i.test((x.textContent || '').trim()));
      if (b) b.click();
    });
    await p.waitForTimeout(2000);

    const imported = rows.map((r) => r.id);
    const a1 = await read(p), b1 = await read(B);
    assert.deepEqual(a1.queue, imported, 'the queue holds the imported rows after both actions: ' + JSON.stringify(a1.queue.slice(0, 3)));
    assert.deepEqual(b1.queue, imported, 'and the importing tab reads the same');
    assert.match(a1.note || '', /Queue cleared/i, 'the clearing tab still says what it did: ' + JSON.stringify(a1.note));
    assert.match(b1.line || '', /Imported 20 queued/i, 'and the importing tab says what it took: ' + JSON.stringify(b1.line));

    // the Undo the clear still offers brings its own rows back without taking the imported ones
    const undo = p.locator('#vpToast .vp-undo');
    assert.equal(await undo.count(), 1, 'the clear still offers its Undo');
    await undo.first().click();
    await p.waitForTimeout(1500);

    const a2 = await read(p), b2 = await read(B);
    assert.deepEqual(a2.queue.slice(0, 2), [G.id, D.id], 'the cleared rows come back first: ' + JSON.stringify(a2.queue.slice(0, 3)));
    assert.equal(a2.queue.length, 2 + IMPORTED, 'and every imported row is still there: ' + a2.queue.length);
    assert.deepEqual(b2.queue, a2.queue, 'the other tab reads the same list');
    assert.equal(a2.painted, 2 + IMPORTED, 'and the tab paints every row: ' + a2.painted);

    await p.waitForTimeout(1500);
    assert.deepEqual((await read(p)).queue, a2.queue, 'the list settles');

    await p.reload({ waitUntil: 'domcontentloaded' });
    await ready(p);
    const after = await read(p);
    assert.deepEqual(after.queue, a2.queue, 'and a reload keeps both the restored rows and the imported ones');
    assert.equal(after.painted, 2 + IMPORTED, 'the rows are painted after the reload too: ' + after.painted);

    console.log('PASS a clear in one tab and an import in the other both stand, and the clear Undo adds its rows back without taking the imported ones');
  });
})();

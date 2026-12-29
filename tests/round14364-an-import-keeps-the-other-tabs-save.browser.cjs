/* Round 14364 (w12): an import in one tab does not swallow what the other tab saves at the same moment.
 *
 * The backup import merges a file into the library the store holds, and a second tab can write to that same store while the
 * merge is running. Measured with two real tabs: tab A imports a 500-row backup while tab B saves a video to favourites in
 * the same instant. B's save is in the store in both tabs, the import's rows are there too (up to the queue's own 50-row
 * cap), no id appears twice, and both tabs still agree after a reload of the tab that imported.
 *
 * Proved able to fail: with the import's change handler returning early (the import does nothing), it goes red on "the
 * import put rows in the queue" with 2. Two other edits were tried and did NOT make it fail, and that is worth writing down:
 * an import that wipes the favourites list before merging, and one that swallows the other tab's row, are both repaired back
 * by the second tab's own copy. So this guard pins the outcome a person sees - a save that survives an import - and it
 * catches an import that stops merging, not every way a write could go wrong underneath.
 */
const assert = require('node:assert/strict');
const path = require('node:path');
const harness = require('./round538-harness.cjs');
const fake = require('./fake-player-iframe.cjs');
process.chdir(path.join(__dirname, '..'));

const G = { id: 'ccccccccccc', title: 'Gamma', url: 'https://www.youtube.com/watch?v=ccccccccccc' };
const D = { id: 'ddddddddddd', title: 'Delta', url: 'https://www.youtube.com/watch?v=ddddddddddd' };
const E = { id: 'eeeeeeeeeee', title: 'Epsilon', url: 'https://www.youtube.com/watch?v=eeeeeeeeeee' };
const CAP = 50;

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
  try { const lib = JSON.parse(localStorage.getItem('vp-library.v1') || '{}'); out.queue = (lib.queue || []).map((x) => (x && x.id) || null); out.favs = (lib.favs || []).map((x) => (x && x.id) || null); } catch (e) { out.err = String(e.message); }
  try { const t = document.getElementById('vpToast'); out.note = t ? (t.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 90) : null; } catch (e) {}
  return out;
});

(async () => {
  await harness(async ({ p, c, origin }) => {
    await fake.install(p);
    await p.evaluate((o) => {
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en' }));
      localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [o.g, o.d], favs: [o.e], later: [], hist: [o.g] }));
    }, { g: G, d: D, e: E });
    await p.reload({ waitUntil: 'domcontentloaded' });
    await ready(p);

    const B = await c.newPage();
    B.setDefaultTimeout(8000);
    await fake.install(B);
    await B.goto(origin + '/', { waitUntil: 'domcontentloaded', timeout: 60000 });
    await ready(B);
    const before = await read(p);
    assert.deepEqual(before.queue, [G.id, D.id], 'the queue is there to begin with');
    assert.deepEqual(before.favs, [E.id], 'and the favourite the other tab will add to is not there yet');

    // the import asks before it merges; both tabs answer it
    await p.evaluate(() => { window.vpConfirm = async () => true; });
    await B.evaluate(() => { window.vpConfirm = async () => true; });

    const rows = [];
    for (let i = 0; i < 500; i++) rows.push({ id: 'zz' + String(i).padStart(9, '0'), title: 'Imported ' + i, ts: Date.now() - i * 1000 });
    const buf = Buffer.from(JSON.stringify({ queue: rows, favourites: [{ id: E.id, title: E.title, ts: Date.now() }], later: [], hist: [] }), 'utf8');

    // A imports the file and B saves a video to favourites in the same instant
    await p.setInputFiles('#libImportFile', { name: 'backup.json', mimeType: 'application/json', buffer: buf });
    await B.locator('#histList button[aria-label^="☆ Save"]').first().click();
    await p.waitForTimeout(2500);

    const saidInB = await read(B);
    assert.match(saidInB.note || '', /Added to favourites/i, 'the second tab says the row was saved: ' + JSON.stringify(saidInB.note));

    const a1 = await read(p), b1 = await read(B);
    assert.ok(a1.favs.includes(G.id), 'the save the other tab made is in the library: ' + JSON.stringify(a1.favs));
    assert.ok(a1.favs.includes(E.id), 'and the favourite the import carried is there too: ' + JSON.stringify(a1.favs));
    assert.ok(b1.favs.includes(G.id), 'the second tab reads its own save: ' + JSON.stringify(b1.favs));

    assert.ok(a1.queue.length > 2, 'the import put rows in the queue: ' + a1.queue.length);
    assert.ok(a1.queue.length <= CAP, 'and the queue keeps its own cap of ' + CAP + ': ' + a1.queue.length);
    assert.ok(a1.queue.includes('zz000000000'), 'the first imported row is there: ' + JSON.stringify(a1.queue.slice(0, 4)));
    assert.equal(new Set(a1.queue).size, a1.queue.length, 'no id sits in the queue twice: ' + JSON.stringify(a1.queue));
    assert.deepEqual(b1.queue, a1.queue, 'both tabs hold the same queue');

    await p.waitForTimeout(1500);
    assert.deepEqual((await read(p)).queue, a1.queue, 'the queue settles to the same rows');
    assert.deepEqual((await read(p)).favs, a1.favs, 'and the favourites do too');

    await p.reload({ waitUntil: 'domcontentloaded' });
    await ready(p);
    const after = await read(p);
    assert.deepEqual(after.queue, a1.queue, 'a reload keeps the imported queue');
    assert.ok(after.favs.includes(G.id), 'and the save the other tab made survives the reload: ' + JSON.stringify(after.favs));

    console.log('PASS an import in one tab keeps the save the other tab makes at the same moment, merges its own rows, and both tabs agree after a reload');
  });
})();

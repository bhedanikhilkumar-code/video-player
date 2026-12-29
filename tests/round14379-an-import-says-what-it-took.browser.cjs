/* Round 14379 (w12): an import says what it took and what it could not, and both tabs show what landed.
 *
 * The import merges a file into the library the store holds, and the queue keeps its own cap of 50 rows. Measured with a
 * 500-row backup imported into a 2-row queue: the import's own line reads "Imported 48 queued, 0 favourites and 0
 * playlists. Not added because the queue is full at 50: 452." - the rows that landed, and the rows the cap refused, in one
 * sentence. Both tabs paint the 50 rows without a reload, and the tab that imported still paints them after one.
 *
 * Nothing here was broken; this is the pin for the half round 14364 did not cover (that guard checks the store both tabs
 * read, this one checks the sentence a person reads and the rows a person sees). */
const assert = require('node:assert/strict');
const path = require('node:path');
const harness = require('./round538-harness.cjs');
const fake = require('./fake-player-iframe.cjs');
process.chdir(path.join(__dirname, '..'));

const G = { id: 'ccccccccccc', title: 'Gamma', url: 'https://www.youtube.com/watch?v=ccccccccccc' };
const D = { id: 'ddddddddddd', title: 'Delta', url: 'https://www.youtube.com/watch?v=ddddddddddd' };
const CAP = 50;
const FILE_ROWS = 500;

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
const painted = (q) => q.evaluate(() => ({ queue: document.querySelectorAll('#queueList li').length }));
const line = (q) => q.evaluate(() => { const m = document.getElementById('libBackupMsg'); return m ? (m.textContent || '').replace(/\s+/g, ' ').trim() : null; });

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
    assert.equal((await painted(p)).queue, 2, 'the queue starts with its two rows');

    await p.evaluate(() => { window.vpConfirm = async () => true; });
    const rows = [];
    for (let i = 0; i < FILE_ROWS; i++) rows.push({ id: 'zz' + String(i).padStart(9, '0'), title: 'Imported ' + i, ts: Date.now() - i * 1000 });
    const buf = Buffer.from(JSON.stringify({ queue: rows, favourites: [], later: [], hist: [] }), 'utf8');
    await p.setInputFiles('#libImportFile', { name: 'backup.json', mimeType: 'application/json', buffer: buf });
    await p.waitForTimeout(2500);

    const said = await line(p);
    assert.ok(said && /Imported 48 queued/.test(said),
      'the import says how many rows it took, up to the queue cap: ' + JSON.stringify(said));
    assert.ok(/queue is full at 50: 452/.test(said),
      'and names the rows the cap refused instead of dropping them in silence: ' + JSON.stringify(said));

    const a = await painted(p), b = await painted(B);
    assert.equal(a.queue, CAP, 'the tab that imported paints the full queue: ' + a.queue);
    assert.equal(b.queue, CAP, 'and the other tab paints it too, without a reload: ' + b.queue);

    await p.waitForTimeout(1500);
    assert.equal((await painted(p)).queue, CAP, 'the rows stay painted');

    await p.reload({ waitUntil: 'domcontentloaded' });
    await ready(p);
    assert.equal((await painted(p)).queue, CAP, 'and they are still painted after a reload');

    console.log('PASS an import says how many rows it took and how many the cap refused, and both tabs paint what landed');
  });
})();

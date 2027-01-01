/* Round 17343 (downloader): the import says only what it knows - a file whose rows were cleared after it was taken did not
 * "already sit in this library".
 *
 * Round 14417 made a clear a decision: a backup taken before it does not bring those rows back. The card then explains
 * itself with "{n} rows were cleared after this backup was taken, so they were not added back." - and in front of that
 * explanation it still printed "Nothing new was added to your lists - this library already held every row in that file."
 * Measured on the tip 2026-01-01 04:01 IST: a 2-row queue was cleared, a 20-row backup whose rows were NEVER in the library
 * was imported, and the card said the library already held every row of a file whose rows it had never held. The two
 * sentences also contradict each other: rows that were "already held" are not rows that were "cleared and not added back".
 *
 * The first clause says nothing now in that case; the reason that is true - the clear - is the one that is printed.
 */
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
const line = (q) => q.evaluate(() => ((document.getElementById('libBackupMsg') || {}).textContent || '').replace(/\s+/g, ' ').trim());
const queue = (q) => q.evaluate(() => {
  try { return (JSON.parse(localStorage.getItem('vp-library.v1') || '{}').queue || []).map((x) => (x && x.id) || null); } catch (e) { return 'x'; }
});

(async () => {
  await harness(async ({ p }) => {
    await fake.install(p);
    await p.evaluate((o) => {
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en' }));
      localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [o.g, o.d], favs: [], later: [], hist: [] }));
      localStorage.removeItem('vp-playlists.v1');
    }, { g: G, d: D });
    await p.reload({ waitUntil: 'domcontentloaded' });
    await ready(p);
    assert.deepEqual(await queue(p), [G.id, D.id], 'the queue starts with its two rows');

    // the person clears the queue: a decision, and the store keeps the mark of it
    await p.evaluate(() => { window.vpConfirm = async () => true; });
    await p.evaluate(() => { const b = document.getElementById('clearQueueBtn'); if (b) b.click(); });
    await p.waitForTimeout(900);
    assert.deepEqual(await queue(p), [], 'the clear emptied the queue');
    const marked = await p.evaluate(() => {
      const s = JSON.parse(localStorage.getItem('vp-library.v1') || '{}');
      return s && s.cleared7472 && typeof s.cleared7472 === 'object' ? Object.keys(s.cleared7472) : [];
    });
    assert.ok(marked.length > 0, 'and the store carries the mark of the clear: ' + JSON.stringify(marked));

    // a backup taken before the clear, carrying twenty rows this library has never held
    const rows = [];
    for (let i = 0; i < IMPORTED; i++) rows.push({ id: 'zz' + String(i).padStart(9, '0'), title: 'Imported ' + i, ts: Date.now() - i * 1000 });
    const buf = Buffer.from(JSON.stringify({ queue: rows, favourites: [], later: [], hist: [] }), 'utf8');
    await p.setInputFiles('#libImportFile', { name: 'backup.json', mimeType: 'application/json', buffer: buf });
    await p.waitForTimeout(2500);

    const said = await line(p);
    const after = await queue(p);
    assert.deepEqual(after, [], 'the import adds nothing: the rows were cleared after the file was taken: ' + JSON.stringify(after.slice(0, 3)));
    assert.match(said, /Nothing new was added/i, 'the card says nothing new was added: ' + JSON.stringify(said));
    assert.match(said, new RegExp(IMPORTED + ' rows were cleared after this backup was taken', 'i'), 'and names the true reason: ' + JSON.stringify(said));
    assert.ok(!/already held every row/i.test(said),
      'and does not claim the library already held rows it never held: ' + JSON.stringify(said));

    /* The same sentence, the same lie, one reason over: a file whose rows were refused because a list is full. Measured on the
       tip 2026-01-01 05:46 IST with a 50-row queue (its cap) and a 3-row backup: the card said "this library already held every
       row in that file" and then, in the same line, "Not added because the queue is full at 50: 3." - the rows were not held,
       they were refused, and the two clauses cannot both be true. */
    await p.evaluate(() => {
      const rows = [];
      for (let i = 0; i < 50; i++) rows.push({ id: 'q' + String(i).padStart(10, '0'), title: 'Q' + i, url: 'https://www.youtube.com/watch?v=q' + String(i).padStart(10, '0') });
      localStorage.setItem('vp-library.v1', JSON.stringify({ queue: rows, favs: [], later: [], hist: [] }));
      localStorage.removeItem('vp-playlists.v1');
    });
    await p.reload({ waitUntil: 'domcontentloaded' });
    await ready(p);
    await p.evaluate(() => { window.vpConfirm = async () => true; });
    const full = [];
    for (let i = 0; i < 3; i++) full.push({ id: 'z' + String(i).padStart(10, '0'), title: 'Z' + i, url: 'https://www.youtube.com/watch?v=z' + String(i).padStart(10, '0') });
    await p.setInputFiles('#libImportFile', { name: 'full.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify({ queue: full, favourites: [], later: [], hist: [] }), 'utf8') });
    await p.waitForTimeout(2500);
    const capSaid = await line(p);
    const capQueue = await queue(p);
    assert.equal(capQueue.length, 50, 'the queue stays at its cap: ' + capQueue.length);
    assert.match(capSaid, /Not added because the queue is full at 50: 3/i, 'the card names the cap that refused them: ' + JSON.stringify(capSaid));
    assert.ok(!/already held every row/i.test(capSaid),
      'and does not claim the library already held rows it refused: ' + JSON.stringify(capSaid));

    console.log('PASS the import of a backup taken before a clear says nothing was added and names the clear, without claiming the library already held the file');
  });
})();

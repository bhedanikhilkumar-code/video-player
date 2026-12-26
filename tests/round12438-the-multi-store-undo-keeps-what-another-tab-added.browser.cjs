// The multi-store undos (round 12438ING): "Keep one" on the repeated-titles card removes duplicate copies from the queue, the
// favourites and the playlists at once, and its Undo used to write every snapshot back - so a row another tab queued while
// the cleanup ran was lost. The queue keeps what arrived since by appending it; the sets keep what arrived since by adding
// what is missing.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, c, boot, origin }) => {
  await boot();
  const seed = async () => {
    await p.evaluate(() => {
      localStorage.clear();
      localStorage.setItem('vp-tour.v1', '1');
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
      localStorage.setItem('vp-library.v1', JSON.stringify({
        hist: [],
        later: [{ id: 'eeeeeeeeeee', title: 'E' }],
        favs: [{ id: 'bbbbbbbbbbb', title: 'Same Title Here' }, { id: 'ccccccccccc', title: 'Same Title Here' }],
        queue: [{ id: 'aaaaaaaaaa1', title: 'A' }],
        qcur: 'aaaaaaaaaa1'
      }));
    });
    await p.reload();
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
    await p.waitForTimeout(900);
  };
  const store = () => p.evaluate(() => {
    const l = JSON.parse(localStorage.getItem('vp-library.v1'));
    return { queue: l.queue.map((r) => r.id), favs: (l.favs || []).map((r) => r.id) };
  });
  await seed();
  const before = await store();
  assert.deepEqual(before.favs.length, 2, 'two favourites with the same title are seeded');

  const clicked = await p.evaluate(() => {
    const card = document.querySelector('#repeatCard');
    if (card) card.open = true;
    const rows = document.querySelector('#rtRows');
    if (!rows) return 'no rows';
    const b = rows.querySelector('button');
    if (!b) return 'no keep-one button';
    b.click();
    return 'clicked';
  });
  assert.equal(clicked, 'clicked', 'the repeated-titles card offers Keep one: ' + clicked);
  await p.waitForTimeout(700);
  const after = await store();
  assert.equal(after.favs.length, 1, 'the cleanup kept one copy: ' + JSON.stringify(after.favs));

  const B = await c.newPage();
  B.on('pageerror', () => {});
  await B.goto(origin + '/?cb=multi', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await B.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
  await B.waitForTimeout(700);
  const queued = await B.evaluate(() => {
    const row = document.querySelector('#laterList .lib-item[data-vid="eeeeeeeeeee"]');
    if (!row) return 'no later row';
    const b = row.querySelector('.q-add-chip');
    if (!b) return 'no chip';
    b.click();
    return 'clicked';
  });
  assert.equal(queued, 'clicked', 'the other tab queues a row: ' + queued);
  await B.waitForTimeout(700);

  await p.evaluate(() => { const b = document.querySelector('.vp-undo'); if (b) b.click(); });
  await p.waitForTimeout(900);
  const undone = await store();
  assert.deepEqual(undone.favs.length, 2, 'the Undo puts the removed copy back: ' + JSON.stringify(undone.favs));
  assert.deepEqual(undone.queue, ['aaaaaaaaaa1', 'eeeeeeeeeee'],
    'and it keeps the row another tab queued: ' + JSON.stringify(undone.queue));
  await B.close();
  console.log('PASS the multi-store undo keeps what another tab added (' + JSON.stringify(undone) + ')');
}).catch((e) => { console.error(e); process.exitCode = 1; });

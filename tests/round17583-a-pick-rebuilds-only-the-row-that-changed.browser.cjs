// Round 17583 (w13): a pick in a playlist deleted and rebuilt the pick box of every row in the open Videos box - one pick
// added 30 `.pl-pick-box333` nodes to a 30-video playlist. A box that already says what its row says is kept now; only a row
// that really changed gets a new one.
// This guard opens a 30-video playlist's Videos box, turns pick mode on, picks one row, and holds three things: the picked
// row's box says it is picked, every other row still has the very same box node it had before the pick, and the pick does
// not cost a whole-document rescan of the list.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, c, boot }) => {
  // A playlist of thirty videos, seeded before the page loads: the box this guard measures only exists when a playlist
  // has rows. Ids are eleven characters, which is what the app's own item validator accepts.
  await c.addInitScript(() => {
    const items = [];
    for (let i = 0; i < 30; i++) items.push({ id: ('plv' + i).padEnd(11, 'x').slice(0, 11), title: 'Playlist video ' + i });
    localStorage.setItem('vp-playlists.v1', JSON.stringify([{ name: 'Mix', items }]));
  });
  await boot();
  await p.waitForTimeout(1200);
  await p.locator('#plList .pl-item .plv-chip').first().click({ timeout: 20000 });
  await p.waitForTimeout(800);
  await p.locator('#plPickBtn333').first().click({ timeout: 20000 });
  await p.waitForTimeout(900);
  const boxes = await p.evaluate(() => document.querySelectorAll('#plList .plv-box .plv-row[data-vid] .pl-pick-box333').length);
  assert.ok(boxes >= 20, 'pick mode draws a box on every row of the open playlist (' + boxes + ' boxes)');

  const picked = await p.evaluate(async () => {
    const rows = [].slice.call(document.querySelectorAll('#plList .plv-box .plv-row[data-vid]'));
    rows.forEach((r, i) => { const b = r.querySelector('.pl-pick-box333'); if (b) b.dataset.guard17583 = String(i); });
    window.__added = 0;
    new MutationObserver((recs) => {
      for (const r of recs) for (const n of r.addedNodes) {
        if (n.nodeType === 1 && n.classList && n.classList.contains('pl-pick-box333')) window.__added++;
      }
    }).observe(document.getElementById('plList'), { childList: true, subtree: true });
    window.__scans = 0;
    const oq = Document.prototype.querySelectorAll;
    Document.prototype.querySelectorAll = function (s) {
      const r = oq.call(this, s);
      if (s === '#plList .plv-box .plv-row[data-vid]') window.__scans++;
      return r;
    };
    return rows.length;
  });
  await p.locator('#plList .plv-box .plv-row[data-vid] .plv-open').first().click({ timeout: 20000 });
  await p.waitForTimeout(700);
  const out = await p.evaluate(() => {
    const rows = [].slice.call(document.querySelectorAll('#plList .plv-box .plv-row[data-vid]'));
    const first = rows[0].querySelector('.pl-pick-box333');
    const others = rows.slice(1).map((r) => r.querySelector('.pl-pick-box333'));
    return {
      added: window.__added,
      scans: window.__scans,
      pickedOn: !!(first && first.classList.contains('on')),
      pickedPressed: first ? first.getAttribute('aria-pressed') : null,
      othersSame: others.every((b, i) => b && b.dataset.guard17583 === String(i + 1) && b.isConnected),
      others: others.length
    };
  });
  assert.equal(out.pickedOn, true, 'the picked row says it is picked');
  assert.equal(out.pickedPressed, 'true', 'and its box is pressed');
  assert.equal(out.othersSame, true, 'every other row keeps the very box it had (' + out.others + ' rows)');
  assert.ok(out.added <= 2, 'one pick rebuilds one row\'s box, not all of them (' + out.added + ' pick boxes added for '
    + picked + ' rows)');
  assert.ok(out.scans <= 1, 'one pick does not rescan the list more than once (' + out.scans + ' scans)');
  console.log('PASS one pick added ' + out.added + ' pick box(es) for ' + picked + ' rows, kept the other ' + out.others
    + ' boxes as the same nodes, and cost ' + out.scans + ' scan(s)');
});

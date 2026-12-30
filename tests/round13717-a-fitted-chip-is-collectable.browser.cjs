// Round 13717 (w15): every successful chip fit pushed a closure into window.__relang, and that closure captured the fit's own
// chip list - {el, name} objects holding the chip buttons. __relang is never pruned, so every chip ever fitted stayed alive after
// its row was repainted: 5 detached chip buttons at boot on a 200-row history, 110 after twenty repaints of the Recent row (the
// row holds five chips, so 105 of them are the row's own repaints kept alive), and the retainer path of a detached chip was
//   button.chip <- {el, name} <- Array <- closure scope (list) <- window.__relang
// This guard repaints that row twenty times and counts the chip buttons that survive, using CDP Runtime.queryObjects over
// HTMLButtonElement.prototype and releasing the object group after each count, so the instrument does not hold what it measures.
// The release is load-bearing: without it the first count's array pins every button on the page, and the rows a repaint replaces
// read as detached chips the page never leaked - measured as 1,648 where the true reading is 5.
const assert = require('node:assert');
const harness = require('./round538-harness.cjs');
const mkRows = (n, pre) => Array.from({ length: n }, (_, i) => ({ id: (pre + i.toString(36) + 'abcdefghijklmnop').slice(0, 11), title: 'Video ' + i + ' about a fairly ordinary subject', ts: Date.now() - i * 3600000, t: 20, dur: 600 }));
const REPS = Number(process.env.W15_REPS || 20);
const MARGIN = Number(process.env.W15_MARGIN || 24);

harness(async ({ p, c, boot }) => {
  await p.evaluate((data) => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', histCap395: 200 }));
    localStorage.setItem('vp-library.v1', JSON.stringify(data));
  }, { hist: mkRows(200, 'h'), favs: mkRows(60, 'f'), later: mkRows(40, 'l'), queue: mkRows(10, 'q') });
  const cdp = await c.newCDPSession(p);
  await boot();
  const countDetachedChips = async () => {
    await cdp.send('HeapProfiler.collectGarbage').catch(() => {});
    const proto = await cdp.send('Runtime.evaluate', { expression: 'HTMLButtonElement.prototype', objectGroup: 'w15count' });
    const objs = await cdp.send('Runtime.queryObjects', { prototypeObjectId: proto.result.objectId, objectGroup: 'w15count' });
    const r = await cdp.send('Runtime.callFunctionOn', {
      objectId: objs.objects.objectId, returnByValue: true,
      functionDeclaration: `function () {
        const all = this; let detached = 0, chips = 0;
        for (let i = 0; i < all.length; i++) { const b = all[i]; if (b && !b.isConnected) { detached++; if (b.className && String(b.className).indexOf('chip') >= 0) chips++; } }
        return { total: all.length, detached: detached, chips: chips };
      }` });
    // the count itself must not hold what it counts: the array of every button instance keeps each one alive, so it is released
    // before the next count, and a button the page replaced cannot look detached because the instrument pinned it.
    await cdp.send('Runtime.releaseObjectGroup', { objectGroup: 'w15count' }).catch(() => {});
    return r.result.value;
  };
  const before = await countDetachedChips();
  for (let i = 0; i < REPS; i++) {
    await p.evaluate(() => { const r = document.querySelector('#histList li.lib-item .lib-open'); if (r) r.click(); });
    await new Promise((r) => setTimeout(r, 700));
  }
  const after = await countDetachedChips();
  const growth = after.chips - before.chips;
  console.log('detached chip buttons: ' + before.chips + ' at boot, ' + after.chips + ' after ' + REPS + ' repaints, growth ' + growth + ', margin ' + MARGIN);
  assert.ok(before.chips >= 0 && after.total > 0, 'the instrument found no buttons at all, so it measured nothing');
  assert.ok(growth <= MARGIN, 'a fitted chip is not collectable: ' + growth + ' chip buttons stayed alive over ' + REPS + ' repaints of the Recent row, and the margin is ' + MARGIN + ' (the row holds 5 chips, so a page that keeps none grows by 0)');
  console.log('PASS round13717: a fitted chip is collectable - ' + growth + ' chip buttons retained over ' + REPS + ' repaints of a five-chip row');
});

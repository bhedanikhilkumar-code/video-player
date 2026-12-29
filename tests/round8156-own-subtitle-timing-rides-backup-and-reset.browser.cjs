/* Round 8156 (w2): the own subtitle row keeps a per-file timing in a store of its own (vp-suboff314.v1,
   round 8108) beside the <track> path's vp-suboff.v1 - and that store was in none of the four lists this app
   keeps for a store like it. Reset to default left a correction for every file (the exact defect round 6013
   fixed for its sibling), a backup carried none of them so a new phone lost them, the restore did not read
   them, and the storage panel could not even show they existed.
   Driven through the app's own chips: the store is written in the page, the backup export is read from the
   blob it hands the browser, then Reset to default is confirmed and the store is read again after the reload
   the reset performs. Nothing is seeded from an init script, because the reset reloads the page and a seed
   that runs on every navigation would put the store back and make the reset look broken. */
const assert = require('node:assert/strict');
require('./round445-harness.cjs')(async ({ p, errors }) => {
  const KEY = 'vp-suboff314.v1';
  const seed = () => p.evaluate((k) => { const row = {}; row['same-name.mp4|1000|1'] = 5; localStorage.setItem(k, JSON.stringify(row)); }, KEY);
  const read = () => p.evaluate((k) => localStorage.getItem(k), KEY);

  await seed();
  assert.ok(await read(), 'the store is written for this run');

  // The backup the export chip writes carries the store.
  const backup = await p.evaluate(async () => {
    const blobs = [];
    const orig = URL.createObjectURL;
    URL.createObjectURL = function (b) { blobs.push(b); return orig.call(URL, b); };
    document.getElementById('libExport').click();
    await new Promise((r) => setTimeout(r, 800));
    URL.createObjectURL = orig;
    return blobs[0] ? await blobs[0].text() : null;
  });
  assert.ok(backup, 'the backup chip wrote a file');
  assert.match(backup, /vp-suboff314\.v1/, 'the backup carries the own subtitle timings: ' + JSON.stringify(backup.slice(0, 200)));

  // Reset to default clears it, like its sibling, and the page reloads.
  await p.evaluate(() => { window.__probe8156 = 1; document.getElementById('resetAllBtn').click(); });
  await p.waitForTimeout(500);
  await p.evaluate(() => { const b = Array.from(document.querySelectorAll('#vpAskBg button')).find((x) => !/Cancel|रद्द/i.test(x.textContent)); if (b) b.click(); });
  await p.waitForFunction(() => typeof window.__probe8156 === 'undefined', null, { timeout: 20000 });
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 20000 });
  const after = await read();
  assert.equal(after, null, 'the reset cleared the own subtitle timings with the rest: ' + JSON.stringify(after));

  // Round 9156 (w2): this pin finished without a line of its own, so a batch that greps for PASS
  // counted it as not run. It says what it proved now.
  console.log('PASS round 8156: the own subtitle timings ride the backup, and Reset to default clears them with the rest');
});

// Run: node tests/round7654-storage-card-names-the-ledger.browser.cjs
// Round 7654: the restore ledger the app keeps on the device (round 7650) had no name in the Storage check's
// biggest-items list, so the one place a person sees their stored data listed it as "Other data
// (vp-lastrestore.v1)" - a raw key. Every other store is named there; this one is named too now.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.evaluate(() => {
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], later: [], hist: [] }));
    // big enough to sit among the five biggest items
    localStorage.setItem('vp-lastrestore.v1', JSON.stringify({ at: Date.now(), text: 'Imported 2 queued and 1 favourite. '.repeat(60) }));
  });
  await boot();
  await p.evaluate(() => { const b = document.getElementById('storChkBtn'); if (b) b.click(); });
  await p.waitForTimeout(400);
  const card = await p.evaluate(() => (document.getElementById('storChkPanel') || {}).textContent || '');
  assert.ok(/Biggest items:/.test(card), 'the card lists the biggest items; it showed ' + JSON.stringify(card.slice(0, 200)));
  // the list runs from "Biggest items:" up to the ledger line the card prints underneath it
  const list = card.slice(card.indexOf('Biggest items:'), card.lastIndexOf('Last restore:'));
  assert.ok(!/Other data \(vp-lastrestore\.v1\)/.test(card), 'no raw key anywhere in the card; the list showed ' + JSON.stringify(list.slice(0, 300)));
  assert.match(list, /Last restore/, 'the ledger row is named in the list; the list showed ' + JSON.stringify(list.slice(0, 300)));
  assert.deepEqual(errors, []);
  console.log('PASS the storage check names the restore ledger instead of showing its raw key');
}).catch(e => { console.error(e); process.exitCode = 1; });

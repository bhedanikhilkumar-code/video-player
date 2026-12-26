// Round 8252: the import's own bookkeeping - the restore ledger and the cleaned shelf written back - went straight to
// localStorage inside bare catches. A refused ledger meant the card said what came back and left no record of it; a
// refused shelf write meant the shelf showed fewer entries than the store held, the symptom round 8247 fixed.
// Both now go through the wrapper already in scope, so a refusal takes the card's "could not save" line and the page
// does not reload into a promise it cannot keep. Two imports, one per write, each asserting both halves.
const assert = require('node:assert/strict'), fs = require('node:fs');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await boot();
  if (await p.locator('#library').evaluate(e => e.classList.contains('sec-collapsed'))) await p.locator('#library .sec-toggle').click();
  const [dl] = await Promise.all([p.waitForEvent('download'), p.locator('#libExport').click()]);
  const base = JSON.parse(fs.readFileSync(await dl.path(), 'utf8'));
  const withSettings = (extra) => Object.assign({}, base, { settings: Object.assign({}, base.settings, extra) });
  // a queue row gives the restore a ledger line, a settings key makes the import reload to apply - both are needed
  // to reach the ledger write and the line the card shows before it reloads
  // a note gives the restore a ledger line; a raw settings key makes the import reload to apply, which is the
  // path where the card's line has to be honest before the reload
  const incoming = Object.assign({}, withSettings({ rawKeys: { 'vp-tips-off.v1': '1' } }), { queue: [{ id: 'aaaaaaaaaaa', title: 'x' }], notes: { aaaaaaaaaaa: 'a note' } });

  // 1. the restore ledger: refused, so the card must not claim a restore it cannot record, and must not reload
  await p.evaluate(() => {
    window.__probe8252 = 1;
    window.__orig8252 = Storage.prototype.setItem;
    Storage.prototype.setItem = function (k, v) {
      if (k === 'vp-lastrestore.v1') throw new DOMException('QuotaExceededError');
      return window.__orig8252.call(this, k, v);
    };
    window.vpConfirm = null;
    localStorage.removeItem('vp-lastrestore.v1');
  });
  await p.locator('#libImportFile').setInputFiles({ name: 'b.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(incoming)) });
  await p.waitForFunction(() => document.getElementById('libBackupMsg').textContent.length > 0);
  await p.waitForTimeout(2000);
  const ledger = await p.evaluate(() => ({ msg: document.getElementById('libBackupMsg').textContent, alive: window.__probe8252 === 1, store: localStorage.getItem('vp-lastrestore.v1') }));
  assert.equal(ledger.store, null, 'the refused ledger stored nothing: ' + JSON.stringify(ledger.store));
  assert.equal(ledger.alive, true, 'a refused ledger must not reload the page: ' + ledger.msg);
  assert.doesNotMatch(ledger.msg, /Settings restored/, 'the card must not promise a restore it cannot record: ' + ledger.msg);
  assert.match(ledger.msg, /storage is full or blocked/, 'it says what it could not save: ' + ledger.msg);

  // 2. the cleaned shelf: refused, so the store keeps what it had and the card says the write did not land
  await boot();
  await p.evaluate(() => {
    window.__probe8252 = 1;
    const orig = Storage.prototype.setItem;
    window.__orig8252 = orig;
    const good = (id) => ({ id, title: 'kept' });
    // seed a store holding one row the shelf refuses, the way a backup imported by an older build left it
    orig.call(localStorage, 'vp-archive388.v1', JSON.stringify([good('aaaaaaaaaaa'), good('bbbbbbbbbb'), { id: 'short', title: 'no' }]));
    Storage.prototype.setItem = function (k, v) {
      if (k === 'vp-archive388.v1') throw new DOMException('QuotaExceededError');
      return orig.call(this, k, v);
    };
    window.vpConfirm = null;
  });
  await p.locator('#libImportFile').setInputFiles({ name: 'b.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(incoming)) });
  await p.waitForFunction(() => document.getElementById('libBackupMsg').textContent.length > 0);
  await p.waitForTimeout(2000);
  const shelf = await p.evaluate(() => ({ msg: document.getElementById('libBackupMsg').textContent, alive: window.__probe8252 === 1, raw: localStorage.getItem('vp-archive388.v1') }));
  assert.equal(shelf.alive, true, 'a refused shelf write must not reload the page: ' + shelf.msg);
  assert.match(shelf.msg, /storage is full or blocked/, 'it says what it could not save: ' + shelf.msg);
  assert.equal(JSON.parse(shelf.raw).length, 3, 'and the store is left as it was, not half cleaned: ' + shelf.raw);
  assert.deepEqual(errors, []);
  console.log('PASS both of the import\'s own bookkeeping writes report a refusal instead of promising it landed');
}).catch(e => { console.error(e); process.exitCode = 1; });

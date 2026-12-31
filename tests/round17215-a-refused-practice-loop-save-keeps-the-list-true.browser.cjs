// Round 17215 (w3-storage): the practice-loop save was measured with vp-practice-loops.v1 refusing every write and it is
// honest today - the card says the storage line, no row is drawn and the store stays empty - but nothing held it, so a
// refactor could draw the row over a refused write and no guard would notice. This is that guard.
const assert = require('node:assert/strict');
const path = require('node:path');
const FILE = path.resolve(__dirname, 'round9218-thirty-seconds.mp4');
require('./round538-harness.cjs')(async ({ p, errors }) => {
  await p.evaluate(() => localStorage.clear());
  await p.reload({ waitUntil: 'load' });
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
  await p.setInputFiles('#lpFile', [FILE]);
  await p.waitForFunction(() => { const v = document.getElementById('lpVideo'); return v && v.duration > 0; }, null, { timeout: 20000 });
  const seek = async (t) => {
    await p.evaluate((tt) => { const v = document.getElementById('lpVideo'); if (v) { v.pause(); v.currentTime = tt; } }, t);
    await p.waitForTimeout(350);
  };
  await seek(2);
  await p.locator('#lpSetA').click().catch(() => {});
  await p.waitForTimeout(250);
  await seek(8);
  await p.locator('#lpSetB').click().catch(() => {});
  await p.waitForTimeout(350);
  const loop = await p.evaluate(() => (document.getElementById('lpLoopMsg') || {}).textContent || '');
  assert.match(loop, /Loop active/, 'premise: the A-B loop is set on the file - ' + JSON.stringify(loop));
  await p.evaluate(() => {
    const orig = Storage.prototype.setItem, origRm = Storage.prototype.removeItem;
    Storage.prototype.setItem = function (k, v) { if (k === 'vp-practice-loops.v1') throw new Error('QuotaExceededError'); return orig.apply(this, arguments); };
    Storage.prototype.removeItem = function (k) { if (k === 'vp-practice-loops.v1') throw new Error('QuotaExceededError'); return origRm.apply(this, arguments); };
  });
  await p.evaluate((n) => { const el = document.getElementById('practiceName'); if (el) { el.value = n; el.dispatchEvent(new Event('input', { bubbles: true })); } }, 'Refused loop');
  await p.locator('#practiceSave').click().catch(() => {});
  await p.waitForTimeout(1000);
  const out = await p.evaluate(() => ({
    store: (function () { try { return localStorage.getItem('vp-practice-loops.v1'); } catch (e) { return 'threw'; } })(),
    rows: document.querySelectorAll('#practiceList .row').length,
    toast: (document.getElementById('vpToast') || {}).textContent || '',
  }));
  assert.equal(out.store, null, 'a refused write leaves the store as it was: ' + JSON.stringify(out.store));
  assert.equal(out.rows, 0, 'no row is drawn for a loop the device does not hold: ' + out.rows);
  assert.match(out.toast, /Could not save: browser storage is full or blocked/, 'the card says the write was refused: ' + JSON.stringify(out.toast));
  assert.deepEqual(errors, []);
  console.log('PASS a refused practice-loop save says so and keeps the list true');
}).catch((e) => { console.error(e); process.exitCode = 1; });

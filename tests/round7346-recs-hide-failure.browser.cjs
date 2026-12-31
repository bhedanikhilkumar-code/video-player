// Hide on a recent-file row deleted the history entry inside an empty catch and always said "Hidden",
// so on a full storage the row came back and the app had claimed it was hidden.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.evaluate(() => {
    localStorage.setItem('vp-lphist.v1', JSON.stringify({ 'lesson one.mp4': { p: 3, t: 1700000000000, d: 900 } }));
    localStorage.setItem('vp-lp-pos.v1', JSON.stringify({ 'lesson one.mp4|2048': 120 }));
  });
  await boot();
  await p.waitForFunction(() => window.__vpMainOk325);
  const out = await p.evaluate(() => new Promise(resolve => {
    const orig = Storage.prototype.setItem;
    Storage.prototype.setItem = function (k, v) { if (k === 'vp-lphist.v1' || k === 'vp-lp-pos.v1') throw new Error('quota'); return orig.call(this, k, v); };
    const list = document.getElementById('lpRecsList505');
    const btn = list && list.querySelector('.pl-del');
    if (!btn) return resolve({ msg: 'no hide button', rows: list ? list.children.length : -1 });
    btn.click();
    setTimeout(() => {
      Storage.prototype.setItem = orig;
      resolve({ msg: (document.getElementById('lpRecsMsg505') || {}).textContent || '', rows: list.children.length, still: JSON.stringify(JSON.parse(localStorage.getItem('vp-lphist.v1') || '{}')).indexOf('lesson one') >= 0 });
    }, 500);
  }));
  assert.ok(out.rows >= 1, 'the row stays when it could not be hidden: ' + out.rows);
  assert.ok(out.still, 'the history entry stays on the device');
  assert.match(out.msg, /Could not hide/, 'the failure is reported: ' + out.msg.slice(0, 120));
  assert.deepEqual(errors, []);
  console.log('PASS hiding a recent file that cannot be written says so');
}).catch(e => { console.error(e); process.exitCode = 1; });

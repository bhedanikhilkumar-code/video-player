// Round 12301: Clear today removed vp-resume.v1 inside a catch that said nothing, set its own "the record is gone" flag
// whatever happened, hid the Continue card and said "1 video removed". A refused removal left the record in the store, so the
// card came back on the next open over a history the person was told was cleared. Observable: the line names the card that
// could not be removed and the card is not hidden over a record that is still there.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.evaluate(() => {
    localStorage.clear(); sessionStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], hist: [{ id: 'aaaaaaaaaa1', title: 'Row one', ts: Date.now() - 60000 }], later: [] }));
    localStorage.setItem('vp-resume.v1', JSON.stringify({ id: 'aaaaaaaaaa1', t: 42 }));
  });
  await boot();
  await p.waitForTimeout(900);
  assert.ok(await p.evaluate(() => localStorage.getItem('vp-resume.v1')), 'the device holds the resume record');
  await p.evaluate(() => {
    const real = Storage.prototype.removeItem;
    Storage.prototype.removeItem = function (k) { if (String(k) === 'vp-resume.v1') { const e = new Error('SecurityError'); e.name = 'SecurityError'; throw e; } return real.call(this, k); };
  });
  await p.evaluate(() => { const b = document.getElementById('histClrTodayBtn'); if (b) b.click(); });
  await p.waitForTimeout(700);
  const out = await p.evaluate(() => ({
    rec: localStorage.getItem('vp-resume.v1'),
    toast: ((document.getElementById('vpToast') || {}).textContent || '').replace(/\s+/g, ' ').trim(),
    boxHidden: (document.getElementById('resumeBox') || {}).hidden
  }));
  assert.ok(out.rec, 'the device really refused the removal: ' + String(out.rec));
  assert.match(out.toast, /Continue card|could not be removed/i, 'the line names what could not be removed: ' + out.toast.slice(0, 200));
  assert.equal(out.boxHidden, false, 'the Continue card is not hidden over a record that is still there');
  assert.deepEqual(errors, []);
  console.log('PASS a refused Clear today removal is named and the card stays');
}).catch(error => { console.error(error); process.exitCode = 1; });

// Round 12401: the Continue card's X hid the box and then removed the record inside a catch that said nothing, so a device
// that refused the removal kept the record and the card came back on the next open - the person had pressed X and been told
// nothing. Observable: the line names the record that could not be removed, and the card does not disappear over a record
// that is still there.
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
  const shown = await p.evaluate(() => { const b = document.getElementById('resumeBox'); return !!(b && !b.hidden); });
  assert.equal(shown, true, 'the Continue card is on screen to dismiss');
  await p.evaluate(() => {
    const real = Storage.prototype.removeItem;
    Storage.prototype.removeItem = function (k) { if (String(k) === 'vp-resume.v1') { const e = new Error('SecurityError'); e.name = 'SecurityError'; throw e; } return real.call(this, k); };
  });
  await p.evaluate(() => { const x = document.getElementById('resumeX'); if (x) x.click(); });
  await p.waitForTimeout(700);
  const out = await p.evaluate(() => ({
    rec: localStorage.getItem('vp-resume.v1'),
    toast: ((document.getElementById('vpToast') || {}).textContent || '').replace(/\s+/g, ' ').trim(),
    boxHidden: (document.getElementById('resumeBox') || {}).hidden
  }));
  assert.ok(out.rec, 'the device really refused the removal: ' + String(out.rec));
  assert.match(out.toast, /Continue|resume|could not be removed/i, 'the line names what could not be removed: ' + out.toast.slice(0, 200));
  assert.equal(out.boxHidden, false, 'the card does not disappear over a record that is still there');
  assert.deepEqual(errors, []);
  console.log('PASS a refused dismissal of the Continue card is named and the card stays');
}).catch(error => { console.error(error); process.exitCode = 1; });

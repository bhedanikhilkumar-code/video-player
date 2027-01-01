// Round 12200: Clear history hid the Continue card and said "History cleared" whatever the removal of the resume record
// did. A refused removal left the record in the store, so the card came back on the next open over a history the person was
// told was gone. Observable: the line names the card that could not be removed, the card stays visible, and the record is
// still in the store.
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
  await p.waitForTimeout(800);
  assert.ok(await p.evaluate(() => localStorage.getItem('vp-resume.v1')), 'the device holds the resume record');
  await p.evaluate(() => {
    const real = Storage.prototype.removeItem;
    Storage.prototype.removeItem = function (k) { if (String(k) === 'vp-resume.v1') { const e = new Error('SecurityError'); e.name = 'SecurityError'; throw e; } return real.call(this, k); };
  });
  await p.evaluate(() => { const b = document.getElementById('clearHistBtn'); if (b) b.click(); });
  /* Round 17232 (lane w27) repair: this guard never answered the "Clear the history?" confirm the clear now asks, so the
     handler stopped at the dialog and the line it looked for was never written - it has been red since the confirm was
     added, and the record and card assertions passed over a clear that never ran. It answers the dialog now, and waits for
     the line instead of one read 700 ms later. */
  await p.waitForSelector('#vpAskBg .vp-ask-row .chip', { timeout: 5000 }).catch(() => {});
  await p.evaluate(() => {
    const cs = Array.from(document.querySelectorAll('#vpAskBg .vp-ask-row .chip'));
    const b = cs.find((c) => /^Clear$/i.test((c.textContent || '').trim())) || cs[cs.length - 1];
    if (b) b.click();
  });
  await p.waitForFunction(() => {
    const t = document.getElementById('vpToast');
    return !!t && /Continue card|could not be removed/i.test(t.textContent || '');
  },null,  { timeout: 5000 }).catch(() => {});
  const out = await p.evaluate(() => ({
    rec: localStorage.getItem('vp-resume.v1'),
    toast: ((document.getElementById('vpToast') || {}).textContent || '').replace(/\s+/g, ' ').trim(),
    boxHidden: (document.getElementById('resumeBox') || {}).hidden
  }));
  assert.ok(out.rec, 'the device really refused the removal: ' + String(out.rec));
  assert.match(out.toast, /Continue card|could not be removed/i, 'the line names what could not be removed: ' + out.toast.slice(0, 200));
  assert.equal(out.boxHidden, false, 'the Continue card is not hidden over a record that is still there');
  assert.deepEqual(errors, []);
  console.log('PASS a refused resume-record removal is named and the card stays');
}).catch(error => { console.error(error); process.exitCode = 1; });

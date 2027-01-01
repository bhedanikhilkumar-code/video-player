// Round 12100: the passport export reads four stores through a helper that answers empty for a store it cannot read, so a
// video with a saved note on a device that refuses that read was told "Nothing saved for this video yet - add a moment, note
// or lyrics first." The person's note existed; the browser refused to hand it over. Observable: the line names the refused
// read instead of claiming nothing is saved.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.evaluate(() => {
    localStorage.clear(); sessionStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [{ id: 'aaaaaaaaaa1', title: 'Row one' }], favs: [], hist: [], later: [] }));
    localStorage.setItem('vp-notes.v1', JSON.stringify({ aaaaaaaaaa1: 'a note worth keeping' }));
  });
  await boot();
  await p.waitForTimeout(900);
  await p.evaluate(() => { const rows = Array.from(document.querySelectorAll('#qList li, #queueList li')); const r = rows[0]; if (r) (r.querySelector('button, .qtitle, span') || r).click(); });
  await p.waitForTimeout(1200);
  assert.ok(await p.evaluate(() => (JSON.parse(localStorage.getItem('vp-notes.v1') || '{}').aaaaaaaaaa1 || '')), 'the device holds the note');
  await p.evaluate(() => {
    const real = Storage.prototype.getItem;
    Storage.prototype.getItem = function (k) { if (String(k) === 'vp-notes.v1') { const e = new Error('SecurityError'); e.name = 'SecurityError'; throw e; } return real.call(this, k); };
  });
  await p.evaluate(() => { const b = document.getElementById('passExpBtn449'); if (b) b.click(); });
  await p.waitForTimeout(700);
  const msg = await p.evaluate(() => {
    const t = ((document.getElementById('vpToast') || {}).textContent || '').replace(/\s+/g, ' ').trim();
    const m = ((document.getElementById('passMsg449') || {}).textContent || '').replace(/\s+/g, ' ').trim();
    return (t + ' ' + m).trim();
  });
  assert.doesNotMatch(msg, /Nothing saved for this video yet/i, 'it does not claim nothing is saved when the read was refused: ' + msg.slice(0, 200));
  assert.match(msg, /could not read|blocking|refused/i, 'it names the refused read: ' + msg.slice(0, 200));
  assert.deepEqual(errors, []);
  console.log('PASS a refused passport read is named, not called nothing saved');
}).catch(error => { console.error(error); process.exitCode = 1; });

// Round 12716 (w3): when the refusal's own rollback write is refused too, the person was told "They are still in Watch
// later." - true of the screen and false of the store, because the archive write that would have to be undone was the
// one that failed. Both stores refusing is the condition, so this drives both: the archive key and the library key throw.
// Observable: the note says the rows are back on this screen and that the next open may still show them archived.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  const seed = () => p.evaluate(() => {
    localStorage.clear(); sessionStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    const now = Date.now();
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], hist: [], later: [{ id: 'aaaaaaaaaa1', title: 'Row one', ts: now - 60000 }, { id: 'bbbbbbbbbb2', title: 'Row two', ts: now - 30000 }] }));
    localStorage.removeItem('vp-archive388.v1');
  });
  const pickFirst = async () => {
    await p.evaluate(() => { const b = document.getElementById('laterManyBtn332'); if (b && b.getAttribute('aria-pressed') !== 'true') b.click(); });
    await p.waitForTimeout(400);
    await p.evaluate(() => { const li = Array.from(document.querySelectorAll('#laterList li'))[0]; const box = li && li.querySelector('.q-pick-box332, .cont-pick-box333, button'); if (box) box.click(); });
    await p.waitForTimeout(400);
  };
  await seed();
  await boot();
  await p.waitForTimeout(1400);
  await pickFirst();

  // Both stores refuse: the archive write that starts the move, and the library write that would put the rows back.
  await p.evaluate(() => {
    const real = Storage.prototype.setItem;
    Storage.prototype.setItem = function (k, v) {
      if (String(k) === 'vp-archive388.v1' || String(k) === 'vp-library.v1') {
        const e = new Error('QuotaExceededError'); e.name = 'QuotaExceededError'; throw e;
      }
      return real.call(this, k, v);
    };
  });
  await p.evaluate(() => { const b = document.getElementById('laterManyArch390'); if (b) b.click(); });
  const notes = [];
  for (let i = 0; i < 10; i++) {
    await p.waitForTimeout(300);
    const t = await p.evaluate(() => ((document.getElementById('vpToast') || {}).textContent || '').replace(/\s+/g, ' ').trim());
    if (t && notes.indexOf(t) < 0) notes.push(t);
  }
  assert.ok(notes.some(function (t) { return /device refused to put them back/.test(t); }),
    'the note says the rollback was refused too: ' + JSON.stringify(notes).slice(0, 400));
  assert.ok(!notes.some(function (t) { return /They are still in Watch later\.$/.test(t); }),
    'and it does not promise the store kept them: ' + JSON.stringify(notes).slice(0, 400));
  assert.deepEqual(errors, []);
  console.log('PASS a refused rollback says the rows are back on this screen only');
}).catch(error => { console.error(error); process.exitCode = 1; });

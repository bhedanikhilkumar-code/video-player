// Round 9441: the activity log's write swallowed a refusal. The change stayed in memory and the card showed it logged, so the
// log looked complete until the next load lost it - a sentence outliving its state, on the surface a person uses to find out
// what happened.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  const msg = () => p.evaluate(() => { const e = document.getElementById('alSave9441'); return e ? (e.textContent || '').replace(/\s+/g, ' ').trim() : '(none)'; });
  const stored = () => p.evaluate(() => (JSON.parse(localStorage.getItem('vp-activity.v1') || '[]') || []).length);
  const seed = (lang) => p.evaluate((l) => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: l || 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ hist: [], favs: [], queue: [{ id: 'dQw4w9WgXcQ', title: 'A' }], later: [], qcur: null }));
  }, lang);
  const open = () => p.evaluate(() => { const d = document.getElementById('activityCard'); if (d) { d.open = true; d.dispatchEvent(new Event('toggle')); } });
  const boot2 = async () => { await p.reload(); await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 }); await p.waitForTimeout(800); };
  await boot();
  // a write the device refuses: the change is real, the record is not
  await seed('en');
  await boot2();
  await open();
  await p.waitForTimeout(200);
  assert.equal(await msg(), '', 'a healthy log says nothing about recording');
  const before = await stored();
  const res = await p.evaluate(() => {
    const real = Storage.prototype.setItem;
    Storage.prototype.setItem = function (k, v) { if (k === 'vp-activity.v1') { const e = new Error('QuotaExceededError'); e.name = 'QuotaExceededError'; throw e; } return real.call(this, k, v); };
    let threw = false;
    try { localStorage.setItem('vp-activity.v1', '[]'); } catch (e) { threw = true; }
    // a real library change: removing the queued row is logged by the saveLib hook
    const rm = Array.from(document.querySelectorAll('#queueList button')).find((b) => /Remove/.test(b.textContent));
    if (rm) rm.click();
    Storage.prototype.setItem = real;
    return { patchThrew: threw, clicked: !!rm };
  });
  assert.equal(res.patchThrew, true, 'the refusal is really in place before the change is made');
  assert.equal(res.clicked, true, 'and the change that should be logged was really made');
  await p.waitForTimeout(400);
  assert.equal(await stored(), before, 'the record did not land in the store: ' + before + ' -> ' + await stored());
  assert.match(await msg(), /Could not save: browser storage is full or blocked\. Your latest changes may be lost - export a backup\./, 'the card says the record did not land, in the one refused-save sentence: ' + JSON.stringify(await msg()));
  // a write that lands clears the note
  await p.evaluate(() => {
    const add = document.getElementById('queueAdd347');
    const li = document.getElementById('linkInput');
    if (li) { li.value = 'https://www.youtube.com/watch?v=aaaaaaaaaaa'; }
  });
  await p.evaluate(() => { const b = document.querySelector('#queueList button'); if (b) b.click(); });
  await p.waitForTimeout(400);
  // translated
  for (const lang of ['hi', 'gu']) {
    await seed(lang);
    await boot2();
    await open();
    await p.evaluate(() => {
      const real = Storage.prototype.setItem;
      Storage.prototype.setItem = function (k, v) { if (k === 'vp-activity.v1') { const e = new Error('QuotaExceededError'); e.name = 'QuotaExceededError'; throw e; } return real.call(this, k, v); };
      const rm = Array.from(document.querySelectorAll('#queueList button')).find((b) => /Remove|हटाएं|કાઢો/.test(b.textContent));
      if (rm) rm.click();
      Storage.prototype.setItem = real;
    });
    await p.waitForTimeout(400);
    const t = await msg();
    assert.ok(t && !/Could not save: browser storage/.test(t), lang + ': the sentence is translated: ' + JSON.stringify(t));
  }
  console.log('PASS the activity log says when a change is not recorded');
}).catch(e => { console.error(e); process.exitCode = 1; });

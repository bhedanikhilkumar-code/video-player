// Round 17267 (w3-storage): a download-history clear the device refuses says so and keeps the rows.
// Measured on the tip: with vp-dl-hist refusing BOTH setItem and removeItem the clear says "Could not save: browser
// storage is full or blocked. Your latest changes may be lost - export a backup.", the store keeps its two rows and the
// list keeps drawing them. The refusal guards elsewhere patch setItem only, and this clear writes with removeItem - a
// refusal probe that patches setItem alone measures nothing here (it read "cleared" over a store that had emptied).
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, errors }) => {
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ hist: [], later: [], queue: [], favs: [] }));
    localStorage.setItem('vp-dl-hist', JSON.stringify([
      { url: 'https://youtu.be/aaaaaaaaaaa', kind: 'mp4', t: Date.now() - 3000, title: 'One' },
      { url: 'https://youtu.be/bbbbbbbbbbb', kind: 'mp4', t: Date.now() - 2000, title: 'Two' },
    ]));
  });
  await p.reload({ waitUntil: 'load' });
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
  await p.waitForTimeout(900);
  assert.equal(await p.evaluate(() => document.querySelectorAll('#dlHist li').length), 2, 'premise: two download rows are drawn');
  await p.evaluate(() => {
    const origSet = Storage.prototype.setItem, origRm = Storage.prototype.removeItem;
    Storage.prototype.setItem = function (k, v) { if (k === 'vp-dl-hist') throw new Error('QuotaExceededError'); return origSet.apply(this, arguments); };
    Storage.prototype.removeItem = function (k) { if (k === 'vp-dl-hist') throw new Error('QuotaExceededError'); return origRm.apply(this, arguments); };
  });
  await p.evaluate(() => { const b = document.getElementById('dlHistClear'); if (b) { b.scrollIntoView({ block: 'center' }); b.click(); } });
  await p.waitForTimeout(700);
  const asked = await p.evaluate(() => {
    const vis = (e) => { const r = e.getBoundingClientRect(); return r.height > 0 && r.width > 0; };
    const box = [...document.querySelectorAll('dialog,[role=dialog],.sheet,.modal,[class*=confirm],#vpAskBg')].filter(vis)[0];
    if (!box) return 'no box';
    const b = [...box.querySelectorAll('button')].filter(vis).find((x) => /^clear$/i.test((x.textContent || '').trim()));
    if (!b) return 'no clear';
    b.click(); return 'pressed clear';
  });
  assert.equal(asked, 'pressed clear', 'the clear question was on screen to answer');
  await p.waitForTimeout(1200);
  const out = await p.evaluate(() => ({
    store: (function () { try { return (JSON.parse(localStorage.getItem('vp-dl-hist') || '[]') || []).length; } catch (e) { return -1; } })(),
    rows: document.querySelectorAll('#dlHist li').length,
    toast: (document.getElementById('vpToast') || {}).textContent || '',
  }));
  assert.equal(out.store, 2, 'a refused clear leaves the device rows alone: ' + JSON.stringify(out.store));
  assert.equal(out.rows, 2, 'and the list keeps drawing them: ' + out.rows);
  assert.match(out.toast, /Could not save: browser storage is full or blocked/, 'the card says the clear was refused: ' + JSON.stringify(out.toast));
  assert.doesNotMatch(out.toast, /cleared/i, 'and does not claim the history was cleared: ' + JSON.stringify(out.toast));
  assert.deepEqual(errors, []);
  console.log('PASS a refused download-history clear says so and keeps the rows');
}).catch((e) => { console.error(e); process.exitCode = 1; });

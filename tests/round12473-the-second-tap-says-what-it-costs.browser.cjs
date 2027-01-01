// Round PENDING (worker 19), driven: the storage card's second tap destroys every row a list store holds since the last restore
// point, and the only place that said so was a code comment. For the two list stores the armed chip and the card's hint now say
// it on screen, and the clearing itself still works - and still refuses honestly when the browser blocks the removal.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  await boot();
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({
      hist: [], favs: [], later: [], queue: [{ id: 'qqqqqqqqqq1', title: 'Q1' }, { id: 'qqqqqqqqqq2', title: 'Q2' }, { id: 'qqqqqqqqqq3', title: 'Q3' }], qcur: 'qqqqqqqqqq1'
    }));
    localStorage.setItem('vp-playlists.v1', JSON.stringify([{ name: 'PL1', items: [] }]));
  });
  await p.reload();
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
  await p.waitForTimeout(400);

  const arm = async (key) => p.evaluate((k) => {
    const c = document.querySelector('#storageRows298');
    const r = c && [...c.children].find((x) => (x.textContent || '').indexOf(k) >= 0);
    if (!r) return 'no row';
    const b = [...r.querySelectorAll('button')].find((x) => /clear/i.test(x.textContent || ''));
    if (!b) return 'no chip';
    b.click();
    // the card repaints, so read the labels from the live card, not from the row element that is now detached
    const labels = [...document.querySelectorAll('#storageRows298 button')].map((x) => (x.textContent || '').trim()).filter((t) => /clear/i.test(t));
    const aria = [...document.querySelectorAll('#storageRows298 button')].map((x) => x.getAttribute('aria-label') || '').filter((t) => t.indexOf(k) >= 0);
    return {
      chip: labels,
      armedChip: labels.filter((t) => /again/i.test(t))[0] || '',
      aria: aria[0] || '',
      hint: (document.querySelector('#storageHint298') || {}).textContent || ''
    };
  }, key);

  const libArmed = await arm('vp-library.v1');
  assert.equal(libArmed.armedChip, 'Tap again to clear for good', 'the library chip says what the second tap costs: ' + JSON.stringify(libArmed));
  assert.match(libArmed.aria, /clear for good/i, 'and its accessible name says the same: ' + JSON.stringify(libArmed));
  assert.match(libArmed.hint, /cannot be undone/, 'the card says it cannot be undone: ' + JSON.stringify(libArmed));
  assert.match(libArmed.hint, /Restore points/, 'and names the restore points as where a copy can come from: ' + JSON.stringify(libArmed));
  const stillThere = await p.evaluate(() => (JSON.parse(localStorage.getItem('vp-library.v1') || '{}').queue || []).length);
  assert.equal(stillThere, 3, 'one tap changes nothing: ' + stillThere);

  // a settings row keeps the short wording: the extra line is for the lists only
  const setArmed = await arm('vp-prefs.v1');
  assert.equal(setArmed.armedChip, 'Tap again to clear', 'a settings row keeps the plain second tap: ' + JSON.stringify(setArmed));
  assert.doesNotMatch(setArmed.hint, /Restore points/, 'and does not carry the restore-point line: ' + JSON.stringify(setArmed));

  // clearing still refuses honestly when the browser blocks the removal
  await p.evaluate(() => {
    const orig = Storage.prototype.removeItem;
    Storage.prototype.removeItem = function (k) {
      if (k === 'vp-library.v1') { const e = new Error('SecurityError'); e.name = 'SecurityError'; throw e; }
      return orig.call(this, k);
    };
  });
  await arm('vp-library.v1');
  const refused = await arm('vp-library.v1');
  const afterRefusal = await p.evaluate(() => ({
    lib: localStorage.getItem('vp-library.v1') !== null,
    toast: (document.querySelector('#vpToast') || {}).textContent || ''
  }));
  assert.equal(afterRefusal.lib, true, 'a refused removal leaves the store in place: ' + JSON.stringify(afterRefusal));
  assert.match(afterRefusal.toast, /still stored|could not/i, 'and says so rather than claiming it was cleared: ' + JSON.stringify(afterRefusal));
  console.log('PASS the second tap says what it costs and clearing still refuses honestly');
}).catch((e) => { console.error(e); process.exitCode = 1; });

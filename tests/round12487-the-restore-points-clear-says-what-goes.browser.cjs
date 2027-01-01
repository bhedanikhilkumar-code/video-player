// Round PENDING (worker 19), driven: the Restore points row is the one clear on the storage card that destroys the net every
// other clear and restore is recovered from, and the card tells a person to clear the biggest entry first - which is that row.
// Its second tap now says what goes, on the row itself.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  await boot();
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ hist: [], favs: [{ id: 'ffffffffff1', title: 'F1' }], later: [], queue: [], qcur: null }));
    localStorage.setItem('vp-restorepoints.v1', JSON.stringify([{ ts: Date.now(), kind: 'manual', d: { queue: [], favs: [{ id: 'ffffffffff1', title: 'F1' }], later: [], playlists: [] } }]));
  });
  await p.reload();
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
  await p.waitForTimeout(400);

  const arm = (key) => p.evaluate((k) => {
    const c = document.querySelector('#storageRows298');
    const r = c && [...c.children].find((x) => (x.textContent || '').indexOf(k) >= 0);
    if (!r) return 'no row';
    const b = [...r.querySelectorAll('button')].find((x) => /clear/i.test(x.textContent || ''));
    if (!b) return 'no chip';
    b.click();
    const labels = [...document.querySelectorAll('#storageRows298 button')].map((x) => (x.textContent || '').trim()).filter((t) => /clear/i.test(t));
    const aria = [...document.querySelectorAll('#storageRows298 button')].map((x) => x.getAttribute('aria-label') || '').filter((t) => t.indexOf(k) >= 0);
    return {
      armedChip: labels.filter((t) => /again/i.test(t))[0] || '',
      aria: aria[0] || '',
      hint: (document.querySelector('#storageHint298') || {}).textContent || ''
    };
  }, key);

  const rp = await arm('vp-restorepoints.v1');
  assert.equal(rp.armedChip, 'Tap again to clear for good', 'the restore points chip arms like the list stores: ' + JSON.stringify(rp));
  assert.match(rp.aria, /clear for good/i, 'and its accessible name says the same: ' + JSON.stringify(rp));
  assert.match(rp.hint, /removes every restore point/, 'the line says what goes: ' + JSON.stringify(rp));
  assert.match(rp.hint, /make a restore undoable/, 'and why it matters: ' + JSON.stringify(rp));
  const stillThere = await p.evaluate(() => (JSON.parse(localStorage.getItem('vp-restorepoints.v1') || '[]')).length);
  assert.equal(stillThere, 1, 'one tap changes nothing: ' + stillThere);

  // the list stores keep their own sentence, not this one
  const lib = await arm('vp-library.v1');
  assert.match(lib.hint, /Restore points can keep a copy/, 'the library row still points at the restore points: ' + JSON.stringify(lib));
  assert.doesNotMatch(lib.hint, /removes every restore point/, 'and does not carry the restore-points sentence: ' + JSON.stringify(lib));

  // and a settings row is untouched by any of this
  const prefs = await arm('vp-prefs.v1');
  assert.equal(prefs.armedChip, 'Tap again to clear', 'a settings row keeps the plain second tap: ' + JSON.stringify(prefs));
  console.log('PASS the restore points row says what its second tap costs');
}).catch((e) => { console.error(e); process.exitCode = 1; });

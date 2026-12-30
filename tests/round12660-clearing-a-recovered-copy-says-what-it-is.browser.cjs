// Round 12660ING (worker 19), driven: the storage card lists recovered copies as "Recovered copy - <store>" and arms them with the
// plain second tap, under a hint that says "export a backup first" - but a recovered copy is the only copy of data the app could
// not read, and a backup does not carry it.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  await boot();
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ hist: [], favs: [], later: [], queue: [], qcur: null }));
    localStorage.setItem('vp-corrupt-vp-notes.v1', '{"vvvvvvvvvv1":"the only copy of these notes');
  });
  await p.reload();
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
  await p.waitForTimeout(400);
  const arm = (needle) => p.evaluate((n) => {
    const c = document.querySelector('#storageRows298');
    const row = c && [...c.children].find((x) => (x.textContent || '').indexOf(n) >= 0);
    if (!row) return 'no row';
    const b = [...row.querySelectorAll('button')].find((x) => /clear/i.test(x.textContent || ''));
    if (!b) return 'no chip';
    b.click();
    const labels = [...document.querySelectorAll('#storageRows298 button')].map((x) => (x.textContent || '').trim()).filter((t) => /clear/i.test(t));
    // Only the clear chip's accessible name: another chip on this row may name the same store for a different action.
    const aria = [...document.querySelectorAll('#storageRows298 button')]
      .filter((x) => /clear/i.test(x.textContent || ''))
      .map((x) => x.getAttribute('aria-label') || '')
      .filter((t) => t.indexOf(n) >= 0);
    return { armedChip: labels.filter((t) => /again/i.test(t))[0] || '', aria: aria[0] || '', hint: (document.querySelector('#storageHint298') || {}).textContent || '' };
  }, needle);

  const corrupt = await arm('vp-corrupt-vp-notes.v1');
  assert.equal(corrupt.armedChip, 'Tap again to clear for good', 'the recovered copy arms like the stores whose loss cannot be undone: ' + JSON.stringify(corrupt));
  assert.match(corrupt.aria, /clear for good/i, 'and its accessible name says the same: ' + JSON.stringify(corrupt));
  assert.match(corrupt.hint, /only copy of data the app could not read/, 'the line says what it is: ' + JSON.stringify(corrupt));
  assert.match(corrupt.hint, /backup does not include it/, 'and corrects the card\'s own advice to export one first: ' + JSON.stringify(corrupt));

  const settings = await arm('vp-prefs.v1');
  assert.equal(settings.armedChip, 'Tap again to clear', 'a settings row keeps the plain second tap: ' + JSON.stringify(settings));
  assert.doesNotMatch(settings.hint, /only copy/, 'and carries none of this: ' + JSON.stringify(settings));
  console.log('PASS clearing a recovered copy says what it is');
}).catch((e) => { console.error(e); process.exitCode = 1; });

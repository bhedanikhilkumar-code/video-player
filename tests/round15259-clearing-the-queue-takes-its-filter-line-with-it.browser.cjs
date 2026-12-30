// Round 15259 (w5): clearing the queue with a filter on takes the filter line with it.
const assert = require('node:assert/strict');
require('./round445-harness.cjs')(async ({ p, errors }) => {
  await p.evaluate(() => {
    localStorage.clear(); sessionStorage.clear(); localStorage.setItem('vp-tour.v1', '1'); localStorage.setItem('vp-tips.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', lowFxHinted: true, dsHinted: true, battHinted: true, langPick360: true }));
    const mk = (t, i) => ({ id: (t + i + 'qqqqqqqqqq').slice(0, 11), title: t + ' clip ' + i });
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [mk('Alpha', 1), mk('Alpha', 2), mk('Beta', 1), mk('Beta', 2), mk('Gamma', 1), mk('Gamma', 2)], favs: [], later: [], hist: [], pls: [] }));
  });
  await p.reload({ waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
  await p.waitForTimeout(1800);
  const line = () => p.evaluate(() => (document.getElementById('qFilterMsg297') || {}).textContent.trim());
  await p.fill('#qFilter297', 'Alpha'); await p.waitForTimeout(900);
  assert.equal(await line(), '2 of 6 shown', 'the filter line counts what it shows');
  await p.evaluate(() => document.getElementById('clearQueueBtn').click());
  await p.waitForTimeout(900);
  await p.evaluate(() => {
    const d = Array.from(document.querySelectorAll('[role="dialog"], dialog[open]')).filter((x) => x.offsetParent !== null || x.open);
    const b = d.length && Array.from(d[0].querySelectorAll('button')).find((x) => /^Clear$/.test((x.textContent || '').trim()));
    if (b) b.click();
  });
  await p.waitForTimeout(1100);
  const store = await p.evaluate(() => JSON.parse(localStorage.getItem('vp-library.v1')).queue.length);
  assert.equal(store, 0, 'the queue is empty');
  assert.equal(await line(), '', 'and the filter line goes quiet with it (' + JSON.stringify(await line()) + ')');
  await p.evaluate(() => { const c = document.querySelector('#vpToast .vp-undo'); if (c) c.click(); });
  await p.waitForTimeout(1100);
  const back = await p.evaluate(() => ({ store: JSON.parse(localStorage.getItem('vp-library.v1')).queue.length, line: (document.getElementById('qFilterMsg297') || {}).textContent.trim() }));
  assert.equal(back.store, 6, 'the undo brings the six rows back');
  assert.equal(back.line, '2 of 6 shown', 'and the line counts them again (' + JSON.stringify(back.line) + ')');
  assert.deepEqual(errors, []);
  console.log('PASS clearing the queue with a filter on takes the filter line with it');
});

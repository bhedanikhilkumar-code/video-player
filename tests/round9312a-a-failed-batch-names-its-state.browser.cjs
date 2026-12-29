// Round 9312a: a batch where every download failed names its state instead of counting the nothing that finished.
//
// The drained queue's result line counted finished and failed rows together, so a batch where every row failed read
// "0 finished, 2 failed." The zero is not news - the failures are - and in Hindi and Gujarati that count drags a
// plural along that zero does not agree with. Nothing finished is a state and is named as one now, with a singular
// sentence of its own, because "All 1 downloads failed" is not English. Every count that is the news (how many
// failed) stays.
const assert = require('node:assert/strict');
const API = 'https://vp-downloader.onrender.com';
require('./round538-harness.cjs')(async ({ p, boot }) => {
  let n = 0;
  await p.route(API + '/**', route => {
    const u = new URL(route.request().url()).pathname;
    if (u === '/tasks') return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ id: 'd' + (++n) }) });
    if (u.startsWith('/tasks/')) return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ status: 'error', error: { code: 'extract_failed' } }) });
    return route.fulfill({ status: 200, contentType: 'application/json', body: '{}' });
  });
  await boot();
  if (await p.locator('#dl').evaluate(el => el.classList.contains('sec-collapsed'))) await p.locator('#dl .sec-toggle').click();
  const line = () => p.evaluate(() => (document.getElementById('dlStatus') || {}).textContent || '');
  const clearFinished = async () => {
    await p.evaluate(() => { const b = document.getElementById('dlQClearFin'); if (b && !b.hidden) b.click(); });
    await p.waitForTimeout(400);
  };

  // Two rows, both refused by the server: the count that matters is two failures, and nothing finished.
  await p.locator('#dlUrl').fill('https://fixture.example/one.mp4 https://fixture.example/two.mp4');
  await p.locator('#dlQAllBtn').click();
  await p.waitForFunction(() => /downloads failed/.test((document.getElementById('dlStatus') || {}).textContent || ''), null, { timeout: 30000 });
  assert.equal(await line(), 'All 2 downloads failed.', 'a batch where every row failed names its state');
  assert.doesNotMatch(await line(), /0 finished/, 'and never prints a zero where a result belongs');

  // One row, refused: the singular sentence, not "All 1 downloads failed".
  await clearFinished();
  await p.locator('#dlUrl').fill('https://fixture.example/only.mp4');
  await p.locator('#dlQAllBtn').click();
  await p.waitForFunction(() => /download failed/.test((document.getElementById('dlStatus') || {}).textContent || ''), null, { timeout: 30000 });
  assert.equal(await line(), 'The download failed.', 'a single failed download reads as one download');
  assert.doesNotMatch(await line(), /0 finished|All 1/, 'and neither a zero nor a plural is printed for it');

  console.log('PASS a failed batch names its state, in the plural and in the singular');
}).catch(error => { console.error(error); process.exitCode = 1; });

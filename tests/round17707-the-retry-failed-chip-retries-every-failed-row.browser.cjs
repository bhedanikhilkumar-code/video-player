// GUARD-BUDGET: 120 s - two rows through the real card, then the chip
// Round 17707 (w27): the queue head's "Retry failed" chip retries every row the list shows as failed.
//
// What the sentence promises: a chip that says "Retry failed" is a promise about the failures a person can see. The handler
// scopes itself to the batch that just ran (round 13557) and falls back to every error row when that set is empty, and after
// round 16311 a batch is only rebuilt when the queue is empty - so the rows on screen are the rows it takes. This guard pins
// that: two rows that both failed are both asked for again when the chip is pressed. It is a pin, not a repair - the
// behaviour measured correct on this base - so it is red only if a later round narrows the chip again.
const assert = require('node:assert/strict');
const API = 'https://vp-downloader.onrender.com';
require('./local-fixture.cjs')();
require('./round538-harness.cjs')(async ({ p, boot }) => {
  await p.setViewportSize({ width: 900, height: 900 });
  const tasks = {}, polls = {};
  let n = 0, downloadPosts = 0;
  await p.route(API + '/health', (r) => r.fulfill({ status: 200, body: 'ok' }));
  await p.route(API + '/sites', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ count: 1, sites: [{ key: 'vimeo', name: 'vimeo' }] }) }));
  await p.route(API + '/tasks', (r) => {
    const body = JSON.parse(r.request().postData() || '{}');
    const id = 't' + (++n);
    tasks[id] = body;
    if (body.type === 'download') downloadPosts++;
    return r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ id, status: 'queued' }) });
  });
  await p.route(API + '/tasks/**', (r) => {
    const id = r.request().url().split('/tasks/')[1];
    const body = tasks[id] || {};
    if (body.type === 'info') {
      // The card reads formats as a LIST (actionsFor686), so an object here leaves the queue chips hidden.
      return r.fulfill({ status: 200, contentType: 'application/json',
        body: JSON.stringify({ id, status: 'done', result: { url: body.url, title: 'Clip ' + id, formats: [{ kind: 'video', id: 'best', label: 'best' }] } }) });
    }
    polls[id] = (polls[id] || 0) + 1;
    if (polls[id] < 3) return r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ id, status: 'running' }) });
    return r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ id, status: 'error', error: { code: 'server' } }) });
  });
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
  });
  await boot();
  await p.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 60000 });
  await p.waitForTimeout(1200);

  const add = async (u) => {
    await p.evaluate((url) => { const i = document.getElementById('dlUrl'); i.value = url; i.dispatchEvent(new Event('input', { bubbles: true })); }, u);
    await p.waitForTimeout(150);
    await p.evaluate(() => { document.getElementById('dlInfoBtn').click(); });
    await p.waitForTimeout(1500);
    await p.evaluate(() => { const b = document.getElementById('dlQVideoBtn'); if (b && !b.hidden) b.click(); });
    await p.waitForTimeout(2500);
  };
  const state = () => p.evaluate(() => {
    const chip = document.getElementById('dlQRetry');
    const rows = Array.from(document.querySelectorAll('#dlQ li'));
    return { chipHidden: chip ? chip.hidden : null, chipText: chip ? chip.textContent : null, rows: rows.length,
             rowText: rows.map(li => (li.innerText || '').replace(/\s+/g, ' ').trim().slice(0, 40)) };
  });

  await add('https://example.com/one');
  const one = await state();
  assert.equal(one.rows, 1, 'the first link is a row on the list: ' + JSON.stringify(one));
  await add('https://example.com/two');
  const two = await state();
  assert.equal(two.rows, 2, 'the second link is a row too: ' + JSON.stringify(two));
  assert.equal(two.chipHidden, false, 'a failed row puts the Retry failed chip on screen: ' + JSON.stringify(two));
  assert.match(two.chipText || '', /Retry failed/, 'and the chip is the one that says so');

  // Both rows have to be FAILED before the chip is pressed: the queue runs one download at a time, so the second row is
  // still "Downloading" for a while after the first has failed.
  for (let i = 0; i < 40; i++) {
    const errs = await p.evaluate(() => document.querySelectorAll('#dlQ li.is-err').length);
    if (errs >= 2) break;
    await p.waitForTimeout(400);
  }
  const errRows = await p.evaluate(() => document.querySelectorAll('#dlQ li.is-err').length);
  assert.equal(errRows, 2, 'both rows have failed before the chip is pressed: ' + errRows);
  const before = downloadPosts;
  await p.evaluate(() => { const b = document.getElementById('dlQRetry'); if (b && !b.hidden) b.click(); });
  await p.waitForTimeout(9000);
  const after = await state();
  assert.equal(downloadPosts - before, 2, 'pressing it asks for both failed rows again, not one: ' + (downloadPosts - before) +
    ' request(s) went, rows now ' + JSON.stringify(after.rowText));
  console.log('PASS the Retry failed chip asked for both failed rows again (' + (downloadPosts - before) + ' downloads)');
});

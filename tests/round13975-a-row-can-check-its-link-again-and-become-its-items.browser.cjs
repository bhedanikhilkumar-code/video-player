// Round 13975 (queue lane): a pasted link the app could not open sat in the queue with "items could not be checked" and no way
// back - the only route to its items was to paste the link again. This fails the first lookup, lets the row check again, and
// holds the five rows the link turns into, each with the index the server lists it under.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, errors }) => {
  const items = [1, 2, 3, 4, 5].map(function (n) { return { index: n - 1, id: 'x' + n, title: 'Clip ' + n, duration: 30, thumbnail: '' }; });
  const downloads = [];
  let info = 0;
  // Round 13975 (w29): the card's route comes from tests/fixtures/dl-route.cjs - it answers the downloader's /health probe too.
  await require('./fixtures/dl-route.cjs').install(p, async (route) => {
    const u = new URL(route.request().url()).pathname;
    let body = '';
    try { body = route.request().postData() || ''; } catch (e) {}
    if (u === '/tasks' && body.indexOf('"info"') >= 0) { info++; return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ id: 'i' + info }) }); }
    if (u === '/tasks' && body.indexOf('"download"') >= 0) { downloads.push(JSON.parse(body)); return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ id: 'd' + downloads.length }) }); }
    if (u.indexOf('/tasks/') === 0) {
      const id = u.slice('/tasks/'.length);
      if (id === 'i1') return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ status: 'error', error: { code: 'extract_failed', message: 'Could not open that page.' } }) });
      if (id === 'i2') return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ status: 'done', result: { title: 'Multi clip', item: 0, items: items, formats: [], subtitles: {} } }) });
      return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ status: 'queued', ahead: 0, progress: 0 }) });
    }
    return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ id: 'z' }) });
  });
  if (await p.locator('#dl').evaluate(el => el.classList.contains('sec-collapsed'))) await p.locator('#dl .sec-toggle').click();
  const rows = () => p.evaluate(() => Array.prototype.map.call(document.querySelectorAll('#dlQ .dl-q-item'), li => (li.innerText || '').replace(/\s+/g, ' ').trim()));
  async function until(cond, ms, what) {
    const t0 = Date.now();
    while (!(await cond())) { if (Date.now() - t0 > ms) throw new Error('waited ' + ms + ' ms for ' + what); await p.waitForTimeout(100); }
  }

  await p.locator('#dlUrl').fill('https://fixture.example/multi');
  await p.locator('#dlQAllBtn').click();
  await until(async () => (await rows()).length === 1 && /items could not be checked/.test((await rows())[0]), 20000, 'the row that says its items could not be checked');
  const first = (await rows())[0];
  console.log('row before: ' + JSON.stringify(first));

  const chip = p.locator('#dlQ .dl-q-item button[data-qkind="check"]');
  await until(async () => (await chip.count()) === 1, 10000, 'the Check again chip on that row');
  assert.equal((await chip.textContent()).trim(), 'Check again', 'the row offers to check the link again');
  await chip.click();

  await until(async () => (await rows()).length >= 5, 20000, 'the five rows the link turns into');
  await until(async () => {
    const saved = await p.evaluate(() => JSON.parse(localStorage.getItem('vp-dl-queue.v1') || '[]'));
    return Array.isArray(saved) && saved.filter(r => r && r.body && String(r.body.url).indexOf('/multi') >= 0).length >= 5;
  }, 20000, 'the five items to be in the queue');
  const after = await rows();
  console.log('rows after: ' + JSON.stringify(after));
  assert.equal(after.length, 5, 'the row became the link\'s items: ' + JSON.stringify(after));
  for (let i = 0; i < 5; i++) assert.ok(after[i].indexOf('Clip ' + (i + 1)) >= 0, 'row ' + (i + 1) + ' is that item: ' + JSON.stringify(after[i]));
  assert.ok(after.every(r => r.indexOf('items could not be checked') < 0), 'no row still says its items are unchecked: ' + JSON.stringify(after));
  const idx = await p.evaluate(() => JSON.parse(localStorage.getItem('vp-dl-queue.v1') || '[]')
    .filter(r => r && r.body && String(r.body.url).indexOf('/multi') >= 0).map(r => r.body.item));
  console.log('item indexes: ' + JSON.stringify(idx));
  assert.deepEqual(idx.slice(0, 5), [0, 1, 2, 3, 4], 'every item keeps the index the server lists it under: ' + JSON.stringify(idx));
  assert.deepEqual(errors, []);
});

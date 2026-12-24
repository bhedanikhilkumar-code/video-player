// Round 13968 (queue lane): a pasted link was queued without being opened, so a link holding five items put its first item in
// the queue and dropped four without a word - no title, no index, no sentence. This pastes the mixed case (a five-item link
// and a single-item link) and then a link whose lookup fails.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, errors }) => {
  const items = [1, 2, 3, 4, 5].map(function (n) { return { index: n - 1, id: 'x' + n, title: 'Clip ' + n, duration: 30, thumbnail: '' }; });
  const downloads = [];
  let n = 0;
  await p.route('**/tasks**', async (route) => {
    const u = new URL(route.request().url()).pathname;
    let body = '';
    try { body = route.request().postData() || ''; } catch (e) {}
    if (u === '/tasks' && body.indexOf('"info"') >= 0) {
      const id = 'i' + (++n);
      const which = body.indexOf('/broken') >= 0 ? 'b' : body.indexOf('/single') >= 0 ? 's' : 'm';
      return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ id: id + which }) });
    }
    if (u === '/tasks' && body.indexOf('"download"') >= 0) { downloads.push(JSON.parse(body)); return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ id: 'd' + downloads.length }) }); }
    if (u.indexOf('/tasks/') === 0) {
      const id = u.slice('/tasks/'.length);
      if (id.slice(-1) === 'b') return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ status: 'error', error: { code: 'extract_failed', message: 'Could not open that page.' } }) });
      const result = id.slice(-1) === 's'
        ? { title: 'Single clip', duration: 30, uploader: 'x', site: 'Fixture', item: 0, items: [{ index: 0, id: 's0', title: 'Single clip', duration: 30 }], formats: [], subtitles: {} }
        : { title: 'Multi clip', duration: 30, uploader: 'x', site: 'Fixture', item: 0, items: items, formats: [], subtitles: {} };
      return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ status: 'done', result: result }) });
    }
    return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ id: 'z' }) });
  });
  if (await p.locator('#dl').evaluate(el => el.classList.contains('sec-collapsed'))) await p.locator('#dl .sec-toggle').click();
  const rows = () => p.evaluate(() => Array.prototype.map.call(document.querySelectorAll('#dlQ .dl-q-item'), li => (li.innerText || '').replace(/\s+/g, ' ').trim()));

  await p.locator('#dlUrl').fill('https://fixture.example/multi https://fixture.example/single');
  await p.locator('#dlQAllBtn').click();
  await p.waitForTimeout(2500);
  const mixed = await rows();
  console.log('mixed rows: ' + JSON.stringify(mixed));
  assert.equal(mixed.length, 6, 'five items and the single link are six rows: ' + JSON.stringify(mixed));
  for (let i = 0; i < 5; i++) assert.ok(mixed[i].indexOf('Clip ' + (i + 1)) >= 0, 'row ' + (i + 1) + ' carries its own item title: ' + JSON.stringify(mixed[i]));
  assert.ok(mixed[5].indexOf('Single clip') >= 0, 'the single link is its own row, titled: ' + JSON.stringify(mixed[5]));
  const idx = downloads.filter(d => d.url.indexOf('/multi') >= 0).map(d => d.item);
  console.log('multi item indexes: ' + JSON.stringify(idx));
  assert.deepEqual(idx.slice(0, 5), [0, 1, 2, 3, 4], 'every item of the link travels with its own index: ' + JSON.stringify(idx));
  assert.equal(downloads.filter(d => d.url.indexOf('/single') >= 0).length, 1, 'the single link is queued once');

  await p.locator('#dlUrl').fill('https://fixture.example/broken');
  await p.locator('#dlQAllBtn').click();
  await p.waitForTimeout(2500);
  const last = (await rows()).slice(-1)[0];
  console.log('broken row: ' + JSON.stringify(last));
  assert.match(last, /items could not be checked/, 'a link the app could not open says so on its row: ' + JSON.stringify(last));
  assert.deepEqual(errors, []);
});

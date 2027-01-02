// Round 13973 (queue lane): the round 13968 guard read the item indexes after a fixed 2500 ms wait, so on a loaded box it saw
// four of the five downloads that link queues and failed on a tree that was correct - measured on merged main: one run failed
// with [0,1,2,3] and the next passed with [0,1,2,3,4]. A guard waits for the state it is about, not for a number of milliseconds.
// This one polls until the fifth download for that link has been posted, and this stub is slow on purpose (each download task
// answers 900 ms later) so the old fixed wait cannot cover it: the same paste takes about 4.5 s here.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, errors }) => {
  const items = [1, 2, 3, 4, 5].map(function (n) { return { index: n - 1, id: 'x' + n, title: 'Clip ' + n, duration: 30, thumbnail: '' }; });
  const downloads = [];
  const SLOW = 900;
  let n = 0;
  // Round 13968 (w29): the card's route comes from tests/fixtures/dl-route.cjs - it answers the downloader's /health
  // probe too, which a **/tasks**-only route left to a network the test box does not have.
  await require('./fixtures/dl-route.cjs').install(p, async (route) => {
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
      if (id.slice(0, 1) === 'd') await new Promise(function (r) { setTimeout(r, SLOW); });
      return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ status: 'done', result: result }) });
    }
    return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ id: 'z' }) });
  });
  if (await p.locator('#dl').evaluate(el => el.classList.contains('sec-collapsed'))) await p.locator('#dl .sec-toggle').click();
  const rows = () => p.evaluate(() => Array.prototype.map.call(document.querySelectorAll('#dlQ .dl-q-item'), li => (li.innerText || '').replace(/\s+/g, ' ').trim()));
  const multiPosted = () => downloads.filter(d => d.url.indexOf('/multi') >= 0).length;
  async function until(cond, ms, what) {
    const t0 = Date.now();
    while (!(await cond())) {
      if (Date.now() - t0 > ms) throw new Error('waited ' + ms + ' ms for ' + what);
      await p.waitForTimeout(100);
    }
  }

  await p.locator('#dlUrl').fill('https://fixture.example/multi https://fixture.example/single');
  await p.locator('#dlQAllBtn').click();
  await until(async () => (await p.evaluate(() => document.querySelectorAll('#dlQ .dl-q-item').length)) >= 6, 20000, 'the six rows of the mixed paste');
  await until(async () => multiPosted() >= 5, 20000, 'the fifth item of the five-item link to be queued');
  await until(async () => { const r = await rows(); return r.length >= 6 && r[0].length > 0; }, 20000, 'the rows to carry their titles');
  const mixed = await rows();
  console.log('mixed rows: ' + JSON.stringify(mixed));
  assert.equal(mixed.length, 6, 'five items and the single link are six rows: ' + JSON.stringify(mixed));
  for (let i = 0; i < 5; i++) assert.ok(mixed[i].indexOf('Clip ' + (i + 1)) >= 0, 'row ' + (i + 1) + ' carries its own item title: ' + JSON.stringify(mixed[i]));
  assert.ok(mixed[5].indexOf('Single clip') >= 0, 'the single link is its own row, titled: ' + JSON.stringify(mixed[5]));
  const idx = downloads.filter(d => d.url.indexOf('/multi') >= 0).map(d => d.item);
  console.log('multi item indexes: ' + JSON.stringify(idx));
  assert.deepEqual(idx.slice(0, 5), [0, 1, 2, 3, 4], 'every item of the link travels with its own index: ' + JSON.stringify(idx));
  await until(async () => downloads.filter(d => d.url.indexOf('/single') >= 0).length >= 1, 20000, 'the single link to be queued');
  assert.equal(downloads.filter(d => d.url.indexOf('/single') >= 0).length, 1, 'the single link is queued once, not once per item');

  await p.locator('#dlUrl').fill('https://fixture.example/broken');
  await p.locator('#dlQAllBtn').click();
  await until(async () => (await p.evaluate(() => document.querySelectorAll('#dlQ .dl-q-item').length)) >= 7, 20000, 'the row for the link that could not be opened');
  // Round 13968 (w4): the row is drawn before its status line is written, so counting rows and reading the last one in the same breath
  // read an empty row - the guard went red on a tree where the sentence is there. The wait is for the row's own text now, and the
  // assertion below still fails when the app never says it.
  await until(async () => { const r = (await rows()).slice(-1)[0] || ''; return /items could not be checked/.test(r); }, 20000,
    'the row for the link that could not be opened to say its items could not be checked');
  const last = (await rows()).slice(-1)[0];
  console.log('broken row: ' + JSON.stringify(last));
  assert.match(last, /items could not be checked/, 'a link the app could not open says so on its row: ' + JSON.stringify(last));
  assert.deepEqual(errors, []);
});

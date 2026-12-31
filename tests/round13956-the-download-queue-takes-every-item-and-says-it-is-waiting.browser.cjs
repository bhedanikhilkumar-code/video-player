// Round 13956 (queue lane): a link that holds several items could only queue the one on screen, so a twelve-item link was
// twelve pick-and-download rounds; and a download the server puts in its line read as a stalled one. This stubs the server:
// a link with five items, then a start request whose task answers "queued" with two ahead.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, errors }) => {
  const items = [1, 2, 3, 4, 5].map(function (n) {
    return { index: n - 1, id: 'item' + n, title: 'Clip ' + n, duration: 30, thumbnail: '' };
  });
  // Round 16934 (w29): the card's route comes from tests/fixtures/dl-route.cjs - it answers the downloader's /health
  // probe too, which a **/tasks**-only route left to a network the test box does not have.
  await require('./fixtures/dl-route.cjs').install(p, async (route) => {
    const u = new URL(route.request().url()).pathname;
    let body = '';
    try { body = route.request().postData() || ''; } catch (e) {}
    if (u === '/tasks/i1') return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ status: 'done', result: { title: 'Clip 1', duration: 30, uploader: 'x', site: 'Fixture', item: 0, items: items, formats: [{ id: 'best', ext: 'mp4', kind: 'video+audio', height: 720, width: 1280, fps: 30, tbr: 900, size: 4000000, note: '720p', protocol: 'https' }], subtitles: {} } }) });
    if (u.indexOf('/tasks/d') === 0) return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ status: 'queued', ahead: 2, progress: 0 }) });
    if (u === '/tasks' && body.indexOf('"info"') >= 0) return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ id: 'i1' }) });
    if (u === '/tasks' && body.indexOf('"download"') >= 0) return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ id: 'd' + (++dlN) }) });
    return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ id: 'x' }) });
  });
  let dlN = 0;
  if (await p.locator('#dl').evaluate(el => el.classList.contains('sec-collapsed'))) await p.locator('#dl .sec-toggle').click();
  await p.locator('#dlUrl').fill('https://fixture.example/post');
  await p.locator('#dlInfoBtn').click();
  await p.locator('#dlItems').waitFor({ state: 'visible', timeout: 20000 });

  const chips = await p.evaluate(() => Array.prototype.map.call(document.querySelectorAll('#dlItemsChips button'), b => (b.textContent || '').trim()));
  console.log('item chips: ' + JSON.stringify(chips));
  assert.equal(chips.length, 6, 'five item chips and one chip that queues them all: ' + JSON.stringify(chips));
  const allBtn = p.locator('#dlItemsChips button[data-qall]');
  assert.equal(await allBtn.count(), 1, 'the item row offers one chip for every item');
  assert.equal((await allBtn.textContent()).trim(), 'Queue all 5', 'and it names how many items the link holds');

  await allBtn.click();
  await p.waitForTimeout(1200);
  const rows = await p.evaluate(() => Array.prototype.map.call(document.querySelectorAll('#dlQ .dl-q-item'), li => (li.innerText || '').replace(/\s+/g, ' ').trim()));
  console.log('queue rows: ' + JSON.stringify(rows));
  assert.equal(rows.length, 5, 'every item of the link is in the download queue: ' + JSON.stringify(rows));
  for (let i = 0; i < 5; i++) assert.ok(rows[i].indexOf('Clip ' + (i + 1)) >= 0, 'row ' + (i + 1) + ' is the item it came from: ' + JSON.stringify(rows[i]));
  assert.match(rows[0], /Waiting for a free slot: 2 ahead\./, 'the row the server put in its line says it is waiting, and how many are ahead: ' + JSON.stringify(rows[0]));
  assert.doesNotMatch(rows[0], /Downloading 0%/, 'and does not claim it is downloading: ' + JSON.stringify(rows[0]));
  assert.deepEqual(errors, []);
});

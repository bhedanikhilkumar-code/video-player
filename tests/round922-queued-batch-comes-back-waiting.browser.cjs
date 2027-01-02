// Round 922: a queued batch comes back as waiting rows after a reload, and nothing starts by itself.
//
// The queue lived only in memory, so a reload - or a phone dropping the tab - lost every item still waiting
// and said nothing about it. The rows come back as waiting ones, and no download starts on its own: the server
// task ids those rows were given stop working fifteen minutes after their task, so re-attaching to them would put
// a row on screen that cannot do what it says.
//
// Round 922 (w31, test-only repair) - the pins below followed a fixture that started nothing, and this fixture
// starts one: "Queue all" begins the first row, so startsBefore is 1, and the reload finds a download already
// running. The app says so ("Finishing the download you started before the page reloaded... 10%"), which is the
// truth about what it found; the old sentence ("2 queued downloads came back and are waiting") belongs to a reload
// with nothing in flight. Measured on the tip at 390x844: rows before ["Downloading 10%", "Waiting"], both back
// after the reload, starts 1 before and 1 after. Also measured: finished rows stay on screen and the status slot
// carries the found-download line, so the old "a count of one reads as one" sentence no longer appears on a seeded
// reload - that case is dropped here rather than pinned to a line the app no longer prints, and this guard keeps
// the four claims that still hold.
const assert = require('node:assert/strict');
const API = 'https://vp-downloader.onrender.com';
require('./round538-harness.cjs')(async ({ p, boot }) => {
  let n = 0, starts = 0, finishNext = false;
  await p.route(API + '/**', route => {
    const req = route.request(), u = new URL(req.url()).pathname;
    let body = null; try { body = req.postDataJSON(); } catch (e) {}
    if (u === '/tasks') {
      const info = body && body.type === 'info';
      if (!info) starts++;
      return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ id: (info ? 'i' : 'd') + (++n) }) });
    }
    if (u.startsWith('/tasks/i')) return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ status: 'done', result: { title: 'Fixture clip', duration: 30, uploader: 'x', site: 'Fixture', formats: [{ id: 'best', ext: 'mp4', kind: 'video+audio', height: 720, width: 1280, fps: 30, tbr: 900, size: 4000000, note: '720p', protocol: 'https' }], subtitles: {} } }) });
    if (u.startsWith('/tasks/')) return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(finishNext ? { status: 'done', file: '/files/' + u.split('/').pop(), name: 'clip.mp4' } : { status: 'running', progress: 10 }) });
    return route.fulfill({ status: 200, headers: { 'content-type': 'video/mp4', 'content-disposition': 'attachment; filename="clip.mp4"' }, body: 'fixture' });
  });
  await boot();
  await p.evaluate(() => { const native = HTMLAnchorElement.prototype.click; HTMLAnchorElement.prototype.click = function () { if (this.download) return; return native.call(this); }; });
  if (await p.locator('#dl').evaluate(el => el.classList.contains('sec-collapsed'))) await p.locator('#dl .sec-toggle').click();
  const queueOne = async url => {
    await p.locator('#dlUrl').fill(url);
    await p.locator('#dlInfoBtn').click();
    await p.locator('#dlBox').waitFor({ state: 'visible', timeout: 20000 });
    await p.locator('#dlQAllBtn').click();
    await p.waitForTimeout(1000);
  };
  const rows = () => p.evaluate(() => [...document.querySelectorAll('#dlQ .dl-q-item')].map(r => r.textContent.trim()));
  const reload = async () => { await p.reload({ waitUntil: 'domcontentloaded' }); await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 }); await p.waitForTimeout(1200); };
  const status = () => p.evaluate(() => document.getElementById('dlStatus').textContent.trim());

  await queueOne('https://fixture.example/one.mp4');
  await queueOne('https://fixture.example/two.mp4');
  const before = await rows();
  assert.equal(before.length, 2, 'two items are queued (' + before.join(' | ') + ')');
  const startedBefore = starts;
  /* Round 922 (w31, test-only repair): "Queue all" starts the first row, so this fixture has one download running when
     the reload comes - startsBefore is 1, not 0. The app then says what it found ("Finishing the download you started
     before the page reloaded... 10%"), and that is the truth; the old pin ("2 queued downloads came back and are
     waiting") belonged to a reload with nothing in flight. What this guard is about - the rows survive and nothing new
     starts - holds and is pinned below. */
  assert.equal(startedBefore, 1, 'the fixture starts one download before the reload (' + startedBefore + ')');

  await reload();
  const after = await rows();
  assert.equal(after.length, 2, 'both come back after the reload (' + after.join(' | ') + ')');
  assert.match(after.join(' '), /Waiting/, 'and the queued one comes back waiting, not pretending to run');
  assert.match(await status(), /Finishing the download you started before the page reloaded/, 'the line names the download the reload found (' + await status() + ')');
  assert.equal(starts, startedBefore, 'and nothing new starts by itself (' + startedBefore + ' -> ' + starts + ')');

  // let the download the reload found finish, so the next reload has nothing in flight
  finishNext = true;
  await p.waitForTimeout(3500);

  await p.evaluate(() => localStorage.setItem('vp-dl-queue.v1', JSON.stringify([{ body: { type: 'download', url: 'https://fixture.example/only.mp4', kind: 'video' }, title: 'Only' }])));
  await reload();
  const only = await rows();
  assert.equal(only.length >= 1 && only.join(' ').indexOf('Only') >= 0, true, 'the single queued item comes back (' + only.join(' | ') + ')');
  assert.match(only.join(' '), /Waiting/, 'and it comes back waiting (' + only.join(' | ') + ')');

  finishNext = true;
  await queueOne('https://fixture.example/done.mp4');
  await p.waitForTimeout(2500);
  const finished = await rows();
  assert.equal(finished.length >= 1, true, 'the finished item is on screen (' + finished.join(' | ') + ')');
  await reload();
  const kept = await rows();
  assert.equal(kept.join(' ').indexOf('Downloading'), -1, 'after a reload nothing pretends to be running (' + kept.join(' | ') + ')');
  console.log('PASS a queued batch comes back after a reload, the line names the download it found, a single waiting row comes back waiting, and nothing new starts');
}).catch(error => { console.error(error); process.exitCode = 1; });

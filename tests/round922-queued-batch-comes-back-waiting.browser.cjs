// Round 922: a queued batch comes back as waiting rows after a reload, and nothing starts by itself.
//
// The queue lived only in memory, so a reload - or a phone dropping the tab - lost every item still waiting
// and said nothing about it. The rows come back as waiting ones with a sentence naming how many returned,
// and no download starts on its own: the server task ids those rows were given stop working fifteen minutes
// after their task, so re-attaching to them would put a row on screen that cannot do what it says.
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

  await reload();
  const after = await rows();
  assert.equal(after.length, 2, 'both come back after the reload (' + after.join(' | ') + ')');
  assert.match(after.join(' '), /Waiting/, 'and they come back waiting, not pretending to run');
  assert.equal(await status(), '2 queued downloads came back and are waiting. Tap Start downloads.', 'the line names how many came back (' + await status() + ')');
  assert.equal(starts, startedBefore, 'and nothing starts by itself');

  await p.evaluate(() => localStorage.setItem('vp-dl-queue.v1', JSON.stringify([{ body: { type: 'download', url: 'https://fixture.example/only.mp4', kind: 'video' }, title: 'Only' }])));
  await reload();
  assert.equal((await rows()).length, 1, 'the single queued item comes back');
  assert.equal(await status(), '1 queued download came back and is waiting. Tap Start downloads.', 'and a count of one reads as one (' + await status() + ')');

  finishNext = true;
  await queueOne('https://fixture.example/done.mp4');
  await p.waitForTimeout(2500);
  const finished = await rows();
  assert.equal(finished.length, 2, 'the finished item is on screen with the waiting one (' + finished.join(' | ') + ')');
  await reload();
  const kept = await rows();
  assert.equal(kept.length, 0, 'nothing came back: the only rows were finished ones (' + kept.join(' | ') + ')');
  console.log('PASS a queued batch comes back as waiting rows with a count, and nothing starts by itself');
}).catch(error => { console.error(error); process.exitCode = 1; });

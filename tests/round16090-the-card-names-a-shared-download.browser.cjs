// GUARD-BUDGET: 90 s - one boot, two downloads: one the server hands a running row's task, one of a different link.
// Round 16090 (downloader): the card says when its download is the same one a queue row is running, and what Cancel means.
//
// Measured on the live free server 2026-12-29: a second identical request is answered with the running task's id and
// "reused": true, and a DELETE on that id ends the task for both requesters. 16070 made the row say it; the card's own
// download still claimed its own progress, and its Cancel chip still read as "stop my download" when it stops two.
//
// Mutation: drop the shared note and the card keeps a plain "Downloading... N%" for a download that is a row's.
const assert = require('node:assert/strict');

const SAID = 'Same download as another row - Cancel stops both.';

require(__dirname + '/round538-harness.cjs')(async ({ p, boot }) => {
  const API = 'https://vp-downloader.onrender.com';
  const INFO = { status: 'done', result: { title: 'A fixture clip', site: 'vimeo.com', duration: 60,
    formats: [{ id: 'f720', height: 720, ext: 'mp4', kind: 'video+audio', size: 1048576 }] } };
  const seen = [];
  await p.route(API + '/**', route => {
    const req = route.request(), url = req.url(), method = req.method();
    if (url.endsWith('/tasks') && method === 'POST') {
      let b = {}; try { b = JSON.parse(req.postData() || '{}'); } catch (e) {}
      if (b.type === 'info') return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ id: 'info-1' }) });
      // the server's rule: the first request for a link makes the task, the next identical one is handed the same task
      const same = seen.filter(x => x === b.url).length > 0;
      seen.push(b.url);
      return route.fulfill({ status: 200, contentType: 'application/json',
        body: JSON.stringify(same ? { id: 'vid-' + b.url.slice(-3), reused: true } : { id: 'vid-' + b.url.slice(-3) }) });
    }
    if (/\/tasks\/info-1$/.test(url)) return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(INFO) });
    if (/\/tasks\/vid-/.test(url)) return route.fulfill({ status: 200, contentType: 'application/json',
      body: JSON.stringify({ status: 'running', progress: 20 }) });
    return route.fulfill({ status: 200, contentType: 'application/json', body: '[]' });
  });
  await boot();
  await p.waitForTimeout(1200);

  // (1) the row starts first, then the card asks for the same link: the card is handed the row's task
  await p.locator('#dlUrl').fill('https://vimeo.com/111111111');
  await p.locator('#dlInfoBtn').click();
  await p.waitForTimeout(1200);
  await p.locator('#dlQVideoBtn').click();
  await p.waitForTimeout(800);
  await p.locator('#dlUrl').fill('https://vimeo.com/111111111');
  await p.locator('#dlInfoBtn').click();
  await p.waitForTimeout(1200);
  await p.locator('#dlVideoBtn').click();
  const shared = await p.waitForFunction((said) => ((document.getElementById('dlStatus') || {}).textContent || '').indexOf(said) >= 0,
    SAID, { timeout: 10000 }).then(() => true).catch(() => false);
  const cardText = await p.evaluate(() => (document.getElementById('dlStatus') || {}).textContent || '');
  console.log('shared card ' + JSON.stringify(cardText));
  assert.equal(shared, true, 'the card says its download is the row\'s, and what Cancel stops: ' + JSON.stringify(cardText));

  // (2) the control: a fresh page, a different link, no row, so nothing extra is said
  await p.evaluate(() => { try { localStorage.removeItem('vp-dl-task.v1'); localStorage.removeItem('vp-dl-queue.v1'); } catch (e) {} });
  await p.goto(p.url(), { waitUntil: 'domcontentloaded' });
  await p.waitForTimeout(1200);
  if (await p.locator('#dl').evaluate(el => el.classList.contains('sec-collapsed'))) await p.locator('#dl .sec-toggle').click();
  await p.locator('#dlUrl').fill('https://vimeo.com/333333333');
  await p.locator('#dlInfoBtn').click();
  await p.waitForTimeout(1200);
  await p.locator('#dlVideoBtn').click();
  await p.waitForTimeout(2500);
  const plain = await p.evaluate(() => (document.getElementById('dlStatus') || {}).textContent || '');
  console.log('control card ' + JSON.stringify(plain));
  assert.equal(plain.indexOf('Same download as another row') < 0, true,
    'a download that is its own says nothing about rows: ' + JSON.stringify(plain));
  console.log('PASS the card names a shared download and stays quiet otherwise');
}).catch(error => { console.error(error); process.exitCode = 1; });

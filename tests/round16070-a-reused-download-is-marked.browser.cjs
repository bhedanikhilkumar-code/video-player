// GUARD-BUDGET: 75 s - one boot, the card's own download and one queue row of the same link, started in that order.
// Round 16070 (downloader): a row that was given another download says so.
//
// Measured on the live free server 2026-12-29: a second identical download request is not a second task - the server answers
// the first task's id with "reused": true (POST the same body twice while the first runs and both answers name one id). The
// card never read that field, so a queue row for a link the card was already downloading said "Downloading N%" over the card's
// download, and a Cancel on either ended both.
//
// The card refuses a duplicate link inside the queue ("That video is already in the queue.", 14613), so this drives the pair
// that is reachable: the row is queued first, the card's own download starts, then the batch starts and the row is handed the
// card's task.
//
// Mutation: drop the shared mark and its sentence and the row goes back to claiming its own progress.
const assert = require('node:assert/strict');

const SAID = 'Same download as another row';

require(__dirname + '/round538-harness.cjs')(async ({ p, boot }) => {
  const API = 'https://vp-downloader.onrender.com';
  const INFO = { status: 'done', result: { title: 'A fixture clip', site: 'vimeo.com', duration: 60,
    formats: [{ id: 'f720', height: 720, ext: 'mp4', kind: 'video+audio', size: 1048576 }] } };
  let posts = 0;
  await p.route(API + '/**', route => {
    const req = route.request(), url = req.url(), method = req.method();
    if (url.endsWith('/tasks') && method === 'POST') {
      let b = {}; try { b = JSON.parse(req.postData() || '{}'); } catch (e) {}
      if (b.type === 'info') return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ id: 'info-1' }) });
      posts += 1;
      return route.fulfill({ status: 200, contentType: 'application/json',
        body: JSON.stringify(posts === 1 ? { id: 'vid-1' } : { id: 'vid-1', reused: true }) });
    }
    if (/\/tasks\/info-1$/.test(url)) return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(INFO) });
    if (/\/tasks\/vid-1$/.test(url)) return route.fulfill({ status: 200, contentType: 'application/json',
      body: JSON.stringify({ status: 'running', progress: 20 }) });
    return route.fulfill({ status: 200, contentType: 'application/json', body: '[]' });
  });
  await boot();
  await p.waitForTimeout(1200);

  await p.locator('#dlUrl').fill('https://vimeo.com/222222222');
  await p.locator('#dlInfoBtn').click();
  await p.waitForTimeout(1200);
  await p.locator('#dlVideoBtn').click();           // the card starts the download: task vid-1
  await p.waitForTimeout(1500);
  await p.locator('#dlQVideoBtn').click();          // the row asks for the same link: the server hands it vid-1
  await p.waitForTimeout(250);
  await p.evaluate(() => { const b = document.getElementById('dlQStart'); if (b && !b.hidden) b.click(); });
  // the note is on the card's own line for a moment: read it as it arrives
  const sawNote = await p.waitForFunction((said) => {
    const t = (document.getElementById('vpToast') || {}).textContent || '';
    const st = (document.getElementById('dlStatus') || {}).textContent || '';
    const rows = [...document.querySelectorAll('#dlQ li')].map(li => li.textContent).join(' ');
    return (t + ' ' + st + ' ' + rows).indexOf(said) >= 0;
  }, SAID, { timeout: 6000 }).then(() => true).catch(() => false);
  await p.waitForTimeout(500);

  const seen = await p.evaluate(() => ({
    rows: [...document.querySelectorAll('#dlQ li')].map(li => li.textContent.trim()),
    toast: (document.getElementById('vpToast') || {}).textContent || '',
    status: (document.getElementById('dlStatus') || {}).textContent || '',
  }));
  console.log('posts ' + posts + ' ' + JSON.stringify(seen));
  assert.ok(posts >= 2, 'the second request really was made and the server answered it with the running task: ' + posts);
  assert.equal(sawNote, true,
    'the download the server reused says it is the same download as another row: ' + JSON.stringify(seen));
  console.log('PASS the reused row says it shares another download');
}).catch(error => { console.error(error); process.exitCode = 1; });

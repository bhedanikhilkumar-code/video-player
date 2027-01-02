// GUARD-BUDGET: 110 s - one boot: a queue row whose task answers an error, then the same row after a reload.
// Round NNNNN (downloader): a failed queue row says the error it was given, and does not come back as "Waiting".
const assert = require('node:assert/strict');

require(__dirname + '/round538-harness.cjs')(async ({ p, boot }) => {
  const API = 'https://vp-downloader.onrender.com';
  const INFO = { status: 'done', result: { title: 'Clip X', duration: 30, uploader: 'x', site: 'Fixture', formats: [{ id: 'best', ext: 'mp4', kind: 'video+audio', height: 720, width: 1280, fps: 30, tbr: 900, size: 4000000, note: '720p', protocol: 'https' }], subtitles: {} } };
  let polls = 0;
  await p.route(API + '/**', async route => {
    const req = route.request(), url = req.url(), method = req.method();
    if (method === 'POST' && url.endsWith('/tasks')) {
      let b = {}; try { b = JSON.parse(req.postData() || '{}'); } catch (e) {}
      return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ id: b.type === 'info' ? 'info-1' : 'dl-1' }) });
    }
    if (/\/tasks\/info-1$/.test(url)) return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(INFO) });
    if (/\/tasks\/dl-1$/.test(url)) { polls++; return route.fulfill({ status: 400, contentType: 'application/json', body: JSON.stringify({ code: 'server_error', message: 'the server could not make that file' }) }); }
    return route.fulfill({ status: 200, contentType: 'application/json', body: '[]' });
  });
  await boot();
  await p.waitForTimeout(800);
  const row = () => p.evaluate(() => Array.from(document.querySelectorAll('#dlQ li')).map(li => (li.textContent || '').replace(/\s+/g, ' ').trim()).join(' || '));
  await p.evaluate(() => { if (window.vpExpandSection) window.vpExpandSection('dl'); });
  await p.locator('#dlUrl').fill('https://vimeo.com/111111111');
  await p.locator('#dlInfoBtn').click();
  await p.waitForTimeout(1500);
  await p.locator('#dlQVideoBtn').click({ force: true });

  // the server answers every poll with an error; the row must stop promising a waking server and name the failure
  const seen = [];
  let failedNamed = false;
  for (let i = 0; i < 16; i++) {
    await p.waitForTimeout(2000);
    const t = await row();
    if (seen[seen.length - 1] !== t) seen.push(t);
    if (polls >= 1 && /error|failed|could not|did not|Try again/i.test(t)) { failedNamed = true; break; }
  }
  console.log('row lines ' + JSON.stringify(seen) + ' polls=' + polls);
  // The poll has to happen at all; a server that answers an error ends it there, which is the point of the round.
  assert.ok(polls >= 1, 'the row polled the task: ' + polls);
  const promise = seen.slice(-1)[0] || '';
  assert.equal(/Waking up the free server/.test(promise), false, 'a row whose task answered an error does not promise a waking server: ' + JSON.stringify(seen));
  assert.ok(failedNamed, 'the row names the failure it was given: ' + JSON.stringify(seen));

  // and after a reload it is still a failed row, not one waiting to run
  await p.reload({ waitUntil: 'domcontentloaded' });
  await p.waitForTimeout(4000);
  const after = await row();
  console.log('after reload ' + JSON.stringify(after));
  assert.equal(/Waiting/.test(after), false, 'a failed task does not come back as Waiting: ' + JSON.stringify(after));
  assert.ok(/error|failed|could not|did not|Try again/i.test(after), 'the restored row still names the failure: ' + JSON.stringify(after));
  console.log('PASS a failed queue row says the error it was given, before and after a reload');
}).catch(error => { console.error(error.message ? error.message.split('\n')[0] : error); process.exitCode = 1; });

// GUARD-BUDGET: 120 s - one boot and one reload: a queue row whose task answers an error, then what the card says after a reload.
// Round 16717 (downloader): a reloaded page does not claim to be finishing a download the server has already refused.
const assert = require('node:assert/strict');

require(__dirname + '/round538-harness.cjs')(async ({ p, boot }) => {
  const API = 'https://vp-downloader.onrender.com';
  const INFO = { status: 'done', result: { title: 'Clip X', duration: 30, uploader: 'x', site: 'Fixture', formats: [{ id: 'best', ext: 'mp4', kind: 'video+audio', height: 720, width: 1280, fps: 30, tbr: 900, size: 4000000, note: '720p', protocol: 'https' }], subtitles: {} } };
  let polls = 0, filesFetched = 0;
  await p.route(API + '/**', async route => {
    const req = route.request(), url = req.url(), method = req.method();
    if (method === 'POST' && url.endsWith('/tasks')) {
      let b = {}; try { b = JSON.parse(req.postData() || '{}'); } catch (e) {}
      return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ id: b.type === 'info' ? 'info-1' : 'dl-1' }) });
    }
    if (/\/tasks\/info-1$/.test(url)) return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(INFO) });
    // Round 17371 (w13): the guard read the card and the row after the reload and never counted the one thing that
    // would make "does not finish" true - a request for the file. Measured, with the page asking /files/ every 700 ms
    // after the reload while the row still named the failure: the guard passed. The file fetch is counted here.
    if (/\/files\//.test(url)) { filesFetched++; return route.fulfill({ status: 200, contentType: 'audio/mpeg', body: 'fixture-bytes' }); }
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

  // and after a reload the card does not claim to be finishing the task the server refused
  await p.reload({ waitUntil: 'domcontentloaded' });
  const cardLine = () => p.evaluate(() => {
    const el = document.getElementById('dlStatus');
    return el ? (el.textContent || '').replace(/\s+/g, ' ').trim() : '';
  });
  const cards = [];
  let finishing = '';
  for (let i = 0; i < 12; i++) {
    await p.waitForTimeout(1000);
    const c = await cardLine();
    if (cards[cards.length - 1] !== c) cards.push(c);
    if (/Finishing the download you started before the page reloaded/i.test(c)) { finishing = c; break; }
  }
  console.log('card after reload ' + JSON.stringify(cards));
  const after = await row();
  console.log('after reload ' + JSON.stringify(after));
  assert.equal(!!finishing, false, 'a reloaded page does not say it is finishing a download the server refused: ' + JSON.stringify(cards));
  assert.equal(/Waiting/.test(after), false, 'a failed task does not come back as Waiting: ' + JSON.stringify(after));
  assert.ok(/error|failed|could not|did not|Try again/i.test(after), 'the restored row still names the failure: ' + JSON.stringify(after));
  assert.equal(filesFetched, 0, 'and the reloaded page never went and fetched the file the server refused to make: ' + filesFetched + ' request(s)');
  console.log('PASS a reloaded page does not finish a download the server refused');
}).catch(error => { console.error(error.message ? error.message.split('\n')[0] : error); process.exitCode = 1; });

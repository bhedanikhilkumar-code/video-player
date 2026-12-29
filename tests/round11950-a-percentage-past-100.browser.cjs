// Round 11950 (w2): the queue repeats whatever percentage the server sends.
//
// Measured against a stubbed /tasks answering {"status":"running","progress":130}: the row said "Downloading 130%" and the
// card "Downloading 1 / 1". A download cannot be 130% done. The server counts one stream and then merges, so its number
// can pass 100 while the file is still being packed - a real phase the app had no words for.
const assert = require('node:assert/strict');
const test = require('./round538-harness.cjs');

test(async ({ p }) => {
  const API = 'https://vp-downloader.onrender.com';
  await p.route(API + '/health', (r) => r.fulfill({ status: 200, body: 'ok' }));
  await p.route(API + '/tasks', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ id: 'task-1' }) }));
  await p.route(API + '/tasks/task-1', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ status: 'running', progress: 130 }) }));

  await p.locator('#dlUrl').fill('https://soundcloud.com/one');
  await p.locator('#dlQAllBtn').click();
  await p.waitForTimeout(3500);

  const seen = await p.evaluate(() => ({
    row: ((document.querySelector('#dlQ li') || {}).textContent || '').replace(/\s+/g, ' ').trim(),
    status: (document.getElementById('dlStatus') || {}).textContent || '',
  }));
  if (process.env.VP_Q3_REPORT) console.log('PCT row=' + JSON.stringify(seen.row) + ' status=' + JSON.stringify(seen.status));

  assert.equal(/1[0-9][0-9]%/.test(seen.row), false, 'the row never prints a percentage past 100: ' + JSON.stringify(seen.row));
  assert.match(seen.row, /Finishing/i, 'it says the file is being packed instead: ' + JSON.stringify(seen.row));
  assert.equal(/Downloading \d+ \/ \d+/.test(seen.status), true, 'the card still counts the queue: ' + JSON.stringify(seen.status));

  // and the ordinary case still reads as it did
  await p.unroute(API + '/tasks/task-1');
  await p.route(API + '/tasks/task-1', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ status: 'running', progress: 42 }) }));
  await p.waitForTimeout(2500);
  const normal = await p.evaluate(() => ((document.querySelector('#dlQ li') || {}).textContent || '').replace(/\s+/g, ' ').trim());
  if (process.env.VP_Q3_REPORT) console.log('PCT normal=' + JSON.stringify(normal));
  assert.match(normal, /42%/, 'a percentage under 100 is still shown: ' + JSON.stringify(normal));

  // the sentence is in the person's language
  await p.evaluate(() => { const raw = JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}'); raw.lang = 'hi'; raw.langPick360 = true; localStorage.setItem('vp-prefs.v1', JSON.stringify(raw)); });
  await p.reload({ waitUntil: 'domcontentloaded', timeout: 60000 });
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
  await p.route(API + '/health', (r) => r.fulfill({ status: 200, body: 'ok' }));
  await p.route(API + '/tasks', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ id: 'task-2' }) }));
  await p.route(API + '/tasks/task-2', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ status: 'running', progress: 101 }) }));
  await p.locator('#dlUrl').fill('https://soundcloud.com/two');
  await p.locator('#dlQAllBtn').click();
  await p.waitForTimeout(3500);
  const hi = await p.evaluate(() => ((document.querySelector('#dlQ li') || {}).textContent || '').replace(/\s+/g, ' ').trim());
  if (process.env.VP_Q3_REPORT) console.log('PCT hi=' + JSON.stringify(hi));
  assert.match(hi, /[\u0900-\u097F]/, 'the finishing line is in Devanagari in Hindi: ' + JSON.stringify(hi));
  assert.equal(/10[0-9]%/.test(hi), false, 'and it still never prints past 100: ' + JSON.stringify(hi));

  console.log('PASS a percentage past 100 is never printed; the row says the file is being packed');
});

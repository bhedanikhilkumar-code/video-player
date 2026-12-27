// Round 9312b: the download box names nothing added instead of printing a zero, and says one link in the singular.
//
// Pasting only YouTube links is refused by the downloader, and the box answered "Added 0 to the queue. Skipped 2
// YouTube link(s) (not downloadable)." The zero tells a person nothing they cannot see, and it drags a plural along
// in Hindi and Gujarati. Nothing added is a state and is named as one now; the refused count is the news, so it
// stays, in its own sentence for one link and for several. The state goes to a toast because the queue takes the
// status line in the same tick whenever anything is added - and with nothing added the line was the only feedback.
const assert = require('node:assert/strict');
const API = 'https://vp-downloader.onrender.com';
require('./round538-harness.cjs')(async ({ p, boot }) => {
  let n = 0;
  await p.route(API + '/**', route => {
    const u = new URL(route.request().url()).pathname;
    if (u === '/tasks') return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ id: 'd' + (++n) }) });
    if (u.startsWith('/tasks/')) return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ status: 'running', progress: 10 }) });
    return route.fulfill({ status: 200, contentType: 'application/json', body: '{}' });
  });
  await boot();
  if (await p.locator('#dl').evaluate(el => el.classList.contains('sec-collapsed'))) await p.locator('#dl .sec-toggle').click();
  const toast = () => p.evaluate(() => (document.getElementById('vpToast') || {}).textContent || '');
  const line = () => p.evaluate(() => (document.getElementById('dlStatus') || {}).textContent || '');

  // Two refused links: the state, then the count that is the news.
  await p.locator('#dlUrl').fill('https://www.youtube.com/watch?v=dQw4w9WgXcQ https://www.youtube.com/watch?v=aaaaaaaaaaa');
  await p.locator('#dlQAllBtn').click();
  await p.waitForFunction(() => /Nothing was added/.test((document.getElementById('vpToast') || {}).textContent || ''), null, { timeout: 8000 });
  assert.equal(await toast(), 'Nothing was added. Skipped 2 YouTube link(s) (not downloadable).', 'the box names the state and keeps the refused count');
  assert.doesNotMatch(await line(), /Added 0/, 'and the line never says a zero was added');

  // One refused link: the singular sentence, not "Skipped 1 YouTube link(s)".
  await p.locator('#dlUrl').fill('https://www.youtube.com/watch?v=dQw4w9WgXcQ');
  await p.locator('#dlQAllBtn').click();
  await p.waitForFunction(() => /Skipped 1 YouTube link \(/.test((document.getElementById('vpToast') || {}).textContent || ''), null, { timeout: 8000 });
  assert.equal(await toast(), 'Nothing was added. Skipped 1 YouTube link (not downloadable).', 'one refused link reads as one link');

  console.log('PASS the download box names nothing added, and says one refused link in the singular');
}).catch(error => { console.error(error); process.exitCode = 1; });

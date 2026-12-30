// GUARD-BUDGET: 60 s - one boot, three lookups: every poll answered with a plain 500 page, the same with the miss budget
// spent, and a request that never answers at all.
// Round 15372 (downloader): a lookup the server answered with an error is not a server that is asleep.
//
// Measured on the tip 2026-12-28 at 390x844, poll every 120 ms and the app's own 24-miss budget: when every poll for a lookup
// came back as a plain 500 page, the card said "Still waking the free server - trying again automatically..." from 1.6
// seconds - about a server that answered every request. 15365 gave the download card the difference runTask already carries;
// the two lookup cards (the link's formats, and one item of a post) ignored it and went straight to the waking line.
//
// The marker now reaches both: an answer that came with a status says the server answered with an error, a request that never
// answered keeps the waking line, which is what a free server waking from sleep really looks like (12801).
//
// Mutation: drop the `answeredLine(statusEl, w)` line from wake7623 and the first case goes red with the waking line above.
const assert = require('node:assert/strict');

const ANSWERED = 'The server answered with an error. Trying again...';
const WAKING = 'Still waking the free server - trying again automatically...';
const NOT_A_TASK = 'The free server answered with something that was not a task. Try again in a minute.';

require('./round538-harness.cjs')(async ({ p, errors }) => {
  const APP = p.url();
  let mode = 'answered';   // 'answered': every poll is a plain 500 page. 'dropped': the connection fails.
  await p.route('**/*', async (route) => {
    const full = route.request().url();
    if (!full.includes('onrender.com')) return route.continue();
    const u = new URL(full).pathname;
    if (u === '/tasks/i1') {
      if (mode === 'dropped') return route.abort('connectionfailed');
      return route.fulfill({ status: 500, contentType: 'text/html', body: '<h1>Internal Server Error</h1>' });
    }
    if (u === '/tasks') return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ id: 'i1' }) });
    return route.fulfill({ status: 404, body: 'no' });
  });
  const open = async () => {
    await p.goto(APP, { waitUntil: 'domcontentloaded' });
    await p.waitForTimeout(1000);
    await p.evaluate(() => { const s = document.getElementById('dl'); if (s && s.classList.contains('sec-collapsed')) window.vpExpandSection('dl'); });
    await p.locator('#dlUrl').fill('https://fixture.example/clip.wav');
    await p.evaluate(() => { window.__vpWakeCfg8728 = { poll: 120, misses: 24, retryBase: 1500, wake6: 600, wake60: 1200 }; });
  };
  const read = () => p.evaluate(() => ({
    err: (document.getElementById('dlError') || {}).textContent || '',
    status: (document.getElementById('dlStatus') || {}).textContent || '',
    retry: !document.getElementById('dlRetryBtn').hidden,
  }));

  await open();
  await p.locator('#dlInfoBtn').click();
  await p.waitForTimeout(1600);
  const answered = await read();
  console.log('answered ' + JSON.stringify(answered));
  assert.equal(answered.status.trim(), ANSWERED,
    'a server that answered 500 is named as answered, not as asleep: ' + JSON.stringify(answered));
  assert.equal(answered.err.trim(), '', 'and the lookup is still running, so there is no error box yet: ' + JSON.stringify(answered));

  await p.waitForFunction(() => ((document.getElementById('dlError') || {}).textContent || '').trim().length > 0, null, { timeout: 20000 }).catch(() => {});
  const spent = await read();
  console.log('spent ' + JSON.stringify(spent));
  assert.equal(spent.err.trim(), NOT_A_TASK, 'the failure names the answer the server gave: ' + JSON.stringify(spent));
  assert.equal(spent.retry, true, 'and Retry is offered with it: ' + JSON.stringify(spent));

  mode = 'dropped';
  await open();
  await p.locator('#dlInfoBtn').click();
  await p.waitForTimeout(1600);
  const dropped = await read();
  console.log('dropped ' + JSON.stringify(dropped));
  assert.equal(dropped.status.trim(), WAKING,
    'a request that never answered still reads as a server waking up: ' + JSON.stringify(dropped));

  assert.deepEqual(errors, [], 'the page threw nothing: ' + JSON.stringify(errors));
  console.log('A lookup answered with a 500 says the server answered; a request that never answered still says the server is waking.');
});

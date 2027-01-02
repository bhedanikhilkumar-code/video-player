// GUARD-BUDGET: 60 s - one boot, three downloads: every poll answered with a plain 500 page, every poll dropped at the
// connection, and a 500 burst that runs the miss budget out.
// Round 15365 (downloader): a poll the server answered with an error is not a dropped connection.
//
// Measured on the tip 2026-12-28 at 390x844, poll every 120 ms and the app's own 24-miss budget: when every poll came back
// as a plain 500 page (no JSON body) the card said "The connection dropped while the server was working. Trying again..."
// from 1.2 seconds until the budget ran out - about a server that was answering every request. The person was told their
// connection dropped when nothing had dropped. 15183 put that sentence on the poll for a real drop; the poll could not tell
// the two apart, because both arrived as an error with no status on it.
//
// runTask's poll now carries the difference: an answer that came with a status is "answered", a request that never answered
// stays "lost". The card says the true sentence for each, and an answered error keeps trying without offering Retry - the
// task may still be running server-side - until the budget ends it and fail() names the answer that came back.
//
// Mutation: put `onWake(answered ? "lost" : 0)` back and the answered case goes red at the first read (the dropped-connection
// sentence on a server that answered); drop the "answered" branch in the card and it is red with the waking line instead.
const assert = require('node:assert/strict');

const ANSWERED = 'The server answered with an error. Trying again...';
const DROPPED = 'The connection dropped while the server was working. Trying again...';
const NOT_A_TASK = 'The free server answered with something that was not a task. Try again in a minute.';

require('./round538-harness.cjs')(async ({ p, errors }) => {
  const APP = p.url();
  let mode = 'answered';   // 'answered': every poll is a plain 500 page. 'dropped': the connection fails. 'burst': 500s then done.
  let polls = 0;
  const DONE = { status: 'done', result: { title: 'Fixture clip', duration: 30, site: 'example.com', webpage_url: 'https://fixture.example/clip.wav', formats: [{ id: 'f1', ext: 'wav', height: 480, kind: 'video+audio' }] } };
  await p.route('**/*', async (route) => {
    const full = route.request().url();
    if (!full.includes('onrender.com')) return route.continue();
    const u = new URL(full).pathname;
    if (u === '/tasks/i1') return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(DONE) });
    if (u === '/tasks/t1') {
      polls++;
      if (mode === 'dropped') return route.abort('connectionfailed');
      return route.fulfill({ status: 500, contentType: 'text/html', body: '<h1>Internal Server Error</h1>' });
    }
    if (u === '/tasks') {
      let body = '';
      try { body = route.request().postData() || ''; } catch (e) {}
      return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ id: body.indexOf('"info"') >= 0 ? 'i1' : 't1' }) });
    }
    return route.fulfill({ status: 404, body: 'no' });
  });

  const open = async () => {
    await p.evaluate(() => { try { for (const k of Object.keys(localStorage)) if (/^vp-dl/.test(k)) localStorage.removeItem(k); } catch (e) {} });
    await p.goto(APP, { waitUntil: 'domcontentloaded' });
    await p.waitForTimeout(1000);
    await p.evaluate(() => { const s = document.getElementById('dl'); if (s && s.classList.contains('sec-collapsed')) window.vpExpandSection('dl'); });
    await p.locator('#dlUrl').fill('https://fixture.example/clip.wav');
    await p.locator('#dlInfoBtn').click();
    await p.locator('#dlBox').waitFor({ state: 'visible', timeout: 20000 });
    await p.evaluate(() => { window.__vpWakeCfg8728 = { poll: 120, misses: 24, retryBase: 1500, wake6: 600, wake60: 1200 }; });
  };
  const read = () => p.evaluate(() => ({
    err: (document.getElementById('dlError') || {}).textContent || '',
    status: (document.getElementById('dlStatus') || {}).textContent || '',
    retry: !document.getElementById('dlRetryBtn').hidden,
  }));

  // (a) every poll answered with a plain 500 page: the card names the answer, never a dropped connection, and keeps trying.
  await open();
  await p.evaluate(() => document.getElementById('dlVideoBtn').click());
  await p.waitForTimeout(1500);
  const answered = await read();
  console.log('answered ' + JSON.stringify(answered) + ' polls ' + polls);
  assert.equal(answered.status.trim(), ANSWERED,
    'a server that answered 500 is named as answered, not as a dropped connection: ' + JSON.stringify(answered));
  assert.equal(answered.err.trim(), '', 'and the attempt is still running, so there is no error box yet: ' + JSON.stringify(answered));
  assert.equal(answered.retry, false, 'and no Retry chip while the poll is still trying: ' + JSON.stringify(answered));

  // (b) the budget runs out on those answers: the failure names the answer that came back, and Retry is offered.
  await p.waitForFunction(() => ((document.getElementById('dlError') || {}).textContent || '').trim().length > 0, null, { timeout: 15000 }).catch(() => {});
  const spent = await read();
  console.log('spent ' + JSON.stringify(spent) + ' polls ' + polls);
  assert.equal(spent.err.trim(), NOT_A_TASK, 'the failure names the answer the server gave: ' + JSON.stringify(spent));
  assert.equal(spent.retry, true, 'and Retry is offered with it: ' + JSON.stringify(spent));

  // (c) a request that never answered still says the connection dropped - the fix must not take that away.
  mode = 'dropped'; polls = 0;
  await open();
  await p.evaluate(() => document.getElementById('dlVideoBtn').click());
  await p.waitForTimeout(1500);
  const dropped = await read();
  console.log('dropped ' + JSON.stringify(dropped) + ' polls ' + polls);
  assert.equal(dropped.status.trim(), DROPPED,
    'a request that never answered is still the dropped connection it is: ' + JSON.stringify(dropped));
  assert.equal(dropped.retry, true, 'and Retry is offered there: ' + JSON.stringify(dropped));

  assert.deepEqual(errors, [], 'the page threw nothing: ' + JSON.stringify(errors));
  console.log('A poll answered with a 500 says the server answered, a poll that never answered says the connection dropped.');
});

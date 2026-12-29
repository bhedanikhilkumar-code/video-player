// GUARD-BUDGET: 60 s - one boot, two start requests: one answered with a plain 500 page, one dropped at the connection.
// Round 15313 (downloader): an answer that is not the server's JSON is an answer, not a sleeping server.
//
// Measured on the tip 2026-12-28 at 390x844: a start request answered with a plain 500 page (no JSON body) left the card
// saying "Waking up the free server. This can take up to a minute, please wait." from six seconds, and no sentence appeared
// for the forty-one seconds the retry schedule runs - about a server that had answered. A 5xx page is a crash or a proxy
// page, not a cold start, and the app cannot tell it from a dropped connection because api() threw the same code for both.
//
// api() now carries the status an unreadable answer came with, and the start request stops retrying when a status is
// there: the person gets the card's own sentence at once, with Retry. A request that never answered still retries with the
// waking line, because that is what a free server waking from sleep really looks like (12801).
//
// Mutation: drop `bad.status = r.status;` and the `e.status` test in the retry guard, and the plain-500 shape goes red: no
// sentence within three seconds, only the waking line.
const assert = require('node:assert/strict');

const WAKE = 'Waking up the free server. This can take up to a minute, please wait.';

require('./round538-harness.cjs')(async ({ p, errors }) => {
  const APP = p.url();
  let mode = 'plain500';   // 'plain500': an HTML 500 page. 'abort': the connection drops.
  let posts = 0;
  await p.route('**/*', async (route) => {
    const full = route.request().url();
    if (!full.includes('onrender.com')) return route.continue();
    const u = new URL(full).pathname;
    const m = route.request().method();
    let body = '';
    try { body = route.request().postData() || ''; } catch (e) {}
    if (u === '/tasks/i1') return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ status: 'done', result: { title: 'Fixture clip', duration: 30, site: 'example.com', webpage_url: 'https://fixture.example/clip.wav', formats: [{ id: 'f1', ext: 'wav', height: 480, kind: 'video+audio' }] } }) });
    if (u === '/tasks' && body.indexOf('"info"') >= 0) return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ id: 'i1' }) });
    if (u === '/tasks' && m === 'POST') {
      posts++;
      if (mode === 'abort') return route.abort('connectionfailed');
      return route.fulfill({ status: 500, contentType: 'text/html', body: '<h1>Internal Server Error</h1>' });
    }
    return route.fulfill({ status: 404, body: 'no' });
  });

  const open = async () => {
    await p.evaluate(() => { try { for (const k of Object.keys(localStorage)) if (/^vp-dl/.test(k)) localStorage.removeItem(k); } catch (e) {} });
    await p.goto(APP, { waitUntil: 'domcontentloaded' });
    await p.waitForTimeout(1200);
    await p.evaluate(() => { const s = document.getElementById('dl'); if (s && s.classList.contains('sec-collapsed')) window.vpExpandSection('dl'); });
    await p.locator('#dlUrl').fill('https://fixture.example/clip.wav');
    await p.locator('#dlInfoBtn').click();
    await p.locator('#dlBox').waitFor({ state: 'visible', timeout: 20000 });
    await p.evaluate(() => { window.__vpWakeCfg8728 = { retryBase: 1500 }; });
  };
  const read = () => p.evaluate(() => ({
    err: (document.getElementById('dlError') || {}).textContent || '',
    status: (document.getElementById('dlStatus') || {}).textContent || '',
    retry: !document.getElementById('dlRetryBtn').hidden,
  }));

  // (a) a plain 500 page: the card says something true, at once, and offers Retry.
  await open();
  await p.evaluate(() => document.getElementById('dlVideoBtn').click());
  await p.waitForFunction(() => ((document.getElementById('dlError') || {}).textContent || '').trim().length > 0, null, { timeout: 3000 }).catch(() => {});
  const answered = await read();
  console.log('answered ' + JSON.stringify(answered) + ' posts ' + posts);
  assert.ok(answered.err.trim().length > 0, 'an answered 500 gets a sentence on the card within three seconds: ' + JSON.stringify(answered));
  assert.notEqual(answered.status, WAKE, 'and the card does not call the free server asleep about a server that answered: ' + JSON.stringify(answered.status));
  assert.equal(answered.retry, true, 'Retry is offered with it: ' + JSON.stringify(answered.retry));

  // (b) a dropped connection still retries with the waking line - the fix must not take that away.
  mode = 'abort'; posts = 0;
  await open();
  await p.evaluate(() => document.getElementById('dlVideoBtn').click());
  let cold = null;
  for (let i = 0; i < 40; i++) {
    cold = await read();
    if (cold.status === WAKE) break;
    await p.waitForTimeout(250);
  }
  console.log('cold     ' + JSON.stringify(cold) + ' posts ' + posts);
  assert.equal(cold.status, WAKE, 'a request that never answered still says the free server is waking: ' + JSON.stringify(cold.status));
  assert.ok(posts >= 2, 'and it is still retried: ' + posts);

  assert.deepEqual(errors, []);
  console.log('PASS an unreadable answer is an answer, and a dropped connection still waits');
}).catch(e => { console.error(e); process.exitCode = 1; });

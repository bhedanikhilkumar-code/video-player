// GUARD-BUDGET: 120 s - two boots: one where the server answers twice and then the polls stop, one where the server never
// answers at all.
// Round 15183 (downloader): a poll that stops answering is not a sleeping server.
//
// Measured on the tip 2026-12-28 with the card's own Download button and a stubbed server that made the task and then
// dropped every poll: six seconds in, the card put "Waking up the free server. This can take up to a minute, please wait."
// under a download the server had just made, and no chip appeared - then it turned into "Still waking the free server -
// trying again automatically...". The person is told the free server is asleep about a server that answered them a moment
// ago, and there is nothing to press. (Measured a second time with two good polls first: the line froze on the last
// progress it had and no chip appeared either way.)
//
// runTask now remembers whether the task ever answered, and a miss after an answer is reported as what it is: the
// connection dropped. The card says the one thing it knows and offers Retry, which is the way out that needs no guess. A
// first contact that never answered keeps the waking sentence, because that is what a free server waking from sleep looks
// like (12801) - the fix must not take that away.
//
// Mutation: put `onWake(0)` back in the poll's catch - one word - and the dropped shape goes red: the line says the free
// server is waking up and there is no Retry.
const assert = require('node:assert/strict');

const LOST = 'The connection dropped while the server was working. Trying again...';
const WAKE = 'Waking up the free server. This can take up to a minute, please wait.';

require('./round538-harness.cjs')(async ({ p, errors }) => {
  const APP = p.url();
  let pollMode = 'answered'; // 'answered': two good polls then drops. 'never': the start request never answers.
  let dPolls = 0;
  await p.route('**/*', async (route) => {
    const full = route.request().url();
    if (!full.includes('onrender.com')) return route.continue();
    const method = route.request().method();
    const u = new URL(full).pathname;
    let body = '';
    try { body = route.request().postData() || ''; } catch (e) {}
    if (u === '/tasks/i1') {
      return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ status: 'done', result: { title: 'Fixture clip', duration: 30, site: 'example.com', formats: [{ id: 'f1', ext: 'wav', height: 480, kind: 'video+audio' }] } }) });
    }
    if (u === '/tasks' && method === 'POST' && body.indexOf('"info"') >= 0) return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ id: 'i1' }) });
    if (u === '/tasks' && method === 'POST') {
      if (pollMode === 'never') return route.abort('connectionfailed');
      return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ id: 'd1' }) });
    }
    if (u === '/tasks/d1') {
      dPolls++;
      return route.abort('connectionfailed');
    }
    return route.fulfill({ status: 404, body: 'no' });
  });

  const open = async () => {
    await p.evaluate(() => { try { for (const k of Object.keys(localStorage)) if (/^vp-dl/.test(k)) localStorage.removeItem(k); } catch (e) {} });
    await p.goto(APP, { waitUntil: 'domcontentloaded' });
    await p.waitForTimeout(1600);
    await p.evaluate(() => {
      const sec = document.getElementById('dl');
      if (sec && sec.classList.contains('sec-collapsed')) window.vpExpandSection('dl');
    });
    await p.locator('#dlUrl').fill('https://fixture.example/clip.wav');
    await p.locator('#dlInfoBtn').click();
    await p.locator('#dlBox').waitFor({ state: 'visible', timeout: 20000 });
    await p.waitForTimeout(300);
  };

  // Every line the card shows, in order, with whether Retry was on screen at that moment.
  const watch = async (ms) => {
    const seen = [];
    const until = Date.now() + ms;
    while (Date.now() < until) {
      const s = await p.evaluate(() => {
        const st = document.getElementById('dlStatus'), e = document.getElementById('dlError'), r = document.getElementById('dlRetryBtn');
        return { status: st ? (st.textContent || '').trim() : '', err: e ? (e.textContent || '').trim() : '', retry: r ? !r.hidden : false };
      }).catch(() => null);
      if (!s) break;
      const last = seen[seen.length - 1];
      if (!last || last.status !== s.status || last.err !== s.err || last.retry !== s.retry) seen.push(s);
      await p.waitForTimeout(120);
    }
    return seen;
  };

  // Shape 1: the server answered, then the polls stopped.
  pollMode = 'answered'; dPolls = 0;
  await open();
  // Long enough that the six-second waking line would have shown on the base, short enough for one guard.
  await p.evaluate(() => { window.__vpWakeCfg8728 = { misses: 30, poll: 400 }; });
  await p.evaluate(() => document.getElementById('dlVideoBtn').click());
  const answered = await watch(14000);
  const answeredTexts = answered.map((s) => s.status + ' | ' + s.err + ' | retry=' + s.retry);
  console.log('answered ' + JSON.stringify(answeredTexts));

  const lostAt = answered.findIndex((s) => s.status === LOST);
  assert.ok(lostAt >= 0, 'a poll that stops after the server answered says the connection dropped, saw ' + JSON.stringify(answeredTexts));
  assert.equal(answered[lostAt].retry, true, 'Retry is offered with it, saw ' + JSON.stringify(answered[lostAt]));
  assert.ok(!answered.some((s) => s.status === WAKE), 'the free server is not called asleep while it was answering, saw ' + JSON.stringify(answeredTexts));
  assert.ok(answered.some((s) => /Could not reach the server/.test(s.err) && s.retry), 'when the misses run out the card still names the connection and offers Retry, saw ' + JSON.stringify(answeredTexts));

  // Shape 2: the server never answers at all - the waking sentence is what a free server waking from sleep looks like, and
  // the fix must leave it alone.
  pollMode = 'never'; dPolls = 0;
  await open();
  await p.evaluate(() => { window.__vpWakeCfg8728 = { retryBase: 2600, misses: 8, poll: 250 }; });
  await p.evaluate(() => document.getElementById('dlVideoBtn').click());
  const cold = await watch(9000);
  const coldTexts = cold.map((s) => s.status + ' | ' + s.err);
  console.log('cold     ' + JSON.stringify(coldTexts));
  assert.ok(cold.some((s) => s.status === WAKE), 'a start request that never answered keeps the waking sentence, saw ' + JSON.stringify(coldTexts));
  assert.ok(!cold.some((s) => s.status === LOST), 'nothing says the connection dropped while it was working when it never answered, saw ' + JSON.stringify(coldTexts));

  // And the sentence is in the person's own language, not English under a Hindi card.
  const page = require('node:fs').readFileSync(require('node:path').join(__dirname, '..', 'index.html'), 'utf8');
  const a1 = (page.match(/app-1\.[0-9a-f]{10}\.js/) || [])[0];
  const src = require('node:fs').readFileSync(require('node:path').join(__dirname, '..', a1), 'utf8');
  const at = src.indexOf('"' + LOST + '": [');
  assert.ok(at > 0, 'the sentence has a row in the app dictionary');
  const pair = src.slice(at, at + 700).match(/": \[\s*"([^"]*)"\s*,\s*"([^"]*)"\s*\]/);
  assert.ok(pair, 'the dictionary row carries both languages');
  assert.ok(/[\u0900-\u097F]/.test(pair[1]), 'the Hindi row is in Devanagari: ' + JSON.stringify(pair[1]));
  assert.ok(/[\u0A80-\u0AFF]/.test(pair[2]), 'the Gujarati row is in Gujarati: ' + JSON.stringify(pair[2]));

  assert.deepEqual(errors, []);
  console.log('PASS a dropped poll says what is known and offers Retry, and a cold server still says it is waking');
}).catch(e => { console.error(e); process.exitCode = 1; });

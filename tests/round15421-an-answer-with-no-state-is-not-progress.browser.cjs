// GUARD-BUDGET: 90 s - one boot, five downloads: a poll answered 200 with no state (an empty body, an array, a status that is
// not a string), a poll that really reports progress, and a poll that answers done.
// Round 15421 (downloader): an answer with no state is not a state.
//
// Measured on the tip 2026-12-28 at 390x844, poll every 150 ms and the app's own 24-miss budget: a poll answered 200 with an
// empty JSON body was read as progress - the card said "Downloading... 0%" and kept polling. At the app's own 1.5 s interval and
// its nine-hundred-poll budget that is twenty-two minutes of a download that is not happening, while an answer the app cannot
// read at all (a 500 page) fails in about a minute. The state is the whole point of the poll, so an answer without one counts as
// an answer it could not use: a miss, and the budget ends it with the sentence that names the answer.
//
// Mutation: delete the `typeof s.status !== "string"` line and the first case goes red - the card still says "Downloading... 0%"
// after the budget should have ended it.
const assert = require('node:assert/strict');

const NOT_A_TASK = 'The free server answered with something that was not a task. Try again in a minute.';

require('./round538-harness.cjs')(async ({ p, errors }) => {
  const APP = p.url();
  let mode = 'empty';   // 'empty': 200 with {} | 'array': 200 with [1,2,3] | 'statusnum': 200 with {"status":5}
                        // 'progress': a real running answer | 'done': the finished answer
  const DONE = { status: 'done', result: { title: 'Fixture', duration: 30, site: 'example.com', webpage_url: 'https://fixture.example/clip.wav', formats: [{ id: 'f1', ext: 'wav', height: 480, kind: 'video+audio' }] } };
  await p.route('**/*', async (route) => {
    const full = route.request().url();
    if (!full.includes('onrender.com')) return route.continue();
    const u = new URL(full).pathname;
    if (u === '/tasks/i1') return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(DONE) });
    if (u === '/tasks/t1') {
      if (mode === 'empty') return route.fulfill({ status: 200, contentType: 'application/json', body: '{}' });
      if (mode === 'array') return route.fulfill({ status: 200, contentType: 'application/json', body: '[1,2,3]' });
      if (mode === 'statusnum') return route.fulfill({ status: 200, contentType: 'application/json', body: '{"status":5}' });
      if (mode === 'done') return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ status: 'done', file: '/files/f1.wav', name: 'clip.wav' }) });
      return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ status: 'running', progress: 40 }) });
    }
    if (u === '/files/f1.wav') return route.fulfill({ status: 200, contentType: 'audio/wav', body: 'x' });
    if (u === '/tasks') { let b = ''; try { b = route.request().postData() || ''; } catch (e) {}
      return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ id: b.indexOf('"info"') >= 0 ? 'i1' : 't1' }) }); }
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
    await p.evaluate(() => { window.__vpWakeCfg8728 = { poll: 150, misses: 24, retryBase: 800, wake6: 600, wake60: 1200 }; });
  };
  const read = () => p.evaluate(() => ({
    err: (document.getElementById('dlError') || {}).textContent || '',
    status: (document.getElementById('dlStatus') || {}).textContent || '',
    retry: !document.getElementById('dlRetryBtn').hidden,
  }));

  await open();
  await p.evaluate(() => document.getElementById('dlVideoBtn').click());
  await p.waitForTimeout(1500);
  const early = await read();
  console.log('empty early ' + JSON.stringify(early));
  assert.equal(/Downloading\.\.\. 0%/.test(early.status), false,
    'an answer with no state is not painted as a download in progress: ' + JSON.stringify(early));
  await p.waitForFunction(() => ((document.getElementById('dlError') || {}).textContent || '').trim().length > 0, null, { timeout: 15000 }).catch(() => {});
  const ended = await read();
  console.log('empty end ' + JSON.stringify(ended));
  assert.equal(ended.err.trim(), NOT_A_TASK, 'the budget ends it and names the answer that came back: ' + JSON.stringify(ended));
  assert.equal(ended.retry, true, 'and Retry is offered with it: ' + JSON.stringify(ended));

  // (a2) the other shapes a JSON answer can arrive in with no usable state: an array, and a status that is not a string.
  for (const shape of ['array', 'statusnum']) {
    mode = shape;
    await open();
    await p.evaluate(() => document.getElementById('dlVideoBtn').click());
    await p.waitForTimeout(1500);
    const wrong = await read();
    console.log(shape + ' ' + JSON.stringify(wrong));
    assert.equal(/Downloading\.\.\. 0%/.test(wrong.status), false,
      'an answer whose shape carries no state is not painted as a download in progress (' + shape + '): ' + JSON.stringify(wrong));
    await p.waitForFunction(() => ((document.getElementById('dlError') || {}).textContent || '').trim().length > 0, null, { timeout: 15000 }).catch(() => {});
    const wrongEnd = await read();
    console.log(shape + ' end ' + JSON.stringify(wrongEnd));
    assert.equal(wrongEnd.err.trim(), NOT_A_TASK, 'and it ends with the answer named (' + shape + '): ' + JSON.stringify(wrongEnd));
    assert.equal(wrongEnd.retry, true, 'with Retry offered (' + shape + '): ' + JSON.stringify(wrongEnd));
  }

  mode = 'progress';
  await open();
  await p.evaluate(() => document.getElementById('dlVideoBtn').click());
  await p.waitForTimeout(1800);
  const running = await read();
  console.log('running ' + JSON.stringify(running));
  assert.equal(running.status.trim(), 'Downloading... 40%', 'a real progress answer is still shown as progress: ' + JSON.stringify(running));
  assert.equal(running.err.trim(), '', 'and the download is still running: ' + JSON.stringify(running));

  mode = 'done';
  await open();
  await p.evaluate(() => document.getElementById('dlVideoBtn').click());
  await p.waitForFunction(() => /finished|Ready|Save/i.test((document.getElementById('dlStatus') || {}).textContent || ''), null, { timeout: 15000 }).catch(() => {});
  const finished = await read();
  console.log('done ' + JSON.stringify(finished));
  assert.equal(finished.err.trim(), '', 'a done answer is not refused: ' + JSON.stringify(finished));

  assert.deepEqual(errors, [], 'the page threw nothing: ' + JSON.stringify(errors));
  console.log('A poll with no state is an answer the app cannot use, and a real one still counts.');
});

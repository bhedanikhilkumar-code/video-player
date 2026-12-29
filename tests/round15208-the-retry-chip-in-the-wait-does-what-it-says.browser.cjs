// GUARD-BUDGET: 120 s - one boot: a task whose polls drop, the Retry chip that appears with the dropped-connection line,
// and the press on it.
// Round 15208 (downloader): the Retry chip offered during the wait has to do what it says.
//
// Measured on the tip 2026-12-28 (after 15183 put the chip on the dropped-connection line): pressing Retry while the card
// was still retrying did nothing at all. download() returns while the card is busy, so the press was swallowed - no
// request left the page, the line did not change, and the person was left watching the same sentence and pressing a chip
// that answers nothing. The chip is on that line because 15183 put it there, so this is the round that makes it true.
//
// The press now abandons this attempt and starts a fresh one: the old task is marked cancelled so its poll can never paint
// over the new one (14493's rule), a DELETE asks the server to stop it, and the card is free to start again.
//
// Mutation: put back `if (retryFn) retryBtn.hidden = false;` alone in that branch - the chip appears and does nothing - and
// the guard goes red on the second POST.
const assert = require('node:assert/strict');

const NAME = 'clip.wav';
const BYTES = Buffer.concat([Buffer.from('RIFF0000WAVEfmt '), Buffer.alloc(4096, 7)]);

require('./round538-harness.cjs')(async ({ p, errors }) => {
  const APP = p.url();
  let answer = false;          // false: every poll drops. true: the task answers done.
  let posts = 0;
  const calls = [];
  await p.route('**/*', async (route) => {
    const full = route.request().url();
    if (!full.includes('onrender.com')) return route.continue();
    const method = route.request().method();
    const u = new URL(full).pathname;
    let body = '';
    try { body = route.request().postData() || ''; } catch (e) {}
    calls.push(method + ' ' + u);
    if (u === '/tasks/i1') return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ status: 'done', result: { title: 'Fixture clip', duration: 30, site: 'example.com', formats: [{ id: 'f1', ext: 'wav', height: 480, kind: 'video+audio' }] } }) });
    if (u === '/tasks' && body.indexOf('"info"') >= 0) return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ id: 'i1' }) });
    if (u === '/tasks' && method === 'POST') { posts++; return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ id: 'd' + posts }) }); }
    if (/^\/tasks\/d\d+$/.test(u)) {
      if (method === 'DELETE') return route.fulfill({ status: 200, contentType: 'application/json', body: '{}' });
      if (!answer) return route.abort('connectionfailed');
      return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ status: 'done', name: NAME, file: '/files/' + NAME }) });
    }
    if (u.indexOf('/files/') === 0) {
      if (method === 'HEAD') return route.fulfill({ status: 200, headers: { 'content-disposition': 'attachment; filename="' + NAME + '"' }, contentType: 'application/octet-stream', body: '' });
      return route.fulfill({ status: 200, headers: { 'content-disposition': 'attachment; filename="' + NAME + '"' }, contentType: 'application/octet-stream', body: BYTES });
    }
    return route.fulfill({ status: 404, body: 'no' });
  });
  const downloads = [];
  p.on('download', (d) => downloads.push(d.suggestedFilename()));

  await p.evaluate(() => { try { for (const k of Object.keys(localStorage)) if (/^vp-dl/.test(k)) localStorage.removeItem(k); } catch (e) {} });
  await p.goto(APP, { waitUntil: 'domcontentloaded' });
  await p.waitForTimeout(1500);
  await p.evaluate(() => { const s = document.getElementById('dl'); if (s && s.classList.contains('sec-collapsed')) window.vpExpandSection('dl'); });
  await p.locator('#dlUrl').fill('https://fixture.example/clip.wav');
  await p.locator('#dlInfoBtn').click();
  await p.locator('#dlBox').waitFor({ state: 'visible', timeout: 20000 });
  await p.evaluate(() => { window.__vpWakeCfg8728 = { misses: 30, poll: 400 }; });
  await p.evaluate(() => document.getElementById('dlVideoBtn').click());

  await p.waitForFunction(() => {
    const r = document.getElementById('dlRetryBtn'), s = document.getElementById('dlStatus');
    return r && !r.hidden && s && /connection dropped/.test(s.textContent || '');
  }, null, { timeout: 15000 });
  const before = await p.evaluate(() => ({ status: (document.getElementById('dlStatus') || {}).textContent || '', retry: !document.getElementById('dlRetryBtn').hidden }));
  assert.equal(before.retry, true, 'the chip is on the line before the press: ' + JSON.stringify(before));
  assert.equal(posts, 1, 'one task had been started: ' + posts);

  answer = true;
  await p.evaluate(() => document.getElementById('dlRetryBtn').click());
  for (let i = 0; i < 40 && posts < 2; i++) { await p.waitForTimeout(250); }
  const second = posts;
  await p.waitForFunction(() => /^Done! /.test((document.getElementById('dlStatus') || {}).textContent || ''), null, { timeout: 20000 }).catch(() => {});
  const after = await p.evaluate(() => ({
    status: (document.getElementById('dlStatus') || {}).textContent || '',
    err: (document.getElementById('dlError') || {}).textContent || '',
    retry: !document.getElementById('dlRetryBtn').hidden,
  }));
  console.log('before ' + JSON.stringify(before) + ' after ' + JSON.stringify(after) + ' posts ' + posts + ' downloads ' + JSON.stringify(downloads) + ' calls ' + JSON.stringify([...new Set(calls)]));

  assert.equal(second, 2, 'the press starts a second task instead of doing nothing, saw ' + second + ' task(s): ' + JSON.stringify(after));
  assert.match(after.status, /^Done! Your download will start: /, 'the new attempt finishes on the card, saw ' + JSON.stringify(after.status));
  assert.deepEqual(downloads, [NAME], 'exactly one file is saved, from the new attempt: ' + JSON.stringify(downloads));
  assert.ok(calls.indexOf('DELETE /tasks/d1') >= 0, 'the old attempt is asked to stop: ' + JSON.stringify([...new Set(calls)]));

  assert.deepEqual(errors, []);
  console.log('PASS the Retry chip in the wait abandons the old attempt and starts a fresh one');
}).catch(e => { console.error(e); process.exitCode = 1; });

// GUARD-BUDGET: 110 s - one boot: a download that fails, then the link is changed and Retry is pressed.
// Round NNNNN (downloader): a Retry chip left on screen after the link changed does nothing when pressed.
const assert = require('node:assert/strict');

require(__dirname + '/round538-harness.cjs')(async ({ p, boot }) => {
  const API = 'https://vp-downloader.onrender.com';
  const INFO = { status: 'done', result: { title: 'Fixture clip', duration: 30, uploader: 'x', site: 'Fixture', formats: [{ id: 'best', ext: 'mp4', kind: 'video+audio', height: 720, width: 1280, fps: 30, tbr: 900, size: 4000000, note: '720p', protocol: 'https' }], subtitles: {} } };
  const posts = [];
  await p.route(API + '/**', async route => {
    const req = route.request(), url = req.url(), method = req.method();
    if (method === 'POST' && url.endsWith('/tasks')) {
      let b = {}; try { b = JSON.parse(req.postData() || '{}'); } catch (e) {}
      posts.push(b.type + ' ' + (b.url || ''));
      if (b.type === 'info') return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ id: 'info-1' }) });
      return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ id: 'vid-1' }) });
    }
    if (/\/tasks\/info-1$/.test(url)) return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(INFO) });
    if (/\/tasks\/vid-/.test(url)) return route.fulfill({ status: 400, contentType: 'application/json', body: JSON.stringify({ code: 'server_error', message: 'the server could not make that file' }) });
    return route.fulfill({ status: 200, contentType: 'application/json', body: '[]' });
  });
  await boot();
  await p.waitForTimeout(800);
  const txt = id => p.evaluate(i => { const e = document.getElementById(i); return e ? e.textContent : null; }, id);
  const hidden = id => p.evaluate(i => { const e = document.getElementById(i); return e ? !!e.hidden : null; }, id);

  await p.locator('#dlUrl').fill('https://vimeo.com/111111111');
  await p.locator('#dlInfoBtn').click();
  await p.waitForTimeout(1800);
  assert.equal(await hidden('dlBox'), false, 'the formats box is open before the download is tried');
  await p.locator('#dlVideoBtn').click({ force: true });
  // the card retries a failed answer on a 6 + 12 + 18 second schedule before it settles on the error
  let settled = false;
  for (let i = 0; i < 40; i++) {
    await p.waitForTimeout(2000);
    if ((await txt('dlError')) && (await hidden('dlRetryBtn')) === false) { settled = true; break; }
  }
  const failure = await txt('dlError');
  console.log('settled failure ' + JSON.stringify(failure) + ' retryHidden=' + await hidden('dlRetryBtn'));
  assert.ok(settled, 'the failure settles with a Retry chip: ' + JSON.stringify(failure));

  // the person now pastes a different link: the card says so, and what is left on screen must still do something
  await p.locator('#dlUrl').fill('https://vimeo.com/222222222');
  await p.waitForTimeout(600);
  const chipOnScreen = (await hidden('dlRetryBtn')) === false;
  const statusAfter = await txt('dlStatus');
  console.log('after link change chipOnScreen=' + chipOnScreen + ' status=' + JSON.stringify(statusAfter));
  if (!chipOnScreen) { console.log('PASS the card does not offer Retry for a link it no longer holds'); return; }

  const before = posts.length;
  await p.locator('#dlRetryBtn').click({ timeout: 4000 });
  await p.waitForTimeout(4000);
  const after = posts.length;
  console.log('press: posts ' + before + ' -> ' + after + ' err=' + JSON.stringify(await txt('dlError')) + ' status=' + JSON.stringify(await txt('dlStatus')) + ' retryHidden=' + await hidden('dlRetryBtn'));
  assert.ok(after > before, 'a Retry chip on screen after the link changed sends a request when pressed (posts ' + before + ' -> ' + after + ')');
  console.log('PASS a Retry chip on screen does something when pressed');
}).catch(error => { console.error(error.message ? error.message.split('\n')[0] : error); process.exitCode = 1; });

// Round 927: a running batch keeps the status line when the language changes.
//
// Round 9061 gave the status line to the queue while it runs, so the card says where it is in the list
// ("Downloading 2 / 5") instead of the last interactive result. The downloader's language pass still wrote the
// card's opening sentence over that line whenever the formats box was closed - which is the ordinary state for a
// queue - so switching language mid-batch threw away the only place the batch's position was shown. The queue's
// line is now repainted in the new language instead of replaced.
const assert = require('node:assert/strict');
const API = 'https://vp-downloader.onrender.com';
require('./round538-harness.cjs')(async ({ p, boot }) => {
  let n = 0;
  await p.route(API + '/**', route => {
    const req = route.request(), u = new URL(req.url()).pathname;
    let body = null; try { body = req.postDataJSON(); } catch (e) {}
    if (u === '/tasks') return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ id: (body && body.type === 'info' ? 'i' : 'd') + (++n) }) });
    if (u.startsWith('/tasks/i')) return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ status: 'done', result: { title: 'Fixture clip', duration: 30, uploader: 'x', site: 'Fixture', formats: [{ id: 'best', ext: 'mp4', kind: 'video+audio', height: 720, width: 1280, fps: 30, tbr: 900, size: 4000000, note: '720p', protocol: 'https' }], subtitles: {} } }) });
    // The batch stays running, so the queue keeps owning the line for the whole measurement.
    if (u.startsWith('/tasks/')) return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ status: 'running', progress: 10 }) });
    return route.fulfill({ status: 200, contentType: 'application/json', body: '{}' });
  });
  await boot();
  if (await p.locator('#dl').evaluate(el => el.classList.contains('sec-collapsed'))) await p.locator('#dl .sec-toggle').click();
  const line = () => p.evaluate(() => document.getElementById('dlStatus').textContent.trim());
  // The header button cycles en -> hi -> gu -> en, so a target can be one or two taps away.
  const setLang = async (lang) => {
    for (let i = 0; i < 3; i++) {
      if (lang === await p.evaluate(() => document.documentElement.lang)) return;
      await p.locator('#langBtn').click();
      // The switch lands in batched steps; give the last batch room before reading the page.
      await p.waitForTimeout(2200);
    }
    assert.equal(await p.evaluate(() => document.documentElement.lang), lang, 'the language switched to ' + lang);
  };

  await p.locator('#dlUrl').fill('https://fixture.example/one.mp4 https://fixture.example/two.mp4');
  await p.locator('#dlQAllBtn').click();
  await p.waitForTimeout(1200);
  assert.equal(await p.evaluate(() => document.getElementById('dlBox').hidden), true, 'the formats box is closed, the ordinary state for a queue');
  assert.match(await line(), /1 \/ 2/, 'the queue owns the line while it runs (' + await line() + ')');

  await setLang('hi');
  assert.match(await line(), /1 \/ 2/, 'and a language switch leaves the batch position on the line (' + await line() + ')');
  assert.doesNotMatch(await line(), /YouTube links/, 'it is not the card\'s opening sentence (' + await line() + ')');

  await setLang('en');
  assert.match(await line(), /1 \/ 2/, 'and it survives the switch back too (' + await line() + ')');
  console.log('PASS a running batch keeps its position on the status line across a language switch');
}).catch(error => { console.error(error); process.exitCode = 1; });

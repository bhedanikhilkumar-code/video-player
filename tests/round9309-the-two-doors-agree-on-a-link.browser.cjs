// Round 9309: the two doors agree on what a link is.
//
// The info button prepends https:// when the scheme is missing, so "example.com/a.mp4" works one button away.
// Queue links read the same box with a regex that only matches http(s)://, so the same text produced no links and
// the "no links in what you pasted" sentence - a refusal a person hits for no reason, one button from the path
// that accepts it. The bulk path now reads a link the way the info path does, with the same check behind it, so
// text that genuinely holds no link ("cat dog") still gets that sentence.
const assert = require('node:assert/strict');
const API = 'https://vp-downloader.onrender.com';
require('./round538-harness.cjs')(async ({ p, boot }) => {
  let n = 0;
  await p.route(API + '/**', route => {
    const req = route.request(), u = new URL(req.url()).pathname;
    let body = null; try { body = req.postDataJSON(); } catch (e) {}
    if (u === '/tasks') return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ id: (body && body.type === 'info' ? 'i' : 'd') + (++n) }) });
    if (u.startsWith('/tasks/i')) return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ status: 'done', result: { title: 'Fixture clip', duration: 30, uploader: 'x', site: 'Fixture', formats: [{ id: 'best', ext: 'mp4', kind: 'video+audio', height: 720, width: 1280, fps: 30, tbr: 900, size: 4000000, note: '720p', protocol: 'https' }], subtitles: {} } }) });
    if (u.startsWith('/tasks/')) return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ status: 'running', progress: 10 }) });
    return route.fulfill({ status: 200, contentType: 'application/json', body: '{}' });
  });
  await boot();
  if (await p.locator('#dl').evaluate(el => el.classList.contains('sec-collapsed'))) await p.locator('#dl .sec-toggle').click();
  const err = () => p.evaluate(() => (document.getElementById('dlError') || {}).textContent || '');
  const stored = () => p.evaluate(() => { try { return JSON.parse(localStorage.getItem('vp-dl-queue.v1') || '[]'); } catch (e) { return []; } });

  // 1. Text that genuinely holds no link still gets the sentence the last round wrote.
  await p.locator('#dlUrl').fill('cat dog');
  await p.locator('#dlQAllBtn').click();
  assert.match(await err(), /No links in what you pasted/, 'text with no link is told what is wrong (' + await err() + ')');
  assert.equal(await p.evaluate(() => document.querySelectorAll('#dlQ .dl-q-item').length), 0, 'and nothing was queued for it');

  // 2. A link with no scheme: the door that accepts it one button away now accepts it here too.
  await p.locator('#dlUrl').fill('example.com/a.mp4');
  await p.locator('#dlQAllBtn').click();
  await p.waitForTimeout(900);
  assert.equal(await p.evaluate(() => document.querySelectorAll('#dlQ .dl-q-item').length), 1, 'a scheme-less link queues (' + await err() + ')');
  const saved = await stored();
  assert.equal(saved.length, 1, 'and the queue store holds it');
  assert.equal(saved[0].body.url, 'https://example.com/a.mp4', 'with the scheme the server needs: ' + JSON.stringify(saved[0].body.url));

  // 3. The other door, on the same kind of input: no refusal, so the two doors agree.
  await p.locator('#dlUrl').fill('example.com/b.mp4');
  await p.locator('#dlInfoBtn').click();
  await p.locator('#dlBox').waitFor({ state: 'visible', timeout: 20000 });
  assert.doesNotMatch(await err(), /doesn't look right/, 'the info door accepts the same text, so the doors agree');
  console.log('PASS both doors accept the same scheme-less link, and text with no link is still refused by name');
}).catch(error => { console.error(error); process.exitCode = 1; });

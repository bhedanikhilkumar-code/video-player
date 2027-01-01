/* Round 10220 (w2): the failed batch of one, on the screen, in Hindi and Gujarati.

   Round 10200 gave a finished batch of one its own singular and Round 10210 drove it in Hindi and Gujarati. The failure
   side already had its singular since Round 9312a - "The download failed." rather than "All 1 downloads failed." - and
   its rows were never driven either. This is that measurement, and it leaves no unmeasured half on this surface.

   One row queued and failed with the page in Hindi leaves the card reading "डाउनलोड विफल हुआ."; the same in Gujarati
   leaves "ડાઉનલોડ નિષ્ફળ થયું.". Both were read from the card after the task reported its error, not from the table.

   What this test cannot see: whether the sentences are the best translations, and a batch where some rows finish and
   others fail - that mixed sentence carries two counts and both are at least one, so it has no singular to get wrong. */
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, errors }) => {
  await p.route('**/tasks**', async (route) => {
    const u = new URL(route.request().url()).pathname;
    let body = '';
    try { body = route.request().postData() || ''; } catch (e) {}
    if (u === '/tasks/i1') return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ status: 'done', result: { title: 'Fixture clip', duration: 30, uploader: 'x', site: 'Fixture', formats: [{ id: 'best', ext: 'mp4', kind: 'video+audio', height: 720, width: 1280, fps: 30, tbr: 900, size: 4000000, note: '720p', protocol: 'https' }], subtitles: {} } }) });
    if (u.startsWith('/tasks/d')) return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ status: 'error', error: { code: 'extract_failed' } }) });
    if (u === '/tasks' && body.indexOf('"info"') >= 0) return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ id: 'i1' }) });
    if (u === '/tasks') return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ id: 'd1' }) });
    return route.fulfill({ status: 200, headers: { 'content-type': 'video/mp4' }, body: '' });
  });
  await p.evaluate(() => { HTMLAnchorElement.prototype.click = function () {}; });
  if (await p.locator('#dl').evaluate(el => el.classList.contains('sec-collapsed'))) await p.locator('#dl .sec-toggle').click();
  await p.locator('#dlUrl').fill('https://fixture.example/clip.mp4');
  await p.locator('#dlInfoBtn').click();
  await p.locator('#dlBox').waitFor({ state: 'visible', timeout: 20000 });
  const want = { hi: 'डाउनलोड विफल हुआ.', gu: 'ડાઉનલોડ નિષ્ફળ થયું.' };
  for (const lg of ['hi', 'gu']) {
    await p.locator('#langBtn').click();
    await p.waitForFunction(l => document.documentElement.lang === l && document.querySelector('#langBtn').getAttribute('aria-busy') === 'false', lg, { timeout: 15000 });
    await p.locator('#dlQVideoBtn').click();
    await p.waitForTimeout(1800);
    const got = await p.evaluate(() => document.getElementById('dlStatus').textContent.trim());
    assert.equal(got, want[lg], 'a failed batch of one in ' + lg + ' says its own singular, got: ' + got);
    await p.evaluate(() => { const q = document.getElementById('dlQClear'); if (q) q.click(); });
    await p.waitForTimeout(300);
  }
  assert.deepEqual(errors, []);
  console.log('PASS the failed batch of one speaks Hindi and Gujarati on the card');
});

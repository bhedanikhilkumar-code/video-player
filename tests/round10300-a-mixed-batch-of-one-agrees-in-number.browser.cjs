/* Round 10260 (w2): a mixed batch of one said "1 पूरे हुए" - a plural verb on a count of one.

   Round 10220 closed the success and failure singulars in all three languages and called the mixed sentence safe
   because both counts are at least one, so neither can be a one-and-plural. That was a claim about the counts, and it
   was wrong about the grammar: English past participles do not inflect, so "1 finished, 1 failed." is right, but the
   Hindi and Gujarati rows are written as plural verbs and a count of one takes the singular.

   Measured, a mixed batch of one finished row and one failed row, read from the card in each language:
     en  "1 finished, 1 failed."
     hi  "1 पूरे हुए, 1 नहीं हुए."      (plural forms on a count of one)
     gu  "1 પૂરા થયા, 1 ન થયા."        (plural forms on a count of one)

   The pair now has its own sentence in all three languages, the way Round 9312a gave "All 1 downloads failed." its
   singular, and the plural row is kept for every other combination.

   What this test cannot see: a mixed batch of one and two, where one count is still one and the sentence is still the
   plural one. That is named in the lane note as the remaining limit, and it is a question about copy rather than about
   grammar, so it goes to a Hindi and Gujarati reader rather than to a guess of mine. */
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, errors }) => {
  let started = 0;
  // Round 10300 (w29): the card's route comes from tests/fixtures/dl-route.cjs - it answers the downloader's /health
  // probe too.
  await require('./fixtures/dl-route.cjs').install(p, async (route) => {
    const u = new URL(route.request().url()).pathname;
    let body = '';
    try { body = route.request().postData() || ''; } catch (e) {}
    if (u === '/tasks/i1') return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ status: 'done', result: { title: 'Fixture clip', duration: 30, uploader: 'x', site: 'Fixture', formats: [{ id: 'best', ext: 'mp4', kind: 'video+audio', height: 720, width: 1280, fps: 30, tbr: 900, size: 4000000, note: '720p', protocol: 'https' }], subtitles: {} } }) });
    if (u === '/tasks/d1') return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ status: 'done', file: '/files/x', name: 'clip.mp4' }) });
    if (u === '/tasks/d2') return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ status: 'error', error: { code: 'extract_failed' } }) });
    if (u === '/tasks' && body.indexOf('"info"') >= 0) return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ id: 'i1' }) });
    if (u === '/tasks') { started++; return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ id: 'd' + started }) }); }
    return route.fulfill({ status: 200, headers: { 'content-type': 'video/mp4' }, body: '' });
  });
  await p.evaluate(() => { HTMLAnchorElement.prototype.click = function () {}; });
  if (await p.locator('#dl').evaluate(el => el.classList.contains('sec-collapsed'))) await p.locator('#dl .sec-toggle').click();
  await p.locator('#dlUrl').fill('https://fixture.example/clip.mp4');
  await p.locator('#dlInfoBtn').click();
  await p.locator('#dlBox').waitFor({ state: 'visible', timeout: 20000 });
  const want = {
    en: '1 finished, 1 failed.',
    hi: '1 पूरा हुआ, 1 नहीं हुआ.',
    gu: '1 પૂરું થયું, 1 ન થયું.',
  };
  for (const lg of ['en', 'hi', 'gu']) {
    if (lg !== 'en') {
      await p.locator('#langBtn').click();
      await p.waitForFunction(l => document.documentElement.lang === l && document.querySelector('#langBtn').getAttribute('aria-busy') === 'false', lg, { timeout: 15000 });
    }
    started = 0;
    await p.locator('#dlQVideoBtn').click();
    await p.locator('#dlQMp3Btn').click();
    await p.waitForTimeout(3000);
    const got = await p.evaluate(() => document.getElementById('dlStatus').textContent.trim());
    assert.equal(got, want[lg], 'a mixed batch of one in ' + lg + ' agrees in number, got: ' + got);
    await p.evaluate(() => { const q = document.getElementById('dlQClear'); if (q) q.click(); });
    await p.waitForTimeout(400);
  }
  assert.deepEqual(errors, []);
  console.log('PASS a mixed batch of one says one finished and one failed, in three languages');
});

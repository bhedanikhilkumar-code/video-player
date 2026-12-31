/* Round 10210 (w2): the batch-of-one sentence, on the screen, in Hindi and Gujarati.

   Round 10200 gave a finished batch of one its own singular sentence, with Hindi and Gujarati rows in the same edit, and
   said plainly what it had not proved: the English line was measured on the screen, the two rows were only checked as
   present in the assembled page, and the card was not driven in those languages.

   This is that measurement, and it is what closes 10200. One row queued and finished with the page in Hindi leaves the
   card reading "डाउनलोड पूरा हुआ।"; the same in Gujarati leaves "ડાઉનલોડ પૂર્ણ થયું.". Both were read from the card
   after the task completed, not from the table.

   What this test cannot see: whether the sentence is the best translation, or a batch of one that failed in those
   languages. It pins that the singular rows reach the screen in both, which is the half 10200 left open. */
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, errors }) => {
  // Round 16934 (w29): the card's route comes from tests/fixtures/dl-route.cjs - it answers the downloader's /health
  // probe too, which a **/tasks**-only route left to a network the test box does not have.
  await require('./fixtures/dl-route.cjs').install(p, async (route) => {
    const u = new URL(route.request().url()).pathname;
    let body = '';
    try { body = route.request().postData() || ''; } catch (e) {}
    if (u === '/tasks/i1') return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ status: 'done', result: { title: 'Fixture clip', duration: 30, uploader: 'x', site: 'Fixture', formats: [{ id: 'best', ext: 'mp4', kind: 'video+audio', height: 720, width: 1280, fps: 30, tbr: 900, size: 4000000, note: '720p', protocol: 'https' }], subtitles: {} } }) });
    if (u.startsWith('/tasks/d')) return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ status: 'done', file: '/files/x', name: 'clip.mp4' }) });
    if (u === '/tasks' && body.indexOf('"info"') >= 0) return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ id: 'i1' }) });
    if (u === '/tasks') return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ id: 'd1' }) });
    return route.fulfill({ status: 200, headers: { 'content-type': 'video/mp4' }, body: '' });
  });
  await p.evaluate(() => { HTMLAnchorElement.prototype.click = function () {}; });
  if (await p.locator('#dl').evaluate(el => el.classList.contains('sec-collapsed'))) await p.locator('#dl .sec-toggle').click();
  await p.locator('#dlUrl').fill('https://fixture.example/clip.mp4');
  await p.locator('#dlInfoBtn').click();
  await p.locator('#dlBox').waitFor({ state: 'visible', timeout: 20000 });
  const line = () => p.evaluate(() => document.getElementById('dlStatus').textContent.trim());
  const want = { hi: 'डाउनलोड पूरा हुआ।', gu: 'ડાઉનલોડ પૂર્ણ થયું.' };
  for (const lg of ['hi', 'gu']) {
    await p.locator('#langBtn').click();
    await p.waitForFunction(l => document.documentElement.lang === l && document.querySelector('#langBtn').getAttribute('aria-busy') === 'false', lg, { timeout: 15000 });
    await p.locator('#dlQVideoBtn').click();
    await p.waitForFunction(() => { const t = document.getElementById('dlStatus').textContent; return /।|\./.test(t) && !/Downloading|डाउनलोड \d/.test(t); }, null, { timeout: 20000 }).catch((e) => { throw new Error('round10210-the-finished-batch-speaks-hindi-and-gujarati: the download status never became a sentence in the reader\'s language within its timeout - the state this guard reads below is the status line, so a timeout here is the finding, not a slow box: ' + e.message); });
    await p.waitForTimeout(1200);
    const got = await line();
    assert.equal(got, want[lg], 'a finished batch of one in ' + lg + ' says its own singular, got: ' + got);
    await p.evaluate(() => { const q = document.getElementById('dlQClear'); if (q) q.click(); });
    await p.waitForTimeout(300);
  }
  assert.deepEqual(errors, []);
  console.log('PASS the finished batch of one speaks Hindi and Gujarati on the card');
});

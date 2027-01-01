// Round 16996 (w29): the download card's Container row is built once, so a language switch left its label, its hint
// and its chips in the language the card was built in - measured with a queue running: in Hindi and Gujarati the row
// still read "Container:" and "MP4 plays everywhere - WebM and MKV suit a webm-only site" while the rest of the card
// answered. It repaints with the page now.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, errors }) => {
  await require('./fixtures/dl-route.cjs').install(p, async (route) => {
    const u = new URL(route.request().url()).pathname;
    let body = '';
    try { body = route.request().postData() || ''; } catch (e) {}
    if (u === '/tasks/i1') return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ status: 'done', result: { title: 'Fixture clip', duration: 30, formats: [] } }) });
    if (u === '/tasks' && body.indexOf('"info"') >= 0) return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ id: 'i1' }) });
    return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ id: 'd1' }) });
  });
  if (await p.locator('#dl').evaluate(el => el.classList.contains('sec-collapsed'))) await p.locator('#dl .sec-toggle').click();
  await p.locator('#dlUrl').fill('https://fixture.example/clip.mp4');
  await p.locator('#dlInfoBtn').click();
  await p.locator('#dlBox').waitFor({ state: 'visible', timeout: 20000 });
  const read = () => p.evaluate(() => {
    const lab = document.getElementById('dlMergeLab13954');
    const hint = document.getElementById('dlMergeHint13954');
    const row = document.getElementById('dlMergeRow13954');
    return { lab: lab ? lab.textContent.trim() : null, hint: hint ? hint.textContent.trim() : null, aria: row ? row.getAttribute('aria-label') : null };
  });
  const en = await read();
  assert.ok(en.lab && /Container/.test(en.lab), 'the row is on the card in English: ' + JSON.stringify(en));
  const want = { hi: { lab: 'कंटेनर:', hint: 'MP4 हर जगह चलता है' }, gu: { lab: 'કન્ટેનર:', hint: 'MP4 દરેક જગ્યાએ ચાલે છે' } };
  for (const lg of ['hi', 'gu']) {
    await p.locator('#langBtn').click();
    await p.waitForFunction(l => document.documentElement.lang === l && document.querySelector('#langBtn').getAttribute('aria-busy') === 'false', lg, { timeout: 15000 });
    await p.waitForTimeout(400);
    const got = await read();
    assert.ok(got.lab && got.lab.indexOf(want[lg].lab) === 0, 'the row label answers in ' + lg + ': ' + JSON.stringify(got));
    assert.ok(got.hint && got.hint.indexOf(want[lg].hint) === 0, 'the row hint answers in ' + lg + ': ' + JSON.stringify(got));
    assert.ok(got.aria && !/Container of the saved file/.test(got.aria), 'and its accessible name is translated in ' + lg + ': ' + JSON.stringify(got));
  }
  assert.deepEqual(errors, []);
  console.log('PASS the Container row repaints its label, hint and name on a language switch');
}).catch((e) => { console.error(e); process.exitCode = 1; });

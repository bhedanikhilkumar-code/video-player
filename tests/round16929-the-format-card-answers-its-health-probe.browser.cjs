/* Round 16929 (w29): the card's fixture answers the /health probe too.

   Round 10400 (w2): the format dropdown was English, and did not follow a language switch either.

   Reading the downloader card in English and again in Hindi and comparing what each screen says - the instrument the
   1,024 indirect T() calls need - left five identical strings. Four are data or formats a person should see unchanged
   (the fixture title, the site line, a URL example, a 0:00 placeholder). The fifth was the format dropdown's first
   option, "Best available (auto)", built as raw HTML in render() with no T() around it and no row in the table.

   There were two defects, not one. The option had no row and no T(); and the whole select was built once, inside
   render(), so nothing rebuilt it when the language changed - which means fixing only the first leaves a dropdown that
   is right at load and English again after a switch, worse than consistently wrong because it looks fixed. The labels
   also carried " + audio merge" and the subtitle links "Subtitles: " in raw English.

   The select is its own function now, with T() on the default option, on "audio merge" and on the subtitle label; it
   keeps whatever format is selected; and it repaints with the language like every other label in the card.

   Two assertions, one per defect: the option is Hindi in a page that was already Hindi when the lookup ran, and after a
   switch to Gujarati it is Gujarati with the chosen format still chosen.

   What this test cannot see: the other option labels, which are built from format data (height, extension, size) and are
   not sentences, and the rest of the card, which the comparison covered and found translated. */
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, errors }) => {
  // Round 16929 (w29): the card asks the downloader's /health before it looks a link up, so a route that answers only
  // **/tasks** leaves that probe to a network this box does not have and the card never becomes ready.
  await p.route('**/*', async (route) => {
    const full = new URL(route.request().url());
    if (full.host.indexOf('onrender') < 0) return route.continue();
    const u = full.pathname;
    if (u === '/health') return route.fulfill({ status: 200, contentType: 'application/json', body: '{"ok":true}' });
    let body = '';
    try { body = route.request().postData() || ''; } catch (e) {}
    if (u === '/tasks/i1') return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ status: 'done', result: { title: 'Fixture clip', duration: 30, uploader: 'x', site: 'Fixture', formats: [{ id: 'f720', ext: 'mp4', kind: 'video+audio', height: 720, width: 1280, fps: 30, tbr: 900, size: 4000000, note: '720p', protocol: 'https' }, { id: 'f360', ext: 'mp4', kind: 'video+audio', height: 360, width: 640, fps: 30, tbr: 500, size: 2000000, note: '360p', protocol: 'https' }], subtitles: {} } }) });
    if (u === '/tasks' && body.indexOf('"info"') >= 0) return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ id: 'i1' }) });
    return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ id: 'd1' }) });
  });
  await p.evaluate(() => { HTMLAnchorElement.prototype.click = function () {}; });
  const opts = () => p.evaluate(() => Array.from(document.querySelectorAll('#dlFmt option')).map(o => o.value + '=' + o.textContent.trim()));
  const switchTo = async (lg) => {
    await p.locator('#langBtn').click();
    await p.waitForFunction(l => document.documentElement.lang === l && document.querySelector('#langBtn').getAttribute('aria-busy') === 'false', lg, { timeout: 15000 });
    await p.waitForTimeout(300);
  };
  // The page is already Hindi when the lookup runs: the labels are built in Hindi from the start.
  await switchTo('hi');
  if (await p.locator('#dl').evaluate(el => el.classList.contains('sec-collapsed'))) await p.locator('#dl .sec-toggle').click();
  await p.locator('#dlUrl').fill('https://fixture.example/clip.mp4');
  await p.locator('#dlInfoBtn').click();
  await p.locator('#dlBox').waitFor({ state: 'visible', timeout: 20000 });
  let list = await opts();
  assert.equal(list[0], 'best=सबसे अच्छा उपलब्ध (स्वतः)', 'the default option is Hindi at load, got: ' + JSON.stringify(list));

  // A format chosen, then the language switched: the labels follow and the choice survives.
  await p.selectOption('#dlFmt', 'f720');
  await switchTo('gu');
  list = await opts();
  assert.equal(list[0], 'best=શ્રેષ્ઠ ઉપલબ્ધ (ઓટો)', 'the default option is Gujarati after a switch, got: ' + JSON.stringify(list));
  const kept = await p.evaluate(() => document.getElementById('dlFmt').value);
  assert.equal(kept, 'f720', 'the chosen format survives the language switch, got: ' + kept);
  assert.deepEqual(errors, []);
  console.log('PASS the format dropdown speaks the language at load and after a switch, keeping the choice');
});

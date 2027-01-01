// GUARD-BUDGET: 300 s
// Round 17478 (w6): a displaced Low-end offer comes back once, and only while the page still measures slow.
//
// When a key's answer took the line off the offer, the chip was displaced and the offer was gone for the whole session:
// measured at 390x844 on a first-visit phone profile, the offer was up, Q answered, and it never came back in 20 s. It
// may come back once now - never inside the first minute after the dismissal, at most one more time in a session, and
// only when the page measures slow again at that moment. A measurement that cannot be read counts as "not slow".
const assert = require('node:assert/strict');
const path = require('node:path');
process.chdir(path.join(__dirname, '..'));

require('./round538-harness.cjs')(async ({ p, c, boot, errors }) => {
  const slow = () => p.addInitScript(() => {
    try { Object.defineProperty(navigator, 'hardwareConcurrency', { get: () => 2, configurable: true }); } catch (e) {}
    try { Object.defineProperty(navigator, 'deviceMemory', { get: () => 2, configurable: true }); } catch (e) {}
  });
  const offerUp = () => p.evaluate(() => { const t = document.getElementById('vpToast'); return !!t && t.classList.contains('show') && /Low-end mode/.test(t.textContent || '') && !!t.querySelector('.vp-offer'); });
  const said = () => p.evaluate(() => ((document.getElementById('vpToast') || {}).textContent || '').replace(/\s+/g, ' ').trim());

  // --- one session, slow throughout: the offer comes back once after the dismissal, then never again ---
  await slow();
  await p.evaluate(() => { localStorage.clear(); localStorage.setItem('vp-tour.v1', '1'); localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en' })); });
  await boot();
  await p.waitForFunction(() => { const t = document.getElementById('vpToast'); return !!t && t.classList.contains('show') && /Low-end mode/.test(t.textContent || ''); }, null, { timeout: 25000 });
  assert.equal(await offerUp(), true, 'the offer is up with its Turn on chip for this measurement (' + JSON.stringify(await said()) + ')');
  await p.keyboard.press('q');   // an answer takes the line, so the chip is displaced
  await p.waitForTimeout(2000);
  assert.equal(await offerUp(), false, 'the answer displaced the offer (' + JSON.stringify(await said()) + ')');
  await p.waitForTimeout(40000);
  assert.equal(await offerUp(), false, 'and it does not come back inside the first minute (' + JSON.stringify(await said()) + ')');
  await p.waitForFunction(() => { const t = document.getElementById('vpToast'); return !!t && t.classList.contains('show') && /Low-end mode/.test(t.textContent || '') && !!t.querySelector('.vp-offer'); }, null, { timeout: 70000 }).catch(() => {});
  assert.equal(await offerUp(), true, 'it comes back once the minute is up, on a page that still measures slow (' + JSON.stringify(await said()) + ')');
  await p.keyboard.press('q');
  await p.waitForTimeout(2000);
  await p.waitForTimeout(65000);
  assert.equal(await offerUp(), false, 'and a second dismissal ends it for the session (' + JSON.stringify(await said()) + ')');

  // --- a second session that turns fast before the minute is up: it stays away ---
  const ctx2 = await c.browser().newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
  const p2 = await ctx2.newPage();
  await p2.addInitScript(() => {
    try { Object.defineProperty(navigator, 'hardwareConcurrency', { get: () => 2, configurable: true }); } catch (e) {}
    try { Object.defineProperty(navigator, 'deviceMemory', { get: () => 2, configurable: true }); } catch (e) {}
  });
  await p2.addInitScript(() => { try { localStorage.setItem('vp-tour.v1', '1'); localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en' })); } catch (e) {} });
  await p2.goto(p.url(), { waitUntil: 'domcontentloaded' });
  await p2.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 60000 });
  await p2.waitForFunction(() => { const t = document.getElementById('vpToast'); return !!t && t.classList.contains('show') && /Low-end mode/.test(t.textContent || ''); }, null, { timeout: 25000 });
  // the page measures fast from here on, so the re-measure at the minute mark must keep it quiet
  await p2.evaluate(() => {
    try { Object.defineProperty(navigator, 'hardwareConcurrency', { get: () => 8, configurable: true }); } catch (e) {}
    try { Object.defineProperty(navigator, 'deviceMemory', { get: () => 8, configurable: true }); } catch (e) {}
  });
  await p2.keyboard.press('q');
  await p2.waitForTimeout(2000);
  await p2.waitForTimeout(70000);
  const still = await p2.evaluate(() => { const t = document.getElementById('vpToast'); return !!t && t.classList.contains('show') && /Low-end mode/.test(t.textContent || ''); });
  assert.equal(still, false, 'a page that no longer measures slow does not get the offer again');
  await ctx2.close();
  assert.deepEqual(errors, []);
  console.log('PASS a displaced Low-end offer comes back once while the page is still slow, and stays away otherwise');
});

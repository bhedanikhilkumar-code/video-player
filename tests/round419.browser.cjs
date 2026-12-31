// GUARD-BUDGET: 180 s - three language repaints at about 11.5 s each (measured) plus the stopwatch and interval
// phases below; the trainer's own repaint is the slow part, not this guard's work.
const languageTap = require('./language-tap.cjs');
// Run with Playwright and local Chrome: node tests/round419.browser.cjs
const { chromium } = require('playwright');
const fs = require('fs'), http = require('http'), assert = require('node:assert/strict'), path = require('path');
const root = path.resolve(__dirname, '..');
const server = http.createServer((q, r) => {
  const file = path.join(root, new URL(q.url, 'http://local').pathname.replace(/^\//, '') || 'index.html');
  try { r.setHeader('Content-Type', file.endsWith('.html') ? 'text/html' : file.endsWith('.js') ? 'application/javascript' : 'application/octet-stream'); r.end(fs.readFileSync(file)); }
  catch { r.statusCode = 404; r.end(); }
});
(async () => {
  await new Promise(r => server.listen(8499, r));
  const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox'] });
  try {
    const page = await browser.newPage(); const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.route('**/*', route => route.request().url().startsWith('http://localhost:8499') ? route.continue() : route.abort());
    await page.addInitScript(() => { if (location.hostname !== 'localhost') return; localStorage.setItem('vp-tour.v1', '1'); localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en' })); });
    await page.goto('http://localhost:8499'); await page.waitForFunction(() => window.__vpMainOk325 === true);
    // Load through the real form. Network media is intentionally blocked in this component test.
    await page.locator('#linkInput').fill('https://www.youtube.com/watch?v=dQw4w9WgXcQ');
    await page.locator('#loadBtn').click(); await page.locator('#controls').waitFor({ state: 'visible' });
    await page.locator('#swCard417').evaluate(e => e.open = true);
    await page.locator('#swGo417').click();
    for (let i = 0; i < 22; i++) await page.locator('#swLap417').click();
    assert.match(await page.locator('#swLaps417 li').first().getAttribute('aria-label'), /^Lap 22 /);
    assert.match(await page.locator('#swLaps417 li').last().getAttribute('aria-label'), /^Lap 3 /);
    assert.equal(await page.locator('#swLaps417 li').count(), 20);
    await page.locator('#swGo417').click(); await page.locator('#swReset417').click();
    await page.locator('#swGo417').click(); await page.locator('#swLap417').click();
    assert.match(await page.locator('#swLaps417 li').first().getAttribute('aria-label'), /^Lap 1 /);
    await page.locator('#swReset417').click();
    console.log('Stopwatch: 22 laps, bounded history and reset pass.');
    // Round 16921 (w2): the interval card sits inside the controls panel, which is hidden at boot now - the card's own
    // open flag was set and #ivWork419 still had no box, so the fill waited 30 s and the guard timed out. Reveal the
    // panel the way the other guards do before touching the card.
    await page.evaluate(() => { const ctl = document.getElementById('controls'); if (ctl) { ctl.hidden = false; ctl.style.display = 'block'; } });
    await page.locator('#intervalCard419').evaluate(e => e.open = true);
    await page.locator('#ivWork419').fill('4'); await page.locator('#ivGo419').click();
    assert.match(await page.locator('#ivError419').textContent(), /whole seconds/);
    assert.equal(await page.locator('#ivWork419').isDisabled(), false);
    // Round 16923 (w2): the trainer repaints its own card while the language repaint lands, and during that repaint the
    // four fields are disabled for a moment. The old line filled straight into that moment and the fill waited on a
    // disabled input until it timed out. Wait for the field the app leaves enabled - the repaint ends and it is
    // editable again - then fill.
    const PLAN = [['ivWork419', '5'], ['ivRest419', '3'], ['ivPrepare419', '2'], ['ivRounds419', '2']];
    let filled = false;
    for (let attempt = 0; attempt < 8 && !filled; attempt++) {
      try {
        for (const [id, value] of PLAN) await page.locator('#' + id).fill(value, { timeout: 4000 });
        filled = await page.evaluate((pairs) => pairs.every(([id, v]) => (document.getElementById(id) || {}).value === v), PLAN);
      } catch (e) { /* the card was rebuilt under the fill; try again */ }
      if (!filled) await page.waitForTimeout(1500);
    }
    assert.ok(filled, 'the four interval fields took their values');
    await page.clock.install(); await page.locator('#ivGo419').click();
    assert.equal(await page.locator('#ivStage419').textContent(), 'Get ready');
    assert.equal(await page.locator('#ivWork419').isDisabled(), true);
    await page.clock.fastForward(2100);
    assert.equal(await page.locator('#ivStage419').textContent(), 'Exercise · Round 1 / 2');
    await page.locator('#ivGo419').click(); const paused = await page.locator('#ivFace419').textContent();
    await page.clock.fastForward(15000); assert.equal(await page.locator('#ivFace419').textContent(), paused);
    assert.match(await page.locator('#ivStage419').textContent(), /Paused/);
    await page.locator('#ivSkip419').click(); assert.equal(await page.locator('#ivStage419').textContent(), 'Recovery · Round 1 / 2 · Paused');
    await page.locator('#ivGo419').click(); await page.clock.fastForward(3100);
    assert.equal(await page.locator('#ivStage419').textContent(), 'Exercise · Round 2 / 2');
    await page.clock.fastForward(5100); assert.equal(await page.locator('#ivStage419').textContent(), 'Intervals complete');
    assert.equal(await page.locator('#ivWork419').isDisabled(), false);
    assert.equal(await page.locator('#ivSkip419').isDisabled(), true);
    await page.locator('#ivReset419').click(); assert.equal(await page.locator('#ivStage419').textContent(), 'Ready');
    // No preparation, no rest, one round. Hidden-time catch-up must end once, not replay stages.
    await page.locator('#ivPrepare419').fill('0'); await page.locator('#ivRest419').fill('0'); await page.locator('#ivRounds419').fill('1');
    await page.locator('#ivGo419').click(); assert.equal(await page.locator('#ivStage419').textContent(), 'Exercise · Round 1 / 1');
    await page.clock.fastForward(60000); assert.equal(await page.locator('#ivStage419').textContent(), 'Intervals complete');
    await page.locator('#ivReset419').click();
    for (const value of ['1.5', '0', '100', '']) { await page.locator('#ivRounds419').fill(value); await page.locator('#ivGo419').click(); assert.match(await page.locator('#ivError419').textContent(), /whole seconds/); }
    await page.locator('#ivRounds419').fill('2'); await page.locator('#ivGo419').click();
    await page.locator('#ivSound419').uncheck(); await page.locator('#ivSound419').check();
    await page.setViewportSize({ width: 390, height: 844 });
    // Round 13852 (worker 5): each language is read against a workout that is running, because the loop's claims are about
    // a running trainer - the fields are locked and the stage is not Ready. The workout this block used to observe was
    // started before the phase tests above and is finished by the second language: the trainer correctly reports "all
    // intervals complete" in Gujarati, and the assertion read that as a language switch breaking the trainer. The app is
    // fine - a workout started on the real clock survives three language switches with its fields locked - so the fix is
    // to start one per language rather than to relax the claim.
    for (const lang of ['hi', 'gu', 'en']) {
      await page.locator('#ivReset419').click();
      // Round 16843 (w2): the workout has to outlive the language repaint. That repaint is not instant - measured at
      // 11,552 ms of wall clock - and the trainer counts on the real clock, so a 20-second plan finished inside the
      // repaint, the trainer said "Intervals complete", and complete is exactly what unlocks the fields: this guard read
      // that as the lock being lost. A one-minute exercise keeps the same two rounds the rest of this file counts on and
      // gives the plan 65 seconds, and the stage is checked first so a future failure says which thing happened.
      await page.locator('#ivWork419').fill('60');
      await page.locator('#ivRounds419').fill('2'); await page.locator('#ivGo419').click();
      await languageTap(page);
      assert.notEqual((await page.locator('#ivStage419').textContent()).trim(), 'Intervals complete',
        'the workout is still running after the language repaint, so the lock below is about a running workout');
      assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem('vp-prefs.v1')).lang), lang);
      assert.notEqual(await page.locator('#intervalCard419 > summary').textContent(), '');
      const size = await page.locator('#intervalCard419').evaluate(e => ({ width: e.getBoundingClientRect().width, scroll: e.scrollWidth, client: e.clientWidth }));
      assert.ok(size.scroll <= size.client + 1, JSON.stringify(size));
      assert.equal(await page.locator('#ivWork419').isDisabled(), true);
      assert.notEqual(await page.locator('#ivStage419').textContent(), 'Ready');
      await page.locator('#intervalCard419').screenshot({path:'/tmp/vp419-interval-'+lang+'.png'});
    }
    // the loop's long exercise interval goes back to the five seconds the rest of this guard uses.
    // Round 16923 (w2): the workout is still running here, and a running workout locks its fields on purpose
    // (`input.disabled = !!plan && !complete`), so the fill waited on a disabled field until it timed out. Reset
    // first - that is what unlocks them - then set the next plan.
    await page.locator('#ivReset419').click();
    await page.locator('#ivWork419').fill('5');
    await page.evaluate(() => { document.documentElement.classList.add('high-contrast', 'low-fx', 'calm-motion'); });
    await page.locator('#ivGo419').click(); await page.locator('#ivSkip419').click();
    assert.equal(await page.locator('#ivStage419').textContent(), 'Exercise · Round 2 / 2');
    await page.locator('#ivReset419').click();
    assert.deepEqual(errors, []); console.log('Interval trainer: validation, phases, pause/resume, paused skip, finish, clock catch-up, no final rest, reset, sound toggle, three languages, 390px and low-effects/high-contrast pass.');
    await page.reload(); await page.waitForFunction(() => window.__vpMainOk325 === true);
    assert.equal(await page.locator('#ivStage419').textContent(), 'Ready');
    await page.reload(); await page.waitForFunction(() => window.__vpMainOk325 === true);
    assert.equal(await page.locator('#ivStage419').textContent(), 'Ready');
    console.log('Fresh and repeat load: session timer does not restart itself.');
  } finally { await browser.close(); server.close(); }
})().catch(e => { console.error(e); server.close(); process.exitCode = 1; });

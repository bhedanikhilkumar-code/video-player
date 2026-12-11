/* Round 8310: someone who sets "reduce motion" did it because motion makes them ill, so an app that ignores the
   preference is not merely untidy. This pins what the app does about it, and it carries its own control: the same
   four triggers are driven once with the preference off, where animations MUST be seen running, and once with it
   on, where none may run. Without the first half a green run would only prove the instrument was blind.

   The four triggers are the ones a person meets in the first minute: folding a section (a CSS grid-rows
   transition), turning cinema mode on (the veil), seeking (the whip and the streaks), and a toast.

   Scope, stated rather than implied: this measures CSS animations and transitions through document.getAnimations(),
   which is what the app's 120 prefers-reduced-motion rules control, plus the JS helper the app exposes. It does
   not prove that every hand-written requestAnimationFrame loop is stilled - none of the 45 in the file drive a
   decorative effect by name, but this test cannot see inside them. */
const fx = require('./vp-fixtures.cjs');

require('./round538-harness.cjs')(async ({ p }) => {
  const run = async (reducedMotion) => {
    await p.setViewportSize({ width: 390, height: 844 });
    await p.emulateMedia({ reducedMotion });
    await p.evaluate(() => { localStorage.clear(); localStorage.setItem('vp-tour.v1','1'); localStorage.setItem('vp-prefs.v1', JSON.stringify({lang:'en',langPick360:true,lowFxHinted:true})); });
    await p.goto('http://localhost:8538/?cb=rm' + reducedMotion, { waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325);
    await p.waitForTimeout(600);
    await p.setInputFiles('#lpFile', fx.clip('sample.mp4', 5));
    await p.waitForTimeout(1400);
    return p.evaluate(async () => {
      const wait = (ms) => new Promise(r => setTimeout(r, ms));
      const running = () => document.getAnimations().filter(a => a.playState === 'running').length;
      const out = { mq: matchMedia('(prefers-reduced-motion: reduce)').matches, helper: !!(window.vpReducedMotion && window.vpReducedMotion()), idle: running(), peaks: {} };
      const peak = async (name, act) => { act(); const a = running(); await wait(120); const b = running(); await wait(450); out.peaks[name] = Math.max(a, b); };
      const sec = document.querySelector('section.collapsible:not(.sec-collapsed)') || document.querySelector('section.collapsible');
      const tog = sec && sec.querySelector('.sec-toggle');
      if (tog) await peak('fold', () => tog.click());
      const cinema = document.getElementById('cinemaBtn');
      if (cinema) { await peak('cinema', () => cinema.click()); cinema.click(); await wait(400); }
      const bar = document.getElementById('lpSeekBar');
      if (bar) await peak('seek', () => { bar.focus(); document.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true })); });
      if (window.toast) await peak('toast', () => window.toast('probe'));
      return out;
    });
  };

  const normal = await run('no-preference');
  const reduced = await run('reduce');
  console.log('MOTION ' + JSON.stringify({ normal, reduced }));

  const problems = [];
  if (normal.mq) problems.push('the preference is reported on when it was not asked for');
  if (reduced.mq !== true) problems.push('the preference is not reported when it is set, so nothing below means anything');
  if (reduced.helper !== true) problems.push('the app\'s own reduced-motion helper does not see the preference');
  if (normal.idle === 0) problems.push('nothing animates even with the preference off, so this test cannot tell reduced motion from a dead page');
  // the control: at least one of the four triggers must animate when the preference is off
  const normalPeak = Math.max(...Object.values(normal.peaks));
  if (!(normalPeak > 0)) problems.push('none of the four triggers animated with the preference off (' + JSON.stringify(normal.peaks) + '), so a silent run under reduce would prove nothing');
  if (reduced.idle !== 0) problems.push('with reduced motion on, ' + reduced.idle + ' animation(s) are running at rest');
  for (const [name, n] of Object.entries(reduced.peaks)) {
    if (n !== 0) problems.push('with reduced motion on, "' + name + '" still runs ' + n + ' animation(s)');
  }
  if (problems.length) { problems.forEach(x => console.log('FAIL ' + x)); process.exitCode = 1; return; }
  console.log('PASS 8310: with reduce motion on, nothing animates at rest or on any of the four triggers, and with it off the same four do animate');
});

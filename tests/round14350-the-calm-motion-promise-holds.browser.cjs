// The calm-motion switch promises to stop app motion: "Stops app animations, ripples, smooth scrolling and vibration. Your
// device's reduced-motion setting always takes priority." This guard measures that promise instead of trusting the
// stylesheet: it runs the same sequence of surfaces twice - the Search palette opening and closing, a toast, a section
// opening and a scroll to the mini dock - and counts every transition and animation that actually starts, from the events
// the page fires. Motion on: the sequence is busy (the palette alone starts its frost, card and row cascade). Calm motion on:
// nothing starts at all. The motion-on half is what keeps the guard from being vacuous - a page that simply stopped
// animating everything would fail here rather than pass.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  const run = async (calm) => {
    await boot();
    await p.waitForTimeout(900);
    if (calm) {
      const pressed = await p.evaluate(() => {
        const b = document.getElementById('calmMotionBtn');
        if (!b) return 'missing';
        if (b.getAttribute('aria-pressed') !== 'true') b.click();
        return b.getAttribute('aria-pressed');
      });
      assert.equal(pressed, 'true', 'the calm-motion switch turns on');
      await p.waitForTimeout(400);
    }
    const flags = await p.evaluate(() => ({
      calmClass: document.documentElement.classList.contains('calm-motion'),
      reduce: window.vpReducedMotion ? window.vpReducedMotion() : null,
    }));
    await p.evaluate(() => {
      window.__motion = [];
      document.addEventListener('transitionrun', (e) => {
        window.__motion.push({ kind: 'transition', id: (e.target.id || (e.target.className || '').toString().split(' ')[0] || e.target.tagName.toLowerCase()).slice(0, 40), prop: e.propertyName });
      }, true);
      document.addEventListener('animationstart', (e) => {
        window.__motion.push({ kind: 'animation', id: (e.target.id || (e.target.className || '').toString().split(' ')[0] || e.target.tagName.toLowerCase()).slice(0, 40), prop: e.animationName });
      }, true);
    });
    const seq = [
      () => { const b = document.getElementById('palBtn'); if (b) b.click(); }, 700,
      () => { const i = document.getElementById('vpPalIn'); if (i) { i.value = 'th'; i.dispatchEvent(new Event('input', { bubbles: true })); } }, 500,
      () => { const b = document.getElementById('vpPalClose'); if (b) b.click(); }, 600,
      () => { if (window.toast) window.toast('motion guard'); }, 600,
      () => { if (window.vpExpandSection) window.vpExpandSection('dl'); }, 600,
      () => { window.scrollTo({ top: Math.round(document.documentElement.scrollHeight * 0.6), behavior: 'instant' }); window.dispatchEvent(new Event('scroll')); }, 900,
    ];
    for (let i = 0; i < seq.length; i += 2) {
      const fn = seq[i], wait = seq[i + 1];
      try { await p.evaluate(fn); } catch (e) {}
      await p.waitForTimeout(wait);
    }
    const events = await p.evaluate(() => window.__motion);
    return { events, flags };
  };

  const moving = await run(false);
  assert.ok(moving.events.length >= 5,
    'with motion on the same sequence really does animate, or this guard would prove nothing - got ' + moving.events.length + ' transition/animation events');
  assert.equal(moving.flags.calmClass, false, 'the calm-motion class is off while the switch is off');

  const calm = await run(true);
  assert.equal(calm.flags.calmClass, true, 'the calm-motion class is on the page while the switch is on');
  assert.equal(calm.flags.reduce, true, 'the app reports reduced motion while the switch is on');
  const byTarget = {};
  calm.events.forEach((e) => { const k = e.kind + ' ' + e.id + ' ' + e.prop; byTarget[k] = (byTarget[k] || 0) + 1; });
  assert.equal(calm.events.length, 0,
    'calm motion stops every transition and animation the same sequence starts - got ' + calm.events.length + ': ' + JSON.stringify(Object.entries(byTarget).slice(0, 8)));
  console.log('PASS calm motion: motion on starts ' + moving.events.length + ' transition/animation events, calm motion starts 0');
});

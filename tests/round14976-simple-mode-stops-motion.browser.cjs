// Guard: Simple mode stops motion, and neither it nor the system preference parks a control mid-animation.
// Round 14976 (w4): with html.simple-mode on and no system preference, 79 visible elements still carried a transition
// and a chip's press still moved it. The rule this guard holds is the same shape as the reduced-motion one, so the two
// paths are measured together: simple mode stops motion, the system preference still does, and a note and an open card
// end up fully drawn rather than parked halfway.
// Run with: node tests/round14976-simple-mode-stops-motion.test.cjs
// GUARD-BUDGET 120
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p }) => {
  const origin = await p.evaluate(() => location.origin);
  await p.setViewportSize({ width: 390, height: 900 });

  // every visible element that still carries a transition or a running animation
  const moving = () => p.evaluate(() => {
    const out = [];
    document.querySelectorAll('body *').forEach((el) => {
      const cs = getComputedStyle(el);
      if (cs.display === 'none' || cs.visibility === 'hidden' || parseFloat(cs.opacity) === 0) return;
      const b = el.getBoundingClientRect();
      if (b.width < 1 || b.height < 1) return;
      const dur = (cs.transitionDuration || '0s').split(',').map((s) => parseFloat(s) || 0);
      const del = (cs.transitionDelay || '0s').split(',').map((s) => parseFloat(s) || 0);
      const adur = (cs.animationDuration || '0s').split(',').map((s) => parseFloat(s) || 0);
      const t = Math.max(0, ...dur.map((d, i) => d + (del[i] || 0)));
      const a = (cs.animationName || 'none') === 'none' ? 0 : Math.max(0, ...adur);
      if (t > 0.01 || a > 0.01) out.push({ id: el.id || el.tagName.toLowerCase() + '.' + (el.className || '').toString().split(' ')[0], t: Math.round(t * 100) / 100, a });
    });
    return out;
  });

  const boot = async (cb) => {
    await p.evaluate(() => { localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', theme: 'light' })); localStorage.setItem('vp-library.v1', JSON.stringify({ favs: [], queue: [{ id: 'mmmmmmmmmm1', title: 'Motion one', t: 0, dur: 60, done: false }], hist: [], later: [], playlists: [] })); localStorage.removeItem('vp-resume.v1'); });
    await p.goto(origin + '/?cb=' + cb, { waitUntil: 'domcontentloaded', timeout: 60000 });
    await p.waitForTimeout(1500);
    await p.evaluate(() => { document.querySelectorAll('details').forEach((d) => { d.open = true; }); });
    await p.waitForTimeout(300);
  };

  // 1. the sweep can see motion at all: with neither simple mode nor the system preference, the page moves
  await p.emulateMedia({ reducedMotion: 'no-preference' });
  await boot('sm-motion');
  const plain = await moving();
  assert.ok(plain.length >= 20, 'the sweep can see motion on the ordinary page: ' + plain.length + ' ' + JSON.stringify(plain.slice(0, 4)));

  // 2. simple mode stops it
  await p.evaluate(() => { document.documentElement.classList.add('simple-mode'); });
  await p.waitForTimeout(300);
  const simple = await moving();
  assert.equal(simple.length, 0, 'simple mode leaves nothing moving: ' + JSON.stringify(simple.slice(0, 6)));

  // 3. and the system preference still does
  await p.emulateMedia({ reducedMotion: 'reduce' });
  await boot('sm-reduce');
  const reduce = await moving();
  assert.equal(reduce.length, 0, 'the system preference still leaves nothing moving: ' + JSON.stringify(reduce.slice(0, 6)));

  // 4. nothing is parked halfway: a note and an opened card end up fully drawn under simple mode
  await p.emulateMedia({ reducedMotion: 'no-preference' });
  await boot('sm-stuck');
  await p.evaluate(() => { document.documentElement.classList.add('simple-mode'); });
  await p.waitForTimeout(200);
  await p.click('#queueBtn');
  await p.waitForTimeout(700);
  const drawn = await p.evaluate(() => {
    const t = document.getElementById('vpToast');
    const d = document.querySelector('details[open]');
    const tcs = t ? getComputedStyle(t) : null;
    const tb = t ? t.getBoundingClientRect() : null;
    return { toast: t ? { opacity: tcs.opacity, w: Math.round(tb.width), h: Math.round(tb.height), x: Math.round(tb.x) } : null,
             details: d ? Math.round(d.getBoundingClientRect().height) : 0 };
  });
  assert.ok(drawn.toast && parseFloat(drawn.toast.opacity) > 0.95 && drawn.toast.w > 40 && drawn.toast.h > 10,
    'the note ends up fully drawn under simple mode: ' + JSON.stringify(drawn.toast));
  assert.ok(drawn.details > 0, 'an opened card has its height: ' + drawn.details);
  console.log('ok - simple mode stops motion (' + plain.length + ' moving elements before, 0 after), the system preference still stops it, and the note draws fully: ' + JSON.stringify(drawn));
});

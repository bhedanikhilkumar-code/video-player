/* Round 8157 (w2): the chapter lists (up to 50 files of them), the interval routines and the circuit presets are
   things a person made and that can grow, and all three showed in the storage panel as "Other data (vp-...)" - a
   raw key in the one place the card names what is taking up space, the same gap rounds 6084 to 6087 and 7654 to
   7657 closed for the other stores people build up.
   Driven in the app: the three stores are written with real content, the storage panel is opened through its own
   chip, and each row is read. Then the page is switched to Hindi and the three names are read again, so a name
   that only exists in English cannot pass.
   Not covered here: the sizes and the clear buttons, and the small flags around these stores, which stay unnamed
   on purpose. */
const assert = require('node:assert/strict');
require('./round445-harness.cjs')(async ({ p, errors }) => {
  await p.evaluate(() => {
    localStorage.setItem('vp-chapters.v1', JSON.stringify({ 'a.mp4|10|1': [{ t: 5, n: 'Intro' }, { t: 40, n: 'Chorus' }] }));
    localStorage.setItem('vp-interval-routines440.v1', JSON.stringify([{ name: 'Run', on: 30, off: 15 }]));
    localStorage.setItem('vp-circuit-presets421.v1', JSON.stringify([{ name: 'Focus', steps: [25, 5] }]));
  });
  await p.evaluate(() => document.getElementById('storChkBtn').click());
  await p.waitForTimeout(600);
  const rows = () => p.evaluate(() => Array.from(document.querySelectorAll('#storChkPanel li, #storChkPanel .bin-t')).map((e) => (e.textContent || '').trim()).join(' | '));
  let t = await rows();
  assert.match(t, /Chapters/, 'the chapter lists are named: ' + JSON.stringify(t));
  assert.match(t, /Interval routines/, 'the interval routines are named: ' + JSON.stringify(t));
  assert.match(t, /Circuit presets/, 'the circuit presets are named: ' + JSON.stringify(t));
  assert.doesNotMatch(t, /vp-chapters\.v1|vp-interval-routines440\.v1|vp-circuit-presets421\.v1/, 'and none of the three shows a raw key: ' + JSON.stringify(t));

  await p.evaluate(() => document.getElementById('langBtn').click());
  await p.waitForFunction(() => document.documentElement.lang === 'hi', null, { timeout: 10000 });
  await p.waitForTimeout(700);
  await p.evaluate(() => { const b = document.getElementById('storChkBtn'); if (b && b.getAttribute('aria-expanded') !== 'true') b.click(); });
  await p.waitForTimeout(600);
  t = await rows();
  assert.match(t, /[\u0900-\u097F]/, 'the three names read in Hindi too: ' + JSON.stringify(t));
  assert.doesNotMatch(t, /Chapters|Interval routines|Circuit presets/, 'with no English names left: ' + JSON.stringify(t));
});

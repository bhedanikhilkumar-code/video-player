const fx=require('./vp-fixtures.cjs');
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, errors, origin }) => {
// Round 3512: the app ships a "Larger text" setting and a family of rules carries it into its panels (53 of them when
// this was written, 43c39fd - a count of that tree, not of today's) - but none of them
// reaches the car stage, whose title, hint and exit label are fixed at 18/14/17px. The one place a user reads
// while driving ignored the setting they turned on. The stage follows it now, without breaking at 320px.

async function stageWith(bigText, lang) {
  await p.evaluate(([b, l]) => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: l, langPick360: true, lowFxHinted: true, bigText: b }));
  }, [bigText, lang]);
  await p.goto(origin + '?cb=r3512', { waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__vpMainOk325);
  await p.addStyleTag({ content: 'html{scroll-behavior:auto!important}' });
  await p.setInputFiles('#lpFile', fx.clip('sample.mp4', 5));
  await p.waitForTimeout(1500);
  await p.evaluate(() => { const b = document.getElementById('carBtn287'); b.scrollIntoView({ block: 'center', behavior: 'instant' }); b.focus(); b.click(); });
  await p.waitForTimeout(700);
}
const sizes = () => p.evaluate(() => {
  const g = s => { const e = document.querySelector('#vpCar287 ' + s); return e ? parseFloat(getComputedStyle(e).fontSize) : null; };
  return { big: document.documentElement.classList.contains('big-text'), title: g('.car-title'), hint: g('.car-hint'), exit: g('.car-exit') };
});

await p.setViewportSize({ width: 390, height: 844 });
await stageWith(false, 'en');
const off = await sizes();
assert.equal(off.big, false, 'the stage is already in larger text');
assert.ok(off.title && off.hint && off.exit, 'the stage is missing its title, hint or exit label');
await stageWith(true, 'en');
const on = await sizes();
assert.equal(on.big, true, 'larger text did not turn on');
for (const k of ['title', 'hint', 'exit']) {
  assert.ok(on[k] > off[k], 'the larger text setting does not reach the stage\'s ' + k + ': ' + off[k] + 'px with it off, ' + on[k] + 'px with it on');
}

// With the setting on, the stage still fits the narrowest phone and the longest label language.
await p.setViewportSize({ width: 320, height: 568 });
await stageWith(true, 'hi');
const fit = await p.evaluate(() => {
  const ov = document.getElementById('vpCar287');
  const exit = ov.querySelector('.car-exit');
  const b = exit.getBoundingClientRect();
  const row = [...ov.querySelectorAll('.car-prev, .car-back, .car-play, .car-fwd, .car-next')].map(e => e.getBoundingClientRect());
  const mids = row.map(r => Math.round((r.top + r.bottom) / 2));
  return {
    label: (exit.textContent || '').trim(),
    fs: parseFloat(getComputedStyle(exit).fontSize),
    clipX: exit.scrollWidth - exit.clientWidth, clipY: exit.scrollHeight - exit.clientHeight,
    inside: b.top >= 0 && b.bottom <= innerHeight && b.left >= 0 && b.right <= innerWidth,
    h: Math.round(b.height),
    rowSpread: Math.max(...mids) - Math.min(...mids),
    stageScroll: ov.scrollHeight - ov.clientHeight,
  };
});
assert.ok(/[\u0900-\u097F]/.test(fit.label), 'the exit label is not Hindi: ' + fit.label);
assert.equal(fit.clipX, 0, 'larger text clips the Hindi exit label horizontally');
assert.equal(fit.clipY, 0, 'larger text clips the Hindi exit label vertically');
assert.ok(fit.inside, 'larger text pushes the Hindi exit label off screen at 320x568');
assert.ok(fit.h >= 44, 'larger text leaves the exit chip ' + fit.h + 'px tall');
assert.ok(fit.rowSpread <= 2, 'larger text wraps the transport strip at 320px');
assert.ok(fit.stageScroll <= 0, 'larger text makes the stage scroll at 320x568 (' + fit.stageScroll + 'px)');

assert.deepEqual(errors, []);
console.log('PASS: the larger text setting reaches the car stage\'s title, hint and exit label, and the stage still fits a 320px phone with the longest label language.');
});

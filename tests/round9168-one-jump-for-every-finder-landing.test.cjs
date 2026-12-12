// Round 9168: one jump for every path that lands a reader on a control.
//
// Round 9167 fixed the finder's jump, which unfolded a section and then scrolled on the layout from
// before the unfold. Three more copies of that same jump were still in the page - the tips card's "Try
// it", the watch-time chip, and the favourites bar - and each of them can land a reader past the control
// for the same reason. They all call window.vpLandOn now, so the fix is in one place and a fifth copy
// cannot quietly arrive with the old behaviour.
//
// The 2200ms wait is measured, not rounded: the same smooth scroll that 9167 measures takes longer than
// 1500ms on a long page, so a shorter wait would read a scroll in flight as a lost landing.
//
// This drives the tips card, which is the copy a reader meets without looking for it. On the commit
// before this one, the "Watch stats" tip lands with the stats box at -107 in a 720px viewport - above the
// fold, so the reader is looking at the wrong part of the page after pressing "Try it".
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  // The "Watch stats" tip, which points into the library section the page folds away.
  const today = new Date();
  const day = today.getFullYear() + '-' + (today.getMonth() + 1) + '-' + today.getDate();
  await p.addInitScript((d) => {
    try {
      localStorage.removeItem('vp-tips-hide.v1');
      localStorage.removeItem('vp-tips-off.v1');
      localStorage.setItem('vp-tips.v1', JSON.stringify({ idx: 4, day: d }));
    } catch (e) {}
  }, day);
  await boot();
  await p.waitForTimeout(400);

  const tip = await p.evaluate(() => {
    const t = document.getElementById('tipCardT');
    const b = document.getElementById('tipTryBtn');
    return { text: t ? t.textContent : '', visible: !!(b && b.offsetParent !== null) };
  });
  assert.ok(tip.visible, 'the tips card is showing');

  await p.click('#tipTryBtn');
  await p.waitForTimeout(2200);
  const landed = await p.evaluate(() => {
    const el = document.getElementById('lhStats');
    if (!el) return { found: false };
    const r = el.getBoundingClientRect();
    const h = window.innerHeight || 0;
    return { found: true, top: Math.round(r.top), height: Math.round(r.height), viewport: h, inView: r.height > 0 && r.top >= 0 && r.bottom <= h, scrollY: Math.round(window.scrollY) };
  });
  assert.ok(landed.found, 'the control the tip names is on the page');
  assert.ok(landed.inView, 'pressing "Try it" lands with the control in view (top ' + landed.top + ', height ' + landed.height + ', viewport ' + landed.viewport + ', scrollY ' + landed.scrollY + ')');

  // The drive above is the behaviour; these two say why the next copy cannot drift back to the old one.
  const src = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
  assert.equal((src.match(/window\.vpLandOn = function/g) || []).length, 1, 'the landing lives in one function');
  assert.equal((src.match(/window\.vpLandOn\(el,/g) || []).length, 4, 'every jump that flashes a control lands through it');

  assert.deepEqual(errors, []);
  console.log('PASS every jump that flashes a control lands through one function, and the tips card lands on its control');
}).catch((e) => { console.error(e); process.exitCode = 1; });

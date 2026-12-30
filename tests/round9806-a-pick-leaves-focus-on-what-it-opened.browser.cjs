// Round 9806 (worker 5): what a finder pick leaves behind for the keyboard.
//
// The round before last made a pick land on its control; the one before this asked how much it opens. This one asks the
// other half: once it lands, does the keyboard go with it. Measured at 390x900 on the tip before this round:
//
// - picking a feature row ("Volume full button", feat:#lpVol100Btn) leaves focus on that control, in view, and Tab goes
//   to the next chip in the same card, also in view. That half already works and this test holds it.
// - picking a *section* row (the Sections group, key sec:#ctl-speed) does not. The page scrolls to the section, but
//   focus stays on whatever the previous pick left focused - here #lpVol100Btn, which by then sits 4,519px above the
//   viewport. The next Tab then starts from an element the person cannot see.
//
// The cause is targetOf9103: it resolves feat:, head: and cardtitle: keys and returns null for everything else, so a
// section row has no target to hand focus to and focusTarget9103 returns before it does anything.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p }) => {
  const focus = () => p.evaluate(() => {
    const a = document.activeElement;
    const r = a ? a.getBoundingClientRect() : null;
    return { id: a ? (a.id || a.tagName.toLowerCase()) : null, top: r ? Math.round(r.top) : null, vh: innerHeight,
      inView: !!r && r.top >= -2 && r.top <= innerHeight - 10 };
  });
  const pickRow = async (query) => {
    await p.keyboard.press('Control+KeyK');
    await p.waitForFunction(() => { const d = document.getElementById('vpPal'); return d && (d.open === true || d.hasAttribute('open')); }, null, { timeout: 15000 });
    await p.waitForTimeout(250);
    await p.fill('#vpPalIn', '');
    await p.type('#vpPalIn', query, { delay: 6 });
    await p.waitForTimeout(300);
    const row = await p.evaluate(() => { const r = document.querySelector('#vpPalList .vp-pal-item'); return r ? { key: r.getAttribute('data-key'), text: (r.textContent || '').trim().slice(0, 40) } : null; });
    assert.ok(row && row.key, 'premise: the query "' + query + '" shows a row');
    await p.keyboard.press('Enter');
    await p.waitForTimeout(2800);
    return row;
  };

  // Half one: a feature row takes focus with it. This already works; it is here so a fix for half two cannot lose it.
  await pickRow('Volume full button');
  const afterFeat = await focus();
  assert.equal(afterFeat.id, 'lpVol100Btn', 'picking the Volume full button row leaves focus on that button (focus is on ' + afterFeat.id + ')');
  assert.ok(afterFeat.inView, 'and the focused control is in view (top ' + afterFeat.top + ' of ' + afterFeat.vh + ')');
  await p.keyboard.press('Tab');
  await p.waitForTimeout(300);
  const afterTab = await focus();
  assert.ok(afterTab.inView, 'and Tab after a pick goes somewhere visible (focus landed on ' + afterTab.id + ' at ' + afterTab.top + ' of ' + afterTab.vh + ')');

  // Half two: a section row must take focus with it too, and must not leave it on the previous pick's control.
  const row = await pickRow('speed');
  assert.ok(row.key.indexOf('sec:') === 0, 'premise: the "speed" query shows a section row (' + row.key + ')');
  const sel = row.key.slice(4).charAt(0) === '#' ? row.key.slice(4) : '#' + row.key.slice(4);
  const afterSec = await p.evaluate((s) => {
    const a = document.activeElement, t = document.querySelector(s);
    const r = a ? a.getBoundingClientRect() : null;
    return { id: a ? (a.id || a.tagName.toLowerCase()) : null, inView: !!r && r.top >= -2 && r.top <= innerHeight - 10,
      top: r ? Math.round(r.top) : null, vh: innerHeight, targetFound: !!t,
      onTarget: !!(t && a && (t === a || t.contains(a) || a.contains(t))) };
  }, sel);
  assert.ok(afterSec.targetFound, 'premise: the picked section exists (' + sel + ')');
  assert.ok(afterSec.onTarget, 'picking a section row leaves focus on that section, or on the container that holds it when the section itself cannot take focus (focus is on ' + afterSec.id + ', not on or around ' + sel + ')');
  assert.ok(afterSec.inView, 'and it is in view (top ' + afterSec.top + ' of ' + afterSec.vh + ')');

  console.log('ok: feature rows and section rows both leave focus on what they opened, in view');
});

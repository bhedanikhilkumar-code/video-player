// Round 9805 (worker 5): how much a finder pick opens, measured, and held to the amount it needs.
//
// The round before this one made a finder row land on its control by waiting for the page to stop moving. The question
// left open was why the page moved so far: whether a row for one volume button was opening every card in the player.
// Measured at 390x900, pressing "Volume full button" (feat:#lpVol100Btn) grows exactly one section - #lp, the section
// the control lives in, 526px -> 5,774px, which is its own body (5,582px, unchanged). Two sections shrink as another
// one opens: #study261 6,518px -> 2,102px and #help 526px -> 98px. No other section grows and no other card opens, so
// the amount that opens is the section the control lives in - the amount it needs - and the movement is that section's
// own content, not a shotgun of every card.
//
// This guard holds that: after a pick, the sections that grew are exactly the target's own section, and the control is
// in view. If a later change makes a pick open more than it needs, this fails and names what opened.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p }) => {
  const state = () => p.evaluate(() => {
    const sections = {};
    document.querySelectorAll('section[id]').forEach((s) => { sections[s.id] = s.offsetHeight; });
    const el = document.getElementById('lpVol100Btn');
    const ancestors = [];
    let n = el;
    while (n && n !== document.body) { if (n.id) ancestors.push(n.id); n = n.parentElement; }
    const r = el.getBoundingClientRect();
    return { sections, ancestors, top: Math.round(r.top), vh: innerHeight };
  });

  const before = await state();
  assert.ok(Object.keys(before.sections).length >= 3, 'premise: the page has sections (' + Object.keys(before.sections).length + ')');
  assert.ok(before.ancestors.indexOf('lp') >= 0, 'premise: the control lives inside a section (' + JSON.stringify(before.ancestors) + ')');

  await p.keyboard.press('Control+KeyK');
  await p.waitForFunction(() => { const d = document.getElementById('vpPal'); return d && (d.open === true || d.hasAttribute('open')); }, null, { timeout: 15000 });
  await p.waitForTimeout(250);
  await p.type('#vpPalIn', 'Volume full button', { delay: 6 });
  await p.waitForTimeout(250);
  await p.keyboard.press('Enter');
  // the app waits for the page to stop moving before it takes the control into view; the layout settles by about 2s
  await p.waitForTimeout(2800);

  const after = await state();
  const needed = after.ancestors.filter((id) => Object.prototype.hasOwnProperty.call(after.sections, id)).sort();
  const grew = Object.keys(after.sections)
    .filter((id) => after.sections[id] - (before.sections[id] || 0) > 50)
    .sort();
  // Round 11758 (lane 13): the growth assertion was "the target section grew by more than 50px", which is only true while
  // that section starts closed - it says where the page started, not what the pick promised. Measured on 2026-12-18 at
  // 390x900: the control's own section (#lp) is already open at 12,785px before the pick and unchanged after it, the
  // control's top goes from 6,870 to 26, and the only movement is another section closing. The round's promise is that a
  // pick opens the section the control lives in and nothing else, so that is what is asserted now.
  const grewElsewhere = grew.filter((id) => needed.indexOf(id) < 0);
  assert.deepEqual(grewElsewhere, [], 'a pick opens nothing but the section that holds the control (grew ' + JSON.stringify(grew) + ', the control lives in ' + JSON.stringify(needed) + ')');
  const own = needed[0];
  assert.ok(own && after.sections[own] > 200, 'and that section is open afterwards (' + own + ' measured ' + (own ? after.sections[own] : 'nothing') + 'px)');
  assert.ok(after.top >= -2 && after.top <= after.vh - 40, 'and the control is in view afterwards (its top measured ' + after.top + ' of ' + after.vh + ')');

  console.log('ok: the pick opened nothing but the control\'s own section (' + JSON.stringify(grew) + ') and left the control at ' + after.top + ' of ' + after.vh);
});

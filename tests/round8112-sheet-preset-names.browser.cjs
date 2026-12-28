/* Round 8112 (w2): the shortcut sheet's ? row lists the sound presets it steps through as
   "(Flat, Bass, Vocal, Treble)", but the chips it moves are labelled "Flat", "Bass boost", "Vocal",
   "Treble boost" - so a person who reads the sheet and looks for a chip called "Bass" does not find
   one. Measured on the tree before the fix: the sheet said "next sound preset (Flat, Bass, Vocal,
   Treble)" while #lpEqPresets read Flat / Bass boost / Vocal / Treble boost. The test reads the
   parenthetical out of the sheet and compares it to the chips themselves, so the two cannot drift. */
const assert = require('node:assert/strict');
require('./round445-harness.cjs')(async ({ p, pick, files, origin }) => {
  await p.goto(origin + '/?v=dQw4w9WgXcQ&cb=8112');
  await p.waitForFunction(() => window.__vpMainOk325 && !document.getElementById('controls').hidden);
  await pick(files.slice(0, 1));
  await p.waitForFunction(() => document.querySelector('#lpVideo').readyState >= 2);
  await p.waitForTimeout(500);
  const state = await p.evaluate(() => ({
    presets: [...document.querySelectorAll('#lpEqPresets .chip')].map((b) => b.textContent.trim()),
    sheet: (document.getElementById('sc45') || {}).textContent || '',
  }));
  const m = state.sheet.match(/\(([^)]*)\)/);
  assert.ok(m, 'the sheet names the presets in brackets: ' + JSON.stringify(state.sheet));
  const listed = m[1].split(',').map((s) => s.trim()).filter(Boolean);
  assert.deepEqual(listed, state.presets, 'the sheet names the same presets the chips carry: ' + JSON.stringify({ listed, chips: state.presets }));

  // and the key really steps through those chips, so the list describes something that happens
  await p.evaluate(() => { document.activeElement && document.activeElement.blur && document.activeElement.blur(); });
  const seen = [];
  for (let i = 0; i < state.presets.length; i++) {
    await p.keyboard.press('?');
    await p.waitForTimeout(250);
    seen.push(await p.evaluate(() => { const a = document.querySelector('#lpEqPresets .chip.active'); return a ? a.textContent.trim() : '(none)'; }));
  }
  assert.deepEqual(seen.slice().sort(), state.presets.slice().sort(), 'pressing ? reaches every preset the sheet lists: ' + JSON.stringify(seen));

  console.log('Round 8112 sheet preset names: the ? row lists the presets the chips actually carry');
});

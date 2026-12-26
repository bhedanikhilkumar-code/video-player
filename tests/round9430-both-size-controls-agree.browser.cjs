// Round 9430: the two controls for one subtitle size agree, whichever one is used.
//
// The panel's Small/Medium/Large chips and the own-subtitle size chip both set the size of the same caption line. Only
// the control that was used painted itself: choosing Large in the panel left the own chip reading "Medium", and tapping
// that stale chip then moved the size to one neither control had named, with the panel still showing Large. The size is
// one fact (prefs.subSize329) and both repaint from it now.
const assert = require('node:assert/strict');
const path = require('node:path');

require('./round538-harness.cjs')(async ({ p, boot }) => {
  await boot();
  await p.setViewportSize({ width: 390, height: 844 });
  await p.locator('#lpFile').setInputFiles(path.join(__dirname, 'round9377-three-second-silence.mp4'));
  await p.waitForFunction(() => lpVideo.readyState >= 2);
  await p.locator('#lpSubFile').setInputFiles(path.join(__dirname, 'f6-sync.vtt'));
  await p.waitForTimeout(900);

  const state = () => p.evaluate(() => {
    const chips = Array.from(document.querySelectorAll('#lpSubSizes .chip'));
    const on = chips.filter((c) => c.classList.contains('active')).map((c) => c.textContent.trim());
    const own = document.getElementById('subSizeBtn329');
    const prefs = JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}') || {};
    const cls = (document.documentElement.className.match(/lp-cc-[sml]/) || [''])[0];
    return { panel: on.length === 1 ? on[0] : JSON.stringify(on), own: own ? own.textContent.trim() : null, prefs: prefs.subSize329, cls };
  });
  const panelPick = async (v) => { await p.evaluate((vv) => { const c = Array.from(document.querySelectorAll('#lpSubSizes .chip')).find((x) => x.dataset.value === vv); if (c) c.click(); }, v); await p.waitForTimeout(450); };
  const ownTap = async () => { await p.evaluate(() => { const b = document.getElementById('subSizeBtn329'); if (b) b.click(); }); await p.waitForTimeout(450); };

  const start = await state();
  assert.equal(start.panel, 'Medium', 'both start at Medium: ' + JSON.stringify(start));
  assert.match(start.own, /: Medium$/, 'and the own chip says so');

  // Large from the panel: the own chip must follow, and the line must actually be large.
  await panelPick('l');
  const big = await state();
  assert.equal(big.panel, 'Large', 'the panel shows Large');
  assert.match(big.own, /: Large$/, 'and the own chip reads Large, not the size it had before: ' + big.own);
  assert.equal(big.prefs, 2, 'the stored size is Large');
  assert.equal(big.cls, 'lp-cc-l', 'and the caption line is drawn large');

  // The own chip steps on from Large: the panel must follow it in turn.
  await ownTap();
  const next = await state();
  assert.match(next.own, /: Small$/, 'the own chip steps to the next size: ' + next.own);
  assert.equal(next.panel, 'Small', 'and the panel shows the same size, not the one it had: ' + next.panel);
  assert.equal(next.prefs, 0, 'the stored size is Small');
  assert.equal(next.cls, 'lp-cc-s', 'and the caption line is drawn small');

  // A reload keeps the two in step: one fact, read by both.
  await boot();
  await p.waitForTimeout(600);
  const after = await state();
  assert.equal(after.panel, 'Small', 'after a reload the panel still shows Small: ' + after.panel);
  assert.match(after.own, /: Small$/, 'and so does the own chip: ' + after.own);

  console.log('Round 9430: both subtitle size controls agree, whichever one is used');
  process.exit(0);
});

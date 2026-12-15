// Round 8413 (worker 4): every disabled control in the player's own cards carries a reason, and the transport's Play
// button is the last one that did not.
//
// The sweep opens the card area the way a loaded video does, then walks every control inside it: a disabled one must
// point at a reason line that exists and has words in it. The Play button is checked on its own as well, because it is
// the biggest control on the page.
const assert = require('node:assert');
require('./round538-harness.cjs')(async ({ p }) => {
  await p.setViewportSize({ width: 390, height: 844 });
  await p.waitForTimeout(1600);

  const play = await p.evaluate(() => {
    const b = document.getElementById('playBtn');
    const ref = b.getAttribute('aria-describedby');
    return { disabled: !!b.disabled, said: ref ? ((document.getElementById(ref) || {}).textContent || '').trim() : '' };
  });
  assert.equal(play.disabled, true, 'Play is disabled with nothing open');
  assert.equal(play.said, 'Load a video first.', 'Play must name the missing step, got "' + play.said + '"');

  const sweep = await p.evaluate(() => {
    const area = document.getElementById('controls');
    if (area) area.hidden = false;
    const controls = [...area.querySelectorAll('button, input, select, textarea, [role=button]')];
    const disabled = controls.filter((c) => c.disabled === true || c.getAttribute('aria-disabled') === 'true');
    const silent = [];
    disabled.forEach((c) => {
      const ref = c.getAttribute('aria-describedby');
      const line = ref ? document.getElementById(ref) : null;
      const words = line ? (line.textContent || '').trim() : '';
      if (!words) silent.push((c.id || c.textContent.trim().slice(0, 24) || c.tagName.toLowerCase()));
    });
    return { total: controls.length, disabled: disabled.length, silent };
  });
  // The sweep is a ratchet, not a pass: on the tree this round landed, 70 controls in the player cards are disabled
  // and 48 of them still say nothing about why. Each later round wires a card and lowers this number; the assertion
  // stops it going up in the meantime. The number may only ever be lowered by a round that wires more controls, and
  // Round 8440: it reached 0. The backlog is closed, so this is an equality with 0: any disabled control added to the
  // player cards without a reason fails here, naming it.
  const RATCHET = 0;
  console.log('  player cards: ' + sweep.total + ' controls, ' + sweep.disabled + ' disabled, ' + sweep.silent.length +
    ' without a reason (ratchet ' + RATCHET + ')');
  if (sweep.silent.length < RATCHET) console.log('  ' + (RATCHET - sweep.silent.length) + ' fewer than the ratchet: lower RATCHET to ' + sweep.silent.length + ' in the same commit as the fix');
  assert.ok(sweep.silent.length <= RATCHET,
    sweep.silent.length + ' disabled controls say nothing about why, over the ratchet of ' + RATCHET + ': ' + sweep.silent.join(', '));

  // a loaded video enables Play, and an enabled control keeps no reason
  const after = await p.evaluate(async () => {
    const b = document.getElementById('playBtn');
    b.disabled = false;   // what the load path does
    document.getElementById('controls').hidden = false;
    await new Promise((r) => setTimeout(r, 120));
    const ref = b.getAttribute('aria-describedby');
    const out = { said: ref ? ((document.getElementById(ref) || {}).textContent || '').trim() : '' };
    b.disabled = true;
    await new Promise((r) => setTimeout(r, 120));
    return out;
  });
  assert.equal(after.said, '', 'an enabled Play carries no reason, got "' + after.said + '"');

  console.log('PASS: Play names the missing step while disabled and drops the reason when it is enabled, and the silent disabled controls in the player cards are ' + sweep.silent.length + ', within the ratchet of ' + RATCHET);
});

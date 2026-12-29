// GUARD-BUDGET: 90 s - measured against a 5 s default; it sets an A-B point and a full loop over a local file and reads
// the dock chip's accessible name and pressed state.
// Run: node tests/round15298-the-dock-a-b-chip-says-which-state-it-is-in.browser.cjs
// Round 15298 (w16): the dock's A-B chip said "Set or clear the A-B loop" whatever the loop was doing - off, an armed A,
// or a running loop - and its pressed state was false while the card's own chip next to it read "Repeat A-B: on". A
// screen reader heard the same words in every state and could not tell whether the chip had done anything. The CC and
// End chips beside it both say their state; this one now does too, and the guard holds that in each of the three states.
const assert = require('node:assert/strict');
const fixture = require('./round548-video-fixture.cjs');

require('./round538-harness.cjs')(async ({ p, boot }) => {
  const base = fixture();
  const mk = (name) => ({ name, mimeType: base.mimeType, buffer: base.buffer });
  const dock = () => p.evaluate(() => {
    const e = document.getElementById('miniAb324');
    return e ? { label: (e.getAttribute('aria-label') || ''), pressed: e.getAttribute('aria-pressed'), text: (e.innerText || '').trim() } : null;
  });
  const consistent = (where, st) => {
    const says = /Looping/i.test(st.label) ? 'true' : 'false';
    assert.equal(st.pressed, says, where + ': the pressed state matches what the label says (label "' + st.label + '", pressed ' + st.pressed + ')');
    assert.ok(!/\u{1F501}/u.test(st.label), where + ': the accessible name carries no emoji glyph, got "' + st.label + '"');
  };

  const clickId = (id) => p.evaluate((i) => { const e = document.getElementById(i); if (e) { e.hidden = false; e.click(); } }, id);

  await boot();
  await p.locator('#lpFile').setInputFiles([mk('a.mp4')]);
  await p.waitForFunction(() => window.lpVideo && lpVideo.readyState >= 2, null, { timeout: 60000 });
  await p.waitForTimeout(600);

  // 1. no loop at all: the chip says so in words, and it is not pressed
  const a = await dock();
  assert.ok(a, 'the dock has an A-B chip');
  assert.ok(/A-B loop from the mini player:/i.test(a.label), 'the dock A-B chip names its state, got "' + a.label + '"');
  assert.ok(!/Set or clear the A-B loop/i.test(a.label), 'and it no longer reads the same words in every state, got "' + a.label + '"');
  assert.ok(/\boff\b/i.test(a.label), 'with no loop set the chip says off, got "' + a.label + '"');
  assert.equal(a.pressed, 'false', 'with no loop set the chip is not pressed, got ' + a.pressed);
  consistent('no loop', a);

  // 2. an armed A: the words say where A is, and the chip is still not pressed
  await clickId('aBtn');
  await p.waitForTimeout(1400);
  const b = await dock();
  assert.ok(/A set at/i.test(b.label), 'with A armed the chip says where A is, got "' + b.label + '"');
  assert.equal(b.pressed, 'false', 'an armed A is not a running loop, so the chip is not pressed, got ' + b.pressed);
  consistent('A armed', b);

  // 3. a running loop: both ends in the words, and the chip is pressed
  await p.evaluate(() => { lpVideo.currentTime = 0; return lpVideo.play(); });
  await p.waitForTimeout(1800);
  await p.evaluate(() => { lpVideo.pause(); });
  await clickId('bBtn');
  await p.waitForTimeout(2400);
  const c = await dock();
  assert.equal(c.pressed, 'true', 'with a loop running the chip is pressed, got ' + c.pressed);
  assert.ok(/Looping/i.test(c.label), 'and the label says the loop is running, got "' + c.label + '"');
  const times = c.label.match(/\d+:\d\d/g) || [];
  assert.ok(times.length >= 2, 'and it names both ends of the loop, got "' + c.label + '"');
  consistent('loop running', c);

  console.log('PASS round15298: the dock A-B chip says off, where A is, and both ends of a running loop, with the pressed state to match and no emoji in its name');
});

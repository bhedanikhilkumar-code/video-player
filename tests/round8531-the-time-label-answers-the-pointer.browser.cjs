#!/usr/bin/env node
// Round 8531 (worker 4). #timeLabel is a control: role="button", tabindex 0, cursor pointer, and clicking it toggles the
// remaining/total display. It answers the pointer with nothing - no hover, no press, no focus ring - so a reader who
// touches it cannot tell it is a control at all. Measured before the fix: its rest, hover, pressed and focus signatures
// were identical in all four motion modes, which is the same shape rounds 8459/8460/8461 found one state at a time.
//
// The assertion is deliberately about a NON-MOVEMENT cue as well: under prefers-reduced-motion the press must still be
// visible, because a state that exists only as movement disappears for exactly the people who asked for less of it.
const assert = require('node:assert');
require('./round538-harness.cjs')(async ({ p, origin }) => {
  const client = await p.context().newCDPSession(p);
  await client.send('DOM.enable');
  await client.send('CSS.enable');
  await p.goto(origin + '/?v=dQw4w9WgXcQ', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await p.waitForTimeout(2500);
  await p.setViewportSize({ width: 390, height: 844 });
  await p.waitForTimeout(600);

  const label = await p.evaluate(() => {
    const el = document.getElementById('timeLabel');
    if (!el) return null;
    const b = el.getBoundingClientRect();
    return { w: Math.round(b.width), h: Math.round(b.height), role: el.getAttribute('role'), tab: el.tabIndex };
  });
  assert.ok(label && label.w > 0 && label.h > 0, 'the time label is mounted and visible: ' + JSON.stringify(label));
  assert.equal(label.role, 'button', 'and it is a button, which is why it owes a press state: ' + JSON.stringify(label));

  const { root } = await client.send('DOM.getDocument');
  const { nodeId } = await client.send('DOM.querySelector', { nodeId: root.nodeId, selector: '#timeLabel' });
  assert.ok(nodeId, 'the time label is in the DOM the browser sees');

  const read = async (pseudos) => {
    await client.send('CSS.forcePseudoState', { nodeId, forcedPseudoClasses: pseudos });
    await p.waitForTimeout(200);
    return p.evaluate(() => {
      const s = getComputedStyle(document.getElementById('timeLabel'));
      return { bg: s.backgroundColor, color: s.color, outline: s.outlineWidth + ' ' + s.outlineStyle, transform: s.transform, shadow: s.boxShadow };
    });
  };
  const moved = (a, b) => JSON.stringify(a) !== JSON.stringify(b);

  for (const mode of ['no-preference', 'reduce']) {
    await client.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: mode }] });
    await p.waitForTimeout(250);
    const rest = await read([]);
    const hover = await read(['hover']);
    const active = await read(['hover', 'active']);
    const focus = await read(['focus', 'focus-visible']);
    await client.send('CSS.forcePseudoState', { nodeId, forcedPseudoClasses: [] });

    assert.ok(moved(rest, hover), 'under ' + mode + ' the label answers hover: ' + JSON.stringify({ rest, hover }));
    assert.ok(moved(rest, active), 'and it answers a press: ' + JSON.stringify({ rest, active }));
    assert.ok(moved(rest, focus), 'and it shows a focus ring: ' + JSON.stringify({ rest, focus }));

    if (mode === 'reduce') {
      const nonMovement = (a, b) => a.bg !== b.bg || a.color !== b.color || a.shadow !== b.shadow || a.outline !== b.outline;
      assert.ok(nonMovement(rest, hover), 'under reduce, hover still changes something other than movement: ' + JSON.stringify({ rest, hover }));
      assert.ok(nonMovement(rest, active), 'and so does a press: ' + JSON.stringify({ rest, active }));
    }
  }
  console.log('round8531: the time label answers hover, press and focus, and keeps a non-movement cue under reduced motion');
});

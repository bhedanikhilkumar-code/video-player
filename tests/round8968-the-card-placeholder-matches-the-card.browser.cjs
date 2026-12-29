// Round 8968: the placeholder a library card reserves while it has not been rendered is 400 px; the card itself is 78 px.
//
// Found while chasing a 356 px movement at a tab stop: `details.r239-card` carries `content-visibility: auto` with
// `contain-intrinsic-size: auto 400px`, so a card that has not scrolled into view reports 400 px of placeholder and the
// same card reports 78 px the moment it renders. Every card that comes into view therefore pulls the list up by ~322 px
// on the first pass down the library. The number was tuned for a card that is open; a closed card - which is what the
// list is made of - is 78 px at 390 wide.
//
// The guard reads the declared placeholder from computed style and the real height from a rendered card, and fails when
// the placeholder is more than 1.5x the real height. 400 against 78 fails today.
const assert = require('assert');
const harness = require('./round538-harness.cjs');

(async () => {
  await harness(async ({ p }) => {
    await p.setViewportSize({ width: 390, height: 844 });
    await p.reload({ waitUntil: 'domcontentloaded' });
    await p.waitForTimeout(1500);
    await p.evaluate(() => window.vpExpandSection && window.vpExpandSection('library'));
    await p.waitForTimeout(400);

    const read = await p.evaluate(() => {
      const cards = Array.from(document.querySelectorAll('details.r239-card'));
      if (!cards.length) return { error: 'no library cards on the page' };
      const card = cards.find((c) => !c.hasAttribute('open'));
      if (!card) return { error: 'no closed library card to read' };
      const cs = getComputedStyle(card);
      const declared = cs.containIntrinsicSize || cs.containIntrinsicWidth || '';
      const m = /([\d.]+)px/.exec(declared);
      // render it, then read the height it really has
      card.scrollIntoView({ block: 'center' });
      const real = Math.round(card.getBoundingClientRect().height);
      return { declared, placeholder: m ? Number(m[1]) : null, real, visibility: cs.contentVisibility };
    });
    assert.ok(!read.error, read.error || '');
    assert.strictEqual(read.visibility, 'auto', 'the card should still skip rendering off screen: ' + read.declared);
    assert.ok(read.placeholder !== null, 'the card should declare a placeholder size in px: ' + read.declared);
    assert.ok(read.real > 0, 'the rendered card should have a height: ' + JSON.stringify(read));

    const ratio = read.placeholder / read.real;
    assert.ok(ratio <= 1.5,
      'the card reserves ' + read.placeholder + ' px while it is not rendered and is ' + read.real
      + ' px when it is (' + ratio.toFixed(2) + 'x); every card that comes into view pulls the list up by '
      + (read.placeholder - read.real) + ' px');

    console.log('round 8968: a closed library card declares ' + read.placeholder + ' px and measures ' + read.real
      + ' px (' + ratio.toFixed(2) + 'x)');
  });
})().catch((e) => { console.log('FAIL ' + (e && e.message)); process.exit(1); });

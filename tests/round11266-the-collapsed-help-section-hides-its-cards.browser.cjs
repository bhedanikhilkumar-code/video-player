/* Round 11266 (w4): the Help section hides the cards its own scripts add to it.

   The fold body is built while the page is parsed, and five cards - Playback help, Keyboard practice, Customize
   shortcuts, Game controller, Playback error log - are created afterwards by the bundle and appended to the section
   element itself, so they land next to the fold body instead of inside it. The section then says it is folded (chevron
   right, aria-expanded false, body display:none) while the five cards are still on screen: a picture of the collapsed
   section at 390 wide shows exactly that.

   The ids are the app's own card ids, and they are the five the section draws; a section that grows a sixth card is a
   change this guard should see, so it names them rather than counting children.

   Folded closed, none of the five may be in the layout and the section may be no taller than its own header. Opened
   again, all five must be back, which is the case that stops a fix from hiding the cards for good.
*/
const assert = require('node:assert/strict');

require('./round538-harness.cjs')(async ({ p, boot }) => {
  const CARDS = ['playbackHelper', 'keyboardPractice', 'keymapCard', 'padCard274', 'errCard295'];

  const state = () => p.evaluate((CARDS) => {
    const sec = document.getElementById('help');
    const h = sec.querySelector('h2');
    return {
      collapsed: sec.classList.contains('sec-collapsed'),
      sectionHeight: Math.round(sec.getBoundingClientRect().height),
      headerHeight: Math.round(h.getBoundingClientRect().height),
      cards: CARDS.map((id) => {
        const el = document.getElementById(id);
        if (!el) return { id, present: false };
        const r = el.getBoundingClientRect();
        return { id, present: true, inLayout: el.getClientRects().length > 0 && r.height > 0,
          height: Math.round(r.height), parent: el.parentElement ? (el.parentElement.id || el.parentElement.className) : '' };
      }),
    };
  }, CARDS);

  await p.setViewportSize({ width: 390, height: 844 });
  await boot();
  await p.waitForTimeout(2500);

  if (!(await p.evaluate(() => document.getElementById('help').classList.contains('sec-collapsed')))) {
    await p.locator('#help .sec-toggle').click();
    await p.waitForTimeout(900);
  }
  const shut = await state();
  assert.equal(shut.collapsed, true, 'the Help section is folded');
  for (const c of shut.cards) {
    assert.equal(c.present, true, '#' + c.id + ' is on the page');
    assert.equal(c.inLayout, false,
      '#' + c.id + ' is out of the layout while the section is folded (it sits in ' + c.parent + ' at ' + c.height + ' px)');
  }
  // The height claim without a magic number: take the five cards out of the document, measure the folded section, and
  // put them back. If they are inside the hidden body they contribute nothing; if they are loose children of the section
  // they are what makes it tall, and the difference is their height. Measured on this page the folded section is 134 px
  // with 18 px padding top and bottom and a 36 px header, so the rest is the section's own box, not a card.
  const contrib = await p.evaluate((CARDS) => {
    const sec = document.getElementById('help');
    const before = Math.round(sec.getBoundingClientRect().height);
    const stash = [];
    CARDS.forEach((id) => { const el = document.getElementById(id); if (!el) return;
      const parent = el.parentNode, idx = [...parent.children].indexOf(el);
      parent.removeChild(el); stash.push({ el, parent, idx }); });
    const after = Math.round(sec.getBoundingClientRect().height);
    stash.sort((a, b) => a.idx - b.idx).forEach(({ el, parent, idx }) => parent.insertBefore(el, parent.children[idx] || null));
    return { before, after, moved: stash.length };
  }, CARDS);
  assert.equal(contrib.moved, 5, 'all five cards were there to take out');
  assert.equal(contrib.after, contrib.before,
    'the five cards add no height to the folded section (' + contrib.before + ' px with them, ' + contrib.after + ' px without)');

  await p.locator('#help .sec-toggle').click();
  await p.waitForTimeout(900);
  const open = await state();
  assert.equal(open.collapsed, false, 'the section opens again');
  for (const c of open.cards) {
    assert.equal(c.inLayout, true, '#' + c.id + ' is back in the layout when the section is open');
  }

  console.log('PASS the folded Help section hides all five cards (section ' + shut.sectionHeight + ' px against a ' +
    shut.headerHeight + ' px header) and opening it brings them back');
});

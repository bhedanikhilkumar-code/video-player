// Round 11309 (w16): the class behind rounds 11237, 11244 and 11259, as one invariant rather than seven fixes.
//
// Every one of those defects had the same shape: a card hides its panel while the control inside it holds the focus,
// so the focus falls to the page body and the next Tab starts at the top of the document. The app's own working
// examples - the paste card's Cancel and round 3516's frame viewer - give the focus back, and each round fixed the
// sites a person happened to look at. This guard walks every panel of the app's own panel class instead of a list, so
// a card added later is covered the day it appears, and a card that regresses names itself.
//
// It opens each panel directly rather than through its toggle: the promise under test is what closing does to the
// focus, and reaching the panel by the app's own class keeps the walk independent of how each card is opened.
const assert = require('node:assert/strict');

require('./round538-harness.cjs')(async ({ p }) => {
  await p.waitForTimeout(1500);
  await p.evaluate(() => {
    const q = ['dQw4w9WgXcQ', '9bZkp7q19f0'].map((id, i) => ({ id, title: 'Video ' + String.fromCharCode(65 + i) }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ hist: q, favs: q, queue: q, later: q }));
  });
  await p.reload({ waitUntil: 'domcontentloaded' });
  await p.waitForTimeout(2500);
  await p.evaluate(() => { ['library', 'help'].forEach((s) => { try { window.vpExpandSection && window.vpExpandSection(s); } catch (e) {} }); });
  await p.waitForTimeout(300);

  // A card paints its buttons when it opens, so every card is opened once first: a panel walked before it is painted
  // has nothing in it to close, and a panel a walk cannot reach is a panel this guard has not measured.
  await p.evaluate(() => {
    document.querySelectorAll('button[aria-expanded="false"]').forEach((b) => { if (b.getClientRects().length) b.click(); });
  });
  await p.waitForTimeout(600);

  const panels = await p.evaluate(() => [...document.querySelectorAll('.pl-paste[id]')].map((el) => el.id));
  assert.ok(panels.length >= 5, 'the walk finds the app\'s panels: ' + JSON.stringify(panels));

  const failures = [];
  for (const id of panels) {
    const opened = await p.evaluate((id) => {
      const panel = document.getElementById(id);
      if (!panel) return 'gone';
      panel.hidden = false;
      const bs = [...panel.querySelectorAll('button')];
      if (!bs.length) return 'no button in the panel';
      const close = bs[bs.length - 1];
      close.focus();
      return document.activeElement === close ? true : 'its last button cannot hold the focus';
    }, id);
    if (opened !== true) { failures.push(id + ': ' + opened); continue; }

    await p.evaluate((id) => { const bs = [...document.getElementById(id).querySelectorAll('button')]; bs[bs.length - 1].click(); }, id);
    await p.waitForTimeout(120);

    const after = await p.evaluate((id) => {
      const panel = document.getElementById(id);
      const a = document.activeElement;
      return { panelHidden: panel.hidden, tag: a ? a.tagName : null, id: a ? a.id : null, onScreen: !!(a && a.getClientRects().length) };
    }, id);
    if (after.panelHidden !== true) { failures.push(id + ': its last button did not close the panel'); continue; }
    if (after.tag === 'BODY') failures.push(id + ': closing it left the focus on the page body');
    else if (!after.onScreen) failures.push(id + ': closing it left the focus on something off screen: ' + JSON.stringify(after));
  }

  assert.deepEqual(failures, [], 'no panel hides itself while it holds the focus: ' + JSON.stringify(failures));
  console.log('PASS closing any panel leaves the focus on the page (' + panels.length + ' panels walked)');
});

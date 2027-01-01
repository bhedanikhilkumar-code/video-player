// The add-to-home-screen sheet is a dialog that comes up on its own, and nothing focused it. Measured before this round at
// 390x780 with the sheet's own trigger (?a2hs=1): the sheet was up and document.activeElement was still body, so a
// screen-reader user was never told it arrived and its two buttons sat at the end of the tab order behind every control on
// the page. Escape did nothing, and closing left focus on body.
//
// This guard boots the page with that trigger and reads document.activeElement, the way a keyboard user would meet it:
// (1) with nothing focused the sheet takes focus itself; (2) Escape dismisses it; (3) a control the user is already on
// keeps focus when the sheet appears - the sheet is a suggestion, not an interruption.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, origin }) => {
  const SHEET_UP = () => {
    const s = document.getElementById('a2hs');
    return !!(s && s.classList.contains('show'));
  };
  const url = origin + '/?a2hs=1&cb=538-tests';

  // 1. Nothing else has focus: the sheet takes it, so its name is read out when it appears.
  await boot();
  await p.goto(url, { waitUntil: 'domcontentloaded' });
  await p.waitForFunction(SHEET_UP, null, { timeout: 30000 });
  await p.waitForTimeout(150);
  const got = await p.evaluate(() => {
    const s = document.getElementById('a2hs');
    const a = document.activeElement;
    return {
      sheet: !!s,
      focused: !!(s && a && (a === s || s.contains(a))),
      where: a ? (a.id || a.tagName.toLowerCase()) : 'none',
      name: s ? s.getAttribute('aria-label') : null,
    };
  });
  assert.ok(got.sheet, 'the sheet comes up for ?a2hs=1');
  assert.ok(got.focused, 'the add-to-home-screen sheet takes focus when it appears; focus was on ' + got.where);
  assert.ok(got.name && got.name.length > 3, 'the sheet keeps the name it is announced by, got ' + JSON.stringify(got.name));

  // 2. Escape dismisses it, the way "Not now" does.
  await p.keyboard.press('Escape');
  await p.waitForTimeout(700);
  const stillUp = await p.evaluate(() => !!document.getElementById('a2hs'));
  assert.equal(stillUp, false, 'Escape dismisses the add-to-home-screen sheet');

  // 3. A control the user is already on keeps focus: the sheet must not pull focus out of a page someone is using.
  // The sheet comes up well under a second after the document parses, so the control is held from before the page's own
  // scripts run (addInitScript) instead of racing a goto round trip - otherwise the check measures the harness, not the page.
  await p.goto('about:blank');
  await p.addInitScript(() => {
    const t = setInterval(() => {
      if (document.getElementById('a2hs')) { clearInterval(t); return; }
      const b = document.getElementById('langBtn');
      if (b) b.focus();
    }, 10);
    setTimeout(() => clearInterval(t), 25000);
  });
  await p.goto(url, { waitUntil: 'domcontentloaded' });
  await p.waitForFunction(SHEET_UP, null, { timeout: 30000 });
  const kept = await p.evaluate(() => {
    const a = document.activeElement;
    return { id: a ? (a.id || a.tagName.toLowerCase()) : 'none', sheet: !!document.getElementById('a2hs') };
  });
  assert.ok(kept.sheet, 'the sheet still came up while a control had focus');
  assert.equal(kept.id, 'langBtn', 'the sheet leaves focus on the control the user is already on; it moved to ' + kept.id);

  console.log('focus-on-open=' + got.where + ' escape-dismisses=true focus-kept=' + kept.id);
  console.log('PASS the add-to-home-screen sheet takes focus when nothing else has it, and Escape closes it');
});

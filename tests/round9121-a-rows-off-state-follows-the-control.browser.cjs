// Round 9121: the off state on a row was a snapshot taken when the palette opened, so a control that became usable while
// the box was open still read "Off right now" - the same shape as a card whose paint only runs at load, one layer up. The
// cache is dropped when a control's disabled state changes and the list repaints once per frame at most.
//
// The test drives the two directions of the attribute, because both are what a person would see: a control that goes off
// while the box is open gains the line, and one that comes back loses it.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await boot();
  await p.waitForTimeout(900);
  await p.evaluate(() => document.activeElement && document.activeElement.blur());
  await p.keyboard.press('Control+k');
  await p.waitForFunction(() => { const i = document.getElementById('vpPalIn'); return i && i.offsetParent !== null; }, null, { timeout: 10000 });

  const row = () => p.evaluate(() => {
    const d = document.querySelector('.vp-pal-item');
    const sub = d ? d.querySelector('.vp-pal-rowsub9118') : null;
    return { label: d ? ((d.firstElementChild || {}).textContent || '').trim() : null, sub: sub ? sub.textContent.trim() : null };
  });
  const query = (q) => p.evaluate((q) => {
    const i = document.getElementById('vpPalIn');
    i.value = q; i.dispatchEvent(new Event('input', { bubbles: true }));
  }, q);

  await query('Full screen button');
  await p.waitForTimeout(200);
  const on = await row();
  assert.ok(on.label && /Full screen/.test(on.label), 'the row is there to watch (' + JSON.stringify(on) + ')');
  assert.equal(on.sub, null, 'and it starts with no state line (' + JSON.stringify(on) + ')');

  // The control goes off while the box is open: the row has to say so without being reopened.
  await p.evaluate(() => { const b = document.getElementById('lpFullBtn'); if (b) b.disabled = true; });
  await p.waitForTimeout(400);
  const wentOff = await row();
  assert.equal(wentOff.sub, 'Off right now', 'a control that goes off while the box is open makes its row say so (' + JSON.stringify(wentOff) + ')');

  // And back on again: the line goes.
  await p.evaluate(() => { const b = document.getElementById('lpFullBtn'); if (b) b.disabled = false; });
  await p.waitForTimeout(400);
  const cameBack = await row();
  assert.equal(cameBack.sub, null, 'and a control that comes back clears it (' + JSON.stringify(cameBack) + ')');

  assert.deepEqual(errors, []);
  console.log('PASS a row\'s off state follows the control while the box is open (' + JSON.stringify({ on: on.sub, wentOff: wentOff.sub, cameBack: cameBack.sub }) + ')');
}).catch((e) => { console.error(e); process.exitCode = 1; });

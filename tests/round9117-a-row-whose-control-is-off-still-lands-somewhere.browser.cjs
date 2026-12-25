// Round 9117: a finder row hands focus to its control (round 9103). For a control that is disabled at that moment the
// handoff did nothing at all - a disabled element cannot take focus - so the box closed and focus fell back to the body.
// Measured with a file open: 108 rows point at a control that is off, and every one of them landed the person nowhere.
//
// The row still takes the person to the right place. When the control cannot hold focus, the nearest container with an id
// takes it, so the control and the line that says why it is off are both on screen. A row whose control is on still hands
// focus to that control, which is round 9103's behaviour and must not move.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await boot();
  await p.waitForTimeout(900);
  await p.evaluate(() => document.activeElement && document.activeElement.blur());
  const fixture = require('./round590-opening.test.cjs');
  await p.locator('#lpFile').setInputFiles({ name: 'Owned steps.wav', mimeType: 'audio/wav', buffer: fixture() });
  await p.waitForFunction(() => window.lpVideo && lpVideo.readyState >= 2, null, { timeout: 30000 });
  await p.waitForTimeout(500);
  await p.evaluate(() => {
    document.querySelectorAll('section.sec-collapsed').forEach((x) => x.classList.remove('sec-collapsed'));
    document.querySelectorAll('details').forEach((d) => { d.open = true; });
    if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
  });
  await p.waitForTimeout(700);

  const pick = async (words) => {
    await p.keyboard.press('Control+k');
    await p.waitForFunction(() => { const i = document.getElementById('vpPalIn'); return i && i.offsetParent !== null; }, null, { timeout: 10000 });
    await p.evaluate((w) => { const i = document.getElementById('vpPalIn'); i.value = w; i.dispatchEvent(new Event('input', { bubbles: true })); }, words);
    await p.waitForTimeout(250);
    const row = await p.evaluate(() => {
      const d = document.querySelector('.vp-pal-item');
      return d ? { label: (d.getAttribute('aria-label') || d.textContent).trim(), key: d.getAttribute('data-key') } : null;
    });
    await p.keyboard.press('Enter');
    await p.waitForTimeout(600);
    const landed = await p.evaluate((key) => {
      const a = document.activeElement;
      let target = null;
      try { target = key && key.indexOf('feat:') === 0 ? document.querySelector(key.slice(5)) : null; } catch (e) {}
      const box = a ? a.getBoundingClientRect() : null;
      return {
        focused: a ? (a.id || a.tagName) : null,
        onBody: !a || a === document.body,
        holdsTarget: !!(a && target && (a === target || a.contains(target))),
        visible: !!(box && box.width && box.height),
        targetDisabled: !!(target && (target.disabled === true || target.getAttribute('aria-disabled') === 'true')),
      };
    }, row && row.key);
    return { row, landed };
  };

  // A row whose control is off: focus lands on the container that holds it, not on the body.
  const off = await pick('Redo excerpt range edit');
  assert.ok(off.row && off.landed.targetDisabled, 'the row picked really does point at a control that is off (' + JSON.stringify(off) + ')');
  assert.ok(!off.landed.onBody, 'and focus is not left on the body (' + JSON.stringify(off.landed) + ')');
  assert.ok(off.landed.holdsTarget, 'focus lands on the container that holds that control (' + JSON.stringify(off.landed) + ')');
  assert.ok(off.landed.visible, 'and that container is on screen (' + JSON.stringify(off.landed) + ')');

  // A row whose control is on still hands focus to the control itself - round 9103's behaviour.
  const on = await pick('Full screen button');
  assert.ok(on.row && !on.landed.targetDisabled, 'the second row points at a control that is on (' + JSON.stringify(on) + ')');
  assert.ok(!on.landed.onBody && on.landed.holdsTarget, 'focus still lands on the control itself when it can take it (' + JSON.stringify(on.landed) + ')');

  assert.deepEqual(errors, []);
  console.log('PASS a row whose control is off still lands the person somewhere (' + JSON.stringify({ off: off.landed.focused, on: on.landed.focused }) + ')');
}).catch((e) => { console.error(e); process.exitCode = 1; });

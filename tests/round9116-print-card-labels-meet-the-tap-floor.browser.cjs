// Round 9116: the print card ("My video lists") builds one checkbox label per list, and each label carries an
// inline display:block and no height rule of its own - 34px tall around a 24x24 checkbox, the same shape as the mix
// sources row round 9115 fixed. The inline style is what kept a stylesheet rule off them.
//
// The label is the target for a checkbox, so the property is: each label is at least 44 tall, its middle lands on
// the label, and pressing that middle actually ticks the box inside it.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, c, errors }) => {
  const cdp = await c.newCDPSession(p);
  await cdp.send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });

  const pass = async (w, h, label) => {
    await p.setViewportSize({ width: w, height: h });
    await p.reload();
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
    await p.waitForTimeout(1000);
    await p.evaluate(() => { document.querySelectorAll('details').forEach((d) => { d.open = true; }); });
    await p.waitForTimeout(800);
    const m = await p.evaluate(() => {
      const box = document.getElementById('prtChecks');
      if (!box) return { missing: true };
      box.scrollIntoView({ block: 'center', behavior: 'instant' });
      const labels = [].slice.call(box.querySelectorAll('label'));
      return {
        vw: innerWidth, vh: innerHeight, docW: Math.round(document.scrollingElement.scrollWidth),
        labels: labels.map((l) => {
          const b = l.getBoundingClientRect();
          const inp = l.querySelector('input');
          const hit = document.elementFromPoint(Math.round(b.left + b.width / 2), Math.round(b.top + b.height / 2));
          return {
            text: (l.textContent || '').trim().slice(0, 18), w: Math.round(b.width), h: Math.round(b.height),
            t: Math.round(b.top), display: getComputedStyle(l).display, minH: getComputedStyle(l).minHeight,
            own: hit ? (hit === l || l.contains(hit)) : false,
            inView: b.top >= -0.5 && b.bottom <= innerHeight + 0.5,
            type: inp ? inp.type : null, checked: inp ? inp.checked : null,
            x: Math.round(b.left + b.width / 2), y: Math.round(b.top + b.height / 2)
          };
        })
      };
    });
    assert.ok(!m.missing, label + ': the print card and its list labels are there');
    assert.ok(m.labels.length >= 3, label + ': the card lists its groups (' + m.labels.length + ')');
    assert.ok(m.docW <= m.vw + 1, label + ': nothing overflows the page sideways (' + m.docW + ' of ' + m.vw + ')');
    for (const l of m.labels) {
      assert.equal(l.type, 'checkbox', label + ': "' + l.text + '" is a checkbox row (' + l.type + ')');
      assert.ok(l.h >= 44, label + ': the "' + l.text + '" label is at least 44 tall (' + l.w + 'x' + l.h + ')');
      assert.ok(l.own, label + ': the middle of the "' + l.text + '" label lands on the label');
      assert.ok(l.inView, label + ': the "' + l.text + '" label is on screen (' + l.t + ')');
    }
    // pressing the middle of the first label ticks the box inside it, which is what the height is for
    const first = m.labels[0];
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: first.x, y: first.y }] });
    await p.waitForTimeout(70);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await p.waitForTimeout(500);
    const after = await p.evaluate(() => {
      const l = document.querySelector('#prtChecks label');
      const i = l ? l.querySelector('input') : null;
      return i ? i.checked : null;
    });
    assert.equal(after, !first.checked, label + ': pressing the middle of "' + first.text + '" ticks its box (' + first.checked + ' -> ' + after + ')');
    return m;
  };

  const a = await pass(390, 844, '390x844');
  const b = await pass(320, 568, '320x568');
  console.log('round 9116: 390x844 labels ' + JSON.stringify(a.labels.map((l) => l.w + 'x' + l.h)) + ' display ' + a.labels[0].display + ', page ' + a.docW + ' of ' + a.vw);
  console.log('  320x568 labels ' + JSON.stringify(b.labels.map((l) => l.w + 'x' + l.h)) + ', page ' + b.docW + ' of ' + b.vw);
  assert.deepEqual(errors, [], 'no page errors: ' + errors.join(' | '));
});

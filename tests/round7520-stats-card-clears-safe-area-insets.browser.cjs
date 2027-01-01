const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, c, boot }) => {
  const INSET = { top: 47, bottom: 34, left: 21, right: 21 };
  await p.setViewportSize({ width: 390, height: 844 });
  await boot();
  const read = () => p.evaluate(() => {
    const w = document.querySelector('.wrap');
    const ws = getComputedStyle(w), bs = getComputedStyle(document.body);
    return { wrapTop: ws.paddingTop, wrapBottom: ws.paddingBottom, wrapLeft: ws.paddingLeft, bodyLeft: bs.paddingLeft, bodyRight: bs.paddingRight };
  });

  // Round 7520: the stats card is the widest thing on the page, and every number in it sits inside
  // .wrap. The notch and the home indicator reach it only through that padding, so this pins the
  // padding to the insets the device reports rather than to the numbers it happens to have today.
  const base = await read();
  console.log('no insets: ' + JSON.stringify(base));
  assert.equal(base.wrapTop, '16px', 'with no insets the card keeps its own 16px top padding, got ' + JSON.stringify(base));
  assert.equal(base.wrapBottom, '40px', 'and its 40px bottom padding, got ' + JSON.stringify(base));
  assert.equal(base.bodyLeft, '0px', 'and the page has no side inset to clear, got ' + JSON.stringify(base));

  const cdp = await c.newCDPSession(p);
  await cdp.send('Emulation.setSafeAreaInsetsOverride', { insets: INSET });
  await p.reload({ waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__vpMainOk325);
  await p.evaluate(() => { const b = document.getElementById('statsBtn'); if (b) b.click(); document.querySelectorAll('details').forEach((d) => { d.open = true; }); });
  await p.waitForTimeout(300);

  const insets = await read();
  console.log('with insets ' + JSON.stringify(INSET) + ': ' + JSON.stringify(insets));
  assert.equal(insets.wrapTop, '47px', 'a 47px top inset pushes the card down to 47px, got ' + JSON.stringify(insets));
  assert.equal(insets.wrapBottom, '74px', 'a 34px bottom inset adds to the 40px the card already keeps, got ' + JSON.stringify(insets));
  assert.equal(insets.bodyLeft, '21px', 'a 21px left inset moves the page in, got ' + JSON.stringify(insets));
  assert.equal(insets.bodyRight, '21px', 'and the same on the right, got ' + JSON.stringify(insets));

  const boxes = await p.evaluate(() => {
    const out = { vw: window.innerWidth, head: document.querySelector('.site-head').getBoundingClientRect().top };
    ['statsTotal', 'statsDays', 'statsInsight'].forEach((id) => { const e = document.getElementById(id); if (e && !e.hidden) { const r = e.getBoundingClientRect(); out[id] = { left: r.left, right: r.right }; } });
    return out;
  });
  console.log('card boxes: ' + JSON.stringify(boxes) + ' floor ' + (INSET.left + 14));
  assert.ok(boxes.head >= INSET.top, 'the card starts below the notch, header top ' + boxes.head);
  assert.ok(boxes.statsTotal, 'the totals line is on screen for this check, got ' + JSON.stringify(boxes));
  const floor = INSET.left + 14;
  Object.keys(boxes).filter((k) => boxes[k] && typeof boxes[k] === 'object').forEach((k) => {
    assert.ok(boxes[k].left >= floor, k + ' clears the left inset, got left ' + boxes[k].left + ' against ' + floor);
    assert.ok(boxes[k].right <= boxes.vw - floor, k + ' clears the right inset, got right ' + boxes[k].right + ' against ' + (boxes.vw - floor));
  });
});

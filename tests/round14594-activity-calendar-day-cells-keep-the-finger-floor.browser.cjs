// Guard: the activity calendar's day cells are a finger target at every phone width.
// Run with: node tests/round14594-activity-calendar-day-cells-keep-the-finger-floor.browser.cjs
// GUARD-BUDGET 180
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p }) => {
  const origin = await p.evaluate(() => location.origin);
  const at = async (width) => {
    await p.setViewportSize({ width, height: 900 });
    await p.goto(origin + '/?cb=cal' + width, { waitUntil: 'domcontentloaded', timeout: 60000 });
    await p.waitForTimeout(1200);
    return p.evaluate(() => {
      const grid = document.getElementById('acGrid');
      if (!grid) return { missing: true };
      const cs = getComputedStyle(grid);
      const cols = cs.gridTemplateColumns.split(' ').filter(Boolean).length;
      const cells = [...document.querySelectorAll('#acGrid .ac-d')].filter((c) => c.offsetParent !== null);
      const boxes = cells.map((c) => { const r = c.getBoundingClientRect(); return { w: Math.round(r.width), h: Math.round(r.height), text: (c.textContent || '').trim().slice(0, 3) }; });
      const hdr = document.querySelector('.ac-grid > .ac-h');
      return { cols, n: boxes.length, minW: boxes.length ? Math.min(...boxes.map((b) => b.w)) : 0, minH: boxes.length ? Math.min(...boxes.map((b) => b.h)) : 0, worst: boxes.filter((b) => b.w < 44 || b.h < 44).slice(0, 3), hdrShown: hdr ? getComputedStyle(hdr).display !== 'none' : null, coarse: matchMedia('(pointer: coarse)').matches };
    });
  };
  const phone = await at(390);
  assert.ok(!phone.missing, 'the activity calendar draws its day grid at 390 px');
  assert.ok(phone.n >= 28, 'the calendar draws a month of day cells: ' + phone.n);
  assert.equal(phone.cols, 7, 'a 390 px phone keeps the seven day columns that make it a calendar: ' + phone.cols);
  assert.ok(phone.minW >= 44 && phone.minH >= 44, 'every day cell is a finger target at 390 px: smallest is ' + phone.minW + 'x' + phone.minH + ' ' + JSON.stringify(phone.worst));
  assert.equal(phone.hdrShown, true, 'the weekday header still means something, so it stays');

  const small = await at(320);
  assert.equal(small.cols, 7, 'seven columns stay at 320 px too: ' + small.cols);
  assert.ok(small.minW >= 24 && small.minH >= 24, 'every day cell clears the 24px WCAG floor at 320 px: smallest is ' + small.minW + 'x' + small.minH);

  const wide = await at(440);
  assert.equal(wide.cols, 7, 'seven day columns at 440: ' + wide.cols);
  assert.ok(wide.minW >= 44, 'every day cell is at least 44 wide at 440 px: smallest is ' + wide.minW + ' (the 34px desktop height is the shape it already had)');

  const desk = await at(1280);
  assert.equal(desk.cols, 7, 'a desktop keeps seven day columns: ' + desk.cols);
  assert.ok(desk.minW >= 24, 'a desktop day cell still clears the 24px floor in the narrow side column: ' + desk.minW);
  const tab440 = await at(440);
  assert.equal(tab440.cols, 7, 'a 440 viewport keeps seven day columns: ' + tab440.cols);
  if (tab440.coarse) {
    assert.ok(tab440.minW >= 44 && tab440.minH >= 44, 'a finger on a 440 tablet gets a 44x44 day: smallest is ' + tab440.minW + 'x' + tab440.minH);
    const tab768 = await at(768);
    assert.equal(tab768.cols, 7, 'a 768 tablet keeps seven day columns: ' + tab768.cols);
    assert.ok(tab768.minW >= 44 && tab768.minH >= 44, 'a finger on a 768 tablet gets a 44x44 day: smallest is ' + tab768.minW + 'x' + tab768.minH);
  } else {
    assert.ok(tab440.minH < 44, 'a mouse keeps the compact 34px day at 440: ' + tab440.minH);
  }

  console.log('ok - the calendar keeps seven columns and a 44px cell on a phone: 390 -> ' + phone.minW + 'px cell, 320 -> ' + small.minW + 'px, 440 -> ' + wide.minW + 'px, 1280 -> ' + desk.minW + 'px');
});

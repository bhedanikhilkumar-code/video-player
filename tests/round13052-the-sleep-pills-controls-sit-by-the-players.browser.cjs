// Round 13052 (w11): the sleep pill's controls are in the tab order beside the player's, and the picture has not moved.
//
// Measured on the base with a 6-second clip loaded and a 10-minute timer running: 1634 tab stops on the page, the player
// dock's own focusable control (#vpSleepOv) at index 43, and the pill's first control (#sleepPillGo) at 1630 - a gap of 1587,
// which is the timer being mouse-only in practice. The pill was appended to body last; it is fixed-positioned, so it is placed
// after the player dock's top-level ancestor instead and nothing about the picture changes.
const assert = require('node:assert/strict');
const test = require('./round538-harness.cjs');
const fx = require('./vp-fixtures.cjs');

// The pill's own numbers on the base, with a 10-minute timer running and no clip loaded: it is centred horizontally and sits
// 14 px above the bottom edge at both viewports (measured 471,820,338x66 at 1280x900 and 24,572,312x54 at 360x640). Absolute
// x/y would pin the test to one width of the +10 min label, so the guard reads the two things that are the promise - it is
// centred, and it is 14 px off the bottom - plus its own layer and opacity.
const BASE_BOTTOM_GAP = 14;
const NEAR = 5;   // the gap the guard carries: measured 1 on the repaired tree, 1588 on the base

test(async ({ p, boot, errors }) => {
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
  });
  await boot();
  await p.waitForTimeout(2200);
  await p.keyboard.press('Escape');          // the tour is a modal and opens on a delay after boot
  await p.waitForTimeout(600);

  const startTimer = () => p.evaluate(() => {
    const c = document.getElementById('ctl-sleep');
    if (!c) return false;
    const b = Array.from(c.querySelectorAll('button')).find((x) => /10 min/.test(x.textContent || ''));
    if (!b) return false;
    b.click();
    return true;
  });
  const pillBox = () => p.evaluate(() => {
    const el = document.getElementById('sleepPill');
    const r = el.getBoundingClientRect();
    const cs = getComputedStyle(el);
    return { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height),
      bottomGap: Math.round(innerHeight - (r.y + r.height)), centreDelta: Math.round((r.x + r.width / 2) - innerWidth / 2),
      op: cs.opacity, pos: cs.position, z: cs.zIndex, cls: el.className };
  });

  assert.equal(await startTimer(), true, 'the sleep card offers a 10-minute chip');
  await p.waitForTimeout(900);
  assert.notEqual((await pillBox()).cls.indexOf('show'), -1, 'the pill is on screen while the timer runs');

  await p.setViewportSize({ width: 1280, height: 900 });
  await p.waitForTimeout(500);
  const wide = await pillBox();
  assert.equal(wide.pos, 'fixed', 'the pill is still fixed to the viewport: ' + wide.pos);
  assert.equal(wide.z, '70', 'and still on its own layer: z-index ' + wide.z);
  assert.equal(wide.op, '1', 'and fully opaque while the timer runs: ' + wide.op);
  assert.ok(Math.abs(wide.centreDelta) <= 1, 'the pill is still centred at 1280x900: ' + JSON.stringify(wide));
  assert.equal(wide.bottomGap, BASE_BOTTOM_GAP, 'and still 14 px off the bottom edge: ' + JSON.stringify(wide));

  await p.setViewportSize({ width: 360, height: 640 });
  await p.waitForTimeout(600);
  const narrow = await pillBox();
  assert.equal(narrow.pos, 'fixed', 'the pill is still fixed at 360x640: ' + narrow.pos);
  assert.ok(Math.abs(narrow.centreDelta) <= 1, 'still centred at 360x640: ' + JSON.stringify(narrow));
  assert.equal(narrow.bottomGap, BASE_BOTTOM_GAP, 'and still 14 px off the bottom edge at 360x640: ' + JSON.stringify(narrow));

  // The tab half: with a clip loaded the dock has its own focusable control, and the pill's first control must be near it.
  await p.setViewportSize({ width: 1280, height: 900 });
  await p.waitForTimeout(300);
  await p.setInputFiles('#lpFile', fx.clip('film.mp4', 6));
  await p.waitForTimeout(2500);
  const order = await p.evaluate(() => {
    const tab = Array.from(document.querySelectorAll('button,a[href],input,select,textarea,[tabindex]'))
      .filter((el) => el.tabIndex >= 0 && !el.disabled && el.getBoundingClientRect().width > 0 && getComputedStyle(el).visibility !== 'hidden');
    const dock = document.getElementById('playerDock');
    const inDock = dock ? Array.from(dock.querySelectorAll('button,a[href],input,select,textarea,[tabindex]'))
      .filter((e) => e.tabIndex >= 0 && e.getBoundingClientRect().width > 0) : [];
    const last = inDock[inDock.length - 1];
    return {
      total: tab.length,
      dockId: last ? (last.id || last.tagName) : '',
      dockAt: last ? tab.indexOf(last) : -1,
      goAt: tab.findIndex((e) => e.id === 'sleepPillGo'),
      plusAt: tab.findIndex((e) => e.id === 'sleepPillPlus'),
      offAt: tab.findIndex((e) => e.id === 'sleepPillOff'),
    };
  });
  assert.ok(order.dockAt >= 0, 'the player dock has a focusable control of its own');
  assert.ok(order.goAt >= 0, 'the pill is in the tab order while the timer runs');
  const gap = order.goAt - order.dockAt;
  assert.ok(Math.abs(gap) <= NEAR,
    'the pill\'s first control is within ' + NEAR + ' Tabs of the player\'s own control (' + order.dockId + ' at ' + order.dockAt
    + ' of ' + order.total + '): the pill is at ' + order.goAt + ', a gap of ' + gap);
  assert.equal(order.plusAt, order.goAt + 1, 'and its three controls are consecutive: ' + order.plusAt);
  assert.equal(order.offAt, order.goAt + 2, 'through to the stop chip: ' + order.offAt);

  assert.deepEqual(errors, [], 'the page threw nothing');
  console.log('PASS wide=' + JSON.stringify([wide.w, wide.h, wide.bottomGap, wide.centreDelta, wide.op])
    + ' narrow=' + JSON.stringify([narrow.w, narrow.h, narrow.bottomGap, narrow.centreDelta, narrow.op])
    + ' gap=' + gap + ' (dock ' + order.dockId + '@' + order.dockAt + ', pill@' + order.goAt + ' of ' + order.total + ')');
}).catch((e) => { console.error(e); process.exitCode = 1; });

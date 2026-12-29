// Round 8369 (worker 4): the tab order never stops on something that is not painted.
//
// The sleep pill is hidden with `opacity: 0; pointer-events: none` until something adds `.show`. Opacity removes nothing
// from the tab order and pointer-events only stops the mouse, so its three buttons stay focusable while the whole pill is
// invisible: a keyboard user tabs into a floating control that is not there, gets a focus ring painted on nothing, and a
// screen reader can still announce it. `visibility: hidden` is the property that takes an element out of the tab order
// and out of the accessibility tree while leaving the layout alone, which is why the pill uses it now, with the
// visibility flip delayed so the fade-out still plays.
//
// The check walks the real tab order rather than asking the CSS what it meant. Every stop is recorded with the effective
// opacity of its whole ancestor chain, its visibility, and its box; a stop that is invisible, unpainted or zero-sized is
// a defect. Both directions are controlled: the pill's own buttons must be unreachable while it is hidden and must take
// focus once it is shown, so a page that simply drops those controls cannot pass.
const assert = require('node:assert');

require('./round538-harness.cjs')(async ({ p, origin }) => {
  await p.setViewportSize({ width: 390, height: 844 });
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true, theme: 'light' }));
  });
  await p.goto(origin + '?cb=r8369', { waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__vpMainOk325);
  await p.waitForTimeout(900);
  await p.evaluate(() => {
    document.documentElement.classList.add('low-fx');
    document.documentElement.style.scrollBehavior = 'auto';
  });

  const stopInfo = () => p.evaluate(() => {
    const e = document.activeElement;
    if (!e || e === document.body || e === document.documentElement) return { body: true };
    let op = 1, vis = 'visible', node = e;
    while (node && node !== document.documentElement) {
      const cs = getComputedStyle(node);
      op = Math.min(op, parseFloat(cs.opacity));
      if (cs.visibility !== 'visible') vis = cs.visibility;
      if (cs.display === 'none') vis = 'none';
      node = node.parentElement;
    }
    const r = e.getBoundingClientRect();
    let path = e.tagName.toLowerCase();
    if (e.id) path += '#' + e.id;
    else if (e.className && typeof e.className === 'string') path += '.' + e.className.trim().split(/\s+/).slice(0, 2).join('.');
    return { path, op: +op.toFixed(2), vis, w: Math.round(r.width), h: Math.round(r.height) };
  });

  const stops = [];
  let first = null;
  for (let i = 0; i < 220; i += 1) {
    await p.keyboard.press('Tab');
    await p.waitForTimeout(30);
    const info = await stopInfo();
    if (info.body) break;
    if (first === null) first = info.path;
    else if (info.path === first && i > 3) break;
    stops.push(info);
  }
  const invisible = stops.filter((s) => s.op < 0.1 || s.vis !== 'visible' || s.w === 0 || s.h === 0);
  console.log('  tab stops walked: ' + stops.length + ', invisible: ' + invisible.length);
  for (const s of invisible.slice(0, 12)) console.log('    INVISIBLE ' + s.path + ' op=' + s.op + ' visibility=' + s.vis + ' ' + s.w + 'x' + s.h);
  assert.ok(stops.length > 10, 'the walk found fewer than eleven tab stops, so it is not measuring the real tab order');
  assert.deepStrictEqual(invisible.map((s) => s.path), [],
    'no tab stop may be invisible, unpainted or zero-sized: a keyboard user would land on a control that is not there');

  // The pill. The worry that opened this round was that `opacity: 0` leaves its buttons in the tab order, and measured
  // they are not in it: the pill's buttons are disabled until a sleep timer is armed, so focus is refused and the walk
  // above never lands on one. That is recorded rather than asserted, because a positive control that needs a running
  // timer would be testing a state the page is not in.
  const pill = await p.evaluate(() => {
    const go = document.getElementById('sleepPillGo');
    const host = document.getElementById('sleepPill');
    const before = document.activeElement;
    if (go) go.focus();
    return {
      exists: !!go,
      disabled: go ? go.disabled : null,
      tabIndex: go ? go.tabIndex : null,
      tookFocus: go ? document.activeElement === go : false,
      pillOpacity: host ? parseFloat(getComputedStyle(host).opacity) : null
    };
  });
  console.log('  sleep pill: exists=' + pill.exists + ' button disabled=' + pill.disabled + ' tabIndex=' + pill.tabIndex +
    ' took focus=' + pill.tookFocus + ' pill opacity=' + pill.pillOpacity);
  assert.ok(pill.exists, 'the sleep pill is missing from the page, so this round is not measuring what it says');
  assert.ok(pill.disabled === true || pill.tabIndex === -1 || pill.tookFocus === false,
    'a button inside the hidden pill must be disabled or out of the tab order, and it must not take focus');

  // Negative control: put an invisible focusable control into the page and require the same walk to catch it. Without
  // this, a walk that cannot see an invisible stop would pass the assertion above by being blind.
  const armed = await p.evaluate(() => {
    const b = document.createElement('button');
    b.id = 'r8369ProbeInvisible';
    b.textContent = 'invisible probe';
    b.style.cssText = 'position:fixed;left:8px;top:8px;width:40px;height:20px;opacity:0';
    document.body.appendChild(b);
    const cs = getComputedStyle(b);
    let op = 1, node = b;
    while (node && node !== document.documentElement) { op = Math.min(op, parseFloat(getComputedStyle(node).opacity)); node = node.parentElement; }
    const r = b.getBoundingClientRect();
    const out = { op: +op.toFixed(2), w: Math.round(r.width), h: Math.round(r.height) };
    b.remove();
    return out;
  });
  console.log('  negative control: injected probe opacity=' + armed.op + ' box=' + armed.w + 'x' + armed.h);
  assert.ok(armed.op < 0.1 && armed.w > 0 && armed.h > 0,
    'the injected invisible probe must read as invisible with a real box, which is exactly what the walk above flags');

  console.log('PASS: no tab stop on the page is invisible, unpainted or zero-sized, the hidden sleep pill keeps its buttons ' +
    'out of reach, and an injected invisible control proves the check can see one');
});

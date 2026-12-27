// Guard: the queue's Next badge sits on the row that will actually play next.
// Run with: node tests/round14620-queue-next-badge-follows-the-pointer.browser.cjs
// GUARD-BUDGET 150
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p }) => {
  const origin = await p.evaluate(() => location.origin);
  await p.setViewportSize({ width: 390, height: 844 });
  const IDS = ['aaaaaaaaaa1', 'bbbbbbbbbb2', 'cccccccccc3', 'dddddddddd4', 'eeeeeeeeee5'];
  const seed = { favs: [], queue: IDS.map((id, i) => ({ id, title: 'Row ' + (i + 1) })), hist: [], later: [], playlists: [] };
  await p.goto(origin + '/?cb=qn', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await p.evaluate((s) => { localStorage.setItem('vp-library.v1', JSON.stringify(s)); }, seed);
  await p.goto(origin + '/?cb=qn2', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await p.waitForTimeout(1600);
  const state = () => p.evaluate(() => {
    const rows = [...document.querySelectorAll('#queueList li.lib-item')];
    return { order: rows.map((r) => r.dataset.vid), badge: rows.findIndex((r) => r.querySelector('.q-next-pill')), current: rows.findIndex((r) => r.classList.contains('is-current')), peek: typeof window.__vpQNextStart292 === 'function' ? window.__vpQNextStart292() : null };
  });
  const geo = () => p.evaluate(() => {
    const rows = [...document.querySelectorAll('#queueList li.lib-item')];
    const i = rows.findIndex((r) => r.querySelector('.q-next-pill'));
    if (i < 0) return null;
    const pr = rows[i].querySelector('.q-next-pill').getBoundingClientRect();
    const rr = rows[i].getBoundingClientRect();
    const nr = rows[i + 1] ? rows[i + 1].getBoundingClientRect() : null;
    const ov = (a, b) => !!a && !!b && a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
    return { row: i, own: ov(pr, rr), next: ov(pr, nr), pill: { t: Math.round(pr.top), b: Math.round(pr.bottom) }, rowBox: { t: Math.round(rr.top), b: Math.round(rr.bottom) } };
  });
  const press = async (id) => { await p.evaluate((id) => { document.getElementById('linkInput').value = 'https://www.youtube.com/watch?v=' + id; document.getElementById('queueNextBtn').click(); }, id); await p.waitForTimeout(900); };

  const before = await state();
  assert.ok(before.badge >= 0, 'the queue marks a next row before anything is pressed: ' + JSON.stringify(before));

  await press('ffffffffff6');
  const one = await state();
  assert.equal(one.badge, one.peek, 'after one Play next the badge sits on the row that will play next: badge row ' + one.badge + ', next row ' + one.peek + ' (' + JSON.stringify(one) + ')');
  assert.notEqual(one.badge, one.current, 'the badge is not left on the row that is now current: badge row ' + one.badge + ', current row ' + one.current);
  assert.equal(one.order[one.peek], 'ffffffffff6', 'the row named as next is the one Play next queued: ' + JSON.stringify(one.order));

  const nameOf = () => p.evaluate(() => {
    const rows = [...document.querySelectorAll('#queueList li.lib-item')];
    const i = rows.findIndex((r) => r.querySelector('.q-next-pill'));
    const pill = rows[i].querySelector('.q-next-pill');
    const btn = rows[i].querySelector('.lib-open');
    return { label: btn.getAttribute('aria-label') || '', text: (btn.textContent || '').trim(), aria: pill.getAttribute('aria-hidden') };
  });
  const nm = await nameOf();
  /* The pill lives inside the row s play button, so it is removed from the accessibility tree instead of joining that
     button s name. textContent still contains it (aria-hidden is not a text filter), which is why this pins the
     attribute and the explicit label rather than the text. */
  assert.equal(nm.aria, 'true', 'the decorative pill is hidden from assistive tech: ' + JSON.stringify(nm));
  assert.ok(!/Next/.test(nm.label), 'the row s play button carries no badge text in an explicit label: ' + JSON.stringify(nm));

  const g390 = await geo();
  assert.ok(g390, 'the badge row has a box to measure: ' + JSON.stringify(g390));
  assert.equal(g390.own, true, 'the pill box sits inside its own row box: ' + JSON.stringify(g390));
  assert.equal(g390.next, false, 'the pill box does not reach into the row below it: ' + JSON.stringify(g390));

  await press('gggggggggg7');
  const two = await state();
  assert.equal(two.badge, two.peek, 'after a second Play next the badge still follows the pointer: badge ' + two.badge + ', next ' + two.peek);

  await p.evaluate(() => { const b = document.getElementById('nextBtn'); if (b) b.click(); });
  const atOnce = await state();
  assert.equal(atOnce.badge, atOnce.peek, 'the badge is already right in the step Next ran, not after a timer: badge ' + atOnce.badge + ', next ' + atOnce.peek);
  await p.waitForTimeout(1400);
  const after = await state();
  assert.equal(after.badge, after.peek, 'after Next the badge follows the pointer: badge ' + after.badge + ', next ' + after.peek);
  assert.notEqual(after.badge, after.current, 'after Next the badge is not on the new current row: badge ' + after.badge + ', current ' + after.current);

  await p.setViewportSize({ width: 568, height: 320 });
  await p.waitForTimeout(400);
  const gSmall = await geo();
  assert.ok(gSmall, 'the badge row still has a box on a 568x320 screen: ' + JSON.stringify(gSmall));
  assert.equal(gSmall.own, true, 'at 568x320 the pill box still sits inside its own row box: ' + JSON.stringify(gSmall));
  assert.equal(gSmall.next, false, 'at 568x320 the pill box does not reach into the row below: ' + JSON.stringify(gSmall));
  await p.setViewportSize({ width: 390, height: 844 });
  await p.waitForTimeout(200);

  console.log('ok - the Next badge follows the queue pointer: ' + JSON.stringify({ before: before.badge, one: one.badge, two: two.badge, after: after.badge }));
});

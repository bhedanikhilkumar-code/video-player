// Round 9842 (timers lane): the snooze wake-up at load, measured and pinned for the first time.
// A Watch later row snoozed for a day comes back by itself the first time the app is opened after its time - the
// wake-up check rides every list repaint, with no timer. Nothing in tests/ ever read that, so this drives it: a store
// holding one expired snooze and one still in the future, then two expired ones.
// Measured on the tip: the expired stamp is cleared at load, the row is no longer dimmed and its "Snoozed - back"
// line is gone, the future row is untouched, and the app says "A snoozed video is back in Watch later" 1.1 s after the
// page starts (and "2 snoozed videos are back in Watch later" for two). No defect was found here; the round is the
// first guard for the promise.
// Trap this round paid for: the note is built lazily by toastBuild and replaces #vpToast's node, so a MutationObserver
// attached to the element at boot watches a detached copy and reports silence for a sentence that was said. Poll the
// element's text instead.
// Run: NODE_PATH=/tmp/vp-test-tools/node_modules node tests/round9842-the-snooze-wakes-at-load-and-says-so.browser.cjs
const assert = require('node:assert/strict');
const run = require('./round445-harness.cjs');

run(async ({ p, boot }) => {
  await p.setViewportSize({ width: 390, height: 844 });
  const DAY = 864e5;
  const seed = (rows) => p.evaluate((rows) => {
    localStorage.setItem('vp-library.v1', JSON.stringify({
      queue: [], favs: [], hist: [],
      later: rows.map((r) => ({ id: r.id, title: r.title, ts: Date.now() - 7200000, snoozeUntil: Date.now() + r.ahead })),
    }));
  }, rows);
  // The sentence is said about a second after the page starts, and the boot waits for a later readiness flag, so a
  // read taken after boot() can miss it. Every load records what the note said, from the page's own start.
  await p.addInitScript(() => {
    window.__said = [];
    const t0 = Date.now();
    const iv = setInterval(() => {
      const t = document.getElementById('vpToast');
      const txt = t ? (t.textContent || '').replace(/\s+/g, ' ').trim() : '';
      if (txt && window.__said.indexOf(txt) < 0) window.__said.push(txt);
      if (Date.now() - t0 > 6000) clearInterval(iv);
    }, 50);
  });
  const said = async (text) => {
    await p.waitForFunction((t) => (window.__said || []).some((x) => x.indexOf(t) >= 0), text, { timeout: 8000 });
    return p.evaluate(() => window.__said.slice());
  };
  const state = () => p.evaluate(() => ({
    store: JSON.parse(localStorage.getItem('vp-library.v1')).later.map((x) => ({ title: x.title, until: x.snoozeUntil || 0 })),
    rows: Array.prototype.map.call(document.querySelectorAll('.lib-item'), (r) => ({
      snoozed: r.classList.contains('snoozed'),
      line: (r.querySelector('.later-snooze') || {}).textContent || '',
    })),
  }));

  await seed([{ id: 'dQw4w9WgXcQ', title: 'Expired one', ahead: -3600000 }, { id: 'aqz-KE-bpKQ', title: 'Future one', ahead: 3600000 }]);
  await boot();
  const firstSaid = await said('A snoozed video is back in Watch later');
  assert.ok(firstSaid.some((x) => /A snoozed video is back in Watch later/.test(x)), 'the app says the video came back (' + JSON.stringify(firstSaid) + ')');
  const one = await state();
  assert.equal(one.store[0].until, 0, 'the expired snooze is cleared at load (' + JSON.stringify(one.store) + ')');
  assert.ok(one.store[1].until > Date.now(), 'the snooze still in the future is left alone (' + JSON.stringify(one.store) + ')');
  const expiredRow = one.rows.find((r) => !r.snoozed && !r.line);
  assert.ok(expiredRow, 'the woken row is not dimmed and carries no snooze line (' + JSON.stringify(one.rows) + ')');
  assert.ok(one.rows.some((r) => r.snoozed && /Snoozed - back/.test(r.line)), 'the row still snoozed keeps its line (' + JSON.stringify(one.rows) + ')');

  await seed([
    { id: 'dQw4w9WgXcQ', title: 'Expired one', ahead: -3600000 },
    { id: 'aqz-KE-bpKQ', title: 'Expired two', ahead: -7200000 },
    { id: 'jNQXAC9IVRw', title: 'Future one', ahead: 3 * DAY },
  ]);
  await boot();
  const twoSaid = await said('2 snoozed videos are back in Watch later');
  assert.ok(twoSaid.some((x) => /2 snoozed videos are back in Watch later/.test(x)), 'and says how many when there are two (' + JSON.stringify(twoSaid) + ')');
  const two = await state();
  assert.equal(two.store.filter((x) => x.until === 0).length, 2, 'both expired snoozes are cleared (' + JSON.stringify(two.store) + ')');
  console.log('PASS the snooze wakes at load, the row comes back undimmed, and the app says how many came back');
});

// Guard: a row that is watched says so, the moment it is watched and at the finish point.
// Run with: node tests/round14727-the-row-you-finished-shows-the-watched-mark.browser.cjs
// GUARD-BUDGET 150
const assert = require('node:assert/strict');
const fake = require('./fake-player-iframe.cjs');
require('./round538-harness.cjs')(async ({ p }) => {
  const origin = await p.evaluate(() => location.origin);
  await p.setViewportSize({ width: 390, height: 844 });
  await fake.install(p);
  const HALF = 'hhhhhhhhhh1', NEAR = 'nnnnnnnnnn2', DONE = 'dddddddddd3';
  const lib = { favs: [], queue: [{ id: HALF, title: 'Half' }, { id: NEAR, title: 'Near' }, { id: DONE, title: 'Done' }],
    hist: [
      { id: HALF, title: 'Half', ts: Date.now() - 3000, t: 30, dur: 60, done: false },
      { id: NEAR, title: 'Near', ts: Date.now() - 2000, t: 57, dur: 60, done: false },
      { id: DONE, title: 'Done', ts: Date.now() - 1000, t: 0, dur: 60, done: true }
    ], later: [], playlists: [] };
  await p.goto(origin + '/?cb=wm1', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await p.evaluate((s) => { localStorage.setItem('vp-library.v1', JSON.stringify(s)); localStorage.removeItem('vp-prefs.v1'); }, lib);
  await p.goto(origin + '/?cb=wm2', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await p.waitForTimeout(1600);
  await p.evaluate(() => { const d = document.getElementById('queueList'); const c = d ? d.closest('details') : null; if (c) c.open = true; });
  await p.waitForTimeout(300);
  const mark = (id) => p.evaluate((vid) => {
    const li = document.querySelector('#queueList li.lib-item[data-vid="' + vid + '"]');
    if (!li) return { row: false };
    const b = li.querySelector('.watched-badge');
    return { row: true, badge: b ? b.textContent.replace(/\s+/g, ' ').trim() : '', cur: li.classList.contains('is-current') };
  }, id);

  // a video watched to half is not marked
  const half = await mark(HALF);
  assert.equal(half.badge, '', 'a row watched to half carries no Watched mark: ' + JSON.stringify(half));

  // a row at the finish point says watched even before the player writes the flag
  const near = await mark(NEAR);
  assert.ok(/Watched/.test(near.badge), 'a row at the finish point is marked watched: ' + JSON.stringify(near));

  // a row already flagged done is marked
  const done = await mark(DONE);
  assert.ok(/Watched/.test(done.badge), 'a row flagged done is marked watched: ' + JSON.stringify(done));

  console.log('ok - the watched mark follows the finish rule: ' + JSON.stringify({ half: half.badge, near: near.badge, done: done.badge }));
});

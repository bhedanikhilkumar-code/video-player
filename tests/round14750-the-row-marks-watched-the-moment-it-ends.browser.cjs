// Guard: a video that just ended marks its row watched at once, and the mark is written once.
// Run with: node tests/round14750-the-row-marks-watched-the-moment-it-ends.browser.cjs
// GUARD-BUDGET 150
const assert = require('node:assert/strict');
const fake = require('./fake-player-iframe.cjs');
require('./round538-harness.cjs')(async ({ p }) => {
  const origin = await p.evaluate(() => location.origin);
  await p.setViewportSize({ width: 390, height: 844 });
  await fake.install(p);
  const A = 'eeeeeeeeee1';
  const lib = { favs: [], queue: [{ id: A, title: 'Ends' }], hist: [], later: [], playlists: [] };
  const state = () => p.evaluate((id) => {
    let l = {}; try { l = JSON.parse(localStorage.getItem('vp-library.v1') || '{}'); } catch (e) {}
    const rows = (l.hist || []).filter((x) => x.id === id);
    const h = rows[0] || null;
    const q = document.querySelector('#queueList li.lib-item[data-vid="' + id + '"]');
    const d = document.getElementById('histList');
    if (d && d.closest('details')) d.closest('details').open = true;
    const hr = document.querySelector('#histList li.lib-item[data-vid="' + id + '"]');
    const badge = (el) => { if (!el) return null; const b = el.querySelector('.watched-badge'); return b ? b.textContent.replace(/\s+/g, ' ').trim() : ''; };
    return { rows: rows.length, done: h ? h.done === true : false, t: h ? h.t : null, dur: h ? h.dur : null,
             queueBadge: badge(q), histBadge: badge(hr),
             resume: localStorage.getItem('vp-resume.v1') };
  }, A);

  await p.goto(origin + '/?cb=eb1', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await p.evaluate((s) => { localStorage.setItem('vp-library.v1', JSON.stringify(s)); localStorage.setItem('vp-stats.v1', JSON.stringify({ total: 1 })); localStorage.removeItem('vp-resume.v1'); }, lib);
  await p.goto(origin + '/?cb=eb2', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await p.waitForTimeout(1500);
  await p.evaluate((id) => { const b = document.querySelector('#queueList li.lib-item[data-vid="' + id + '"] .lib-open'); if (b) b.click(); }, A);
  await p.waitForTimeout(1500);
  await fake.setTime(p, 30);
  await p.waitForTimeout(5000);

  // before the end: nothing is marked, the row is still a half-watched row
  const before = await state();
  assert.equal(before.done, false, 'a half-watched row is not done: ' + JSON.stringify(before));
  assert.equal(before.queueBadge, '', 'a half-watched row carries no Watched mark: ' + JSON.stringify(before));

  const f = await fake.playerFrame(p);
  await f.evaluate(() => window.__fakeFinish());

  // one second after the end the row already says watched - this is the assertion the old code fails
  await p.waitForTimeout(1000);
  const at1 = await state();
  assert.equal(at1.done, true, 'the row is written done one second after the end: ' + JSON.stringify(at1));
  assert.ok(/Watched/.test(at1.queueBadge || ''), 'the queue row says Watched one second after the end: ' + JSON.stringify(at1));
  assert.ok(/Watched/.test(at1.histBadge || ''), 'the history row says Watched one second after the end: ' + JSON.stringify(at1));
  assert.equal(at1.t, 0, 'a finished row parks its position at 0: ' + JSON.stringify(at1));
  assert.equal(at1.rows, 1, 'the end writes one history row, not two: ' + JSON.stringify(at1));

  // six seconds later the next save tick has run: same state, still one row, no second write
  await p.waitForTimeout(5000);
  const at6 = await state();
  assert.deepEqual({ rows: at6.rows, done: at6.done, t: at6.t, dur: at6.dur, queueBadge: at6.queueBadge, histBadge: at6.histBadge },
    { rows: at1.rows, done: at1.done, t: at1.t, dur: at1.dur, queueBadge: at1.queueBadge, histBadge: at1.histBadge },
    'the save tick after the end changes nothing: ' + JSON.stringify({ at1, at6 }));

  console.log('ok - the row marks watched at the end and stays that way: ' + JSON.stringify({ at1: at1.queueBadge, at6: at6.queueBadge, rows: at6.rows, t: at6.t }));
});

// Guard: two tabs on one video keep the further position, and a genuinely newer position still writes.
// Run with: node tests/round14758-a-second-tab-does-not-move-the-resume-spot-backwards.browser.cjs
// GUARD-BUDGET 180
const assert = require('node:assert/strict');
const fake = require('./fake-player-iframe.cjs');
require('./round538-harness.cjs')(async ({ p }) => {
  const origin = await p.evaluate(() => location.origin);
  const ctx = p.context();
  const A = 'tttttttttt1';
  const lib = { favs: [], queue: [{ id: A, title: 'Two tabs' }], hist: [], later: [], playlists: [] };
  const rec = (pg) => pg.evaluate(() => { try { return JSON.parse(localStorage.getItem('vp-resume.v1') || 'null'); } catch (e) { return null; } });
  const open = async (pg, cb) => {
    await pg.setViewportSize({ width: 1280, height: 900 });
    await fake.install(pg);
    await pg.goto(origin + '/?cb=' + cb, { waitUntil: 'domcontentloaded', timeout: 60000 });
    await pg.waitForTimeout(1400);
    await pg.evaluate((id) => { const b = document.querySelector('#queueList li.lib-item[data-vid="' + id + '"] .lib-open'); if (b) b.click(); }, A);
    await pg.waitForTimeout(1400);
  };

  await p.goto(origin + '/?cb=tt1', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await p.evaluate((s) => { localStorage.setItem('vp-library.v1', JSON.stringify(s)); localStorage.setItem('vp-stats.v1', JSON.stringify({ total: 1 })); localStorage.removeItem('vp-resume.v1'); }, lib);
  await open(p, 'tt2');

  // tab A: plays to 30 s and saves it
  await fake.setTime(p, 30);
  await p.waitForTimeout(5600);
  const a = await rec(p);
  assert.ok(a && a.t >= 30, 'tab A saved its 30 s position: ' + JSON.stringify(a));

  // tab B: the same video, but it only ever got to 10 s, and it saves after A did
  const p2 = await ctx.newPage();
  await open(p2, 'tt3');
  await fake.setTime(p2, 10);
  await p2.bringToFront();
  await p2.waitForTimeout(5600);
  const afterB = await rec(p2);
  assert.ok(afterB && afterB.t >= 30, 'tab B did not move the resume spot back to its 10 s: ' + JSON.stringify(afterB));

  // tab A moves on to 45 s: a genuinely newer position still writes
  await p.bringToFront();
  await fake.setTime(p, 45);
  await p.waitForTimeout(5600);
  const further = await rec(p);
  assert.ok(further && further.t >= 45, 'a further position from the tab that watched on still writes: ' + JSON.stringify(further));

  // and the same tab can still rewind itself: the rule only keeps another tab from moving it back
  await fake.setTime(p, 20);
  await p.waitForTimeout(5600);
  const rewound = await rec(p);
  assert.ok(rewound && rewound.t >= 15 && rewound.t <= 25, 'the same tab still moves its own spot back: ' + JSON.stringify(rewound));

  // a record older than half an hour does not block another page for ever: a stale far position loses
  await p.evaluate((id) => {
    localStorage.setItem('vp-resume.v1', JSON.stringify({ id: id, t: 50, tid: 'anotherpage', title: 'Two tabs', ts: Date.now() - 31 * 60000 }));
  }, A);
  await fake.setTime(p, 10);
  await p.waitForTimeout(5600);
  const stale = await rec(p);
  assert.ok(stale && stale.t < 50 && stale.tid !== 'anotherpage', 'a record older than half an hour does not block a newer page: ' + JSON.stringify(stale));

  await p2.close();
  console.log('ok - two tabs keep the further spot: ' + JSON.stringify({ a: a.t, afterB: afterB.t, further: further.t, rewound: rewound.t, staleRecord: stale.t }));
});

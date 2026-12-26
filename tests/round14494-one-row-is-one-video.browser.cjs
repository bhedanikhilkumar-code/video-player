// Guard: a list with one video asks about one video. The clear questions for the queue, favourites and Watch later
// said "1 videos will be removed"; history already said "1 entry". Both arms: one row says 1 video, two rows say
// 2 videos, and a pinned single row names the pinned video.
// Run with: node tests/round14494-one-row-is-one-video.browser.cjs
// GUARD-BUDGET 200
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p }) => {
  const origin = await p.evaluate(() => location.origin);
  const boot = async (tag, lib) => {
    await p.goto(origin + '/?cb=' + tag, { waitUntil: 'domcontentloaded', timeout: 60000 });
    await p.waitForTimeout(1100);
    await p.evaluate((l) => { localStorage.setItem('vp-library.v1', JSON.stringify(l)); }, lib);
    await p.goto(origin + '/?cb=' + tag + 'b', { waitUntil: 'domcontentloaded', timeout: 60000 });
    await p.waitForTimeout(1700);
  };
  const ask = async (btnIds) => {
    const pressed = await p.evaluate((ids) => {
      for (const id of ids) { const b = document.getElementById(id); if (b) { b.click(); return id; } }
      return null;
    }, btnIds);
    await p.waitForTimeout(800);
    const text = await p.evaluate(() => (document.body.innerText || '').replace(/\s+/g, ' '));
    return { pressed, text };
  };
  const one = (id, title) => [{ id, title, t: 0 }];
  const out = {};

  // 1. one video in the queue
  await boot('p1', { favs: [], queue: one('dQw4w9WgXcQ', 'One'), hist: [], later: [] });
  out.q1 = await ask(['clearQueueBtn']);
  assert.ok(out.q1.pressed, 'the queue clear control is there');
  assert.match(out.q1.text, /Clear the queue\? 1 video will be removed\./, 'one queue row asks about one video: ' + (out.q1.text.match(/Clear the queue\?[^.]*\./) || [''])[0]);
  assert.ok(!/1 videos/.test(out.q1.text), 'and never "1 videos": ' + (out.q1.text.match(/Clear the queue\?[^.]*\./) || [''])[0]);

  // 2. two videos in the queue: the plural is untouched
  await boot('p2', { favs: [], queue: [{ id: 'dQw4w9WgXcQ', title: 'One', t: 0 }, { id: 'aaaaaaaaaaa', title: 'Two', t: 0 }], hist: [], later: [] });
  out.q2 = await ask(['clearQueueBtn']);
  assert.match(out.q2.text, /Clear the queue\? 2 videos will be removed\./, 'two queue rows still say two videos: ' + (out.q2.text.match(/Clear the queue\?[^.]*\./) || [''])[0]);

  // 3. one pinned video: the sentence names it
  await boot('p3', { favs: [], queue: [{ id: 'dQw4w9WgXcQ', title: 'One', t: 0, pin: true }], hist: [], later: [] });
  out.qp = await ask(['clearQueueBtn']);
  assert.match(out.qp.text, /Clear the queue\? 1 video will be removed, including 1 pinned video\./, 'one pinned row is named: ' + (out.qp.text.match(/Clear the queue\?[^.]*\./) || [''])[0]);

  // 4. one favourite
  await boot('p4', { favs: one('dQw4w9WgXcQ', 'One'), queue: [], hist: [], later: [] });
  out.f1 = await ask(['favClearBtn']);
  assert.ok(out.f1.pressed, 'the favourites clear control is there');
  assert.match(out.f1.text, /Clear the favourites\? 1 video will be removed\./, 'one favourite asks about one video: ' + (out.f1.text.match(/Clear the favourites\?[^.]*\./) || [''])[0]);

  // 5. one video in Watch later
  await boot('p5', { favs: [], queue: [], hist: [], later: one('dQw4w9WgXcQ', 'One') });
  out.l1 = await ask(['laterClearBtn']);
  assert.ok(out.l1.pressed, 'the Watch later clear control is there');
  assert.match(out.l1.text, /Clear Watch later\? 1 video will be removed\./, 'one Watch later row asks about one video: ' + (out.l1.text.match(/Clear Watch later\?[^.]*\./) || [''])[0]);

  // 6. empty favourites: it answers instead of asking
  await boot('p6', { favs: [], queue: [], hist: [], later: [] });
  out.f0 = await ask(['favClearBtn']);
  assert.ok(!/Clear the favourites\?/.test(out.f0.text), 'an empty list asks nothing: ' + out.f0.text.slice(0, 120));
  assert.match(out.f0.text, /No favourites yet/, 'and says why: ' + out.f0.text.slice(0, 120));

  console.log('ok - a list with one video asks about one video, and a list with two still asks about two');
});

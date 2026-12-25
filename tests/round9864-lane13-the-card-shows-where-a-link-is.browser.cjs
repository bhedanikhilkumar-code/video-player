// Run with: node tests/round9864-lane13-the-card-shows-where-a-link-is.browser.cjs
//
// Round 9864 (lane 13): the lock screen shows where a link video is, and dragging its scrubber seeks.
//
// A local file sets the card's position state on every time update and registers the three seek actions, so the OS
// draws a scrubber that tracks the file. A link registered neither: measured before this round, with the stub player
// mounted and setPositionState recorded, the card got no position at all and no seekto, seekbackward or seekforward
// handler - the same asymmetry one layer up from round 9863's play and pause.
//
// The stub player answers seekTo by moving its clock and reporting the new time, and the app paints its own time label
// from that report, so a seek through the card is measured on the app's own transport, not on YouTube.
const assert = require('node:assert/strict');
const stub = require('./yt-stub9886.cjs');

require('./round538-harness.cjs')(async ({ p, c, boot, errors }) => {
  await p.addInitScript(() => {
    window.__msH = {};
    window.__msPos = [];
    const ms = navigator.mediaSession;
    const sah = ms.setActionHandler.bind(ms);
    ms.setActionHandler = (a, h) => { window.__msH[a] = h || null; try { return sah(a, h); } catch (e) {} };
    if (ms.setPositionState) {
      const sps = ms.setPositionState.bind(ms);
      ms.setPositionState = (s) => { window.__msPos.push(s ? { d: s.duration, pos: s.position } : null); try { return sps(s); } catch (e) {} };
    }
  });
  await boot();
  const timeLabel = () => p.evaluate(() => (document.getElementById('timeLabel') || {}).textContent || '');
  const has = (n) => p.evaluate((x) => typeof window.__msH[x] === 'function', n);
  const call = (n, arg) => p.evaluate(([x, a]) => { const h = window.__msH[x]; if (typeof h !== 'function') throw new Error('no ' + x); h(a); }, [n, arg]);

  await stub.mount(p, c, 'dQw4w9WgXcQ');
  await p.waitForTimeout(5000);

  const pos = await p.evaluate(() => window.__msPos);
  assert.ok(pos.length >= 2, 'the card is told where the video is (calls: ' + pos.length + ')');
  assert.equal(pos[pos.length - 1].d, 600, 'and how long it is');
  assert.ok(pos[pos.length - 1].pos > 0, 'and the position moves as it plays');

  assert.equal(await has('seekto'), true, 'the card can seek a link');
  await call('seekto', { seekTime: 120 });
  await p.waitForTimeout(1500);
  assert.match(await timeLabel(), /2:0[0-9]/, 'dragging the scrubber moved the link (time label: ' + (await timeLabel()) + ')');

  assert.equal(await has('seekforward'), true, 'the card has a forward button');
  await call('seekforward', { seekOffset: 60 });
  await p.waitForTimeout(1500);
  assert.match(await timeLabel(), /3:0[0-9]/, 'the forward button moved the link (time label: ' + (await timeLabel()) + ')');

  // a local file takes the session over and owns the position from then on
  await p.evaluate(() => document.dispatchEvent(new Event('vp-local-playing')));
  await p.waitForTimeout(400);
  assert.equal(await has('seekto'), false, 'a local file takes the seek actions off the link');
  const after = await p.evaluate(() => window.__msPos.length);
  assert.equal(await p.evaluate(() => window.__msPos[window.__msPos.length - 1]), null,
    'and the link stops setting a position on a card that is no longer its own');

  assert.deepEqual(errors, []);
  console.log('PASS the card shows where a link video is and its seek actions move it; a local file takes both over.');
}).catch((e) => { console.error(e); process.exitCode = 1; });

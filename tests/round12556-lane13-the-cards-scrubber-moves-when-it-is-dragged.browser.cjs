// Run with: node tests/round12550-lane13-the-cards-scrubber-moves-when-it-is-dragged.browser.cjs
//
// Round 12550 (lane 13): the lock-screen card's scrubber reports where the video is, and follows a drag on the card.
//
// The card is told where the file is by setPositionState, and it is told again as the file plays. What had never been measured
// is the other direction: the card's own scrubber sends a seek, the app's handler moves the video, and the card has to be told
// the new place - otherwise a person drags on the lock screen and the position snaps back to where it was.
//
// Measured at the tip: the position state advances with the video (0, 1.0, 2.1 of a 12 s clip), calling the app's registered
// seekto handler with seekTime 8 moves the video to 9.6 s, and the position state follows at 8.2 then 9.4. A seek from the
// page's own bar is reported the same way.
const assert = require('node:assert/strict');
process.chdir(require('node:path').join(__dirname, '..'));

const video = require('./round548-video-fixture.cjs');

require('./round538-harness.cjs')(async ({ p, boot }) => {
  await p.addInitScript(() => {
    window.__pos = [];
    window.__handlers = {};
    const s = navigator.mediaSession;
    if (s.setPositionState) {
      const orig = s.setPositionState.bind(s);
      s.setPositionState = (d) => { if (d) window.__pos.push({ pos: Math.round(d.position * 10) / 10, dur: d.duration }); return orig(d); };
    }
    const oh = s.setActionHandler.bind(s);
    s.setActionHandler = (a, h) => { window.__handlers[a] = h; return oh(a, h); };
  });
  await p.setViewportSize({ width: 390, height: 844 });
  await boot();
  await p.locator('#lpFile').setInputFiles(video());
  await p.waitForFunction(() => { const v = document.getElementById('lpVideo'); return v && v.readyState >= 2 && v.duration > 0; }, null, { timeout: 20000 });
  await p.evaluate(() => { const v = document.getElementById('lpVideo'); v.muted = true; return v.play().catch(() => {}); });
  await p.waitForTimeout(2500);

  const playing = await p.evaluate(() => ({ pos: window.__pos.slice(-3), seekto: typeof window.__handlers.seekto }));
  assert.ok(playing.pos.length >= 2, 'the card is told where the file is while it plays: ' + JSON.stringify(playing.pos));
  const first = playing.pos[0], last = playing.pos[playing.pos.length - 1];
  assert.ok(last.pos > first.pos, 'and the place it is told moves forward (' + first.pos + ' -> ' + last.pos + ')');
  assert.ok(last.dur > 0, 'with a length to scrub within (' + last.dur + ')');
  assert.equal(playing.seekto, 'function', 'and the card can send a seek');

  // the card's scrubber, dragged to 8 seconds
  await p.evaluate(() => window.__handlers.seekto({ seekTime: 8 }));
  await p.waitForTimeout(1800);
  const dragged = await p.evaluate(() => ({ t: Math.round(document.getElementById('lpVideo').currentTime * 10) / 10, pos: window.__pos.slice(-3) }));
  assert.ok(dragged.t >= 7.5, 'the video goes where the card was dragged: ' + dragged.t);
  const near = dragged.pos.filter((x) => x.pos >= 7 && x.pos <= 10);
  assert.ok(near.length >= 1, 'and the card is told the new place instead of being left behind: ' + JSON.stringify(dragged.pos));

  // and a seek from the page's own bar is reported the same way
  await p.evaluate(() => { document.getElementById('lpVideo').currentTime = 2; });
  await p.waitForTimeout(1800);
  const paged = await p.evaluate(() => ({ t: Math.round(document.getElementById('lpVideo').currentTime * 10) / 10, pos: window.__pos.slice(-3) }));
  assert.ok(paged.t < 4, 'the page seek lands: ' + paged.t);
  assert.ok(paged.pos.some((x) => x.pos >= 1.5 && x.pos <= 4), 'and the card follows that too: ' + JSON.stringify(paged.pos));

  console.log('PASS the card is told where the file is, and follows a drag on its own scrubber and a seek from the page.');
}).catch((e) => { console.error(e); process.exitCode = 1; });

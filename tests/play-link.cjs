// A shared way to drive a link to playing, and to hold the gesture pad, in a browser guard.
//
// Why this exists: the app's playing state is not something a test can set. It arrives from the embedded player as
// an "onStateChange" message, and everything the app promises while a link plays - the pad's hold-to-rush, the lock
// screen card, the speed memory - is only measurable once that state is real. Two of my own probes reported "nothing
// changes" while measuring nothing: one read document.body for a class the app puts on documentElement, and one
// pressed the pad's left half at coordinates the pad had already moved away from. Both read like a measurement.
// So the driving lives here, once, with the app's own signals as the evidence that it worked.
//
// Usage:
//   const play = require('./play-link.cjs');
//   await play.playLink(p);              // load a link, wait until the app itself says it is playing
//   const held = await play.holdPad(p);  // press the pad's left half and read the app's rush
//   await play.releasePad(p);
//
// What it does NOT do: it never pokes the app's state. The playing state comes from the fake player's own
// onStateChange through the app's load path, and the pad is pressed the way a finger presses it.

const LINK = 'https://www.youtube.com/watch?v=aaaaaaaaaaa';
// The pad is div#gesturePad; its halves are span#gpLeft and span#gpRight, and the middle strip (span.gp-vol) is the
// volume/seek area, which swallows a press of its own.
const PAD_HALF = '#gpLeft';

async function playLink(p, opts) {
  const o = opts || {};
  const fake = o.fake || require('./fake-player-iframe.cjs');
  if (!o.installed) await fake.install(p);
  await p.evaluate((u) => {
    const i = document.querySelector('#linkInput');
    if (!i) throw new Error('playLink: no #linkInput on the page');
    i.value = u;
    i.dispatchEvent(new Event('input', { bubbles: true }));
  }, o.url || LINK);
  await p.locator('#loadBtn').first().click();
  // The app's own signal, not a sleep: the class it toggles from the player's state message.
  await p.waitForFunction(() => document.documentElement.classList.contains('vp-playing'), null, { timeout: o.timeout || 30000 });
  return p.evaluate(() => ({ html: document.documentElement.className }));
}

// A real mouse press is not usable here: the pad re-lays out under the cursor between the move and the press, and a
// page.mouse.down() at the half's own centre delivered no pointerdown to the pad at all (measured - a capture
// listener on #gesturePad saw a pointermove and then nothing). A dispatched pointer event is the pad's own input
// path, with the same event object a finger produces.
async function holdPad(p, opts) {
  const o = opts || {};
  // No scrolling: a dispatched pointer event does not need the pad on screen, and scrolling the pad into view is what
  // makes the app dock its mini player over it - which is how an earlier version of this driver pressed nothing at all
  // on some runs. The pad is on the page; that is all a press needs.
  const there = await p.evaluate((sel) => !!document.querySelector(sel), o.half || PAD_HALF);
  if (!there) throw new Error('holdPad: no ' + (o.half || PAD_HALF) + ' on the page');
  // A press that arrives while the controls are still being shown is dropped by the pad's own readiness check, and a
  // dropped press reads exactly like a hold the app ignored. Wait for the state the press needs, not for a clock.
  await p.waitForFunction(() => {
    const pad = document.getElementById('gesturePad');
    const ctl = document.getElementById('controls');
    if (!pad || !ctl || ctl.hidden || !pad.getClientRects().length) return false;
    const r = pad.getBoundingClientRect();
    return r.width > 0 && r.height > 0;
  }, null, { timeout: 15000 });
  await p.evaluate((sel) => {
    const el = document.querySelector(sel);
    el.dispatchEvent(new PointerEvent('pointerdown', {
      bubbles: true, cancelable: true, composed: true,
      pointerId: 7, pointerType: 'touch', isPrimary: true, buttons: 1,
      clientX: 100, clientY: 500
    }));
  }, o.half || PAD_HALF);
  // The pad starts its hold timer on the press, but that timer runs on the page's own clock: measured at ~1.5 s from
  // the press on a loaded page even though the app's own delay is 350 ms, because the page's main thread is busy right
  // after a load. A fixed wait after the press therefore reads the app mid-timer and reports a hold that borrowed
  // nothing - the same fixed-wait class as the file pick. With waitRush the driver waits for the app's own signal, the
  // stamp it writes when the rush begins, and keeps ms as the floor for how long the press is held. A page that never
  // rushes is not a thrown timeout: the read below returns rush 0 and the caller's assertion says what it saw.
  if (o.waitRush) {
    try {
      await p.waitForFunction(() => (window.__vpHoldRushT || 0) > 0, null, { timeout: o.rushTimeout || 8000 });
    } catch (e) { /* no rush arrived - the caller reads rush 0 and fails on its own words */ }
  }
  await p.waitForTimeout(o.ms || 700);
  return p.evaluate(() => ({
    rush: window.__vpHoldRushT || 0,
    flash: (document.getElementById('gpFlash') || {}).textContent || ''
  }));
}

async function releasePad(p, opts) {
  const o = opts || {};
  await p.evaluate((sel) => {
    const el = document.querySelector(sel);
    el.dispatchEvent(new PointerEvent('pointerup', {
      bubbles: true, cancelable: true, composed: true,
      pointerId: 7, pointerType: 'touch', isPrimary: true, buttons: 0,
      clientX: 100, clientY: 500
    }));
  }, o.half || PAD_HALF);
}


// The app's own currentTime, read from the hook it hands the media session. A seek's arithmetic is only measurable
// against a known time: every number I took before this carried whatever the player's tick happened to be at.
// Call trackPosition BEFORE boot(); the hook is installed on the page's own script, so it has to be wrapped first.
async function trackPosition(p) {
  await p.context().addInitScript(() => {
    window.__vpPosLog = [];
    const iv = setInterval(() => {
      if (typeof window.__vpMsPos273 === 'function' && !window.__vpMsPos273.__wrapped) {
        const o = window.__vpMsPos273;
        const w = function (pos, dur) { window.__vpPosLog.push([pos, dur]); return o.apply(this, arguments); };
        w.__wrapped = 1;
        window.__vpMsPos273 = w;
        clearInterval(iv);
      }
    }, 15);
  });
}

async function position(p) {
  const last = await p.evaluate(() => (window.__vpPosLog || []).slice(-1)[0] || null);
  return last ? { pos: last[0], dur: last[1] } : null;
}

// Put the fake player at a time and let it report it the way a real player does.
async function fakeAt(p, t) {
  const fr = p.frames().find((f) => /youtube/.test(f.url()));
  if (!fr) throw new Error('fakeAt: the fake player frame is not on the page');
  await fr.evaluate((t) => window.__fakeAt(t), t);
  await p.waitForTimeout(40);
  return position(p);
}

// Pin the fake player at a time until release. The app moves its own clock forward between deliveries, so a single
// delivery is not a measurement of the gesture's arithmetic - it is a measurement of how long the test took to get
// there. Call fakeRelease when the gesture is done.
async function fakeHold(p, t) {
  const fr = p.frames().find((f) => /youtube/.test(f.url()));
  if (!fr) throw new Error('fakeHold: the fake player frame is not on the page');
  await fr.evaluate((t) => window.__fakeHold(t), t);
  await p.waitForTimeout(200);
  return position(p);
}

async function fakeRelease(p) {
  const fr = p.frames().find((f) => /youtube/.test(f.url()));
  if (fr) await fr.evaluate(() => window.__fakeRelease());
}

// Put the player at a time and let its own tick carry on from there. Unlike fakeAt this does not deliver anything
// itself: the next tick reports the new time, so the app learns it the way it learns every other position.
async function fakeSetTime(p, t) {
  const fr = p.frames().find((f) => /youtube/.test(f.url()));
  if (!fr) throw new Error('fakeSetTime: the fake player frame is not on the page');
  await fr.evaluate((t) => { window.__fakeState.time = t; }, t);
}

// Run the player's clock faster so a test can reach a time without waiting for it, and put it back afterwards.
async function fakeFast(p, on) {
  const fr = p.frames().find((f) => /youtube/.test(f.url()));
  if (!fr) throw new Error('fakeFast: the fake player frame is not on the page');
  await fr.evaluate((on) => window.__fakeFast(on), !!on);
}

// A double tap on one half of the pad. The coordinates matter as much as the element: the app decides which side was
// tapped from where the press landed, not from which element received it, so a tap aimed at the right half with a
// left-half coordinate is a left tap. The centre of the half is where a finger lands.
async function padTap(p, half) {
  const sel = half || PAD_HALF;
  const at = await p.evaluate((s) => {
    const el = document.querySelector(s);
    if (!el) return null;
    const r = el.getBoundingClientRect();
    return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
  }, sel);
  if (!at) throw new Error('padTap: no ' + sel);
  // Both taps go out inside one page call, with no timer between them. The app's double-tap window is 350 ms of its own
  // clock, and a gap scheduled from out here - a Node round trip, or even a setTimeout on the page - is at the mercy of a
  // busy main thread: a 90 ms in-page timer was measured at 2243 ms right after a load, and the pad read the pair as two
  // single taps and said nothing at all. Same class as the fixed wait after a file pick.
  const tapped = await p.evaluate(([s, at]) => {
    const el = document.querySelector(s);
    if (!el) return false;
    const mk = (t, b) => new PointerEvent(t, { bubbles: true, cancelable: true, composed: true, pointerId: 11, pointerType: 'touch', isPrimary: true, buttons: b, clientX: at.x, clientY: at.y });
    for (let i = 0; i < 2; i++) { el.dispatchEvent(mk('pointerdown', 1)); el.dispatchEvent(mk('pointerup', 0)); }
    return true;
  }, [sel, at]);
  if (!tapped) throw new Error('padTap: no ' + sel);
  await p.waitForTimeout(400);
}

// A swipe on the pad. The app reads the distance from where the press started, so the first move must be in the
// direction of the swipe - a move list that jumps back to the previous gesture's end reads as the opposite swipe.
async function padSwipe(p, dir) {
  const paths = {
    up: [[420, 600], [420, 570], [420, 540], [420, 510], [420, 480], [420, 450]],
    down: [[420, 450], [420, 480], [420, 510], [420, 540], [420, 570], [420, 600]],
    left: [[420, 600], [390, 600], [350, 600], [310, 600], [270, 600]],
    right: [[420, 600], [450, 600], [490, 600], [530, 600], [570, 600]]
  };
  const path = paths[dir];
  if (!path) throw new Error('padSwipe: unknown direction ' + dir);
  const fire = (ev, xy, buttons) => p.evaluate(([ev, xy, buttons]) => {
    const pad = document.getElementById('gesturePad');
    if (!pad) throw new Error('padSwipe: no #gesturePad');
    pad.dispatchEvent(new PointerEvent(ev, { bubbles: true, cancelable: true, composed: true, pointerId: 9, pointerType: 'touch', isPrimary: true, buttons: buttons, clientX: xy[0], clientY: xy[1] }));
  }, [ev, xy, buttons]);
  await fire('pointerdown', path[0], 1);
  for (const xy of path.slice(1)) await fire('pointermove', xy, 1);
  await fire('pointerup', path[path.length - 1], 0);
  await p.waitForTimeout(400);
}

module.exports = { playLink, holdPad, releasePad, trackPosition, position, fakeAt, fakeHold, fakeRelease, fakeFast, fakeSetTime, padTap, padSwipe, LINK, PAD_HALF };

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

module.exports = { playLink, holdPad, releasePad, LINK, PAD_HALF };

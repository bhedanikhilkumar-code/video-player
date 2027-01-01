// Round 10773 (w12, timers lane): the timer's end is said on screen, not only in a closed panel.
//
// Measured with a video playing and the timer restored to end in eight seconds: at the fire the pill hides, playback
// pauses, and the note region stays empty for the whole five seconds after it. The app's own sentence - "Sleep timer
// finished - paused. Press Play to continue." - is written into the sleep card's label, and the card is a panel that is
// closed while a person watches. The person watching a video sees it stop with nothing on screen saying why.
//
// After: the same sentence, with the same condition round 9016 gave it, takes the note line at once. The second half of
// this guard is that condition: with nothing playing at the end the note says "Sleep timer finished." and must not claim
// a pause that never happened.
const assert = require('node:assert/strict');
require('./round445-harness.cjs')(async ({ p, c, boot, pick, files }) => {
  // Round 15499 (w12): the end used to be eight seconds out, written before the boot, so this guard raced its own setup -
  // measured on the tip (8aca3d205): the eight seconds ran out during the boot and the pick, the timer fired with nothing
  // playing, and the guard then played a video no timer was waiting for. It cannot be armed from inside the page either: the
  // app's storage listener adopts an end from another tab and deliberately never fires it (the tab that armed it does that),
  // so the only door is the saved end at boot. The window is the boot, the pick and the play plus the wait, and it is polled
  // for rather than slept through.
  const end = Date.now() + 35000;
  await c.addInitScript((e) => { try { localStorage.setItem('vp-sleep-end.v1', String(e)); } catch (err) {} }, end);
  await boot();
  const read = () => p.evaluate(() => {
    const pill = document.getElementById('sleepPill');
    const t = document.getElementById('vpToast');
    const v = document.getElementById('lpVideo');
    return { pillShow: pill.classList.contains('show'), toast: t ? (t.textContent || '').replace(/\s+/g, ' ').trim() : '', paused: v ? v.paused : null };
  });
  await pick([files[0]]);
  await p.evaluate(() => document.getElementById('lpVideo').play());
  await p.waitForTimeout(300);
  const before = await read();
  assert.equal(before.paused, false, 'the video is playing before the timer ends');
  let at = null;
  for (let i = 0; i < 70; i++) {
    await p.waitForTimeout(600);
    const r = await read();
    if (r.paused) { at = r; break; }
  }
  assert.ok(at, 'the timer ends and the video pauses');
  assert.equal(at.pillShow, false, 'the pill leaves when the timer ends');
  assert.match(at.toast, /Sleep timer finished - paused\. Press Play to continue\./,
    'and the screen says the timer ended and how to carry on (' + at.toast + ')');
  console.log('the paused end: ' + at.toast);
  // and the other half round 9016 fixed: nothing playing at the end must not claim a pause
  const end2 = Date.now() + 14000;
  await c.addInitScript((e) => { try { localStorage.setItem('vp-sleep-end.v1', String(e)); } catch (err) {} }, end2);
  await boot();
  for (let i = 0; i < 40; i++) {
    await p.waitForTimeout(500);
    if (/Sleep timer finished/.test((await read()).toast)) break;
  }
  const quiet = await read();
  assert.match(quiet.toast, /Sleep timer finished\./, 'the end is still said when nothing was playing (' + quiet.toast + ')');
  assert.doesNotMatch(quiet.toast, /paused|Press Play/, 'and it does not claim a pause that never happened (' + quiet.toast + ')');
  console.log('PASS the end is said (' + at.toast + '), and with nothing playing it says so without claiming a pause (' + quiet.toast + ')');
});

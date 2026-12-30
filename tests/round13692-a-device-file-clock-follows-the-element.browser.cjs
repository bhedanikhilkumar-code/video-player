// Round 13680 (w9-notes): a file opened from the device has a clock that follows it, in both directions.
//
// Measured on the base with a real clip loaded through #lpFile (tests/round548-video-fixture.cjs, 12 s, readyState 4):
// the element fires timeupdate and reaches 3.94 s, its duration is a finite 12, and the visible transport still reads
// "0:00 / 0:00" with #seek at 0. Setting the element's currentTime to 5 left the label at 0:00 / 0:00; driving #seek to 7
// left the element at 5 and the label at "0:01 / 0:00". Two clocks that did not know about each other, and the note's time
// chip stamps from the same one, so every note written over a device file says [0:00].
//
// What this guard does NOT cover, and why: the library path. A library video is an iframe and this harness stubs the
// network, so it never plays and its label cannot be compared against a player. The fix reads the element only when the
// element is what is on screen, so the library path keeps taking its position from the player; that is a reading of the
// code, not something this file measures.
const assert = require('node:assert/strict');
const video = require('./round548-video-fixture.cjs');

require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
  });
  await boot();
  await p.locator('#lpFile').setInputFiles(video());
  await p.waitForFunction(() => {
    const v = document.getElementById('lpVideo');
    return v && v.readyState >= 2 && Number.isFinite(v.duration) && v.duration > 0;
  }, null, { timeout: 25000 });

  const secs = (s) => {
    const m = String(s).match(/(\d+):(\d{2})/);
    return m ? Number(m[1]) * 60 + Number(m[2]) : null;
  };
  const readClock = () => p.evaluate(() => ({
    label: (document.getElementById('timeLabel') || {}).textContent || '',
    seek: Number((document.getElementById('seek') || {}).value),
    t: document.getElementById('lpVideo').currentTime,
    dur: document.getElementById('lpVideo').duration,
    paused: document.getElementById('lpVideo').paused,
  }));

  // 1. The label follows the element while it plays.
  await p.evaluate(async () => { const v = document.getElementById('lpVideo'); v.muted = true; await v.play().catch(() => {}); });
  await p.waitForTimeout(2600);
  const playing = await readClock();
  assert.ok(playing.t > 2.5, 'premise: the clip is playing past 2.5 s: ' + JSON.stringify(playing));
  const shown = secs(playing.label);
  assert.ok(shown !== null && Math.abs(shown - Math.floor(playing.t)) <= 1,
    'the label follows the element: element at ' + playing.t.toFixed(2) + 's, label ' + JSON.stringify(playing.label));

  // 2. The duration half of the same line reads the element's duration.
  const total = (String(playing.label).match(/\/\s*(\d+:\d{2})/) || [])[1] || '';
  assert.ok(Math.abs((secs(total) || 0) - playing.dur) <= 1,
    'the total reads the element duration of ' + playing.dur + 's, not ' + JSON.stringify(total));

  // 3. The scrubber moves the element. Driven the way a person drives it - the slider is focused and End is pressed -
  //    because setting the field's value and dispatching events is not a drag, and this field is rewritten from the
  //    app's own clock by handlers that a synthetic event does not go through in the same order.
  await p.evaluate(() => { document.getElementById('lpVideo').pause(); });
  await p.waitForTimeout(400);
  const range = await p.evaluate(() => ({ max: Number(document.getElementById('seek').max), t: document.getElementById('lpVideo').currentTime }));
  assert.ok(range.max >= 11, 'the scrubber spans the element\'s length, not one second: max ' + range.max);
  await p.evaluate(() => { const s = document.getElementById('seek'); s.focus(); });
  await p.keyboard.press('End');
  await p.waitForTimeout(1200);
  const moved = await readClock();
  assert.ok(Math.abs(moved.t - range.max) <= 1.5, 'End on the scrubber moves the element to the end (' + range.max + 's), it is at ' + moved.t.toFixed(2) + 's');
  await p.evaluate(() => { const s = document.getElementById('seek'); s.focus(); });
  await p.keyboard.press('Home');
  await p.waitForTimeout(1200);
  const home = await readClock();
  assert.ok(home.t <= 1.5, 'Home moves it back to the start, it is at ' + home.t.toFixed(2) + 's');

  // 4. A note stamped at a known position records that position, not zero.
  await p.evaluate(async () => {
    const v = document.getElementById('lpVideo');
    v.currentTime = 5;
    await new Promise((r) => setTimeout(r, 300));
    v.pause();
  });
  await p.waitForTimeout(1200);
  const paused = await readClock();
  assert.ok(Math.abs(paused.t - 5) <= 1, 'premise: paused at 5s, element at ' + paused.t.toFixed(2));
  await p.evaluate(() => {
    const b = document.getElementById('noteBox');
    b.value = 'a note at five';
    b.dispatchEvent(new Event('input', { bubbles: true }));
  });
  await p.waitForTimeout(300);
  await p.evaluate(() => { const b = document.getElementById('noteTimeBtn'); if (b) b.click(); });
  await p.waitForTimeout(1000);
  const box = await p.evaluate(() => (document.getElementById('noteBox') || {}).value || '');
  assert.match(box, /\[0:05\]/, 'the note records the place it was written: ' + JSON.stringify(box));

  assert.deepEqual(errors.filter((e) => !/favicon|net::ERR/i.test(String(e))), [], 'the page logged no errors: ' + JSON.stringify(errors.slice(0, 3)));
  console.log('round13692: a device file\'s clock follows the element, the scrubber moves it, and a note records where it was written');
});

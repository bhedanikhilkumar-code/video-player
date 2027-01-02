/* Round 8115 (w2): en.off was read two ways inside one module. tick() did `tt = t + en.off`, so a
   positive offset pulled the overlay's cues EARLIER, while every other reader of the same number
   treats positive as later - the WebVTT export (c.s + en.off), the .srt save, both download names
   ("plus-5.0s"), the sync row's chip labels ("Subtitles 5 seconds later") and its readout, and the
   native <track> path's apply(). With a three-cue file at +5.0 s the overlay ran 5 s early and the
   track 5 s late for the same file and the same stored number.
   Positive means later: the words decide. Measured on the tree before the fix, overlay only, cues at
   0-4 / 4-8 / 8-12 with the timing at +5.0 s: t=7 showed "Third line" (tt = 12) and t=2 showed
   "Second line" (tt = 7) - the cues running 5 s early. After: t=2 nothing, t=7 "First line", t=11
   "Second line", t=12.5 "Second line" (t=13.0 is the boundary, where cue 3 has already begun).
   Second half, same file: a correction applied while the file is parked did not repaint the overlay,
   because tick() runs only on timeupdate, seeked and loadedmetadata. Parked at 3.0 s showing "First
   line", pressing +5 left the readout at "+5.0 s" and the line unchanged until the next seek. */
const assert = require('node:assert/strict');
const fs = require('node:fs');
require('./round445-harness.cjs')(async ({ p, pick, files, origin }) => {
  const srt = '/tmp/round8115.srt';
  fs.writeFileSync(srt, '1\n00:00:00,000 --> 00:00:04,000\nFirst line\n\n2\n00:00:04,000 --> 00:00:08,000\nSecond line\n\n3\n00:00:08,000 --> 00:00:12,000\nThird line\n');
  await p.goto(origin + '/?v=dQw4w9WgXcQ&cb=8115');
  await p.waitForFunction(() => window.__vpMainOk325 && !document.getElementById('controls').hidden);
  await pick(files.slice(0, 1));
  await p.waitForFunction(() => document.querySelector('#lpVideo').readyState >= 2);
  await p.evaluate(() => { const v = document.querySelector('#lpVideo'); v.muted = true; const pr = v.play(); if (pr && pr.catch) pr.catch(() => {}); });
  await p.waitForTimeout(600);
  await p.setInputFiles('#subFile314', srt);
  await p.waitForTimeout(1000);

  const line = () => p.evaluate(() => { const o = document.getElementById('subOv314'); return o && !o.hidden ? o.textContent : ''; });
  const park = async (t) => {
    await p.evaluate((x) => { const v = document.querySelector('#lpVideo'); v.pause(); v.currentTime = x; }, t);
    await p.waitForTimeout(450);
    return line();
  };
  const waitForLine = async (want) => {
    for (let i = 0; i < 24; i++) { const now = await line(); if (now === want) return want; await p.waitForTimeout(100); }
    return line();
  };

  assert.equal(await waitForLine('First line'), 'First line', 'the file paints its own cue at 0-4 s');
  assert.equal(await park(2.0), 'First line', 'at 2.0 s with no shift the first cue is on screen');

  // +5.0 s: positive is later, so cue 1 now runs 5-9, cue 2 runs 9-13, cue 3 runs 13-17
  await p.click('#lpSubPlus5');
  await p.waitForTimeout(400);
  const readout = await p.evaluate(() => document.getElementById('lpSubSyncVal').textContent.trim());
  assert.equal(readout, '+5.0 s', 'the timing reads +5.0 s: ' + JSON.stringify(readout));

  const at2 = await park(2.0);
  assert.equal(at2, '', 'nothing is on screen at 2.0 s once the cues move 5 s later: ' + JSON.stringify(at2));
  const at7 = await park(7.0);
  assert.equal(at7, 'First line', 'at 7.0 s the first cue is on screen, because positive means later: ' + JSON.stringify(at7));
  const at11 = await park(11.0);
  assert.equal(at11, 'Second line', 'at 11.0 s the second cue is: ' + JSON.stringify(at11));
  const at125 = await park(12.5);
  assert.equal(at125, 'Second line', 'and at 12.5 s still the second (cue 2 now runs 9-13): ' + JSON.stringify(at125));

  // a correction applied while parked repaints the overlay without waiting for a seek
  await p.click('#lpSubSyncReset');
  await p.waitForTimeout(300);
  const parked = await park(3.0);
  assert.equal(parked, 'First line', 'back at zero, 3.0 s shows the first cue');
  await p.click('#lpSubPlus5');
  await p.waitForTimeout(500);
  const afterPress = await line();
  assert.equal(afterPress, '', 'pressing +5 while parked takes the line away at once, without a seek: ' + JSON.stringify(afterPress));

  console.log('Round 8115 overlay offset direction: positive moves the overlay later like every other reader, and a parked frame repaints');
});

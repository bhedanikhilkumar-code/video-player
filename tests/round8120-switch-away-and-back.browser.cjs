/* Round 8120 (w2): switching away from a file and back lost the sync row's number. Sequence, five of
   five with this exact order: open A, load a subtitle through the own picker, press +5.0 s (overlay
   "First line" at 7.0 s, #lpSubSyncVal "+5.0 s"); switch to B and park it; switch back to A. The
   overlay paints "First line" - the correction came back with the file, correct - while #lpSubSyncVal
   reads "0.0 s" and #subMsg314 reads the generic "Subtitles file stays in this tab only - nothing is
   uploaded." instead of naming the file. One paint path decided "no entry" while the overlay was
   painting from an entry.
   Two causes: the sync row's loadstart reset writes 0.0 s after the own store has already painted its
   number, and paint()'s "no entry" branch leaves msg.dataset.for set, so the next paint with an entry
   finds dataset.for === curVid and never rewrites the line.
   The number is the wrong part, not the state: pressing +0.5 s from there moves the cues half a second
   and the readout jumps 0.0 to +5.5. */
const assert = require('node:assert/strict');
const fs = require('node:fs');
require('./round445-harness.cjs')(async ({ p, pick, files, origin }) => {
  const srt = '/tmp/round8120.srt';
  fs.writeFileSync(srt, '1\n00:00:02,000 --> 00:00:04,000\nFirst line\n\n2\n00:00:06,000 --> 00:00:08,000\nSecond line\n');
  await p.goto(origin + '/?v=dQw4w9WgXcQ&cb=8120');
  await p.waitForFunction(() => window.__vpMainOk325 && !document.getElementById('controls').hidden);
  await pick(files);
  await p.waitForFunction(() => document.querySelector('#lpVideo').readyState >= 2);
  await p.evaluate(() => { const v = document.querySelector('#lpVideo'); v.muted = true; const pr = v.play(); if (pr && pr.catch) pr.catch(() => {}); });
  await p.waitForTimeout(700);

  const snap = () => p.evaluate(() => ({
    file: (window.__vpLocalQueue443.fileIdentity509() || {}).name,
    readout: document.getElementById('lpSubSyncVal').textContent.trim(),
    ownMsg: document.getElementById('subMsg314').textContent,
    overlay: (() => { const o = document.getElementById('subOv314'); return o && !o.hidden ? o.textContent : ''; })(),
    syncMsg: document.getElementById('lpSubSyncMsg').textContent,
    chips: [...document.querySelectorAll('#sub314Row button')].filter((b) => !b.hidden).length,
  }));
  const park = async (t) => { await p.evaluate((x) => { const v = document.querySelector('#lpVideo'); v.pause(); v.currentTime = x; }, t); await p.waitForTimeout(600); };

  await p.setInputFiles('#subFile314', srt);
  await p.waitForTimeout(1000);
  await p.click('#lpSubPlus5');
  await p.waitForTimeout(400);
  await park(7.0);
  const a = await snap();
  assert.equal(a.readout, '+5.0 s', 'A carries the shift: ' + JSON.stringify(a));
  assert.equal(a.overlay, 'First line', 'and paints its cue at 7.0 s: ' + JSON.stringify(a.overlay));

  await p.click('#lpNext');
  await p.waitForTimeout(900);
  await park(2.0);
  const b = await snap();
  assert.equal(b.file, 'Middle.mp4', 'B is playing: ' + JSON.stringify(b.file));

  await p.click('#lpPrev');
  await p.waitForTimeout(1000);
  await park(7.0);
  const back = await snap();
  assert.equal(back.file, 'Opening.mp4', 'A is back: ' + JSON.stringify(back.file));
  assert.equal(back.overlay, 'First line', 'the overlay paints A\'s shifted cue again: ' + JSON.stringify(back.overlay));
  assert.equal(back.readout, '+5.0 s', 'and the sync row reads the same shift the overlay is painting: ' + JSON.stringify(back.readout));
  assert.match(back.ownMsg, /round8120\.srt/, 'the own row names the file it restored, not the generic line: ' + JSON.stringify(back.ownMsg));
  assert.equal(back.chips > 3, true, 'and the own row still shows its chips: ' + JSON.stringify(back.chips));
  assert.match(back.syncMsg, /Remembered for this video/, 'the sync row says the shift came back with the file, not just a bare number: ' + JSON.stringify(back.syncMsg));

  // the number must be the one the cues actually use: a half-second nudge moves them half a second
  await p.click('#lpSubPlus05');
  await p.waitForTimeout(400);
  const nudged = await snap();
  assert.equal(nudged.readout, '+5.5 s', 'a half-second nudge reads as half a second more than the shift: ' + JSON.stringify(nudged.readout));

  console.log('Round 8120 switch away and back: the sync row keeps the number the overlay is painting');
});

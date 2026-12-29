// Round 9429: all three subtitle switches name the state, and say it to a screen reader.
//
// The CC chip and the own-subtitle chip named the state ("CC on", "Own subtitles: on") while the local player's chip
// named the action ("Subtitles off" with the captions on) and, since round 5964, carried no aria-pressed. A person
// watching captions who reads "Subtitles off" reads it as a fact about the app, so the local chip names the state now,
// in the same words as its neighbours, and every one of the three reports its state through aria-pressed.
const assert = require('node:assert/strict');
const path = require('node:path');
const { stubYouTube } = require('./youtube-stub-9332.cjs');

require('./round538-harness.cjs')(async ({ p, boot }) => {
  await boot();
  await p.setViewportSize({ width: 390, height: 844 });

  const chip = (id) => p.evaluate((i) => {
    const b = document.getElementById(i);
    return b ? { text: (b.textContent || '').trim(), pressed: b.getAttribute('aria-pressed') } : null;
  }, id);

  // The local player's chip, on a file with its own subtitle file.
  await p.locator('#lpFile').setInputFiles(path.join(__dirname, 'round9377-three-second-silence.mp4'));
  await p.waitForFunction(() => lpVideo.readyState >= 2);
  await p.locator('#lpSubFile').setInputFiles(path.join(__dirname, 'f6-sync.vtt'));
  await p.waitForFunction(() => { const v = document.getElementById('lpVideo'); const t = v && v.querySelector('track'); return !!(t && t.track && t.track.cues && t.track.cues.length); });
  await p.waitForTimeout(600);
  const on = await chip('lpSubOff');
  assert.equal(on.text, 'Subtitles: on', 'the local chip names the on state: ' + JSON.stringify(on));
  assert.equal(on.pressed, 'true', 'and says it to a screen reader');
  await p.locator('#lpSubOff').click();
  await p.waitForTimeout(400);
  const off = await chip('lpSubOff');
  assert.equal(off.text, 'Subtitles: off', 'and the off state: ' + JSON.stringify(off));
  assert.equal(off.pressed, 'false', 'and says that too');

  // The CC chip, on a video: state words and aria-pressed, unchanged by this round and checked so the three agree.
  await boot();
  await p.evaluate(() => {
    document.getElementById('linkInput').value = 'https://www.youtube.com/watch?v=dQw4w9WgXcQ';
    document.getElementById('loadBtn').click();
  });
  await stubYouTube(p);
  const ccOff = await chip('ccBtn');
  assert.equal(ccOff.text, 'CC off', 'the CC chip names its state: ' + JSON.stringify(ccOff));
  assert.equal(ccOff.pressed, 'false', 'and reports it');
  await p.locator('#ccBtn').click();
  await p.waitForTimeout(400);
  const ccOn = await chip('ccBtn');
  assert.equal(ccOn.text, 'CC on', 'and the other state: ' + JSON.stringify(ccOn));
  assert.equal(ccOn.pressed, 'true', 'and reports that');

  // The own-subtitle chip, with an own file loaded over that video.
  await p.locator('#subFile314').setInputFiles(path.join(__dirname, 'f6-sync.vtt'));
  await p.waitForTimeout(900);
  const own = await chip('subOff314');
  assert.equal(own.text, 'Own subtitles: on', 'the own chip names its state: ' + JSON.stringify(own));
  assert.equal(own.pressed, 'true', 'and reports it');
  await p.locator('#subOff314').click();
  await p.waitForTimeout(500);
  const ownOff = await chip('subOff314');
  assert.equal(ownOff.text, 'Own subtitles: off', 'and the other state: ' + JSON.stringify(ownOff));
  assert.equal(ownOff.pressed, 'false', 'and reports that');

  console.log('Round 9429: all three subtitle chips name the state and report it');
  process.exit(0);
});

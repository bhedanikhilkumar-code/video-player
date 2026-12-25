// Run with: node tests/round11805-the-subtitle-row-answers-what-it-changed.browser.cjs
//
// Round 11805 (lane 11, from main). A pin, measured on 2026-12-18 before it was written. Three promises the subtitle row makes,
// each of them a number a person acts on:
//
//   1. F6 / F7 move the subtitles half a second, Shift makes it five, F8 puts the timing back to zero - and the note each key
//      puts up names the same number the row's readout shows. The keys click the chips and then read the readout, so the two
//      can only disagree if one of them drifts.
//   2. A subtitle file belongs to the video it was loaded for: opening another video leaves the row saying the file stays in
//      this tab, and coming back brings the file and its line back.
//   3. Insert steps the local file's subtitle size through the chips, lights the new one and names it.
//
// Measured while writing this: a 400 ms read of the toast queue can catch the PREVIOUS note - the keys above queue their
// toasts - so every read here waits 1.6 s. That is the trap this file exists to keep out of the next lane's hands.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
require('./round538-harness.cjs')(async ({ p, errors }) => {
  const srt = path.join(os.tmpdir(), 'round11805-own.srt');
  fs.writeFileSync(srt, '1\n00:00:01,000 --> 00:00:09,000\nOwn cue line\n');

  const readout = () => p.evaluate(() => (document.getElementById('lpSubSyncVal') || {}).textContent || '');
  const toasts = () => p.evaluate(() => [...document.querySelectorAll('#vpToast')].map((t) => (t.textContent || '').trim()).filter(Boolean));

  // 1. the keys move the timing, and the note names the number the readout shows
  await p.locator('#lpFile').setInputFiles(require('./round799-sqrt-fixture.cjs')());
  await p.waitForFunction(() => window.lpVideo && lpVideo.readyState >= 2, null, { timeout: 30000 });
  await p.locator('#lpSubFile').setInputFiles(srt);
  await p.waitForTimeout(1500);
  await p.evaluate(() => { if (document.activeElement && document.activeElement.blur) document.activeElement.blur(); document.body.tabIndex = -1; document.body.focus(); });

  for (const [key, want] of [['F6', '-0.5 s'], ['Shift+F6', '-5.5 s'], ['F7', '-5.0 s'], ['Shift+F7', '0.0 s'], ['F8', '0.0 s']]) {
    await p.keyboard.press(key);
    await p.waitForTimeout(1600);
    const val = await readout();
    const notes = await toasts();
    assert.equal(val, want, key + ' leaves the row reading ' + want + ': ' + val);
    assert.ok(notes.some((t) => t === 'Subtitles: ' + want || t.indexOf('Subtitles: ' + want) === 0),
      key + ' names the same number in its note: ' + JSON.stringify(notes));
  }

  // 3. Insert steps the size through the chips and names the new one
  const sizes = () => p.evaluate(() => [...document.querySelectorAll('#lpSubSizes .chip')].map((c) => ({ t: c.textContent.trim(), on: c.classList.contains('active') })));
  const before = await sizes();
  assert.ok(before.length >= 3, 'the size chips are there: ' + JSON.stringify(before));
  const wasOn = before.findIndex((c) => c.on);
  await p.keyboard.press('Insert');
  await p.waitForTimeout(1600);
  const after = await sizes();
  const nowOn = after.findIndex((c) => c.on);
  assert.equal(nowOn, (wasOn + 1) % after.length, 'Insert steps to the next size chip: ' + JSON.stringify(after));
  assert.ok((await toasts()).some((t) => t === after[nowOn].t), 'and names the size it chose: ' + JSON.stringify(await toasts()));

  // 2. the own subtitle file belongs to its video
  const fake = require('./fake-player-iframe.cjs');
  await fake.install(p);
  await p.fill('#linkInput', 'https://www.youtube.com/watch?v=dQw4w9WgXcQ');
  await p.click('#loadBtn');
  await p.waitForTimeout(1800);
  await p.locator('#subFile314').setInputFiles(srt);
  await p.waitForTimeout(1800);
  const own = () => p.evaluate(() => ({
    msg: (document.getElementById('subMsg314') || {}).textContent || '',
    ov: (function () { const o = document.getElementById('subOv314'); return o && !o.hidden ? o.textContent.trim() : ''; })()
  }));
  // Put the playhead inside the cue before reading the line: the bar only paints while the clock is in a cue, and the
  // fake player's clock does not run on its own.
  const intoCue = async () => {
    await p.locator('#jumpInput').fill('0:05');
    await p.keyboard.press('Enter');
    await p.waitForTimeout(1200);
  };
  await intoCue();
  const first = await own();
  assert.ok(/Own cue line/.test(first.ov), 'the own line is on screen for its video: ' + JSON.stringify(first));

  await p.fill('#linkInput', 'https://www.youtube.com/watch?v=aaaaaaaaaaa');
  await p.click('#loadBtn');
  await p.waitForTimeout(2500);
  const other = await own();
  assert.ok(/stays in this tab only/.test(other.msg), 'another video says the file stays in this tab: ' + JSON.stringify(other));
  assert.equal(other.ov, '', 'and the other video shows no line of it: ' + JSON.stringify(other));

  await p.fill('#linkInput', 'https://www.youtube.com/watch?v=dQw4w9WgXcQ');
  await p.click('#loadBtn');
  await p.waitForTimeout(2500);
  await intoCue();
  const back = await own();
  assert.ok(/Own cue line/.test(back.ov), 'coming back brings the line back: ' + JSON.stringify(back));

  assert.deepEqual(errors, []);
  console.log('round11805: the subtitle row answers what it changed - the keys, the per-video file, and the size step');
}).catch((e) => { console.error('FAIL ' + String(e.message || e).split('\n')[0]); process.exit(1); });

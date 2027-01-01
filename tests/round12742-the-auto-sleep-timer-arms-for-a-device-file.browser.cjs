// Round 12742 (worker 8, recovered): the auto sleep timer promised to arm itself while a video plays, and a device file
// is a video. Recovered from the abandoned branch timers-9843-auto-arm, where this guard and its fix sat unlanded: on the
// tip the gate read the YouTube player's own flags (playing, curId), so a night of downloaded files never armed the timer
// the setting promises to arm, although the sleep timer it arms pauses a device file (round 300).
// What is measured: with a device file playing, one arm tick arms the timer with the last length used and says so; with a
// YouTube video playing it still arms, so the fix does not trade one player for the other; and with nothing playing it arms
// nothing. The tick is a named function so its 30-second clock can be driven - the hour it waits for comes round once a night.
// video. Measured on the tip with the setting on and the chosen hour set to the current hour: a device file playing
// for a minute armed nothing - no timer in the store, the card read "Off", no note - because the gate read the
// YouTube player's own flags (playing, curId). The sleep timer itself pauses a device file (round 300), so the thing
// the setting arms works on files; only the arming did not.
// What is measured: with a device file playing, one arm tick arms the timer with the last length used and says so;
// with a YouTube video playing (the harness's fake player) it still arms, so the fix does not trade one player for
// the other; and with nothing playing it arms nothing.
// The tick is a named function now, the way rounds 8820 and 9840 named theirs, because its clock is a bare 30-second
// interval and the hour it waits for comes round once a night.
// Run: NODE_PATH=/tmp/vp-test-tools/node_modules node tests/round9843-the-auto-sleep-timer-arms-for-a-device-file.browser.cjs
const assert = require('node:assert/strict');
const run = require('./round445-harness.cjs');
const fake = require('./fake-player-iframe.cjs');

run(async ({ p, boot, pick, files }) => {
  await p.setViewportSize({ width: 390, height: 844 });
  const state = () => p.evaluate(() => {
    const t = document.getElementById('vpToast');
    return {
      store: localStorage.getItem('vp-sleep-end.v1') || null,
      label: document.getElementById('sleepLabel').textContent,
      toast: (t ? t.textContent : '').replace(/\s+/g, ' ').trim(),
      armLast: (JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}').sleepArm318 || {}).last || '',
    };
  });
  const armNow = () => p.evaluate(() => {
    const pr = JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}');
    // the app's hour list is [20,21,22,23,0,1,2,3,4], so the current hour is only a valid choice at night; the clock is
    // fixed to 23:30 below and the chosen hour is 23, which is what a person at night would have picked.
    pr.sleepArm318 = { on: true, at: 23, last: '' };
    localStorage.setItem('vp-prefs.v1', JSON.stringify(pr));
    localStorage.setItem('vp-sleep-last.v1', '15');
  });
  const tick = () => p.evaluate(() => window.__vpSleepArmTick318());

  // the app's hour list is [20,21,22,23,0,1,2,3,4], so the chosen hour has to be one of those and the clock has to be inside
  // it: fixed to 23:30 before anything boots, so todayStr(), the hour check and the armed end all read the same clock.
  await p.clock.setFixedTime(new Date(2026, 11, 19, 23, 30, 0));
  await fake.install(p);
  await boot();
  await armNow();
  await p.reload({ waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__vpMainOk325 && window.__vpLocalQueue443, null, { timeout: 60000 });
  assert.equal(await p.evaluate(() => typeof window.__vpSleepArmTick318), 'function', 'the arm tick is reachable');

  // nothing playing: nothing is armed
  await tick();
  const idle = await state();
  assert.equal(idle.store, null, 'with nothing playing no timer is armed (' + JSON.stringify(idle) + ')');

  // a device file playing
  await pick([files[0]]);
  await p.evaluate(() => { const v = document.querySelector('#lpVideo'); v.currentTime = 2; v.play(); });
  await p.waitForTimeout(800);
  await tick();
  await p.waitForTimeout(300);
  const local = await state();
  assert.ok(local.store, 'a device file playing arms the timer (' + JSON.stringify(local) + ')');
  assert.equal(local.armLast.length, 10, 'the night is marked as armed (' + JSON.stringify(local) + ')');
  // Date.now() here is Node's real clock, not the page's fixed one, so the armed end is measured against the fixed epoch
  const FIXED = new Date(2026, 11, 19, 23, 30, 0).getTime();
  const armedFor = local.store ? Math.round((Number(local.store) - FIXED) / 60000) : 0;
  assert.ok(armedFor >= 14 && armedFor <= 15, 'it uses the last length used, 15 minutes (' + armedFor + ' min)');
  // the note queue may be holding the sleep timer's own sentence first, so the arm's line is polled for, not sampled
  await p.waitForFunction(() => /Auto sleep timer set for tonight: 15 min/.test(document.getElementById('vpToast').textContent), null, { timeout: 6000 });
  const armedNote = await state();
  assert.ok(/Auto sleep timer set for tonight: 15 min/.test(armedNote.toast), 'and says so (' + armedNote.toast + ')');

  // the YouTube side still arms, with a fresh night
  await p.evaluate(() => { const pr = JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}'); pr.sleepArm318.last = ''; localStorage.setItem('vp-prefs.v1', JSON.stringify(pr)); localStorage.removeItem('vp-sleep-end.v1'); });
  await p.reload({ waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__vpMainOk325 && window.__vpLocalQueue443, null, { timeout: 60000 });
  await p.fill('#linkInput', 'https://www.youtube.com/watch?v=dQw4w9WgXcQ');
  await p.click('#loadBtn');
  await p.waitForFunction(() => !document.getElementById('controls').hidden, null, { timeout: 30000 });
  await p.waitForTimeout(2000);
  await tick();
  await p.waitForTimeout(300);
  const youtube = await state();
  assert.ok(youtube.store, 'a YouTube video playing still arms the timer (' + JSON.stringify(youtube) + ')');
  console.log('PASS the auto sleep timer arms for a device file as it does for a YouTube video, and arms nothing when nothing plays');
});

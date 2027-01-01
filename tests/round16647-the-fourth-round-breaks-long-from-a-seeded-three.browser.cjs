// GUARD-BUDGET: 220 s - measured on this box at about 7 s of wall time per simulated minute: one 15-minute work period,
// the nine-minute long break and two reads. It seeds the three rounds it does not need.
//
// Round 16647 (w12, timers lane): the Focus card's checkbox promises "Long break every 4 rounds (3x longer)", and
// round10718 measures that promise by running three whole rounds first. One simulated minute of that card costs about 7 s
// of wall time here, so 10718 needs nine to ten minutes and cannot finish inside any window this fleet gives a guard -
// the promise has had no colour at all.
//
// The card keeps its rounds in localStorage vp-focus.v1 as { day, rounds, pick, auto, long312 }, and it reads them on load.
// This guard seeds rounds: 3 with the long break on and the 15/3 plan picked, so the round it starts is the fourth one, and
// it measures exactly what the promise says: the fourth round's break says "Long break", starts at 09:00, the toast names
// it, the video is paused under it, and when it ends the card is back on Focus.
const assert = require('node:assert/strict');
const run = require('./round445-harness.cjs');

run(async ({ p, boot, pick, files }) => {
  await pick([files[0]]);
  const day = await p.evaluate(() => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); });
  await p.evaluate((day) => {
    localStorage.setItem('vp-focus.v1', JSON.stringify({ day, rounds: 3, pick: 2, auto: false, long312: true }));
  }, day);
  await p.reload({ waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__vpMainOk325 && window.__vpLocalQueue443, null, { timeout: 60000 });
  await pick([files[0]]);
  await p.evaluate(() => { const v = document.querySelector('#lpVideo'); v.currentTime = 2; v.play(); });
  await p.waitForTimeout(800);

  const card = () => p.evaluate(() => ({
    phase: (document.getElementById('focusPhase') || {}).textContent || '',
    time: (document.getElementById('focusTime') || {}).textContent || '',
    paused: (document.querySelector('#lpVideo') || {}).paused,
    toast: ((document.getElementById('vpToast') || {}).textContent || '').replace(/\s+/g, ' ').trim(),
    rounds: (document.getElementById('focusLabel') || {}).textContent || ''
  }));
  const secs = (t) => { const m = /^(\d+):(\d\d)$/.exec(String(t || '')); return m ? Number(m[1]) * 60 + Number(m[2]) : -1; };

  await p.clock.install();
  const started = await p.evaluate(() => {
    const long = document.getElementById('focusLong312');
    if (!long || !long.checked) return 'the long break is not on after the seed';
    const chip = [].find.call(document.getElementById('focusChips').children, (b) => /^15 \/ 3/.test(b.textContent));
    if (!chip) return 'the 15 / 3 plan chip is missing';
    document.getElementById('focusStart').click();
    return 'started';
  });
  assert.equal(started, 'started', 'the card starts on the seeded state: ' + started);
  await p.clock.runFor(1500);
  const first = await card();
  assert.match(first.phase, /Focus/, 'the round it starts is a focus round (' + JSON.stringify(first) + ')');
  assert.match(first.rounds, /3/, 'and the card already counts the three rounds the seed holds (' + first.rounds + ')');

  await p.clock.runFor(15 * 60 * 1000 + 1200);
  const longBreak = await card();
  assert.match(longBreak.phase, /Long break/, 'the fourth round ends in the long break (' + JSON.stringify(longBreak) + ')');
  assert.ok(secs(longBreak.time) >= 520 && secs(longBreak.time) <= 540,
    'and it is three times the three minutes, not three minutes (' + longBreak.time + ')');
  assert.match(longBreak.toast, /Four rounds done - settle in for a long break\. The video is paused\./, 'and the toast names it (' + longBreak.toast + ')');
  assert.equal(longBreak.paused, true, 'and the video is paused under it (' + JSON.stringify(longBreak) + ')');

  await p.clock.runFor(9 * 60 * 1000 + 1500);
  const back = await card();
  assert.match(back.phase, /Focus/, 'and the long break ends back on a focus round (' + JSON.stringify(back) + ')');
  assert.match(back.rounds, /4/, 'with four rounds counted (' + back.rounds + ')');

  console.log('PASS the fourth round breaks long from a seeded three rounds, and the break runs three times the picked one');
});

// Round 8824: an interruption that paused playback owns it until it closes.
//
// Measured before the fix: with the eye break up on file one, pressing Next loaded file two and started it behind
// the card - paused false, current time climbing, the countdown running 19, 18 over a playing video. The two
// answers that mean "stay paused" were then silently defeated, because the new file had never been started by the
// card and nothing stopped it. The daily limit card behaved the same way.
//
// The rule: the queue still loads the file the person chose, and it stays paused while a card holds playback; the
// card's own answer decides it. "Keep it paused" and "Pause here" leave it at the start, the carry-on answers and
// the break's own resume start it. The assertion for the defeated case is exact - paused at 0, not merely "not
// playing", because a file that was never started and one that was started and stopped look the same to a boolean.
const assert = require('node:assert/strict');
const KEY = 'vp-stats.v1';
const seed = (p, limit) => p.evaluate(({ KEY, limit }) => {
  const pr = JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}');
  pr.eyeRest = 20; pr.dailyLimit = limit; localStorage.setItem('vp-prefs.v1', JSON.stringify(pr));
  const st = JSON.parse(localStorage.getItem(KEY) || '{}');
  st.total = typeof st.total === 'number' ? st.total : 1900; st.plays = typeof st.plays === 'number' ? st.plays : 0;
  st.videos = st.videos || {}; st.days = st.days || {};
  const d = new Date(), k = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  st.days[k] = limit ? 1900 : 0; localStorage.setItem(KEY, JSON.stringify(st));
}, { KEY, limit });
const st = (p) => p.evaluate(() => {
  const v = document.querySelector('#lpVideo'), e = document.getElementById('eyeOverlay268'), c = document.getElementById('vpLimit');
  return { eye: e ? !e.hidden : null, eyeSecs: e && !e.hidden ? (e.querySelector('.eyeSec268') || {}).textContent : null,
    lim: !!c, paused: v.paused, t: +v.currentTime.toFixed(2),
    hold: window.__vpPlayHold ? Object.assign({}, window.__vpPlayHold) : null };
});
const openBreak = (p) => p.evaluate(() => {
  const v = document.querySelector('#lpVideo'); if (v.paused) { try { v.play(); } catch (e) {} }
  for (let i = 0; i < 1300; i++) { window.__vpEyeTick268(); const o = document.getElementById('eyeOverlay268'); if (o && !o.hidden) return true; }
  return false;
});
const chip = (p, sel, inner) => p.evaluate(({ sel, inner }) => {
  const b = document.querySelector(sel).querySelector(inner); b.click(); return true;
}, { sel, inner });

require('./round445-harness.cjs')(async ({ p, boot, pick, files, errors }) => {
  const ready = async (limit) => {
    await boot(); await seed(p, limit);
    await p.reload({ waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325 && window.__vpLocalQueue443, null, { timeout: 60000 });
    await pick([files[0], files[1]]); await p.waitForTimeout(700);
    await p.evaluate(() => { const v = document.querySelector('#lpVideo'); v.currentTime = 8; v.play(); });
    await p.waitForTimeout(300);
  };

  // The break is up, the person presses Next: the file they chose loads and stays paused at the start.
  await ready(0);
  assert.equal(await openBreak(p), true, 'the eye break opened');
  await p.waitForTimeout(300);
  const up = await st(p);
  assert.equal(up.hold.eye, true, 'the break says it holds playback');
  await p.evaluate(() => document.getElementById('lpNext').click());
  await p.waitForTimeout(900);
  const loaded = await st(p);
  assert.equal(loaded.paused, true, 'the next file does not start behind the break');
  assert.equal(loaded.t, 0, `and it sits at the start (${loaded.t})`);
  assert.equal(loaded.eye, true, 'the break is still up');
  assert.equal(loaded.lim, false, 'and no limit card appeared');

  // The defeated case, exact: "Keep it paused" leaves the new file paused at 0.
  await chip(p, '#eyeOverlay268', '.eyeStay268');
  await p.waitForTimeout(600);
  const kept = await st(p);
  assert.equal(kept.eye, false, 'keep it paused closed the break');
  assert.equal(kept.paused, true, 'and the file it loaded is still paused');
  assert.equal(kept.t, 0, `at the start, not merely not playing (${kept.t})`);
  assert.equal(kept.hold.eye, false, 'and the break no longer holds playback');

  // The carry-on answer: a new break, Next, then Skip rest starts the file the person chose.
  assert.equal(await openBreak(p), true, 'the eye break opened again');
  await p.evaluate(() => document.getElementById('lpPrev').click());
  await p.waitForTimeout(900);
  const back = await st(p);
  assert.equal(back.paused, true, 'going back also leaves the file paused while the break is up');
  assert.equal(back.eye, true, 'with the break still up');
  await chip(p, '#eyeOverlay268', '.eyeSkip268');
  await p.waitForTimeout(800);
  const carried = await st(p);
  assert.equal(carried.eye, false, 'skip rest closed the break');
  assert.equal(carried.paused, false, 'and the file the person chose is the one that plays');

  // The same rule for the daily limit card: "+15 min more" is what starts the file.
  await ready(30);
  await p.waitForTimeout(11500);
  const card = await st(p);
  assert.equal(card.lim, true, 'the daily limit card opened');
  assert.equal(card.hold.limit, true, 'and says it holds playback');
  await p.evaluate(() => document.getElementById('lpNext').click());
  await p.waitForTimeout(900);
  const cardLoaded = await st(p);
  assert.equal(cardLoaded.paused, true, 'the next file does not start behind the limit card');
  assert.equal(cardLoaded.t, 0, `and it sits at the start (${cardLoaded.t})`);
  await chip(p, '#vpLimit', '[data-a="more"]');
  await p.waitForTimeout(800);
  const carried2 = await st(p);
  assert.equal(carried2.lim, false, '+15 min more closed the card');
  assert.equal(carried2.paused, false, 'and started the file it had held');
  assert.equal(carried2.hold.limit, false, 'and the card no longer holds playback');

  // A queue-list click is the third door into the queue, and it goes through the same gate.
  await ready(0);
  assert.equal(await openBreak(p), true, 'the eye break opened for the list');
  await p.evaluate(() => { const rows = document.querySelectorAll('#lpQueue li'); if (rows[1]) rows[1].querySelector('button, a') ? rows[1].querySelector('button, a').click() : rows[1].click(); });
  await p.waitForTimeout(900);
  const listed = await st(p);
  assert.equal(listed.paused, true, 'a queue-list click does not start a file behind the break either');
  assert.equal(listed.t, 0, `and it sits at the start (${listed.t})`);

  assert.deepEqual(errors, [], 'no page errors');
  console.log('PASS round 8824: while a card holds playback the queue still loads the chosen file and leaves it paused at 0, and the card\'s own answer starts it or does not');
});

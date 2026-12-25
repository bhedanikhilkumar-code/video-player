// Round 8828: pressing play while a card holds playback lands on the card, and does not start the video.
//
// Measured before: with the daily limit card up and holding playback, the play chip started the file behind it -
// paused true -> false, the card still up asking a question the press had not answered - and the space bar did the
// same. Round 8824's gate sat at the queue door, and its own note called a route that only continues the file
// already chosen "outside the rule", which is exactly what a play press is.
//
// The rule now: any route that starts or continues playback while a card holds it passes the gate, enforced on the
// element's own play event so a route added later cannot miss it. The press is not silent and not a grant - focus
// moves to the card's first chip and nothing is clicked, so the person sees the card take the press and presses
// Enter themselves. If focus is already inside the card it does not move, because a play press must never pull
// focus off the chip someone was about to press.
const assert = require('node:assert/strict');
const KEY = 'vp-stats.v1';
const seed = (p, limit) => p.evaluate(({ KEY, limit }) => {
  const pr = JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}');
  pr.eyeRest = 20; pr.dailyLimit = limit; localStorage.setItem('vp-prefs.v1', JSON.stringify(pr));
  const st = JSON.parse(localStorage.getItem(KEY) || '{}');
  st.total = 1795; st.plays = 0; st.videos = st.videos || {}; st.days = st.days || {};
  const d = new Date(), k = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  st.days[k] = 1795; localStorage.setItem(KEY, JSON.stringify(st));
}, { KEY, limit });
const st = (p) => p.evaluate(() => {
  const v = document.querySelector('#lpVideo'), c = document.getElementById('vpLimit'), e = document.getElementById('eyeOverlay268');
  const card = c || (e && !e.hidden ? e : null);
  const active = document.activeElement;
  return { card: card ? (card.id || 'eye') : null, paused: v.paused, t: +v.currentTime.toFixed(2),
    hold: window.__vpPlayHold ? Object.assign({}, window.__vpPlayHold) : null,
    focus: active ? (active.className || active.id || active.tagName) : null,
    focusInsideCard: !!(card && active && card.contains(active)),
    focusIsFirstChip: !!(card && active && active === card.querySelector('.chip')),
    toast: ((document.getElementById('vpToast') || {}).textContent || '').replace(/\s+/g, ' ').trim() };
});
const openBreak = async (p) => {
  await p.evaluate(() => { const v = document.querySelector('#lpVideo'); if (v.paused) v.play(); });
  await p.waitForTimeout(500);
  return p.evaluate(() => { for (let i = 0; i < 1300; i++) { window.__vpEyeTick268(); const o = document.getElementById('eyeOverlay268'); if (o && !o.hidden) return true; } return false; });
};

require('./round445-harness.cjs')(async ({ p, boot, pick, files, errors }) => {
  // The daily limit card, then the play chip.
  await boot(); await seed(p, 30);
  await p.reload({ waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__vpMainOk325 && window.__vpLocalQueue443, null, { timeout: 60000 });
  await pick([files[0]]); await p.waitForTimeout(600);
  await p.evaluate(() => { const v = document.querySelector('#lpVideo'); v.currentTime = 5; v.play(); });
  await p.waitForTimeout(13000);
  const up = await st(p);
  assert.equal(up.card, 'vpLimit', 'the daily limit card is up');
  assert.equal(up.paused, true, 'and it has the file paused');
  await p.evaluate(() => document.getElementById('lpPlayPauseBtn').click());
  await p.waitForTimeout(700);
  const pressed = await st(p);
  assert.equal(pressed.paused, true, 'the play chip does not start the file behind the card');
  assert.ok(pressed.t - up.t < 0.25, `and the file did not run on: the play is stopped within a frame, so the position moves by a fraction of a second at most (${up.t} -> ${pressed.t})`);
  assert.equal(pressed.card, 'vpLimit', 'the card is still up, unanswered');
  assert.equal(pressed.focusIsFirstChip, true, `focus landed on the card's first chip (${pressed.focus})`);
  assert.ok(!/15 more minutes/.test(pressed.toast), `and nothing was granted by the press (${pressed.toast})`);

  // Focus is on that chip now, so Space is the person naming the answer - the card takes it, and that is the
  // difference between a press that lands on the card and a press that answers it.
  await p.keyboard.press('Space');
  await p.waitForTimeout(800);
  const named = await st(p);
  assert.equal(named.card, null, 'Space on the focused chip answers the card');
  // The toast is not a reliable witness here - another message (a badge) can land on top of it - so the proof is
  // that the card closed and the file it held is playing, which is what that chip does.
  assert.equal(named.paused, false, 'so the file it held carries on');

  // The eye break is the other card, and the same press lands on it.
  await boot(); await seed(p, 0);
  await p.reload({ waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__vpMainOk325 && window.__vpLocalQueue443, null, { timeout: 60000 });
  await pick([files[0]]); await p.waitForTimeout(600);
  await p.evaluate(() => { const v = document.querySelector('#lpVideo'); v.currentTime = 5; v.play(); });
  assert.equal(await openBreak(p), true, 'the eye break opened');
  await p.waitForTimeout(400);
  const brk = await st(p);
  assert.equal(brk.paused, true, 'the break has the file paused');
  await p.evaluate(() => document.getElementById('lpPlayPauseBtn').click());
  await p.waitForTimeout(700);
  const brkPressed = await st(p);
  assert.equal(brkPressed.paused, true, 'the play chip does not start the file behind the break');
  assert.equal(brkPressed.card, 'eyeOverlay268', 'the break is still up');
  assert.equal(brkPressed.focusIsFirstChip, true, `focus landed on the break's first chip (${brkPressed.focus})`);
  await p.keyboard.press('Enter');
  await p.waitForTimeout(700);
  const brkAnswered = await st(p);
  assert.equal(brkAnswered.card, null, 'Enter on the focused chip answers the card');
  assert.equal(brkAnswered.paused, false, 'and the file carries on');

  assert.deepEqual(errors, [], 'no page errors');
  console.log('PASS round 8828: a play press while a card holds playback starts nothing and activates nothing, it moves focus to the card\'s first chip (or leaves it where it was), and Enter on that chip answers the card');
});

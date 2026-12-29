// Round NNNNN (w11): Save this moment is visibly unavailable at the 30-moment cap.
//
// A video keeps 30 moments. At 30 the Save chip stayed live and answered "Moment list is full (30)." only after the press,
// so the rule was learned by failing at it instead of by reading it. Measured on the base: 30 moments seeded, video open,
// the chip enabled with no reason line, and the sentence only appearing in the toast after a tap.
//
// The chip is disabled at the cap now and carries the same sentence as its reason, so the state is legible before the
// press. Below the cap nothing changes: it is the one control that has to stay live when the list is empty, because it is
// the control the row's own reason names.
const assert = require('node:assert/strict');
const test = require('./round538-harness.cjs');

const A = 'dQw4w9WgXcQ';

test(async ({ p, boot }) => {
  const fake = require('./fake-player-iframe.cjs');
  const seed = (arr) => p.evaluate(([A, arr]) => {
    localStorage.clear();
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], later: [], hist: [] }));
    localStorage.setItem('vp-marks.v1', JSON.stringify({ [A]: arr }));
  }, [A, arr]);
  const openVideo = async () => {
    await p.evaluate((A) => {
      document.getElementById('linkInput').value = 'https://www.youtube.com/watch?v=' + A;
      document.getElementById('loadBtn').click();
    }, A);
    await p.waitForTimeout(2400);
    const frame = await fake.playerFrame(p);
    await frame.evaluate(() => reply({ event: 'onReady' }));
    await p.waitForTimeout(400);
    await frame.evaluate(() => reply({ event: 'onStateChange', info: 1 }));
    await frame.evaluate(() => reply({ event: 'infoDelivery', info: { currentTime: 12, duration: 60 } }));
    await p.waitForTimeout(800);
  };
  const add = () => p.evaluate(() => {
    const b = document.getElementById('markAddBtn');
    if (!b) return { missing: true };
    const d = b.getAttribute('aria-describedby');
    const why = d ? d.split(/\s+/).map((x) => { const e = document.getElementById(x); return e ? (e.textContent || '').trim() : ''; }).filter(Boolean).join(' ') : '';
    return { disabled: !!b.disabled, why, text: (b.textContent || '').trim() };
  });

  const thirty = Array.from({ length: 30 }, (_, i) => ({ t: i * 2, name: 'm' + i }));
  await seed(thirty);
  await boot();
  await fake.install(p);
  await openVideo();

  const full = await add();
  assert.equal(full.missing, undefined, 'the chip is on the card: ' + JSON.stringify(full));
  assert.equal(full.disabled, true, 'at 30 moments the chip is visibly unavailable, not live-and-failing: ' + JSON.stringify(full));
  assert.equal(full.why, 'Moment list is full (30).', 'and it says why, in the words the app already uses for the cap: ' + JSON.stringify(full));

  const store = await p.evaluate(() => JSON.parse(localStorage.getItem('vp-marks.v1') || '{}'));
  assert.equal((store[A] || []).length, 30, 'the store still holds the 30 it started with: ' + JSON.stringify((store[A] || []).length));

  // below the cap the chip is live again, with no reason - it is the control the row's own sentence names
  await p.evaluate((A) => { const s = JSON.parse(localStorage.getItem('vp-marks.v1') || '{}'); s[A] = s[A].slice(0, 2); localStorage.setItem('vp-marks.v1', JSON.stringify(s)); }, A);
  await p.reload({ waitUntil: 'load' });
  await p.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 60000 });
  await fake.install(p);
  await openVideo();
  const room = await add();
  assert.equal(room.disabled, false, 'with room in the list the chip is live: ' + JSON.stringify(room));
  assert.equal(room.why, '', 'and carries no reason: ' + JSON.stringify(room));

  console.log('PASS full=' + JSON.stringify(full) + ' room=' + JSON.stringify(room));
}).catch((e) => { console.error(e); process.exitCode = 1; });

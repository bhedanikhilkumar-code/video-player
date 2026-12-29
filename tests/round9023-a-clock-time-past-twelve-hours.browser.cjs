// Round 9023: the sleep card has three ways to set a timer - the preset chips, the Custom minutes
// box, and the "until a clock time" box. Two of them honour the twelve-hour limit: the Custom box
// refuses more than 720 minutes, and the +10 min chip refuses to extend past it with "The timer
// can't run longer than 12 hours." The clock box had no such check, so 09:00 picked at 13:00
// armed a twenty-hour timer, and the +10 chip next to it then refused to extend a timer the card
// had just accepted. One limit, one rule, all three ways in.
const assert = require('node:assert/strict');

require('./round445-harness.cjs')(async ({ p, origin, errors }) => {
  await p.goto(origin + '/?sleep=1');
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
  await p.waitForTimeout(400);

  const setClock = async (hoursAhead) => {
    const hhmm = await p.evaluate((h) => {
      const d = new Date(Date.now() + h * 3600 * 1000);
      return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
    }, hoursAhead);
    await p.evaluate((t) => { document.getElementById('sleepAtTime').value = t; document.getElementById('sleepAtBtn').click(); }, hhmm);
    await p.waitForTimeout(250);
    return p.evaluate(() => ({
      label: document.getElementById('sleepLabel').textContent,
      toast: (document.getElementById('vpToast') || {}).textContent || '',
      end: Number(localStorage.getItem('vp-sleep-end.v1')) || 0,
      now: Date.now(),
    }));
  };

  // The ?sleep=1 door arms a short timer of its own, so a refusal is checked by the stop time not
  // moving, not by there being none.
  const before = await p.evaluate(() => Number(localStorage.getItem('vp-sleep-end.v1')) || 0);
  const far = await setClock(20);
  assert.equal(far.end, before, 'a clock time twenty hours away leaves the running timer alone, card said ' + JSON.stringify(far.label));
  assert.match(far.toast, /12 hours/, 'and the note says why - on the toast, because the ticking timer repaints the card label every second, got ' + JSON.stringify(far.toast));

  const near = await setClock(2);
  assert.ok(near.end > near.now + 90 * 60000 && near.end < near.now + 150 * 60000,
    'a clock time inside the limit still arms the timer, got ' + JSON.stringify(near));
  assert.match(near.label, /Pauses in/, 'and the countdown names the stop, card said ' + JSON.stringify(near.label));

  assert.deepEqual(errors, [], 'no page errors');
  console.log('PASS 9023: a clock time past twelve hours is refused with the same words the +10 chip uses, and one inside the limit still arms');
});

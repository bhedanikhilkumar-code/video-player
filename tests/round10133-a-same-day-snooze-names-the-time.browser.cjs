// Round 10132: a snoozed Watch later row's label named only a date, so an hour's snooze taken at 8:50 read "back Thu, Dec 17"
// - today - and told a person nothing about when the row returns. A snooze ending today names the time now. The row itself is
// woken by the app's own ten-second check (round 9849), and this guard holds that too: a snooze set nine seconds ahead has
// cleared its label and its dimming within twelve seconds, with nothing touched.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  const seed = (until) => {
    localStorage.clear();
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], hist: [], later: [{ id: 'aaaaaaaaaa3', title: 'Later one', snoozeUntil: until }] }));
  };
  // A: a snooze that ends while the app is open, with nothing touched
  await p.evaluate(seed, Date.now() + 9000);
  await boot();
  await p.waitForTimeout(1200);
  const label = () => p.evaluate(() => {
    const li = document.querySelector('#laterList .lib-item');
    const el = li && li.querySelector('.later-snooze');
    return { text: el ? el.textContent.trim() : '', snoozedClass: !!(li && li.classList.contains('snoozed')) };
  });
  const atStart = await label();
  assert.match(atStart.text, /Snoozed/, 'the row says it is snoozed: ' + JSON.stringify(atStart));
  await p.waitForTimeout(12000);
  const later = await label();
  assert.equal(later.text, '', 'and the label comes down when the time passes, with nothing touched: ' + JSON.stringify(later));
  assert.equal(later.snoozedClass, false, 'the row is not marked snoozed any more: ' + JSON.stringify(later));

  // B: an hour's snooze says the time it returns, not just today's date
  await p.evaluate(seed, Date.now() + 3600000);
  await boot();
  await p.waitForTimeout(700);
  const soon = await label();
  assert.match(soon.text, /\d:\d\d/, 'a snooze ending today names the time it returns: ' + JSON.stringify(soon));
  assert.deepEqual(errors, []);
  console.log('PASS a same-day snooze names the time, and the app wakes the row on its own');
}).catch(error => { console.error(error); process.exitCode = 1; });

// GUARD-BUDGET: 90 s - one boot, one card open and one read, measured alone on this box on 2026-12-31.
//
// Round 17080 (w12): the reminder card's hint says "Up to 5 reminders stay saved on this device". A reminder that came due
// while the page was closed and was never acted on was dropped from the card after seven days in silence: the row stayed
// in vp-remind517.v1, invisible, and the next add or cancel wrote the cleaned list back and lost it for good. Measured on
// the base bundle with two rows seeded - one eight days past, one an hour ahead - the card listed only the future one and
// said nothing about the other.
//
// This guard seeds the same two rows and requires the card to say what it dropped, by name of the number.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  const seeded = await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true }));
    const now = Date.now();
    const rows = [{ id: 'oldrow12345', title: 'Old reminder', at: now - 8 * 864e5 },
                  { id: 'newrow12345', title: 'Soon reminder', at: now + 36e5 }];
    localStorage.setItem('vp-remind517.v1', JSON.stringify(rows));
    return rows.length;
  });
  assert.equal(seeded, 2, 'two reminders are seeded');
  await boot();
  await p.waitForTimeout(1500);
  const opened = await p.evaluate(() => {
    const d = document.getElementById('remindCard517');
    if (!d) return false;
    d.open = true;
    d.dispatchEvent(new Event('toggle'));
    return true;
  });
  assert.ok(opened, 'the reminder card is on the page');
  await p.waitForTimeout(800);
  const st = await p.evaluate(() => {
    const list = document.getElementById('remList517');
    const dropped = document.getElementById('remDropped517');
    return {
      items: list ? [].slice.call(list.querySelectorAll('li')).map(function (li) { return li.textContent.trim(); }) : [],
      dropped: dropped ? dropped.textContent.trim() : null
    };
  });
  assert.ok(st.dropped !== null, 'the card says a reminder was dropped for being older than a week');
  assert.ok(/\b1\b/.test(st.dropped), 'and names how many (' + JSON.stringify(st.dropped) + ')');
  assert.ok(st.items.some(function (t) { return t.indexOf('Soon reminder') >= 0; }),
    'the reminder that is still ahead is listed (' + JSON.stringify(st.items) + ')');
  assert.ok(!st.items.some(function (t) { return t.indexOf('Old reminder') >= 0; }),
    'and the dropped one is not offered as if it were still set');
  assert.deepEqual(errors, []);
  console.log('PASS a reminder dropped for being older than a week is named on the card (' + JSON.stringify(st.dropped) + ')');
});

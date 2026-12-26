// The queue's two sort chips named the next direction, so a chip read "Sort: Z to A" over an
// A-to-Z queue, and a reload forgot it while the queue stayed sorted. They name what they sorted
// now, and say "after current" because round 406 keeps the playing row where it is.
// Round 5648.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, errors, boot }) => {
  await p.evaluate(() => {
    const now = Date.now();
    const mk = (id, t, dur) => ({ id, title: t, dur: dur, ts: now - 10 });
    localStorage.setItem('vp-library.v1', JSON.stringify({
      queue: [mk('qqqqqqqqqq1', 'Zebra one', 600), mk('qqqqqqqqqq2', 'Apple two', 30), mk('qqqqqqqqqq3', 'Mango three', 900)],
      later: [], favs: [], hist: [],
    }));
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
  });
  await boot();
  await p.evaluate(() => { const s = document.getElementById('library'); if (s && s.classList.contains('sec-collapsed')) { const t = s.querySelector('.sec-toggle'); if (t) t.click(); } });
  await p.waitForTimeout(800);
  const look = () => p.evaluate(() => ({
    az: document.getElementById('sortAzQueueBtn').textContent.trim(),
    len: document.getElementById('sortLenQueueBtn').textContent.trim(),
    order: [...document.querySelectorAll('#queueList > li')].map((li) => (li.querySelector('.lib-open') || li).textContent.replace(/\s+/g, ' ').trim()),
  }));
  const first = (rows) => rows.map((t) => t.split(' ')[0]);

  let st = await look();
  assert.equal(st.az, 'Sort A to Z', 'unsorted, the chip offers the sort (' + st.az + ')');
  assert.equal(st.len, 'Sort by length', 'the length chip too (' + st.len + ')');

  await p.evaluate(() => document.getElementById('sortAzQueueBtn').click());
  await p.waitForTimeout(700);
  st = await look();
  assert.deepEqual(first(st.order), ['Apple', 'Mango', 'Zebra'], 'the first tap sorts A to Z (' + JSON.stringify(st.order) + ')');
  assert.equal(st.az, 'Sort: A to Z \u00b7 after current', 'and the chip names that order, and that it starts after the current row (' + st.az + ')');

  await p.evaluate(() => document.getElementById('sortAzQueueBtn').click());
  await p.waitForTimeout(700);
  st = await look();
  assert.deepEqual(first(st.order), ['Zebra', 'Mango', 'Apple'], 'the second tap sorts Z to A (' + JSON.stringify(st.order) + ')');
  assert.equal(st.az, 'Sort: Z to A \u00b7 after current', 'and the chip names that order (' + st.az + ')');

  await p.evaluate(() => document.getElementById('sortLenQueueBtn').click());
  await p.waitForTimeout(700);
  st = await look();
  assert.deepEqual(first(st.order), ['Apple', 'Zebra', 'Mango'], 'the length chip sorts shortest first (' + JSON.stringify(st.order) + ')');
  assert.equal(st.len, 'Sort: shortest first \u00b7 after current', 'and names that order (' + st.len + ')');

  await p.evaluate(() => document.getElementById('sortLenQueueBtn').click());
  await p.waitForTimeout(700);
  st = await look();
  assert.deepEqual(first(st.order), ['Mango', 'Zebra', 'Apple'], 'a second tap sorts longest first (' + JSON.stringify(st.order) + ')');
  assert.equal(st.len, 'Sort: longest first \u00b7 after current', 'and names that order (' + st.len + ')');

  // Undo puts the order and the chip back together.
  await p.evaluate(() => document.querySelector('.vp-undo').click());
  await p.waitForTimeout(700);
  st = await look();
  assert.deepEqual(first(st.order), ['Apple', 'Zebra', 'Mango'], 'Undo restores the order (' + JSON.stringify(st.order) + ')');
  assert.equal(st.len, 'Sort: shortest first \u00b7 after current', 'and the chip goes back with it (' + st.len + ')');

  // Both chips still match their orders after a reload.
  await p.reload(); await p.waitForFunction(() => window.__vpMainOk325);
  await p.evaluate(() => { const s = document.getElementById('library'); if (s && s.classList.contains('sec-collapsed')) { const t = s.querySelector('.sec-toggle'); if (t) t.click(); } });
  await p.waitForTimeout(900);
  st = await look();
  assert.equal(st.len, 'Sort: shortest first \u00b7 after current', 'after a reload the length chip still names the order (' + st.len + ')');
  assert.equal(st.az, 'Sort: Z to A \u00b7 after current', 'and so does the A-Z chip (' + st.az + ')');
  assert.deepEqual(first(st.order), ['Apple', 'Zebra', 'Mango'], 'the queue is still in that order (' + JSON.stringify(st.order) + ')');

  assert.deepEqual(errors, []);
  console.log('PASS the queue sort chips name the order they applied');
});

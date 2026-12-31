// Round 10905 (w15): a closed "Let go of favourites" card builds no rows.
//
// The card sits in the library as a closed <details>. Every favourite that was never played is a candidate, and each
// candidate used to be a row of seven nodes built at load. The behaviour a person depends on: the card names itself
// while closed, opening it shows one row per candidate with the select chips, and a list change while it is open
// refreshes those rows.
const assert = require('node:assert');
const harness = require('./round538-harness.cjs');

const mkRows = (n, pre) => Array.from({ length: n }, (_, i) => ({ id: (pre + i.toString(36) + 'abcdefghijklmnop').slice(0, 11), title: 'Video ' + i, ts: Date.now() - i * 60000, t: 0, dur: 600 }));

harness(async ({ p, boot }) => {
  await p.evaluate((data) => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true, histCap395: 200 }));
    localStorage.setItem('vp-library.v1', JSON.stringify(data));
  }, { hist: [], favs: mkRows(1200, 'f'), later: mkRows(50, 'l'), queue: mkRows(50, 'q') });
  await boot();

  const closed = await p.evaluate(() => {
    const card = document.getElementById('favLetGoCard');
    if (!card) return { missing: true };
    const sum = card.querySelector('summary');
    return { open: card.open, rows: card.querySelectorAll('.lg-r').length, summary: (sum ? sum.textContent : '').trim(), cardNodes: card.getElementsByTagName('*').length };
  });
  assert.ok(!closed.missing, 'the Let go of favourites card is not in the library at all');
  assert.strictEqual(closed.open, false, 'the card is open at load, so this test cannot say anything about a closed card');
  assert.strictEqual(closed.summary, 'Let go of favourites', 'the closed card no longer names itself: ' + JSON.stringify(closed.summary));
  assert.strictEqual(closed.rows, 0, 'the closed card built ' + closed.rows + ' candidate rows (' + closed.cardNodes + ' nodes) before anyone opened it');

  const opened = await p.evaluate(async () => {
    const card = document.getElementById('favLetGoCard');
    card.querySelector('summary').click();
    await new Promise((r) => setTimeout(r, 600));
    const chips = [...document.querySelectorAll('#lgTools .chip')].map((c) => c.textContent);
    return { open: card.open, rows: card.querySelectorAll('.lg-r').length, checked: [...card.querySelectorAll('input[type=checkbox]')].filter((c) => c.checked).length, chips };
  });
  assert.strictEqual(opened.open, true, 'clicking the summary did not open the card');
  assert.strictEqual(opened.rows, 1200, 'opening the card drew ' + opened.rows + ' rows for 1,200 never-played favourites');
  assert.strictEqual(opened.checked, 1200, 'the candidate rows do not start ticked: ' + opened.checked + ' of 1,200');
  assert.ok(opened.chips.indexOf('Select all') >= 0 && opened.chips.indexOf('Remove selected') >= 0, 'the select chips are missing while the card is open: ' + JSON.stringify(opened.chips));

  const afterRemoval = await p.evaluate(async () => {
    const row = document.querySelector('#favList .lib-item');
    const btn = [...row.querySelectorAll('button')].find((x) => !x.classList.contains('lib-open'));
    btn.click();
    await new Promise((r) => setTimeout(r, 600));
    return { rows: document.querySelectorAll('#favLetGoCard .lg-r').length, favs: (JSON.parse(localStorage.getItem('vp-library.v1') || '{}').favs || []).length };
  });
  assert.strictEqual(afterRemoval.rows, 1199, 'an open card was not refreshed when the list changed: ' + afterRemoval.rows + ' rows with ' + afterRemoval.favs + ' favourites left');
  assert.strictEqual(afterRemoval.favs, 1199, 'the store lost more than one favourite: ' + afterRemoval.favs);

  console.log('PASS round10905: closed card ' + closed.cardNodes + ' nodes and 0 rows, open card 1,200 rows all ticked, 1,199 after one removal');
}).catch((e) => { console.error('FAIL ' + e.message); process.exit(1); });

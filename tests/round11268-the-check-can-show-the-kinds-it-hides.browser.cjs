// Round 11268: the storage check listed the five biggest stores and then said "and 4 more kinds of saved data" - a sentence
// telling a person there is more, with nothing to press. The storage card grew the control that opens its hidden rows in
// round 11220; this is the same control on the check panel, so the two surfaces answer the same question the same way.
// Observable: the line is a button, it opens every store the panel measures, and it closes again.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.evaluate(() => {
    localStorage.clear(); sessionStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], hist: [], later: [] }));
    for (let i = 0; i < 6; i++) localStorage.setItem('vp-unknown' + i + '.v1', 'z'.repeat(2000 + i * 100));
  });
  await boot();
  await p.waitForTimeout(900);
  await p.evaluate(() => document.getElementById('storChkBtn').click());
  await p.waitForTimeout(500);
  const panel = () => p.evaluate(() => {
    const el = document.getElementById('storChkPanel');
    const btn = document.getElementById('storMore7668');
    const rows = el ? Array.from(el.querySelectorAll('.bin-row')) : [];
    return {
      rows: rows.length,
      btn: btn ? { txt: btn.textContent.trim(), expanded: btn.getAttribute('aria-expanded'), tag: btn.tagName, h: Math.round(btn.getBoundingClientRect().height), cls: btn.className } : null,
      total: ((el ? el.textContent : '').match(/Used by this app: [0-9.]+ [KM]B/) || [''])[0]
    };
  });
  const before = await panel();
  assert.equal(before.rows, 5, 'the panel lists the five biggest: ' + before.rows);
  assert.ok(before.btn, 'and the line about the rest is a control, not a dead end');
  assert.equal(before.btn.tag, 'BUTTON', 'a real button: ' + before.btn.tag);
  const hidden = Number((before.btn.txt.match(/^Show (\d+) more kinds of saved data$/) || [])[1]);
  assert.ok(hidden > 0, 'which says how many it is holding back: ' + before.btn.txt);
  assert.equal(before.btn.expanded, 'false', 'and starts closed');
  assert.ok(before.btn.h >= 44, 'and is a 44-pixel target: ' + before.btn.h);
  assert.equal(before.btn.cls, 'chip', 'and carries the app chip styling: ' + before.btn.cls);
  await p.evaluate(() => document.getElementById('storMore7668').click());
  await p.waitForTimeout(400);
  const open = await panel();
  assert.equal(open.rows, 5 + hidden, 'every store the panel measures is listed now: ' + open.rows + ' for ' + hidden + ' hidden');
  assert.equal(open.btn.expanded, 'true', 'and the control says so');
  assert.match(open.btn.txt, /^Show only the biggest 5$/, 'and offers the way back: ' + open.btn.txt);
  assert.equal(open.total, before.total, 'and the total it reports did not change: ' + open.total);
  // closing and reopening the panel starts closed again
  await p.evaluate(() => document.getElementById('storChkBtn').click());
  await p.waitForTimeout(300);
  await p.evaluate(() => document.getElementById('storChkBtn').click());
  await p.waitForTimeout(400);
  const again = await panel();
  assert.equal(again.rows, 5, 'reopening the panel starts closed again: ' + again.rows);
  // the words, in Hindi
  await p.evaluate(() => document.getElementById('langBtn').click());
  await p.waitForTimeout(2500);
  const hindi = await panel();
  assert.ok(/[\u0900-\u097F]/.test(hindi.btn.txt || ''), 'the control follows the language: ' + JSON.stringify(hindi.btn.txt));
  assert.deepEqual(errors, []);
  console.log('PASS the storage check can show the kinds it hides');
}).catch(error => { console.error(error); process.exitCode = 1; });

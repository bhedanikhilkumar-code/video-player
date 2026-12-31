// Round 13862 (w9-notes): the review card says a refused write instead of leaving its old claim standing.
//
// Round 9330 taught both sentences to ask the store before they speak: a refused write puts the row back and the sentence
// stays quiet. What it did not do is take back the sentence already on the card. So the sequence a person actually meets
// was: press "Reviewed" and the write lands, "Next review in 7 days." appears; a week later the row is due again, press
// "Reviewed" and the device refuses the write - the row correctly goes back to the step the store holds, and the line
// beside it still says "Next review in 7 days." while the row sits due. The claim outlives the state it described.
//
// This drives both halves: a refused add and a refused step, each beside a successful one, and it requires the card to
// say what happened (in the sentence the app already uses for a refused write) rather than to keep the old claim.
//
// What this file does not cover: a refused write on the series-finishing press (same edit, not driven here), and a real
// full device: the refusal is a Storage.setItem that throws, which is the shape a full device takes.
const assert = require('node:assert/strict');

require('./round538-harness.cjs')(async ({ p, boot }) => {
  await p.addInitScript(() => {
    window.__off = 0;
    const RealDate = Date, RealNow = RealDate.now.bind(RealDate);
    function FakeDate() {
      if (arguments.length === 0) return new RealDate(RealNow() + window.__off);
      return new (Function.prototype.bind.apply(RealDate, [null].concat(Array.prototype.slice.call(arguments))))();
    }
    FakeDate.now = () => RealNow() + window.__off;
    FakeDate.parse = RealDate.parse; FakeDate.UTC = RealDate.UTC; FakeDate.prototype = RealDate.prototype;
    window.Date = FakeDate;
    window.__advance = (ms) => { window.__off += ms; };
    window.__hide = (h) => {
      Object.defineProperty(document, 'hidden', { configurable: true, get: () => h });
      Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => (h ? 'hidden' : 'visible') });
      document.dispatchEvent(new Event('visibilitychange'));
    };
    window.__realSetItem = Storage.prototype.setItem;
    window.__breakWrites = () => { Storage.prototype.setItem = function () { throw new DOMException('quota', 'QuotaExceededError'); }; };
    window.__mendWrites = () => { Storage.prototype.setItem = window.__realSetItem; };
  });
  await p.evaluate(() => {
    const DAY = 86400000, now = Date.now();
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], hist: [], later: [{ id: 'bbbbbbbbbb2', title: 'Pick me', ts: now }] }));
    localStorage.setItem('vp-review.v1', JSON.stringify({ aaaaaaaaaa1: { t: 'Fixture', s: 1, d: now - 5000 } }));
  });
  await boot();
  await p.evaluate(() => { document.querySelectorAll('details').forEach(d => { d.open = true; }); });
  await p.waitForTimeout(1300);
  const read = () => p.evaluate(() => {
    const msg = document.getElementById('rvMsg');
    const row = document.querySelector('#rvDue .rv-row');
    let stored = null; try { stored = JSON.parse(localStorage.getItem('vp-review.v1') || 'null'); } catch (e) {}
    return { msg: msg ? (msg.textContent || '').trim() : null, row: row ? (row.textContent || '').trim() : null, stored: stored };
  });
  const clickReviewed = () => p.evaluate(() => {
    const b = Array.from(document.querySelectorAll('#rvDue button')).find(x => (x.textContent || '').indexOf('Reviewed') >= 0);
    if (b) b.click();
    return !!b;
  });

  const start = await read();
  assert.ok(start.row && /Review 2 of 5/.test(start.row), 'premise: the seeded review is due and on screen: ' + JSON.stringify(start));

  // 1. A refused add: the card must not leave an older claim standing, and the video must not be in the store.
  await p.evaluate(() => window.__breakWrites());
  await p.evaluate(() => { const s = document.getElementById('rvPick'); if (s) s.value = 'bbbbbbbbbb2'; });
  await p.evaluate(() => { const b = document.getElementById('rvAdd'); if (b) b.click(); });
  await p.waitForTimeout(700);
  const refusedAdd = await read();
  assert.ok(!(refusedAdd.stored && refusedAdd.stored.bbbbbbbbbb2), 'the refused add is not in the store: ' + JSON.stringify(refusedAdd.stored));
  assert.match(refusedAdd.msg || '', /Could not save/, 'and the card says the write was refused: ' + JSON.stringify(refusedAdd.msg));

  // 2. A step that lands: the sentence speaks, and the row leaves "Due now".
  await p.evaluate(() => window.__mendWrites());
  assert.equal(await clickReviewed(), true, 'premise: the due row has a Reviewed button');
  await p.waitForTimeout(700);
  const stepped = await read();
  assert.equal(stepped.stored.aaaaaaaaaa1.s, 2, 'the step landed in the store: ' + JSON.stringify(stepped.stored));
  assert.match(stepped.msg || '', /Next review in 7 days/, 'and the card claims the next review it just booked: ' + JSON.stringify(stepped.msg));

  // 3. A week on, the row is due again; this time the write is refused and the old claim must not survive.
  await p.evaluate(() => window.__hide(true));
  await p.evaluate(() => window.__advance(8 * 86400000));
  await p.waitForTimeout(500);
  await p.evaluate(() => window.__hide(false));
  await p.waitForTimeout(1300);
  const again = await read();
  assert.ok(again.row && /Review 3 of 5/.test(again.row), 'premise: a week on the row is due again: ' + JSON.stringify(again));

  await p.evaluate(() => window.__breakWrites());
  assert.equal(await clickReviewed(), true, 'premise: the due row has a Reviewed button');
  await p.waitForTimeout(700);
  const refused = await read();
  assert.equal(refused.stored.aaaaaaaaaa1.s, 2, 'the refused step did not move the store: ' + JSON.stringify(refused.stored));
  assert.ok(refused.row && /Review 3 of 5/.test(refused.row), 'and the row is still the one the store holds: ' + JSON.stringify(refused.row));
  assert.doesNotMatch(refused.msg || '', /Next review in/, 'the old claim is not left standing: ' + JSON.stringify(refused.msg));
  assert.match(refused.msg || '', /Could not save/, 'the card says the write was refused: ' + JSON.stringify(refused.msg));
}).then(() => process.exit(0), (e) => { console.error(e && e.stack || e); process.exit(1); });

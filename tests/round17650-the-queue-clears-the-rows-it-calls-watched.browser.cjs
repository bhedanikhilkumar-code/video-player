// Round 17650 (lane w30): the queue's Clear watched removes the rows its own label promises to remove.
//
// The button is labelled "Clear watched" and says it removes the videos you finished. On main it removes only rows before the
// play position or done in history, so a row finished to the app's own finish point (badged "✓ Watched") but sitting after the
// play position stays behind, still badged. The guard seeds exactly that, presses the button, and holds three things:
//   (a) the finished row after the play position is removed too, and the note's count is right;
//   (b) a row that is not watched is still there;
//   (c) the undo chip brings every removed row back.
// The note and the undo chip are polled every 200 ms for three seconds (fleet rule 39).
const assert = require('node:assert');
const harness = require('./round538-harness.cjs');

const seed = (p) => p.evaluate(() => {
  localStorage.clear();
  localStorage.setItem('vp-tour.v1', '1');
  localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', lowFxHinted: true, langPick360: true, histCap395: 20 }));
  const now = Date.now();
  const q = [0, 1, 2, 3].map((i) => ({ id: 'q' + i + 'abcdefghi', title: 'Queued ' + i, ts: now - i * 60000, t: 0, dur: 600 }));
  localStorage.setItem('vp-library.v1', JSON.stringify({
    queue: q, queuePos: 2, favs: [], later: [],
    hist: [
      { id: 'q0abcdefghi', title: 'Queued 0', ts: now - 300000, t: 600, dur: 600, done: true },
      { id: 'q1abcdefghi', title: 'Queued 1', ts: now - 400000, t: 300, dur: 600, done: false },
      { id: 'q3abcdefghi', title: 'Queued 3', ts: now - 500000, t: 598, dur: 600, done: false },
    ],
  }));
});

const rows = (p) => p.evaluate(() => ({
  titles: [...document.querySelectorAll('#queueList li.lib-item')].map((r) => (r.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 20)),
  badges: [...document.querySelectorAll('#queueList li.lib-item')].map((r) => !!r.querySelector('.watched-badge')),
  store: (function () { try { return (JSON.parse(localStorage.getItem('vp-library.v1') || '{}').queue || []).map((r) => r.id); } catch (e) { return []; } })(),
}));

const poll = async (p, ms) => {
  const seen = { text: [], undo: false };
  const end = Date.now() + ms;
  while (Date.now() < end) {
    await p.waitForTimeout(200);
    const t = await p.evaluate(() => {
      const el = document.getElementById('vpToast');
      if (!el) return { text: '', undo: 0 };
      return { text: (el.textContent || '').replace(/\s+/g, ' ').trim(), undo: el.querySelectorAll('.vp-undo').length };
    });
    if (t.text && seen.text.indexOf(t.text) < 0) seen.text.push(t.text);
    if (t.undo > 0) seen.undo = true;
  }
  return seen;
};

module.exports = harness(async ({ p, boot }) => {
  await seed(p);
  await boot();
  await p.waitForTimeout(2200);
  await p.evaluate(() => { document.querySelectorAll('details').forEach((d) => { d.open = true; }); });
  await p.waitForTimeout(800);

  const before = await rows(p);
  assert.strictEqual(before.titles.length, 4, 'premise: the queue drew its four rows: ' + JSON.stringify(before.titles));
  assert.deepEqual(before.badges, [true, false, false, true], 'premise: the first and last rows are badged watched: ' + JSON.stringify(before.badges));

  await p.evaluate(() => { const b = document.getElementById('clearPlayedBtn'); if (b) b.click(); });
  const said = await poll(p, 3000);
  const after = await rows(p);

  // (a) both watched rows are gone, and the note's count is right
  assert.ok(after.store.indexOf('q0abcdefghi') < 0, 'the watched row before the play position was not removed: ' + JSON.stringify(after.store));
  assert.ok(after.store.indexOf('q3abcdefghi') < 0, 'the watched row after the play position was left behind although the app badges it "Watched": ' + JSON.stringify({ store: after.store, said }));
  assert.strictEqual(after.badges.filter(Boolean).length, 0, 'a row still shows the watched badge after Clear watched: ' + JSON.stringify(after));
  const counted = said.text.find((t) => /removed/i.test(t)) || '';
  assert.ok(/2/.test(counted), 'the note does not name the two rows it removed: ' + JSON.stringify(said.text));
  assert.ok(said.undo, 'the clear offered no undo chip: ' + JSON.stringify(said));

  // (b) the row that is not watched is still there
  assert.ok(after.store.indexOf('q1abcdefghi') >= 0, 'a row that is not watched was removed: ' + JSON.stringify(after.store));

  // (c) the undo brings everything back
  const pressed = await p.evaluate(() => {
    const el = document.getElementById('vpToast');
    const chip = el && el.querySelector('.vp-undo');
    if (!chip) return false;
    chip.click();
    return true;
  });
  assert.ok(pressed, 'premise: the undo chip was still on the line');
  await p.waitForTimeout(1500);
  const back = await rows(p);
  assert.strictEqual(back.titles.length, 4, 'the undo did not bring the removed rows back: ' + JSON.stringify(back.titles));
  console.log('GREEN queue: ' + JSON.stringify(before.badges) + ' badged -> ' + JSON.stringify(after.titles) + ' | said ' + JSON.stringify(said.text) + ' | undo -> ' + back.titles.length + ' rows');
});

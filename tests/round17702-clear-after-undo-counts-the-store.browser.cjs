// Round 17702: the count a clear note says is the number of rows the store actually lost - also after an Undo.
//
// Measured on main: history with three rows from today and one older one, Clear today ("3 videos removed"), Undo
// ("Today's history restored"), Clear today again - the note says "3 videos removed" and the store keeps all four rows.
// The merge inside the library save reads a row this tab wrote in the last fifteen seconds as a row to repair, so the
// rows the Undo put back were handed back by the very save that had just removed them. The queue's Clear watched does
// the same. The guard drives both lists through clear -> undo -> clear and holds the note to the store's real difference.
const assert = require('node:assert');
const harness = require('./round538-harness.cjs');

const seed = (p) => p.evaluate(() => {
  localStorage.clear();
  localStorage.setItem('vp-tour.v1', '1');
  localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', lowFxHinted: true, langPick360: true, histCap395: 20 }));
  const now = Date.now();
  const mk = (id, title, ts) => ({ id, title, ts, t: 600, dur: 600, done: true });
  localStorage.setItem('vp-library.v1', JSON.stringify({
    queue: [0, 1, 2].map((i) => mk('q' + i + 'abcdefghi', 'Queued ' + i, now - i * 60000)), queuePos: 0,
    favs: [], later: [],
    hist: [
      mk('h0abcdefghi', 'Today 0', now - 60000),
      mk('h1abcdefghi', 'Today 1', now - 120000),
      mk('h2abcdefghi', 'Today 2', now - 180000),
      mk('h3abcdefghi', 'Old 3', now - 2 * 86400000),
    ],
  }));
});

const store = (p, list) => p.evaluate((list) => {
  try { return (JSON.parse(localStorage.getItem('vp-library.v1') || '{}')[list] || []).map((r) => r.id); } catch (e) { return 'ERR'; }
}, list);

const note = (p) => p.evaluate(() => {
  const el = document.querySelector('#vpToast .vp-toast-text3391');
  return el ? el.textContent : null;
});

// the number the note says, and nothing inferred from it
const said = (text) => {
  const m = /^(\d+)\s/.exec(text || '');
  return m ? Number(m[1]) : null;
};

// rule 39: poll every 200 ms for 3 s before judging a note that has not appeared yet
const waitNote = async (p, want) => {
  const end = Date.now() + 3000;
  let text = null;
  while (Date.now() < end) {
    await p.waitForTimeout(200);
    text = await note(p);
    if (text && want.test(text)) return text;
  }
  return text;
};

const drive = async (p, ctl, list, wantClear, wantUndo) => {
  const before = await store(p, list);
  await p.evaluate((c) => document.getElementById(c).click(), ctl);
  const clearNote = await waitNote(p, wantClear);
  await p.waitForTimeout(400);
  const afterClear = await store(p, list);
  await p.locator('#vpToast .vp-undo').first().click();
  const undoNote = await waitNote(p, wantUndo);
  await p.waitForTimeout(500);
  const restored = await store(p, list);
  await p.evaluate((c) => document.getElementById(c).click(), ctl);
  const secondNote = await waitNote(p, wantClear);
  await p.waitForTimeout(800);
  const afterSecond = await store(p, list);
  return { before, clearNote, afterClear, undoNote, restored, secondNote, afterSecond };
};

module.exports = harness(async ({ p, boot }) => {
  await seed(p);
  await boot();
  await p.waitForTimeout(2200);
  await p.evaluate(() => { document.querySelectorAll('details').forEach((d) => { d.open = true; }); });
  await p.waitForTimeout(500);

  // (a) history: Clear today, Undo, Clear today again
  const h = await drive(p, 'histClrTodayBtn', 'hist', /removed/, /restored/);
  assert.strictEqual(h.before.length, 4, 'premise: four history rows: ' + JSON.stringify(h.before));
  assert.strictEqual(h.before.length - h.afterClear.length, said(h.clearNote), 'the first clear says what it removed: ' + h.clearNote);
  assert.strictEqual(h.restored.length, 4, 'premise: the undo put all four rows back: ' + JSON.stringify(h.restored));
  assert.strictEqual(h.before.length - h.afterSecond.length, said(h.secondNote),
    'the second clear says what the store really lost (note "' + h.secondNote + '", store ' + JSON.stringify(h.afterSecond) + ')');
  assert.strictEqual(h.afterSecond.length, 1, 'only the older row is left after the second clear: ' + JSON.stringify(h.afterSecond));

  // (b) the queue: Clear watched, Undo, Clear watched again
  const q = await drive(p, 'clearPlayedBtn', 'queue', /removed/, /restored/);
  assert.strictEqual(q.before.length, 3, 'premise: three queue rows: ' + JSON.stringify(q.before));
  assert.strictEqual(q.before.length - q.afterClear.length, said(q.clearNote), 'the first queue clear says what it removed: ' + q.clearNote);
  assert.strictEqual(q.restored.length, 3, 'premise: the undo put the queue back: ' + JSON.stringify(q.restored));
  assert.strictEqual(q.before.length - q.afterSecond.length, said(q.secondNote),
    'the second queue clear says what the store really lost (note "' + q.secondNote + '", store ' + JSON.stringify(q.afterSecond) + ')');
  assert.strictEqual(q.afterSecond.length, 0, 'the queue is empty after the second clear: ' + JSON.stringify(q.afterSecond));

  console.log('PASS both lists really lose the rows their note counts, also after an Undo');
}).catch(e => { console.error(e); process.exitCode = 1; });

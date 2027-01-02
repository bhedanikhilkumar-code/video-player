// Round 17735: after a row is removed from a list with the keyboard, focus lands on the row that took its place.
//
// Measured on main: four history rows, the first row's Remove chip pressed with Enter - the row goes, and focus lands on the
// Remove chip of the LAST row, three rows down, so the person working down the list is thrown to the bottom and a second
// Enter removes another video. The extra-chip path captures the next row before the repaint, the captured node is detached
// by the repaint, and the fallback picks the last row instead of the row at the removed row's place.
const assert = require('node:assert');
const harness = require('./round538-harness.cjs');

const seed = (rows) => (p) => p.evaluate((rows) => {
  localStorage.clear();
  localStorage.setItem('vp-tour.v1', '1');
  localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', lowFxHinted: true, langPick360: true, histCap395: 20 }));
  const now = Date.now();
  const mk = (id, title, ts) => ({ id, title, ts, t: 600, dur: 600, done: true });
  localStorage.setItem('vp-library.v1', JSON.stringify({
    queue: [], queuePos: 0, favs: [], later: [],
    hist: rows.map((i) => mk('h' + i + 'abcdefghi', 'Watched ' + i, now - i * 60000)),
  }));
}, rows);

const state = (p) => p.evaluate(() => {
  const rows = [...document.querySelectorAll('#histList li.lib-item')];
  const a = document.activeElement;
  const row = a && a.closest ? a.closest('li.lib-item') : null;
  return {
    ids: rows.map((r) => r.getAttribute('data-vid')),
    active: a ? { tag: a.tagName.toLowerCase(), cls: (typeof a.className === 'string' ? a.className : '').slice(0, 26), label: a.getAttribute && a.getAttribute('aria-label') } : null,
    activeRowVid: row ? row.getAttribute('data-vid') : null,
    activeRowIndex: row ? rows.indexOf(row) : null,
    onEmpty: !!(a && a.classList && a.classList.contains('lib-empty')),
    toast: (function () { const el = document.getElementById('vpToast'); const s = el && el.querySelector('.vp-toast-text3391'); return { text: s ? s.textContent : null, role: s ? s.getAttribute('role') : null, live: s ? s.getAttribute('aria-live') : null }; })(),
  };
});

const pressRemove = async (p, index) => {
  await p.evaluate((index) => {
    const rows = [...document.querySelectorAll('#histList li.lib-item')];
    const b = rows[index] && rows[index].querySelector('.lib-act-remove');
    if (b) b.setAttribute('data-probe17735', '1');
  }, index);
  await p.locator('[data-probe17735="1"]').focus();
  await p.keyboard.press('Enter');
  await p.waitForTimeout(700);
  await p.evaluate(() => { const b = document.querySelector('[data-probe17735="1"]'); if (b) b.removeAttribute('data-probe17735'); });
};

module.exports = harness(async ({ p, boot }) => {
  // (a) remove the first of four: focus belongs to the row that took its place, on that row's own open control
  await seed([0, 1, 2, 3])(p);
  await boot();
  await p.waitForTimeout(2400);
  await p.evaluate(() => { document.querySelectorAll('details').forEach((d) => { d.open = true; }); });
  await p.waitForTimeout(700);
  const before = await state(p);
  assert.strictEqual(before.ids.length, 4, 'premise: four history rows: ' + JSON.stringify(before.ids));
  await pressRemove(p, 0);
  const afterFirst = await state(p);
  assert.deepStrictEqual(afterFirst.ids, ['h1abcdefghi', 'h2abcdefghi', 'h3abcdefghi'], 'the first row went: ' + JSON.stringify(afterFirst.ids));
  assert.strictEqual(afterFirst.activeRowVid, 'h1abcdefghi', 'focus is on the row that took the removed row\'s place: ' + JSON.stringify(afterFirst.active));
  assert.ok(/lib-act-remove/.test(afterFirst.active.cls), 'and on the same control the person pressed, in that row: ' + JSON.stringify(afterFirst.active));
  assert.ok(afterFirst.toast.text && /Removed from history/.test(afterFirst.toast.text), 'the note says what happened: ' + JSON.stringify(afterFirst.toast));
  assert.strictEqual(afterFirst.toast.role, 'status', 'the note is in the live region: ' + JSON.stringify(afterFirst.toast));

  // (b) remove the last row: focus goes to the row that is last now
  await pressRemove(p, 2);
  const afterLast = await state(p);
  assert.deepStrictEqual(afterLast.ids, ['h1abcdefghi', 'h2abcdefghi'], 'the last row went: ' + JSON.stringify(afterLast.ids));
  assert.strictEqual(afterLast.activeRowVid, 'h2abcdefghi', 'focus is on the new last row: ' + JSON.stringify(afterLast.active));

  // (c) empty the list: focus goes to the list's own empty line, not the top of the page
  await pressRemove(p, 1);
  await pressRemove(p, 0);
  const empty = await state(p);
  assert.strictEqual(empty.ids.length, 0, 'the list is empty: ' + JSON.stringify(empty.ids));
  assert.ok(empty.onEmpty, 'focus is on the list\'s empty line: ' + JSON.stringify(empty.active));

  // (d) the clear button keeps focus where it was
  await p.evaluate(() => {
    const now = Date.now();
    const mk = (id, title, ts) => ({ id, title, ts, t: 600, dur: 600, done: true });
    localStorage.setItem('vp-library.v1', JSON.stringify({
      queue: [0, 1].map((i) => mk('q' + i + 'abcdefghi', 'Queued ' + i, now - i * 60000)), queuePos: 0, favs: [], later: [], hist: [],
    }));
  });
  await p.reload();
  await p.waitForTimeout(2400);
  await p.evaluate(() => { document.querySelectorAll('details').forEach((d) => { d.open = true; }); });
  await p.waitForTimeout(600);
  await p.locator('#clearPlayedBtn').focus();
  await p.keyboard.press('Enter');
  await p.waitForTimeout(600);
  const clearState = await p.evaluate(() => ({ id: document.activeElement && document.activeElement.id, toast: (function () { const s = document.querySelector('#vpToast .vp-toast-text3391'); return s ? s.textContent : null; })() }));
  assert.strictEqual(clearState.id, 'clearPlayedBtn', 'Clear watched keeps focus on itself: ' + JSON.stringify(clearState));
  assert.ok(/removed/.test(clearState.toast || ''), 'and its note reaches the live region: ' + JSON.stringify(clearState));

  console.log('PASS a removed row hands focus to the same control in the row that took its place');
}).catch(e => { console.error(e); process.exitCode = 1; });

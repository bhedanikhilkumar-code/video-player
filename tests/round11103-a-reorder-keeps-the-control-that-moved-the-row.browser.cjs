// Round 11103 (w16): the queue rebuilds every row after a move, and renderLib puts focus back on the row the person
// was on - by the row's id and by the control's own words (round 9010). The reorder chips are added after that
// restore, so the words it is looking for are not in the row yet: it falls back to the row's first button, the open
// one. Measured: focus Move up on the last of ten rows, press Enter, and the row moves up one place while focus lands
// on "Video J" instead of the chip - a second Enter no longer moves it, so a keyboard user cannot walk a row up.
//
// The test drives it the way a person does: Enter, Enter, Enter on the same chip, and requires the row to climb three
// places with focus still on the Move up chip that names that video.
const assert = require('node:assert/strict');

const IDS = ['dQw4w9WgXcQ', '9bZkp7q19f0', 'kJQP7kiw5Fk', 'JGwWNGJdvx8', 'OPf0YbXqDm0',
  'RgKAFK5djSk', 'fJ9rUzIMcZQ', 'CevxZvSJLk8', 'hT_nvWreIhg', '09R8_2nJtjg'];

require('./round538-harness.cjs')(async ({ p }) => {
  await p.waitForTimeout(1200);
  await p.evaluate((ids) => {
    const q = ids.map((id, i) => ({ id, title: 'Video ' + String.fromCharCode(65 + i) }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ hist: [], favs: [], queue: q, later: [] }));
  }, IDS);
  await p.reload({ waitUntil: 'domcontentloaded' });
  await p.waitForTimeout(2500);

  const order = () => p.evaluate(() => [...document.getElementById('queueList').children]
    .map(r => (r.querySelector('.lib-open') ? r.querySelector('.lib-open').textContent.trim() : '?').slice(0, 8)));

  const focusLastMoveUp = () => p.evaluate(() => {
    const rows = [...document.getElementById('queueList').children];
    const last = rows[rows.length - 1];
    const up = [...last.querySelectorAll('button')].find(b => /^Move up/i.test(b.getAttribute('aria-label') || ''));
    if (!up) return null;
    up.focus();
    return { label: up.getAttribute('aria-label'), focused: document.activeElement === up };
  });

  const where = () => p.evaluate(() => {
    const a = document.activeElement;
    const rows = [...document.getElementById('queueList').children];
    return {
      label: a ? a.getAttribute('aria-label') || '' : '',
      text: a ? (a.textContent || '').trim().slice(0, 12) : '',
      rowIdx: rows.findIndex(r => r.contains(a)),
      isBody: a === document.body
    };
  });

  const start = await focusLastMoveUp();
  assert.ok(start && start.focused, 'the last row has a Move up chip to press: ' + JSON.stringify(start));

  const seen = [];
  for (let i = 0; i < 3; i++) {
    await p.keyboard.press('Enter');
    await p.waitForTimeout(400);
    seen.push(await where());
  }
  const end = await order();

  assert.deepEqual(end, ['Video A', 'Video B', 'Video C', 'Video D', 'Video E', 'Video F', 'Video J', 'Video G', 'Video H', 'Video I'],
    'three presses moved Video J three places up: ' + JSON.stringify(end));
  seen.forEach((w, i) => {
    assert.ok(/^Move up: Video J$/.test(w.label), 'press ' + (i + 1) + ' left focus on the Move up chip, not ' + JSON.stringify(w));
    assert.equal(w.rowIdx, 9 - (i + 1), 'and on the row that moved, press ' + (i + 1) + ': ' + JSON.stringify(w));
  });

  console.log('PASS focus stayed on the chip through three presses: ' + JSON.stringify(seen.map(s => s.label)));
}).catch((e) => { console.error('FAIL ' + (e && e.message)); process.exitCode = 1; });

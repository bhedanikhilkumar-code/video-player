// Round 11104 (w16): a person moving a queue row with the Move up / Move down chips hears nothing about the move. The
// chip's own name does not change, the row's name does not change, and the status line the drag path writes
// ("Queue order updated.") is not written by this path at all - so a screen reader user cannot tell whether the row
// moved, or where it now sits. The app already owns both halves of the sentence: "Move up" / "Move down" and
// "Video {n} of {t}", the same position words its other lists use.
//
// The test moves the last of ten rows up twice and requires the queue's status line to name the row and its new place
// each time: "Video J" and "9 of 10", then "8 of 10".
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

  const line = () => p.evaluate(() => {
    const el = document.getElementById('queueModeMsg');
    return { text: el ? (el.textContent || '').trim() : null, role: el ? el.getAttribute('role') : null, live: el ? el.getAttribute('aria-live') : null };
  });

  // The chip is re-focused before each press on purpose: this round is about the sentence, and round 11103's own test
  // is what proves the chip keeps focus. A test that leaned on that here would fail for the other round's reason.
  const focusMoveUp = (name) => p.evaluate((name) => {
    const up = [...document.querySelectorAll('#queueList button')].find(b => (b.getAttribute('aria-label') || '') === 'Move up: ' + name);
    if (!up) return false;
    up.focus();
    return document.activeElement === up;
  }, name);

  const start = await line();
  assert.equal(start.role, 'status', 'the queue has a status line to speak into: ' + JSON.stringify(start));
  assert.equal(await focusMoveUp('Video J'), true, 'the last row has a Move up chip');

  await p.keyboard.press('Enter');
  await p.waitForTimeout(500);
  const first = await line();
  assert.match(first.text || '', /Video J/, 'the move names the row it moved: ' + JSON.stringify(first));
  assert.match(first.text || '', /9 of 10/, 'and says where the row landed: ' + JSON.stringify(first));

  assert.equal(await focusMoveUp('Video J'), true, 'the chip is reachable again after the move');
  await p.keyboard.press('Enter');
  await p.waitForTimeout(500);
  const second = await line();
  assert.match(second.text || '', /Video J/, 'the second move names the row again: ' + JSON.stringify(second));
  assert.match(second.text || '', /8 of 10/, 'and says the new place: ' + JSON.stringify(second));
  assert.notEqual(first.text, second.text, 'the second move is a new sentence, not the same words again');

  console.log('PASS ' + JSON.stringify(first.text) + ' then ' + JSON.stringify(second.text));
}).catch((e) => { console.error('FAIL ' + (e && e.message)); process.exitCode = 1; });

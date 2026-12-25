// Round 11108 (w16): the Play next chip says "Will play next" and names nothing. Every other row chip's answer is
// about the row it acted on, and a person who moved focus on to another row between the press and the note cannot tell
// which video the sentence is about. The note now carries the video's name, the way the row's own chips do
// ("Lock in the queue: Video A", "Play next: Video A").
//
// The test presses the chip on the fifth of ten rows on purpose: a fix that names the first row, the playing row or a
// stale index would pass on row one and fail here.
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

  const pressed = await p.evaluate(() => {
    const rows = [...document.getElementById('queueList').children];
    const fifth = rows[4];
    const b = [...fifth.querySelectorAll('button')].find(x => /^Play next/i.test(x.getAttribute('aria-label') || ''));
    if (!b) return null;
    b.click();
    return b.getAttribute('aria-label');
  });
  assert.equal(pressed, 'Play next: Video E', 'the fifth row is the one pressed: ' + JSON.stringify(pressed));

  await p.waitForTimeout(700);
  const note = await p.evaluate(() => (document.getElementById('vpToast') || {}).textContent.trim());
  assert.match(note, /^Will play next/, 'the note still says what it does: ' + JSON.stringify(note));
  assert.match(note, /Video E/, 'and names the video it moved: ' + JSON.stringify(note));
  assert.ok(!/Video A|Video B|Video C|Video D/.test(note), 'and not another row: ' + JSON.stringify(note));

  console.log('PASS ' + JSON.stringify(note));
}).catch((e) => { console.error('FAIL ' + (e && e.message)); process.exitCode = 1; });

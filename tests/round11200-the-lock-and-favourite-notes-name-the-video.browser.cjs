// Round 11200 (w16): two row chips name the video in their own label and drop it in the answer. "Lock in the queue:
// Video A" raises "Locked in the queue - clean-up chips keep it." and "Add to favourites: Video A" raises "Added to
// favourites". A person who moves focus to another row between the press and the note cannot tell which video the
// sentence is about - the same defect round 11109 fixed for Play next.
//
// The test presses the fifth of ten rows on purpose, and refuses a note that names any other row, so a fix that names
// the first row, the playing row or a stale index cannot pass.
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

  const press = (re) => p.evaluate((src) => {
    const rx = new RegExp(src, 'i');
    const rows = [...document.getElementById('queueList').children];
    const b = [...rows[4].querySelectorAll('button')].find(x => rx.test(x.getAttribute('aria-label') || ''));
    if (!b) return null;
    b.click();
    return b.getAttribute('aria-label');
  }, re);
  const note = () => p.evaluate(() => (document.getElementById('vpToast') || {}).textContent.trim());

  const lockLabel = await press('^Lock in the queue');
  assert.equal(lockLabel, 'Lock in the queue: Video E', 'the fifth row is the one pressed: ' + JSON.stringify(lockLabel));
  await p.waitForTimeout(600);
  const lockNote = await note();
  // The name leads the lock note: its sentence carries its own full stop, so "… keep it.: Video E" reads badly.
  assert.match(lockNote, /^Video E/, 'the lock note names the video first: ' + JSON.stringify(lockNote));
  assert.match(lockNote, /Locked in the queue/, 'and still says what it did: ' + JSON.stringify(lockNote));
  assert.ok(!/Video [ABCD]/.test(lockNote), 'and not another row: ' + JSON.stringify(lockNote));

  const favLabel = await press('^Add to favourites');
  assert.equal(favLabel, 'Add to favourites: Video E', 'the fifth row is the one pressed: ' + JSON.stringify(favLabel));
  await p.waitForTimeout(600);
  const favNote = await note();
  assert.match(favNote, /^Added to favourites/, 'the favourite note still says what it did: ' + JSON.stringify(favNote));
  assert.match(favNote, /Video E/, 'and names the video: ' + JSON.stringify(favNote));
  assert.ok(!/Video [ABCD]/.test(favNote), 'and not another row: ' + JSON.stringify(favNote));

  console.log('PASS ' + JSON.stringify(lockNote) + ' | ' + JSON.stringify(favNote));
}).catch((e) => { console.error('FAIL ' + (e && e.message)); process.exitCode = 1; });

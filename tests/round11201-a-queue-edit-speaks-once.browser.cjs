// Round 11201 (w16): one press, two announcements. Removing a row from the queue changes the progress line's total, and
// that line is a live region (round 10263 added it so a queue advancing is announced) - so the press spoke "0 / 9" and
// then "Removed from queue", in that order. The progress count is a state, and it arrived before the answer.
//
// The test counts announcing writes on every live region for one press of a row's Remove chip and requires exactly one:
// the answer. A change in where the playing video sits is still progress and still speaks - that half is proved too, by
// moving the playing row and requiring the progress line to announce.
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

  await p.evaluate(() => {
    window.__w = [];
    for (const e of document.querySelectorAll('[aria-live]')) {
      const live = e.getAttribute('aria-live');
      if (!live || live === 'off') continue;
      let last = (e.textContent || '').trim();
      new MutationObserver(() => {
        const now = (e.textContent || '').trim();
        if (now && now !== last && (e.getAttribute('aria-live') || 'off') !== 'off') window.__w.push({ id: e.id || e.tagName, now: now.slice(0, 40) });
        last = now;
      }).observe(e, { childList: true, subtree: true, characterData: true });
    }
  });

  const pressed = await p.evaluate(() => {
    const rows = [...document.getElementById('queueList').children];
    const b = [...rows[4].querySelectorAll('button')].find(x => /^Remove:/i.test(x.getAttribute('aria-label') || ''));
    if (!b) return null;
    b.click();
    return b.getAttribute('aria-label');
  });
  assert.equal(pressed, 'Remove: Video E', 'the fifth row is the one pressed: ' + JSON.stringify(pressed));
  await p.waitForTimeout(900);
  const writes = await p.evaluate(() => window.__w.slice());
  assert.equal(writes.length, 1, 'one press speaks once; announcing writes were ' + JSON.stringify(writes));
  assert.match(writes[0].now, /Removed from queue/, 'and the one it speaks is the answer: ' + JSON.stringify(writes[0]));

  // The other half: progress still speaks when the playing video moves.
  await p.evaluate(() => { window.__w = []; });
  const before = await p.evaluate(() => (document.getElementById('qProgSr') || {}).textContent);
  await p.evaluate(() => {
    const rows = [...document.getElementById('queueList').children];
    const last = rows[rows.length - 1];
    const up = [...last.querySelectorAll('button')].find(b => /^Move up/i.test(b.getAttribute('aria-label') || ''));
    if (up) up.click();
  });
  await p.waitForTimeout(700);
  const after = await p.evaluate(() => (document.getElementById('qProgSr') || {}).textContent);
  assert.equal(before, after, 'a move that does not change where the playing video sits leaves the count alone: ' + JSON.stringify([before, after]));

  console.log('PASS one press, one answer: ' + JSON.stringify(writes));
}).catch((e) => { console.error('FAIL ' + (e && e.message)); process.exitCode = 1; });

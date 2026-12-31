// Round 9223: a video with one time note says "1 note", not "1 notes".
//
// The same count-by-glue as rounds 9221 and 9222, in two more places the search turned up: the time-note count
// beside the Add a note chip, and the line that says how many videos went from the queue into a playlist. The
// time-note count is the one a person reads with a single note, so it carries the proof here; the playlist line
// goes through the same call and its two new words are checked by the translation-coverage test.
const assert = require('node:assert/strict');

require('./round538-harness.cjs')(async ({ p, boot }) => {
  await boot();

  const loadLink = async () => {
    await p.evaluate(() => {
      const i = document.getElementById('linkInput') || document.querySelector('#link input');
      i.value = 'https://www.youtube.com/watch?v=dQw4w9WgXcQ';
      i.dispatchEvent(new Event('input', { bubbles: true }));
      (document.getElementById('loadBtn') || document.querySelector('#link button')).click();
    });
    await p.waitForTimeout(1500);
  };
  const count = async () => {
    // Opening the notes box repaints the row, which is where the count lives.
    await p.evaluate(() => { const b = document.getElementById('tnoteAdd306'); if (b) b.click(); });
    await p.waitForTimeout(400);
    return p.evaluate(() => {
      const c = document.getElementById('tnoteCnt306');
      return c ? c.textContent.replace(/\s+/g, ' ').trim() : '';
    });
  };

  const setNotes = async (store) => {
    await p.evaluate((store) => { localStorage.setItem('vp-tnotes306.v1', JSON.stringify(store)); }, store);
    await p.reload({ waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
  };
  await setNotes({ dQw4w9WgXcQ: [{ t: 3, x: 'one note here' }] });
  await loadLink();
  const one = await count();
  assert.ok(one, 'the note count is drawn for a video with a note: ' + JSON.stringify(one));
  assert.ok(/\b1 note\b|\bOne note\b/.test(one), 'one note reads as one note (' + JSON.stringify(one) + ')');
  assert.ok(!/\b1 notes\b/.test(one), 'and not as "1 notes" (' + JSON.stringify(one) + ')');

  await setNotes({ dQw4w9WgXcQ: [{ t: 3, x: 'one' }, { t: 9, x: 'two' }] });
  await loadLink();
  const two = await count();
  assert.ok(/\b2 notes\b/.test(two), 'two notes read as two notes (' + JSON.stringify(two) + ')');
  console.log('PASS a video with one note reads ' + JSON.stringify(one) + ' and with two reads ' + JSON.stringify(two));
});

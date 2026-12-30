// Round NNNNN (w11): the timed-notes finder searches the name it shows.
//
// The twin of round 12934. "Find in all timed notes" searches each note's text and the video's title, and a result row whose
// video has no title shows "Video <id>" - a string the search never looked at. Measured on the base: a timed note saved for a
// video the app has no title for, the row reading "Video zzz111yyy22 - 0:07 bridge", and searching exactly that id
// answered "No timed notes match." The app contradicting the name it is showing, in the second of the two finders that had
// it; the moments finder and the global finder both search the label they show.
const assert = require('node:assert/strict');
const test = require('./round538-harness.cjs');

const A = 'dQw4w9WgXcQ';
const C = 'zzz111yyy22';

test(async ({ p, boot }) => {
  await p.evaluate(([A, C]) => {
    localStorage.clear();
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], later: [], hist: [{ id: A, title: 'Known video', at: Date.now() }] }));
    localStorage.setItem('vp-tnotes306.v1', JSON.stringify({ [A]: [{ t: 5, x: 'chorus line' }], [C]: [{ t: 7, x: 'bridge line' }] }));
  }, [A, C]);
  await boot();

  const search = async (q) => {
    await p.evaluate((q) => { const i = document.getElementById('tnoteFindIn383'); i.value = q; i.dispatchEvent(new Event('input', { bubbles: true })); }, q);
    await p.waitForTimeout(700);
    return p.evaluate(() => {
      const msg = document.getElementById('tnoteFindMsg383');
      const out = document.getElementById('tnoteFindOut383');
      const rows = out ? Array.from(out.querySelectorAll('button')).map((b) => (b.textContent || '').replace(/\s+/g, ' ').trim()) : [];
      return { msg: msg ? (msg.textContent || '').trim() : '', rows };
    });
  };

  const byText = await search('chorus');
  assert.equal(byText.msg, 'Showing 1 of 1', 'a note is still found by its own text: ' + JSON.stringify(byText));

  const byTitle = await search('Known');
  assert.equal(byTitle.msg, 'Showing 1 of 1', 'and by the title the app knows: ' + JSON.stringify(byTitle));

  const byId = await search(C);
  assert.equal(byId.rows.length, 1, 'the id the row itself displays finds that row: ' + JSON.stringify(byId));
  assert.equal(byId.msg, 'Showing 1 of 1', 'and the count says one: ' + JSON.stringify(byId));
  assert.notEqual(byId.rows[0].indexOf(C), -1, 'the row found is the one showing that id: ' + JSON.stringify(byId.rows[0]));

  const miss = await search('nothinghere');
  assert.equal(miss.msg, 'No timed notes match.', 'a real miss still says so: ' + JSON.stringify(miss));

  console.log('PASS text=' + JSON.stringify(byText) + ' title=' + JSON.stringify(byTitle) + ' id=' + JSON.stringify(byId) + ' miss=' + JSON.stringify(miss));
}).catch((e) => { console.error(e); process.exitCode = 1; });

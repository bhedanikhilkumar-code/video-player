// Round NNNNN (w11): the moment finder searches the video name it shows.
//
// "Find in all moments" searches each moment's own name and the video's title. When the app does not know the title - the
// video's history row is gone - the result row still shows a name, "Video <id>", and that string was not searched at all:
// typing the id the row displays answered "No moments match." Measured on the base with a moment saved for a video the app
// has no title for: the row reads "Video zzz111yyy22" and searching "zzz111yyy22" found nothing.
//
// The guard drives the id search, keeps the name and title searches working, and keeps the miss honest.
const assert = require('node:assert/strict');
const test = require('./round538-harness.cjs');

const A = 'dQw4w9WgXcQ';
const C = 'zzz111yyy22';

test(async ({ p, boot }) => {
  await p.evaluate(([A, C]) => {
    localStorage.clear();
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], later: [], hist: [{ id: A, title: 'Known video', at: Date.now() }] }));
    localStorage.setItem('vp-marks.v1', JSON.stringify({ [A]: [{ t: 5, name: 'chorus' }], [C]: [{ t: 7, name: 'bridge' }] }));
  }, [A, C]);
  await boot();

  const search = async (q) => {
    await p.evaluate((q) => { const i = document.getElementById('markFindIn'); i.value = q; i.dispatchEvent(new Event('input', { bubbles: true })); }, q);
    await p.waitForTimeout(700);
    return p.evaluate(() => {
      const msg = document.getElementById('markFindMsg');
      const out = document.getElementById('markFindOut');
      const rows = out ? Array.from(out.querySelectorAll('button')).map((b) => (b.textContent || '').replace(/\s+/g, ' ').trim()) : [];
      return { msg: msg ? (msg.textContent || '').trim() : '', rows };
    });
  };

  const byName = await search('bridge');
  assert.equal(byName.msg, 'Showing 1 of 1', 'a moment is still found by its own name: ' + JSON.stringify(byName));

  const byTitle = await search('Known');
  assert.equal(byTitle.msg, 'Showing 1 of 1', 'and by the title the app knows: ' + JSON.stringify(byTitle));

  const byId = await search(C);
  assert.equal(byId.rows.length, 1, 'the id the row itself displays finds that row: ' + JSON.stringify(byId));
  assert.equal(byId.msg, 'Showing 1 of 1', 'and the count says one: ' + JSON.stringify(byId));
  assert.notEqual(byId.rows[0].indexOf(C), -1, 'the row found is the one showing that id: ' + JSON.stringify(byId.rows[0]));

  const miss = await search('nothinghere');
  assert.equal(miss.msg, 'No moments match.', 'a real miss still says so: ' + JSON.stringify(miss));

  console.log('PASS name=' + JSON.stringify(byName) + ' title=' + JSON.stringify(byTitle) + ' id=' + JSON.stringify(byId) + ' miss=' + JSON.stringify(miss));
}).catch((e) => { console.error(e); process.exitCode = 1; });

// Round 8221: the timed-notes library card kept its own idea of a note - any object in the store - while the player
// list, the find card and the search card all ask the one rule from round 8217. After another tab wrote a note with
// no time, this card read "0:00 (2 notes)" and its button offered to open the video at the start, for a note no other
// surface will show. The card now asks the same rule for both decisions it makes: which videos it lists, and which
// row gives the time it shows. The test writes a timeless note the way another tab would - straight to the store,
// with the storage event - and requires this card to match the find card beside it.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await boot();
  const id = 'dQw4w9WgXcQ';
  await p.evaluate(([id]) => localStorage.setItem('vp-tnotes306.v1', JSON.stringify({ [id]: [{ t: 30, x: 'good note' }] })), [id]);
  await p.reload({ waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__vpMainOk325);
  await p.waitForTimeout(400);
  await p.evaluate(() => { const d = document.getElementById('tnoteLibCard382'); if (d) d.open = true; });
  await p.waitForTimeout(200);
  const rows = () => p.evaluate(() => Array.from(document.querySelectorAll('#tnoteLibList382 button')).map(b => b.textContent));
  // Round 9881: this pinned the whole sentence, and the sentence moved when the plural sweep gave one note its own
  // words ("(1 notes)" -> "(One note)"). The promise is not the wording: the card counts the notes it can open, so
  // it says one, shows the time it can open, and a note it cannot open leaves the row exactly as it was.
  const before = await rows();
  assert.equal(before.length, 1, 'one video is listed for one usable note: ' + JSON.stringify(before));
  assert.ok(/0:30/.test(before[0]), 'the row shows the time of the note it can open: ' + JSON.stringify(before[0]));
  assert.ok(!/\(2 /.test(before[0]), 'and counts one note, not every row in the store: ' + JSON.stringify(before[0]));

  // another tab writes a note this app cannot show, and the storage event reaches this page
  await p.evaluate(([id]) => {
    const m = JSON.parse(localStorage.getItem('vp-tnotes306.v1') || '{}');
    m[id].push({ x: 'no time, from another tab' });
    localStorage.setItem('vp-tnotes306.v1', JSON.stringify(m));
    window.dispatchEvent(new StorageEvent('storage', { key: 'vp-tnotes306.v1' }));
  }, [id]);
  await p.waitForTimeout(600);
  const after = await rows();
  assert.equal(after.length, 1, 'the card still lists the video once: ' + JSON.stringify(after));
  assert.equal(after[0], before[0], 'a note it cannot open leaves the row exactly as it was: ' + JSON.stringify(after));

  // and the find card beside it agrees, so the two surfaces cannot drift
  // the find card lives in the player's controls panel, which this fixture does not open (it needs a loaded video)
  await p.evaluate(() => {
    const c = document.getElementById('controls'); if (c) { c.hidden = false; c.style.display = 'block'; }
    const n = document.getElementById('ctl-notes'); if (n) { n.hidden = false; n.style.display = 'block'; }
    const f = document.getElementById('tnoteFindCard383'); if (f) f.open = true;
  });
  await p.fill('#tnoteFindIn383', 'note');
  await p.waitForTimeout(500);
  const findHits = await p.evaluate(() => Array.from(document.querySelectorAll('#tnoteFindOut383 button')).map(b => b.textContent));
  assert.equal(findHits.length, 1, 'the find card shows the same one note: ' + JSON.stringify(findHits));
  assert.deepEqual(errors, []);
  console.log('PASS the timed-notes library card counts and opens only the notes the app can show');
}).catch(e => { console.error(e); process.exitCode = 1; });

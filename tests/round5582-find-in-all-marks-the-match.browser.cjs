// The "Find in all moments" and "Find in all notes" boxes listed what matched but left the run
// that matched plain, while the library search marks its matches - so the one result that
// needed no second read was the odd one out. The matched run is marked in both chips.
// Round 5582.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, errors, boot }) => {
  await p.evaluate(() => {
    const now = Date.now();
    localStorage.setItem('vp-library.v1', JSON.stringify({ hist: [], queue: [], favs: [], later: [] }));
    localStorage.setItem('vp-notes.v1', JSON.stringify({ qqqqqqqqq01: 'The derivation of the wave equation is the hard part here.' }));
    localStorage.setItem('vp-marks.v1', JSON.stringify({ qqqqqqqqq01: [{ t: 42, name: 'wave equation intro' }] }));
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
  });
  await boot();
  await p.waitForTimeout(600);

  const run = async (id, out, q) => p.evaluate(([id, out, q]) => {
    const inp = document.getElementById(id);
    inp.value = q;
    inp.dispatchEvent(new Event('input', { bubbles: true }));
    return new Promise(res => setTimeout(() => {
      const box = document.getElementById(out);
      const chips = [...box.querySelectorAll('button.chip')];
      res({
        text: box.innerText.trim().slice(0, 80),
        chips: chips.map(c => c.textContent.trim()),
        marks: chips.map(c => [...c.querySelectorAll('.lshl5558')].map(m => m.textContent)),
        hint: (box.querySelector('.hint') || {}).textContent || '',
        // Round 9804 moved the answer onto a status line of the finder's own (#noteFindMsg / #markFindMsg),
        // because a count printed into the results list is a count no screen reader announces.
        msg: (document.getElementById(id.replace('In', 'Msg')) || {}).textContent || ''
      });
    }, 600));
  }, [id, out, q]);

  const note = await run('noteFindIn', 'noteFindOut', 'wave');
  assert.equal(note.chips.length, 1, 'the note that matches is listed (' + JSON.stringify(note) + ')');
  assert.deepEqual(note.marks[0], ['wave'], 'the matched run in the note snippet is marked');

  const moment = await run('markFindIn', 'markFindOut', 'wave');
  assert.equal(moment.chips.length, 1, 'the moment that matches is listed (' + JSON.stringify(moment) + ')');
  assert.deepEqual(moment.marks[0], ['wave'], 'the matched run in the moment name is marked');

  const none = await run('noteFindIn', 'noteFindOut', 'zzzz');
  assert.equal(none.chips.length, 0, 'no chip for a word that is not there');
  assert.equal(none.msg, 'No notes match.', 'and the line still says so');

  const cleared = await run('noteFindIn', 'noteFindOut', '');
  assert.equal(cleared.text, '', 'clearing the box clears the list');

  assert.deepEqual(errors, []);
  console.log('PASS find-in-all marks the run it matched');
});

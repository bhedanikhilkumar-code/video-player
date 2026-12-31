// Round 11250 (worker 19): with the chips asking by id, the Pick many bar's "Move to top" actually moves the picked row.
// This is the behavioural half of the round - the static guard beside it pins that no chip tests membership by identity,
// and this one proves the sentence the chip says is true.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  await boot();
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({
      hist: [], later: [], favs: [],
      queue: [{ id: 'aaaaaaaaaa1', title: 'A' }, { id: 'bbbbbbbbbbb', title: 'B' }, { id: 'ccccccccccc', title: 'C' }],
      qcur: 'aaaaaaaaaa1'
    }));
  });
  await p.reload();
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
  await p.waitForTimeout(800);
  const queue = () => p.evaluate(() => JSON.parse(localStorage.getItem('vp-library.v1')).queue.map((r) => r.id));
  const note = () => p.evaluate(() => (document.querySelector('#vpToast') || {}).textContent || '');
  assert.deepEqual(await queue(), ['aaaaaaaaaa1', 'bbbbbbbbbbb', 'ccccccccccc'], 'the queue starts A, B, C');

  const moved = await p.evaluate(() => {
    const pick = document.querySelector('#qPickBtn'); if (!pick) return 'no pick toggle';
    pick.click();
    const row = document.querySelector('#queueList .lib-item[data-vid="ccccccccccc"]');
    if (!row) return 'no row';
    const chip = [...row.querySelectorAll('button')].find((x) => /^Pick:/i.test(x.getAttribute('aria-label') || '') || /^Pick:/i.test(x.textContent || ''));
    if (!chip) return 'no pick chip on the row';
    chip.click();
    const top = document.querySelector('#qPickTopBtn');
    if (!top) return 'no move-to-top chip on the bar';
    top.click();
    return 'clicked';
  });
  assert.equal(moved, 'clicked', 'the pick bar offers Move to top: ' + moved);
  await p.waitForTimeout(800);
  const after = await queue();
  assert.deepEqual(after, ['ccccccccccc', 'aaaaaaaaaa1', 'bbbbbbbbbbb'],
    'the picked row really moved to the top, so the note is true (note: "' + (await note()) + '"): ' + JSON.stringify(after));
  console.log('PASS Move to top moves the picked row (' + JSON.stringify(after) + ')');
}).catch((e) => { console.error(e); process.exitCode = 1; });

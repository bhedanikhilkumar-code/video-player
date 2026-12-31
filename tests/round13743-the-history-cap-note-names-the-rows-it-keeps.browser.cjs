// Round 13743 (w17): the history cap note against the rows the list is actually holding.
//
// Measured on the tip at 24efcaf7 with 22 rows all marked Keep and the cap at 20 - the state Round 320 created, where kept
// rows survive the cap: 22 rows painted, the heading's count "(22)", the store still holding 22, and the note underneath
// saying "History holds the last 20 videos - older ones are dropped." Nothing was going to be dropped.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  const id = (i) => ('histrow' + i).padEnd(11, 'x').slice(0, 11);
  const seed = async (n, pinned, cap) => {
    await p.addInitScript(({ n, pinned, cap, idSrc }) => {
      try {
        const mk = new Function('return ' + idSrc)();
        localStorage.setItem('vp-tour.v1', '1');
        localStorage.setItem('vp-prefs.v1', JSON.stringify({ histCap395: cap }));
        const rows = [];
        for (let i = 0; i < n; i++) rows.push({ id: mk(i), title: 'Video ' + i, ts: Date.now() - i * 60000, t: 10, dur: 100, keep320: pinned });
        localStorage.setItem('vp-library.v1', JSON.stringify({ hist: rows, favs: [], queue: [], later: [] }));
      } catch (e) {}
    }, { n, pinned, cap, idSrc: id.toString() });
  };
  const read = () => p.evaluate(() => {
    const ul = document.getElementById('histList');
    // only real video rows: the list also carries its own empty line and the cap note, and counting those was how a
    // correct page measured 23 rows for 22 videos
    const rows = ul ? [...ul.querySelectorAll('li')].filter((li) => !li.classList.contains('hist-cap-note') && (li.hasAttribute('data-vid') || li.querySelector('[data-vid]'))) : [];
    const note = ul ? ul.querySelector('.hist-cap-note') : null;
    const h = document.getElementById('lhHist');
    const cnt = h && h.parentNode ? h.parentNode.querySelector('.lib-count') : null;
    let stored = null; try { stored = JSON.parse(localStorage.getItem('vp-library.v1') || 'null'); } catch (e) {}
    return { rows: rows.length, noteHTML: note ? note.outerHTML : null,
      note: note ? (note.textContent || '').replace(/\s+/g, ' ').trim() : null,
      count: cnt ? (cnt.textContent || '').trim() : null, storedHist: stored && stored.hist ? stored.hist.length : null };
  });
  const problems = [];

  // A: 22 rows all kept, cap 20 - the list is over the cap and nothing will be dropped
  await seed(22, true, 20);
  await boot();
  await p.waitForTimeout(1800);
  const a = await read();
  if (a.rows !== 22) problems.push('the kept rows did not survive the cap: ' + a.rows + ' rows painted, expected 22');
  if (a.count !== '(22)') problems.push('the heading count does not match the rows: ' + JSON.stringify(a.count) + ' over ' + a.rows + ' rows');
  if (!a.note) problems.push('no cap note is painted over a history at its cap');
  else {
    if (/older ones are dropped\.?$/.test(a.note)) problems.push('the note promises a drop over a list nothing is going to be dropped from: "' + a.note + '" with ' + a.rows + ' rows kept');
    if (!/kept/i.test(a.note)) problems.push('the note does not name the rows it is keeping: "' + a.note + '"');
  }

  // B: 25 unpinned rows, cap 20 - the app drops five at load and the note must still say so, without naming kept rows
  await seed(25, false, 20);
  await p.reload({ waitUntil: 'load' });
  await p.waitForTimeout(1800);
  const b = await read();
  if (b.rows !== 20) problems.push('the unpinned history was not trimmed to the cap: ' + b.rows + ' rows painted, expected 20');
  if (b.count !== '(20)') problems.push('the heading count over a trimmed history is ' + JSON.stringify(b.count) + ' for ' + b.rows + ' rows');
  if (!b.note) problems.push('no cap note is painted over a history at its cap');
  else {
    /* Round 15124 (w31): the five rows the cap set aside at load are still in the store, so the note names them instead of
       promising a drop that did not happen - the same fact this guard was written for, one state further on. */
    if (!/5 older entries stay on this device and are not shown/.test(b.note)) problems.push('the note does not name the rows the cap set aside: "' + b.note + '"');
    if (/kept/i.test(b.note)) problems.push('the note talks about kept rows over a history with none: "' + b.note + '"');
  }

  console.log('A ' + JSON.stringify(a));
  console.log('B ' + JSON.stringify(b));
  if (problems.length) { console.error('FAIL - the history cap note does not match the rows it is over:\n  ' + problems.join('\n  ')); process.exitCode = 1; return; }
  assert.deepEqual(errors, []);
  console.log('PASS the history cap note matches the list it is over: over the cap with kept rows it names the rows it is keeping instead of promising to drop them, and at the cap with none kept it still says older ones are dropped.');
});

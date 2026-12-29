// Round 9804 (worker 17): the Getting started card's count line put a plural after one.
//
// The card wrote its own sentence for a count of steps done - T("{a} of {b} done") - which has one row for every
// count, so a count of one read "8 में से 1 पूरे" in Hindi and "8 માંથી 1 પૂરા" in Gujarati: a plural verb after a
// single step. It is the same fault round 9201 fixed on five other count lines and named in the table beside this
// row ("Round 9201 (w2): \"1 पूरे\" and \"1 પૂરા\" put a plural after one."), and the pair it fixed is already here:
// "One of {t} done" reads "{t} में से एक पूरा" / "{t} માંથી એક પૂરું". The card asks for the sentence that agrees
// with its count now, through the same helper the other count lines use, and the second row is gone.
//
// Driven where a person reads it: the card's own status line and the progress bar's spoken words, at one step done
// and at two, in English, Hindi and Gujarati.
const assert = require('node:assert/strict');

require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  const openCard = async () => {
    await p.evaluate(() => { const m = document.getElementById('gsMsg'); const c = m && m.closest('details'); if (c && !c.open) c.open = true; });
  };
  const read = () => p.evaluate(() => {
    const m = document.getElementById('gsMsg'), b = document.getElementById('gsBar');
    if (!m || !b) return null;
    return { msg: m.textContent, vt: b.getAttribute('aria-valuetext'), total: Number(b.getAttribute('aria-valuemax')) };
  });
  // A position is taken only after four readings in a row agree (lane notes, w8): the card repaints on its own timer.
  const settled = async () => {
    let prev = null, same = 0;
    for (let i = 0; i < 25; i++) {
      const r = await read(); const k = JSON.stringify(r);
      if (k === prev) same++; else { same = 1; prev = k; }
      if (same >= 4) return r;
      await p.waitForTimeout(120);
    }
    return JSON.parse(prev);
  };
  const state = async (lang, steps) => {
    await p.evaluate(([lang, steps]) => {
      const k = 'vp-prefs.v1';
      const v = JSON.parse(localStorage.getItem(k) || '{}');
      v.lang = lang; v.langPick360 = true; v.lowFxHinted = true;
      localStorage.setItem(k, JSON.stringify(v));
      // One saved search is one of the card's eight steps, and one dated backup is another; nothing else is done on
      // a fresh profile, so the count is exactly what is asked for. Two searches are still one step.
      localStorage.setItem('vp-saved-searches.v1', JSON.stringify([{ q: 'round9804' }]));
      if (steps > 1) localStorage.setItem('vp-backup-last.v1', '1700000000000'); else localStorage.removeItem('vp-backup-last.v1');
    }, [lang, steps]);
    await boot();
    await openCard();
    return settled();
  };

  const one = await state('en', 1);
  assert.ok(one && one.msg, 'the Getting started card is on the page');
  const total = one.total;
  assert.equal(total, 8, 'the card counts eight steps');
  assert.equal(one.msg, 'One of ' + total + ' done', 'one step done asks for the sentence that agrees with one: ' + one.msg);
  assert.equal(one.vt, one.msg, 'the progress bar speaks the same words');

  const two = await state('en', 2);
  assert.equal(two.msg, '2 of ' + total + ' done', 'two steps keep the plural sentence: ' + two.msg);

  const hi1 = await state('hi', 1);
  assert.equal(hi1.msg, total + ' में से एक पूरा', 'one step done reads as one in Hindi: ' + hi1.msg);
  assert.equal(hi1.vt, hi1.msg, 'and the bar speaks it');
  const hi2 = await state('hi', 2);
  assert.equal(hi2.msg, total + ' में से 2 पूरे', 'two steps keep the Hindi plural: ' + hi2.msg);

  const gu1 = await state('gu', 1);
  assert.equal(gu1.msg, total + ' માંથી એક પૂરું', 'one step done reads as one in Gujarati: ' + gu1.msg);
  assert.equal(gu1.vt, gu1.msg, 'and the bar speaks it');
  const gu2 = await state('gu', 2);
  assert.equal(gu2.msg, total + ' માંથી 2 પૂરા', 'two steps keep the Gujarati plural: ' + gu2.msg);

  // One sentence, one writer: the card no longer carries a second row for this line, so the key it used to ask for
  // falls through to itself. A row put back would be a second writer of the sentence beside it.
  const orphan = await p.evaluate(() => window.T('{a} of {b} done'));
  assert.equal(orphan, '{a} of {b} done', 'the count line that ignored its count is gone from the table: ' + orphan);

  assert.deepEqual(errors, []);
  console.log('PASS the getting-started count line asks for the sentence that agrees with its count');
}).catch((e) => { console.error(e); process.exitCode = 1; });

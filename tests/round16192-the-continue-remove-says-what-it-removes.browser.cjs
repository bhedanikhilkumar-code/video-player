// GUARD-BUDGET: 150 s - two boots (English then Hindi), one width each at 320 px
/* Round 16192 (lane w17): the Remove chip in the continue row says what it removes. */
const assert = require('node:assert/strict');
require('./local-fixture.cjs')();

const read = (p) => p.evaluate(() => {
  const rows = [];
  document.querySelectorAll('#continueList li.lib-item').forEach(li => {
    const name = (li.querySelector('.lib-open span > span') || {}).textContent || '';
    const chips = [];
    li.querySelectorAll('button.chip').forEach(c => {
      chips.push({ word: (c.textContent || '').trim(), aria: c.getAttribute('aria-label'), title: c.getAttribute('title') });
    });
    rows.push({ name: name.trim(), chips });
  });
  return rows;
});

require('./round538-harness.cjs')(async ({ p, boot }) => {
  await p.setViewportSize({ width: 320, height: 900 });
  const now = Date.now();
  const seed = async (lang) => {
    await p.evaluate(({ lang, now }) => {
      localStorage.clear();
      localStorage.setItem('vp-tour.v1', '1');
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang, langPick360: true, lowFxHinted: true }));
      localStorage.setItem('vp-library.v1', JSON.stringify({
        queue: [{ id: 'dQw4w9WgXcQ', title: 'Queue row', dur: 600 }], favs: [], later: [], qcur: null,
        hist: [{ id: 'dQw4w9WgXcQ', title: 'Hist row', t: 30, dur: 600, ts: now - 60000 }]
      }));
    }, { lang, now });
    await boot();
    await p.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 60000 });
    await p.waitForTimeout(1600);
    await p.evaluate(() => { document.querySelectorAll('details').forEach(d => { d.open = true; }); });
    await p.waitForTimeout(800);
  };

  const check = (rows, lang) => {
    assert.ok(rows.length >= 1, `the continue row is on the page in ${lang} (${rows.length})`);
    for (const row of rows) {
      assert.ok(row.name, `the continue row has a name in ${lang}`);
      const chips = row.chips.filter(c => c.word);
      assert.ok(chips.length >= 2, `the continue row has its chips in ${lang} (${chips.length})`);
      for (const c of chips) {
        const word = c.word.replace(/^[^\p{L}\p{N}]+/u, '');
        assert.ok(c.aria, `every chip in the continue row carries an accessible name in ${lang} ("${c.word}")`);
        assert.ok(c.aria.indexOf(word) === 0, `the name starts with the chip's own word in ${lang} ("${c.aria}" vs "${word}")`);
        assert.ok(c.aria.indexOf(row.name) > 0, `the name says which row it acts on in ${lang} ("${c.aria}")`);
      }
    }
  };

  await seed('en');
  const en = await read(p);
  check(en, 'en');
  await p.screenshot({ path: '/tmp/w17-continue-en-320.png' });

  await seed('hi');
  const hi = await read(p);
  check(hi, 'hi');
  await p.screenshot({ path: '/tmp/w17-continue-hi-320.png' });

  console.log('CONTREM ' + JSON.stringify({ en: en[0], hi: hi[0] }).slice(0, 900));
});

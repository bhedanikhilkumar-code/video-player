// One sentence per screen about one fact. In the state 8976 created - a chip on and a word that matches
// nothing - the message line said "Nothing matches. Try another word." and the card said "Nothing here
// matches your search." one above the other, the same claim twice. The card now draws no row at all when
// the search line above is already explaining the miss, and keeps its own line when it is empty for
// another reason (a chip alone), where the message line says nothing. Round 8983.
const assert = require('node:assert/strict');

const mk = (k, t, d) => ({ id: ('f' + String(k).padStart(4, '0') + 'abcdefghij').slice(0, 11), title: t, dur: d, ts: Date.now() - k * 60000 });

require('./round538-harness.cjs')(async ({ p, errors }) => {
  await p.evaluate((lib) => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', histCap395: 200 }));
    localStorage.setItem('vp-library.v1', JSON.stringify(lib));
  }, { queue: [], hist: [], favs: [mk(1, 'alpha one', 30), mk(2, 'alpha two', 30), mk(3, 'bravo', 30)], later: [] });
  await p.reload({ waitUntil: 'domcontentloaded', timeout: 60000 });
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
  await p.waitForTimeout(1500);

  // Every text the screen offers about why the list looks like it does.
  const state = () => p.evaluate(() => {
    const txt = (el) => (el && el.getBoundingClientRect().height > 0 ? (el.textContent || '').replace(/\s+/g, ' ').trim() : '');
    const card = [...document.querySelectorAll('#favList .lib-empty')]
      .filter((e) => !e.classList.contains('fav-fold-row') && !e.querySelector('button'))
      .map((e) => (e.textContent || '').replace(/\s+/g, ' ').trim())
      .filter(Boolean);
    return { msg: txt(document.getElementById('libSearchMsg')), card: card, rows: [...document.querySelectorAll('#favList li.lib-item')].filter((li) => li.getBoundingClientRect().height > 0).length };
  });
  const type = async (v) => {
    await p.evaluate((q) => { const s = document.getElementById('libSearch'); s.value = q; s.dispatchEvent(new Event('input', { bubbles: true })); }, v);
    await p.waitForTimeout(600);
  };
  const click = async (sel) => {
    await p.evaluate((s) => { const b = document.querySelector(s); if (b) b.click(); }, sel);
    await p.waitForTimeout(700);
  };
  const exactlyOne = (s, name) => {
    const said = [s.msg, s.card.join(' ')].filter(Boolean);
    assert.equal(said.length, 1, name + ': exactly one sentence explains the screen (' + JSON.stringify(said) + ')');
    return said[0];
  };

  // 1. No query: the list is whole, nothing to explain.
  let s = await state();
  assert.equal(s.rows, 3, 'no query: three rows (' + s.rows + ')');
  assert.equal(s.msg, '', 'no query: the message line is silent (' + s.msg + ')');
  assert.deepEqual(s.card, [], 'no query: and so is the card (' + s.card.join(' | ') + ')');

  // 2. One match: the summary line does the talking, the card is not empty.
  await type('alpha one');
  s = await state();
  assert.equal(s.rows, 1, 'one match: one row (' + s.rows + ')');
  assert.match(s.msg, /Showing 1 of 3 matching rows/, 'one match: the summary counts it (' + s.msg + ')');
  assert.deepEqual(s.card, [], 'one match: no card line (' + s.card.join(' | ') + ')');

  // 3. No match, no chip: the list still holds its rows, so it has nothing of its own to say.
  await type('zzz');
  s = await state();
  assert.equal(await (async () => exactlyOne(s, 'no match'))(), 'Nothing matches. Try another word.', 'no match: the word is named once');

  // 4. Chip on and a word that matches nothing: one sentence, not two.
  await type('');
  await click('#favShortsBtn');
  await type('zzz');
  s = await state();
  assert.equal(await (async () => exactlyOne(s, 'chip plus no match'))(), 'Nothing matches. Try another word.',
    'chip plus no match: the search line says it, and the card adds nothing (' + JSON.stringify(s) + ')');
  assert.deepEqual(s.card, [], 'chip plus no match: no row is left behind in the card');

  // 5. Chip alone: the card explains itself, because the message line is silent.
  await type('');
  s = await state();
  assert.equal(s.msg, '', 'chip alone: the message line is silent (' + s.msg + ')');
  assert.equal(await (async () => exactlyOne(s, 'chip alone'))(), 'Everything here is a short clip. Turn Hide shorts off to see the full list.',
    'chip alone: the card names the chip (' + s.card.join(' | ') + ')');

  assert.deepEqual(errors, []);
  console.log('PASS one sentence per screen: the card stays silent when the search line already explains the miss');
}).catch((e) => { console.error(e); process.exitCode = 1; });

// With a chip on and a word that matches nothing, the list's own empty line blamed the chip: "No saved
// videos match these filters." over a screen the word had emptied. Turning the chip off would leave the
// search still matching nothing, so the advice led nowhere - the same false advice as blaming the word for
// a filter's work, in the other direction. A chip is the reason only when a row the word does match is
// hidden behind it; when the word matches nothing in the list, the line says so instead. Round 8976.
const assert = require('node:assert/strict');

const mk = (p, k, t, d) => ({ id: (p + String(k).padStart(4, '0') + 'abcdefghij').slice(0, 11), title: t, dur: d, ts: Date.now() - k * 60000 });

require('./round538-harness.cjs')(async ({ p, errors }) => {
  await p.evaluate((lib) => {
    localStorage.clear();
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', histCap395: 200 }));
    localStorage.setItem('vp-library.v1', JSON.stringify(lib));
  }, { queue: [], hist: [mk('h', 1, 'delta hist', 30)], favs: [mk('f', 1, 'alpha', 30), mk('f', 2, 'bravo', 30)], later: [mk('l', 1, 'echo later', 30)] });
  await p.reload({ waitUntil: 'domcontentloaded', timeout: 60000 });
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
  await p.waitForTimeout(1500);

  const look = (sel) => p.evaluate((s) => {
    const ul = document.querySelector(s);
    return {
      msg: (document.getElementById('libSearchMsg').textContent || '').replace(/\s+/g, ' ').trim(),
      empty: [...ul.querySelectorAll('.lib-empty')].filter((e) => e.getBoundingClientRect().height > 0).map((e) => (e.textContent || '').replace(/\s+/g, ' ').trim())
    };
  }, sel);
  const type = async (v) => {
    await p.evaluate((q) => { const s = document.getElementById('libSearch'); s.value = q; s.dispatchEvent(new Event('input', { bubbles: true })); }, v);
    await p.waitForTimeout(600);
  };
  const click = async (sel) => {
    await p.evaluate((s) => { const b = document.querySelector(s); if (b) b.click(); }, sel);
    await p.waitForTimeout(700);
  };

  await click('#favShortsBtn');
  let f = await look('#favList');
  assert.match(f.empty.join(' | '), /Everything here is a short clip/, 'with no search, the chip is the reason and says so (' + f.empty.join(' | ') + ')');

  // The word matches a row the chip hides: the chip is still the reason.
  await type('alpha');
  f = await look('#favList');
  assert.match(f.empty.join(' | '), /Everything here is a short clip/, 'a word that matches a hidden row leaves the chip as the reason (' + f.empty.join(' | ') + ')');
  assert.match(f.msg, /filters are on/, 'and the message blames the filters (' + f.msg + ')');

  // The word matches nothing: the chip is not the reason, and the line must not pretend it is.
  await type('zulu');
  f = await look('#favList');
  // Round 8983: the message line above already explains the miss, so the card draws no row of its own.
  assert.deepEqual(f.empty, [], 'a word that matches nothing leaves the card silent, because the search line above says it (' + f.empty.join(' | ') + ')');
  assert.doesNotMatch(f.empty.join(' | '), /Hide shorts|filters/, 'and the chip is not named for it');
  assert.equal(f.msg, 'Nothing matches. Try another word.', 'while the message above still names the word (' + f.msg + ')');

  // Clearing the box brings the chip's own line back.
  await type('');
  f = await look('#favList');
  assert.match(f.empty.join(' | '), /Everything here is a short clip/, 'clearing the box returns the chip line (' + f.empty.join(' | ') + ')');

  // The same rule in the other two lists.
  await click('#laterShortsBtn330');
  await type('zulu');
  const l = await look('#laterList');
  assert.deepEqual(l.empty, [], 'Watch later is silent for the same reason (' + l.empty.join(' | ') + ')');
  await click('#histShortsBtn');
  await type('zulu');
  const h = await look('#histList');
  assert.deepEqual(h.empty, [], 'and so is Recently watched (' + h.empty.join(' | ') + ')');

  assert.deepEqual(errors, []);
  console.log('PASS a word that matches nothing does not leave the chip holding the blame');
}).catch((e) => { console.error(e); process.exitCode = 1; });

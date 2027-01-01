// GUARD-BUDGET: 150 s - two boots (English then Hindi), one width each at 320 px
/* Round 16199 (lane w17): the queue's Share chip names the queue, the way its siblings do. */
const assert = require('node:assert/strict');
require('./local-fixture.cjs')();

const IDS = ['shareQueueBtn', 'laterShareBtn', 'favShareBtn282'];

const read = (p) => p.evaluate((ids) => {
  const out = {};
  ids.forEach(id => {
    const b = document.getElementById(id);
    if (!b) { out[id] = null; return; }
    const word = (b.textContent || '').trim();
    out[id] = { word, aria: b.getAttribute('aria-label'), name: (b.getAttribute('aria-label') || word || '').trim() };
  });
  return out;
}, IDS);

const bare = (s) => (s || '').replace(/^[^\p{L}\p{N}]+/u, '').replace(/[^\p{L}\p{N}]+$/u, '').trim();

const check = (got, lang) => {
  for (const id of IDS) assert.ok(got[id], `the ${id} chip is on the page in ${lang}`);
  const names = [];
  for (const id of IDS) {
    const c = got[id];
    const word = bare(c.word);
    assert.ok(word, `the ${id} chip has visible text in ${lang}`);
    assert.ok(c.name, `the ${id} chip carries an accessible name in ${lang}`);
    assert.ok(bare(c.name).length > word.length,
      `the ${id} chip's name says more than its own word in ${lang} ("${c.name}" vs "${c.word}")`);
    names.push(c.name);
  }
  assert.equal(new Set(names).size, names.length,
    `the three Share chips carry three different names in ${lang} (${JSON.stringify(names)})`);
  if (lang === 'en') {
    assert.ok(/queue/i.test(got.shareQueueBtn.name),
      `the queue's Share chip names the queue in en ("${got.shareQueueBtn.name}")`);
  } else {
    // in Hindi and Gujarati the label is the page's own sentence, so the check is that it carries the chip's own
    // visible word (no " - " join from the aria fixer) and no Latin letters (asserted below).
    assert.ok(got.shareQueueBtn.name.indexOf(bare(got.shareQueueBtn.word)) >= 0,
      `the queue's Share chip name carries its own word in ${lang} ("${got.shareQueueBtn.name}")`);
  }
  // the two sibling names are in the app's translation table, so they are not matched on English words here - the
  // checks above already require each to say more than its own word and all three to be different from each other.
  for (const id of ['laterShareBtn', 'favShareBtn282']) {
    assert.notEqual(bare(got[id].name), bare(got.shareQueueBtn.name),
      `the ${id} chip keeps its own name in ${lang} ("${got[id].name}")`);
  }
  if (lang !== 'en') {
    // a half-translated name is the thing this round is about: in Hindi and Gujarati all three names are in the
    // page's own script, with no Latin letters left in them.
    for (const id of IDS) {
      assert.ok(!/[A-Za-z]/.test(got[id].name),
        `the ${id} chip's name is fully ${lang} (${JSON.stringify(got[id].name)})`);
      assert.ok(got[id].name !== got[id].word,
        `the ${id} chip's name still says more than its own word in ${lang} ("${got[id].name}")`);
    }
  }
};

require('./round538-harness.cjs')(async ({ p, boot }) => {
  await p.setViewportSize({ width: 320, height: 900 });
  const now = Date.now();
  const seed = async (lang) => {
    await p.evaluate(({ lang, now }) => {
      localStorage.clear();
      localStorage.setItem('vp-tour.v1', '1');
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang, langPick360: true, lowFxHinted: true }));
      localStorage.setItem('vp-library.v1', JSON.stringify({
        queue: [{ id: 'dQw4w9WgXcQ', title: 'Queue row', dur: 600 }],
        favs: [{ id: 'dQw4w9WgXcQ', title: 'Fav row', dur: 600 }],
        later: [{ id: 'dQw4w9WgXcQ', title: 'Later row', dur: 600 }], qcur: null,
        hist: [{ id: 'dQw4w9WgXcQ', title: 'Hist row', t: 30, dur: 600, ts: now - 60000 }]
      }));
    }, { lang, now });
    await boot();
    await p.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 60000 });
    await p.waitForTimeout(1600);
    await p.evaluate(() => { document.querySelectorAll('details').forEach(d => { d.open = true; }); });
    await p.waitForTimeout(800);
  };

  const langs = process.env.W17LANG ? [process.env.W17LANG] : ['en', 'hi'];
  const seen = {};
  for (const lang of langs) {
    await seed(lang);
    const got = await read(p);
    check(got, lang);
    seen[lang] = got;
    await p.screenshot({ path: '/tmp/w17-sharequeue-' + lang + '-320.png' });
  }
  console.log('SHAREQ ' + JSON.stringify(seen).slice(0, 900));
});

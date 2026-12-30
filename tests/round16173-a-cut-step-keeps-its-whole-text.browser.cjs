// GUARD-BUDGET: 150 s - two boots (Hindi then Gujarati), one width each pass at 320 px
/* Round 16173 (lane w17): a step label the row has to cut answers a hover with the whole step. */
const assert = require('node:assert/strict');
require('./local-fixture.cjs')();

const read = (p) => p.evaluate(() => {
  const out = [];
  document.querySelectorAll('#gsList li > span').forEach(el => {
    if (el.getAttribute('aria-hidden') === 'true' || el.classList.contains('hint')) return;
    const text = (el.textContent || '').trim();
    if (!text) return;
    const cs = getComputedStyle(el);
    out.push({ text, len: text.length, w: el.clientWidth, sw: el.scrollWidth,
      cut: el.scrollWidth > el.clientWidth + 1, title: el.getAttribute('title'),
      ws: cs.whiteSpace, ell: cs.textOverflow, h: Math.round(el.getBoundingClientRect().height) });
  });
  return out;
});

require('./round538-harness.cjs')(async ({ p, boot }) => {
  await p.setViewportSize({ width: 320, height: 900 });
  const seed = async (lang) => {
    await p.evaluate((lang) => {
      localStorage.clear();
      localStorage.setItem('vp-tour.v1', '1');
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang, langPick360: true, lowFxHinted: true }));
      localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [{ id: 'dQw4w9WgXcQ', title: 'Queue row', dur: 600 }], favs: [], later: [], qcur: null, hist: [] }));
    }, lang);
    await boot();
    await p.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 60000 });
    await p.waitForTimeout(1600);
    await p.evaluate(() => { document.querySelectorAll('details').forEach(d => { d.open = true; }); });
    await p.waitForTimeout(800);
  };

  // Hindi: the step that is cut carries its whole text as a title, and keeps the row's shape
  await seed('hi');
  const hi = await read(p);
  assert.ok(hi.length >= 6, `the guided steps are on the page in Hindi (${hi.length})`);
  const cutHi = hi.filter(s => s.cut);
  assert.ok(cutHi.length >= 1, `at 320 px in Hindi at least one step is cut, which is the case this round answers (${JSON.stringify(hi.map(s => [s.w, s.sw]))})`);
  for (const s of cutHi) {
    assert.equal(s.title, s.text, `a cut step carries its whole text as its title (${s.len} characters)`);
  }
  for (const s of hi) {
    assert.equal(s.ws, 'nowrap', `the step still keeps to one line, as round 15160 left it (${s.ws})`);
    assert.equal(s.ell, 'ellipsis', `the step still ends in an ellipsis when it is cut (${s.ell})`);
    assert.ok(s.h <= 30, `the step is still one line high (${s.h} px)`);
  }
  await p.screenshot({ path: '/tmp/w17-step-hi-320.png' });

  // Gujarati: nothing is cut here, so no label carries a title it does not need
  await seed('gu');
  const gu = await read(p);
  assert.ok(gu.length >= 6, `the guided steps are on the page in Gujarati (${gu.length})`);
  for (const s of gu) {
    if (!s.cut) assert.equal(s.title, null, `a step that fits carries no title (${s.text.slice(0, 20)})`);
    else assert.equal(s.title, s.text, `a cut Gujarati step carries its whole text as its title (${s.text.slice(0, 20)})`);
  }
  await p.screenshot({ path: '/tmp/w17-step-gu-320.png' });

  console.log('STEP ' + JSON.stringify({ hiCut: cutHi.map(s => ({ len: s.len, w: s.w, sw: s.sw })), hiCount: hi.length, guCount: gu.length, guCut: gu.filter(s => s.cut).length }).slice(0, 800));
});

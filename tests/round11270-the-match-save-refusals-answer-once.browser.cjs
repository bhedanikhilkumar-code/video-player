// Run: node tests/round11270-the-match-save-refusals-answer-once.browser.cjs
// Round 11270: under Save matches as playlist, the refusal for a name that already exists and the refusal for the 30-playlist
// cap each answered on the card's status line AND on a fail toast with the same words - while the refusal three lines above
// them, for a search that matches nothing, answers on the toast alone. The press is made in the library, where the card line
// is not in view, so the toast is this flow's channel and the card line was the extra one.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  const seed = (playlists, favs) => p.evaluate(({ playlists, favs }) => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-playlists.v1', JSON.stringify(playlists));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: favs, later: [], hist: [] }));
  }, { playlists, favs });
  const said = () => p.evaluate(() => ({
    card: ((document.getElementById('plMsg') || {}).textContent || '').trim(),
    toast: ((document.querySelector('#vpToast .vp-toast-text3391') || {}).textContent || '').trim()
  }));
  const search = (q) => p.evaluate((q) => {
    const s = document.getElementById('libSearch');
    if (!s) return 'no search box';
    s.value = q; s.dispatchEvent(new Event('input', { bubbles: true }));
    const b = document.getElementById('libPlMatchBtn');
    if (b) b.hidden = false;
    return b ? 'ready' : 'no chip';
  }, q);
  const openChip = () => p.evaluate(() => {
    const b = document.getElementById('libPlMatchBtn');
    if (!b) return 'no chip'; b.click(); return 'clicked';
  });
  const answerAsk = async (value) => {
    for (let i = 0; i < 30; i++) {
      if (await p.evaluate(() => !!document.querySelector('#vpAskBg .vp-ask-in'))) break;
      await p.waitForTimeout(100);
    }
    return p.evaluate((value) => {
      const inp = document.querySelector('#vpAskBg .vp-ask-in');
      if (!inp) return 'no ask';
      inp.value = String(value); inp.dispatchEvent(new Event('input', { bubbles: true }));
      const ok = Array.prototype.slice.call(document.querySelectorAll('#vpAskBg .vp-ask-row .chip')).filter(b => (b.textContent || '').trim() === 'Save')[0];
      if (!ok) return 'no Save'; ok.click(); return 'answered';
    }, value);
  };
  const settle = async (before) => {
    for (let i = 0; i < 30; i++) {
      const now = await said();
      if (now.toast || now.card !== before.card) return now;
      await p.waitForTimeout(100);
    }
    return said();
  };
  const channels = (before, after, word) => [
    after.card.indexOf(word) >= 0 && after.card !== before.card ? 'card' : '',
    after.toast.indexOf(word) >= 0 ? 'toast' : ''
  ].filter(Boolean);

  await seed([{ name: 'Mix', items: [{ id: 'bbbbbbbbbbb', title: 'Two' }] }], [{ id: 'bbbbbbbbbbb', title: 'Two' }]);
  await boot();
  await p.waitForFunction(() => window.__vpMainOk325);
  assert.equal(await search('two'), 'ready', 'the search finds the saved video and offers the chip');
  let before = await said();
  assert.equal(await openChip(), 'clicked', 'the Save matches as playlist chip is there');
  assert.equal(await answerAsk('Mix'), 'answered', 'the ask is answered with a taken name');
  let after = await settle(before);
  assert.deepEqual(channels(before, after, 'A playlist with that name already exists'), ['toast'], 'one press, one channel, the toast this flow uses: ' + JSON.stringify(after));

  const many = [];
  for (let i = 0; i < 30; i++) many.push({ name: 'P' + i, items: [{ id: 'bbbbbbbbbbb', title: 'Two' }] });
  await seed(many, [{ id: 'bbbbbbbbbbb', title: 'Two' }]);
  await p.evaluate(() => window.location.reload());
  await p.waitForFunction(() => window.__vpMainOk325);
  await p.waitForTimeout(600);
  assert.equal(await search('two'), 'ready', 'the chip is there with the cap reached');
  before = await said();
  assert.equal(await openChip(), 'clicked', 'the chip is pressed');
  assert.equal(await answerAsk('Fresh name'), 'answered', 'the ask is answered with a new name');
  after = await settle(before);
  assert.deepEqual(channels(before, after, 'You can keep up to'), ['toast'], 'one press, one channel, the toast this flow uses: ' + JSON.stringify(after));

  assert.deepEqual(errors, []);
  console.log('PASS the two match-save refusals answer once, on the toast this flow uses');
}).catch(e => { console.error(e); process.exitCode = 1; });

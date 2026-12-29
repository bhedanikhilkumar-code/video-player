// Run: node tests/round10177-one-press-one-answer-on-four-controls.browser.cjs
// Round 10177: four controls on the playlist card answered one press twice - on the card's own line and on the toast, in different
// words: Reverse order, Sort A-Z, To Watch later and Play. The card's rule, now written down, is that a press answers once: the card
// line for the playlist's own state, the toast for anything carrying an Undo, never both. These four all carry an Undo, so the toast
// is the answer and the card line stays as it was.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-playlists.v1', JSON.stringify([{ name: 'Mix', items: [
      { id: 'aaaaaaaaaaa', title: 'Zeta' }, { id: 'bbbbbbbbbbb', title: 'Alpha' }, { id: 'ccccccccccc', title: 'Mike' }
    ] }]));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], later: [], hist: [] }));
  });
  await boot();
  await p.waitForFunction(() => window.__vpMainOk325);
  const line = () => p.evaluate(() => (document.getElementById('plMsg') || {}).textContent.trim());
  const toast = () => p.evaluate(() => ((document.querySelector('#vpToast .vp-toast-text3391') || document.getElementById('vpToast') || {}).textContent || '').trim());
  const press = async (label) => {
    await p.evaluate(() => { const t = document.getElementById('vpToast'); if (t) { t.classList.remove('show'); t.textContent = ''; } });
    const before = { line: await line(), toast: await toast() };
    const r = await p.evaluate((l) => {
      const btns = Array.prototype.slice.call(document.querySelectorAll('#plList button'));
      const b = btns.filter(x => (x.textContent || '').trim() === l)[0] || btns.filter(x => (x.getAttribute('aria-label') || '').indexOf(l) >= 0)[0];
      if (!b) return 'missing';
      b.click(); return 'clicked';
    }, label);
    assert.equal(r, 'clicked', 'the "' + label + '" control is there to press');
    await p.waitForTimeout(900);
    return { before: before, after: { line: await line(), toast: await toast() } };
  };

  for (const site of [
    { label: 'Reverse order', names: /reversed/i },
    // Round 13509 (w9): the chip has said "Sort A to Z" since round 12503 - the app's own comment records the rename - so the
    // guard presses the label the page carries rather than the one it used to carry. The answer it asserts is unchanged.
    { label: 'Sort A to Z', names: /sorted A to Z/i },
    { label: 'To Watch later', names: /Parked in Watch later/i },
    { label: 'Play', names: /Playing/i }
  ]) {
    const r = await press(site.label);
    assert.match(r.after.toast, site.names, site.label + ': the answer is on the toast and names what changed (' + JSON.stringify(r.after.toast) + ')');
    assert.equal(r.after.line, r.before.line, site.label + ': and the card line did not answer a second time (' + JSON.stringify(r.after.line) + ')');
  }

  assert.deepEqual(errors, []);
  console.log('PASS four playlist controls answer one press once, on the channel that carries their Undo');
}).catch(e => { console.error(e); process.exitCode = 1; });

// Run: node tests/round11255-three-prompting-chips-answer-once.browser.cjs
// Round 11255: Merge into, Split and Keep first each ask a question before they act, and each then answered the press on
// both channels - the card's status line and a toast carrying the Undo. The toast is the answer wherever it carries an
// Undo, and it now carries every fact the card line carried, so one press says one thing and says all of it.
// The ask is #vpAskBg: its input is .vp-ask-in and its buttons are Cancel and Save in .vp-ask-row.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  const seed = (playlists, lib) => p.evaluate(({ playlists, lib }) => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-playlists.v1', JSON.stringify(playlists));
    localStorage.setItem('vp-library.v1', JSON.stringify(lib || { queue: [], favs: [], later: [], hist: [] }));
  }, { playlists, lib });
  const said = () => p.evaluate(() => ({
    card: ((document.getElementById('plMsg') || {}).textContent || '').trim(),
    toast: ((document.querySelector('#vpToast .vp-toast-text3391') || {}).textContent || '').trim(),
    undo: !!document.querySelector('#vpToast .vp-undo')
  }));
  const store = () => p.evaluate(() => { try { return JSON.parse(localStorage.getItem('vp-playlists.v1') || '[]').map(p => p.name + ':' + (p.items || []).map(x => x.id).join('+')); } catch (e) { return ['unreadable']; } });
  const press = (label) => p.evaluate((label) => {
    const b = Array.prototype.slice.call(document.querySelectorAll('#plList button'))
      .filter(x => (x.textContent || '').trim() === label || (x.getAttribute('aria-label') || '') === label)[0];
    if (!b) return 'no ' + label; b.click(); return 'clicked';
  }, label);
  const answerAsk = async (value) => {
    for (let i = 0; i < 30; i++) {
      const open = await p.evaluate(() => !!document.querySelector('#vpAskBg .vp-ask-in'));
      if (open) break;
      await p.waitForTimeout(100);
    }
    return p.evaluate((value) => {
      const inp = document.querySelector('#vpAskBg .vp-ask-in');
      if (!inp) return 'no ask';
      if (value !== null && value !== undefined) { inp.value = String(value); inp.dispatchEvent(new Event('input', { bubbles: true })); }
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

  await seed([{ name: 'Mix', items: [{ id: 'bbbbbbbbbbb', title: 'Two' }] },
              { name: 'Other', items: [{ id: 'ccccccccccc', title: 'Three' }] }]);
  await boot();
  await p.waitForFunction(() => window.__vpMainOk325);
  let before = await said();
  assert.equal(await press('Merge into: Mix'), 'clicked', 'the Merge into chip is there');
  assert.equal(await answerAsk(null), 'answered', 'the ask is answered');
  let after = await settle(before);
  assert.deepEqual(channels(before, after, 'Videos merged'), ['toast'], 'one press, one channel, the one with the Undo: ' + JSON.stringify(after));
  assert.match(after.toast, /Mix/, 'the answer names the playlist that merged: ' + JSON.stringify(after.toast));
  assert.match(after.toast, /Other/, 'and the one it merged into: ' + JSON.stringify(after.toast));
  assert.equal(after.undo, true, 'and carries the Undo: ' + JSON.stringify(after));

  await seed([{ name: 'Mix', items: ['bbbbbbbbbbb', 'ccccccccccc', 'ddddddddddd', 'eeeeeeeeeee'].map((id, i) => ({ id, title: 'T' + i })) }]);
  await p.evaluate(() => window.location.reload());
  await p.waitForFunction(() => window.__vpMainOk325);
  await p.waitForTimeout(600);
  before = await said();
  assert.equal(await press('Split: Mix'), 'clicked', 'the Split chip is there');
  assert.equal(await answerAsk(null), 'answered', 'the ask is answered');
  after = await settle(before);
  assert.equal((await store()).length, 2, 'the playlist really split in two: ' + JSON.stringify(await store()));
  assert.deepEqual(channels(before, after, 'Playlist split'), ['toast'], 'one press, one channel, the one with the Undo: ' + JSON.stringify(after));
  assert.match(after.toast, /Mix/, 'the answer names the playlist: ' + JSON.stringify(after.toast));
  assert.equal(after.undo, true, 'and carries the Undo: ' + JSON.stringify(after));

  await seed([{ name: 'Mix', items: ['bbbbbbbbbbb', 'ccccccccccc', 'ddddddddddd', 'eeeeeeeeeee'].map((id, i) => ({ id, title: 'T' + i })) }]);
  await p.evaluate(() => window.location.reload());
  await p.waitForFunction(() => window.__vpMainOk325);
  await p.waitForTimeout(600);
  before = await said();
  assert.equal(await press('Keep first: Mix'), 'clicked', 'the Keep first chip is there');
  assert.equal(await answerAsk(3), 'answered', 'the ask is answered with three');
  after = await settle(before);
  assert.deepEqual(await store(), ['Mix:bbbbbbbbbbb+ccccccccccc+ddddddddddd'], 'three videos stayed: ' + JSON.stringify(await store()));
  assert.deepEqual(channels(before, after, 'Kept the first videos'), ['toast'], 'one press, one channel, the one with the Undo: ' + JSON.stringify(after));
  assert.match(after.toast, /Mix/, 'the answer names the playlist: ' + JSON.stringify(after.toast));
  assert.equal(after.undo, true, 'and carries the Undo: ' + JSON.stringify(after));

  assert.deepEqual(errors, []);
  console.log('PASS Merge into, Split and Keep first each answer once, on the toast that carries the Undo');
}).catch(e => { console.error(e); process.exitCode = 1; });

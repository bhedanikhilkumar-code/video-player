// Run: node tests/round11322-the-undo-restores-in-the-three-press-guard.browser.cjs
// Round 11233: three chips on the playlist card answered one press on both channels - the card's status line and a toast
// carrying the Undo. Remove watched, Remove duplicates and To top. The toast is the answer wherever it carries an Undo,
// and it takes the facts the card line added (the playlist's name), so one press says one thing and says all of it.
// The card's status line is never empty at rest - it holds a standing hint - so every "did the card line answer?" here is
// a before-and-after, not a read of the line.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  const seed = (playlists, hist) => p.evaluate(({ playlists, hist }) => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-playlists.v1', JSON.stringify(playlists));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], later: [], hist: hist || [] }));
  }, { playlists, hist });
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
  const undo = async () => {
    for (let i = 0; i < 20; i++) {
      const r = await p.evaluate(() => { const b = document.querySelector('#vpToast .vp-undo'); if (!b) return 'no'; b.click(); return 'clicked'; });
      if (r === 'clicked') return 'clicked';
      await p.waitForTimeout(100);
    }
    return 'no undo';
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

  // A. Remove watched - the watched videos come out, the toast carries the count, the name and the Undo.
  await seed([{ name: 'Mix', items: [{ id: 'bbbbbbbbbbb', title: 'Two' }, { id: 'ccccccccccc', title: 'Three' }, { id: 'ddddddddddd', title: 'Four' }] }],
    [{ id: 'bbbbbbbbbbb', done: true }, { id: 'ccccccccccc', done: true }]);
  await boot();
  await p.waitForFunction(() => window.__vpMainOk325);
  let before = await said();
  assert.equal(await press('Remove watched'), 'clicked', 'the Remove watched chip is there to press');
  let after = await settle(before);
  assert.deepEqual(await store(), ['Mix:ddddddddddd'], 'the watched videos came out: ' + JSON.stringify(await store()));
  assert.deepEqual(channels(before, after, 'Removed watched videos'), ['toast'], 'one press, one channel, the one with the Undo: ' + JSON.stringify(after));
  assert.match(after.toast, /2/, 'the answer says how many came out: ' + JSON.stringify(after.toast));
  assert.match(after.toast, /Mix/, 'and names the playlist, as the card line did: ' + JSON.stringify(after.toast));
  assert.equal(after.undo, true, 'and the answer carries the Undo for the press: ' + JSON.stringify(after));
  const clicked = await p.evaluate(() => { const b = document.querySelector('#vpToast .vp-undo'); if (!b) return 'no undo'; b.click(); return 'clicked'; });
  assert.equal(clicked, 'clicked', 'PROBE the Undo clicks in the three-press file: ' + clicked);
  await p.waitForTimeout(900);
  assert.deepEqual(await store(), ['Mix:bbbbbbbbbbb+ccccccccccc+ddddddddddd'], 'PROBE the Undo restores: ' + JSON.stringify(await store()));

  // B. Remove duplicates - the copy comes out, the toast carries the count, the name and the Undo.
  await seed([{ name: 'Dup', items: [{ id: 'bbbbbbbbbbb', title: 'Two' }, { id: 'bbbbbbbbbbb', title: 'Two' }, { id: 'ccccccccccc', title: 'Three' }] }], []);
  await p.evaluate(() => window.location.reload());
  await p.waitForFunction(() => window.__vpMainOk325);
  await p.waitForTimeout(600);
  before = await said();
  assert.equal(await press('Remove duplicates'), 'clicked', 'the Remove duplicates chip is there to press');
  after = await settle(before);
  assert.deepEqual(await store(), ['Dup:bbbbbbbbbbb+ccccccccccc'], 'the duplicate came out: ' + JSON.stringify(await store()));
  assert.deepEqual(channels(before, after, 'Duplicates removed'), ['toast'], 'one press, one channel, the one with the Undo: ' + JSON.stringify(after));
  assert.match(after.toast, /1/, 'the answer says how many came out: ' + JSON.stringify(after.toast));
  assert.match(after.toast, /Dup/, 'and names the playlist: ' + JSON.stringify(after.toast));
  assert.equal(after.undo, true, 'and the answer carries the Undo for the press: ' + JSON.stringify(after));

  // C. To top - the playlist moves, the toast carries the name and the sort note the card line carried.
  await seed([{ name: 'Mix', items: [{ id: 'bbbbbbbbbbb', title: 'Two' }] }, { name: 'Dup', items: [{ id: 'ccccccccccc', title: 'Three' }] }], []);
  await p.evaluate(() => window.location.reload());
  await p.waitForFunction(() => window.__vpMainOk325);
  await p.waitForTimeout(600);
  before = await said();
  assert.equal(await press('To top: Dup'), 'clicked', 'the To top chip is there to press');
  after = await settle(before);
  const names = await p.evaluate(() => Array.prototype.slice.call(document.querySelectorAll('#plList .pl-name')).map(n => (n.textContent || '').trim()));
  assert.equal(names[0], 'Dup', 'the playlist moved to the top: ' + JSON.stringify(names));
  assert.deepEqual(channels(before, after, 'Moved to the top'), ['toast'], 'one press, one channel, the one with the Undo: ' + JSON.stringify(after));
  assert.match(after.toast, /Dup/, 'the answer names the playlist: ' + JSON.stringify(after.toast));
  assert.equal(after.undo, true, 'and the answer carries the Undo for the press: ' + JSON.stringify(after));

  assert.deepEqual(errors, []);
  console.log('PASS Remove watched, Remove duplicates and To top each answer once, on the toast that carries the Undo');
}).catch(e => { console.error(e); process.exitCode = 1; });

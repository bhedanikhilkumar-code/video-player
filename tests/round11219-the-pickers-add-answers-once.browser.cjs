// Run: node tests/round11219-the-pickers-add-answers-once.browser.cjs
// Round 11219: the picker's Add said the same thing twice for one press - plSay on the playlist card's line and a toast
// with the same words, neither carrying an Undo. The card's convention (round 10177) is one answer per press: the card
// line for the playlist's own state, the toast only when it carries an Undo. This press changes the playlist's state, so
// the card line is its answer. The guard counts the channels that name the playlist for one press, and pins which one.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-playlists.v1', JSON.stringify([{ name: 'gym', items: [{ id: 'bbbbbbbbbbb', title: 'Two' }] }]));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], later: [], hist: [] }));
  });
  await boot();
  await p.waitForFunction(() => window.__vpMainOk325);
  const said = () => p.evaluate(() => ({
    card: ((document.getElementById('plMsg') || {}).textContent || '').trim(),
    toast: ((document.querySelector('#vpToast .vp-toast-text3391') || {}).textContent || '').trim()
  }));
  const store = () => p.evaluate(() => { try { return JSON.parse(localStorage.getItem('vp-playlists.v1') || '[]').map(p => p.name + ':' + (p.items || []).map(x => x.id).join('+')); } catch (e) { return ['unreadable']; } });

  await p.evaluate(() => { document.getElementById('linkInput').value = 'https://youtu.be/aaaaaaaaaaa'; });
  await p.click('#loadBtn');
  await p.waitForTimeout(1300);
  await p.evaluate(() => window.scrollTo(0, 3000));
  await p.waitForTimeout(900);
  await p.evaluate(() => {
    const s = document.getElementById('plPick');
    const o = Array.prototype.slice.call(s.options).filter(x => (x.textContent || '').indexOf('gym') === 0)[0];
    if (o) s.value = o.value;
  });
  await p.evaluate(() => document.getElementById('plAddCurBtn').click());
  await p.waitForTimeout(900);
  const a = await said();
  const naming = [a.card.indexOf('gym') >= 0 ? 'card' : '', a.toast.indexOf('gym') >= 0 ? 'toast' : ''].filter(Boolean);
  assert.deepEqual(await store(), ['gym:bbbbbbbbbbb+aaaaaaaaaaa'], 'the press lands in the playlist: ' + JSON.stringify(await store()));
  assert.deepEqual(naming, ['card'], 'one press answers once, on the card line: ' + JSON.stringify(a));

  assert.deepEqual(errors, []);
  console.log('PASS the picker\'s Add answers once, on the card line');
}).catch(e => { console.error(e); process.exitCode = 1; });

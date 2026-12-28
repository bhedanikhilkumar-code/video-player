// Run: node tests/round10179-the-picker-keeps-the-playlist-that-was-chosen.browser.cjs
// Round 10179: the Add to playlist picker remembered the chosen playlist as a position in the list. Another tab saving a
// playlist reorders this tab's list under it, so a choice made ten minutes ago moved to a different playlist without a
// word - measured: "hindi" chosen, the other tab added "news" above it, and the select went on to say news. The choice is
// kept by the playlist's name now, and this guard pins it the way a person would notice it: the select still says the
// playlist that was chosen, and the press that follows adds the video to that playlist and names it.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-playlists.v1', JSON.stringify([
      { name: 'gym', items: [{ id: 'bbbbbbbbbbb', title: 'Two' }] },
      { name: 'hindi', items: [{ id: 'ccccccccccc', title: 'Three' }] }
    ]));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], later: [], hist: [] }));
  });
  await boot();
  await p.waitForFunction(() => window.__vpMainOk325);
  const pick = () => p.evaluate(() => {
    const s = document.getElementById('plPick');
    if (!s) return { value: '', shown: 'no picker', opts: [] };
    return { value: s.value, shown: s.selectedOptions[0] ? (s.selectedOptions[0].textContent || '').trim() : '', opts: Array.prototype.slice.call(s.options).map(o => (o.textContent || '').trim()) };
  });
  const cards = () => p.evaluate(() => Array.prototype.slice.call(document.querySelectorAll('#plList .pl-name')).map(n => (n.textContent || '').trim()));
  const store = () => p.evaluate(() => { try { return JSON.parse(localStorage.getItem('vp-playlists.v1') || '[]').map(p => p.name + ':' + (p.items || []).map(x => x.id).join('+')); } catch (e) { return ['unreadable']; } });
  const toastText = () => p.evaluate(() => { const t = document.querySelector('#vpToast .vp-toast-text3391'); return t ? (t.textContent || '').trim() : ''; });
  const otherTab = (list) => p.evaluate((list) => {
    const next = JSON.stringify(list);
    localStorage.setItem('vp-playlists.v1', next);
    window.dispatchEvent(new StorageEvent('storage', { key: 'vp-playlists.v1', newValue: next }));
  }, list);
  const choose = (name) => p.evaluate((name) => {
    const s = document.getElementById('plPick');
    const o = Array.prototype.slice.call(s.options).filter(x => (x.textContent || '').trim().indexOf(name + ' ') === 0)[0];
    if (!o) return 'no such option'; s.value = o.value; return (o.textContent || '').trim();
  }, name);

  await p.evaluate(() => { document.getElementById('linkInput').value = 'https://youtu.be/aaaaaaaaaaa'; });
  await p.click('#loadBtn');
  await p.waitForTimeout(1300);
  await p.evaluate(() => window.scrollTo(0, 3000));
  await p.waitForTimeout(900);

  assert.deepEqual((await pick()).opts.map(o => o.replace(/ \(\d+\)$/, '')), await cards(), 'the picker lists the playlists in the order the cards do');

  assert.equal(await choose('hindi'), 'hindi (1)', 'hindi is there to choose');
  assert.match((await pick()).shown, /^hindi/, 'the picker says hindi: ' + JSON.stringify(await pick()));

  await otherTab([
    { name: 'news', items: [{ id: 'ddddddddddd', title: 'Four' }] },
    { name: 'gym', items: [{ id: 'bbbbbbbbbbb', title: 'Two' }] },
    { name: 'hindi', items: [{ id: 'ccccccccccc', title: 'Three' }] }
  ]);
  await p.waitForTimeout(900);
  assert.deepEqual(await cards(), ['gym', 'news', 'hindi'], 'the cards took the other tab\'s playlist: ' + JSON.stringify(await cards()));
  const after = await pick();
  assert.match(after.shown, /^hindi/, 'the picker still says the playlist that was chosen, not the one that took its place: ' + JSON.stringify(after));
  assert.deepEqual(after.opts.map(o => o.replace(/ \(\d+\)$/, '')), await cards(), 'and it lists them in the cards\' order: ' + JSON.stringify(after.opts));

  await p.evaluate(() => document.getElementById('plAddCurBtn').click());
  await p.waitForTimeout(900);
  assert.deepEqual(await store(), ['gym:bbbbbbbbbbb', 'news:ddddddddddd', 'hindi:ccccccccccc+aaaaaaaaaaa'],
    'the video landed in the chosen playlist, and in no other: ' + JSON.stringify(await store()));
  assert.match(await toastText(), /Added to "hindi"/, 'and the answer names the chosen playlist: ' + JSON.stringify(await toastText()));

  assert.deepEqual(errors, []);
  console.log('PASS the picker keeps the playlist that was chosen when the list reorders under it');
}).catch(e => { console.error(e); process.exitCode = 1; });

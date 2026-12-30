// Round 12784 (playlists lane): the Compare panel remembered the playlist it was pointed at as a position in the list,
// so another tab saving a playlist made it name one playlist and compare against another. This guard reads the panel the
// way a person does: the group the panel heads with a playlist's name must hold that playlist's videos.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-playlists.v1', JSON.stringify([
      { name: 'gym', items: [{ id: 'bbbbbbbbbbb', title: 'Two' }] },
      { name: 'hindi', items: [{ id: 'ccccccccccc', title: 'Three' }] },
      { name: 'news', items: [{ id: 'ddddddddddd', title: 'Four' }] }
    ]));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], later: [], hist: [] }));
  });
  await boot();
  await p.waitForFunction(() => window.__vpMainOk325);
  await p.evaluate(() => {
    const b = document.querySelector('[aria-label="Compare: gym"]');
    if (!b) throw new Error('no Compare chip on gym');
    b.click();
  });
  await p.waitForSelector('#plCompare202', { timeout: 5000 });
  const read = () => p.evaluate(() => {
    const d = document.getElementById('plCompare202');
    if (!d) return { gone: true };
    const s = document.getElementById('plCompareSelect202');
    return {
      shown: s && s.selectedOptions[0] ? s.selectedOptions[0].textContent.trim() : '',
      opts: s ? Array.prototype.slice.call(s.options).map(o => o.textContent.trim()) : [],
      heads: Array.prototype.slice.call(d.querySelectorAll('h3')).map(h => h.textContent.trim()),
      lists: Array.prototype.slice.call(d.querySelectorAll('ul')).map(u => Array.prototype.slice.call(u.children).map(li => li.textContent.trim()))
    };
  });
  const pick = (label) => p.evaluate((label) => {
    const s = document.getElementById('plCompareSelect202');
    const o = Array.prototype.slice.call(s.options).filter(x => x.textContent.trim() === label)[0];
    if (!o) return 'no such option';
    s.value = o.value;
    s.dispatchEvent(new Event('change', { bubbles: true }));
    return o.textContent.trim();
  }, label);
  await pick('hindi');
  await p.waitForTimeout(300);
  const opened = await read();
  console.log('picked hindi: ' + JSON.stringify(opened));
  assert.ok(opened.heads.some(h => h.indexOf('hindi') >= 0), 'the panel compares against the playlist it names: ' + JSON.stringify(opened.heads));
  const otherTab = (list) => p.evaluate((list) => {
    const next = JSON.stringify(list);
    localStorage.setItem('vp-playlists.v1', next);
    window.dispatchEvent(new StorageEvent('storage', { key: 'vp-playlists.v1', newValue: next }));
  }, list);
  await otherTab([
    { name: 'news', items: [{ id: 'ddddddddddd', title: 'Four' }] },
    { name: 'gym', items: [{ id: 'bbbbbbbbbbb', title: 'Two' }] },
    { name: 'hindi', items: [{ id: 'ccccccccccc', title: 'Three' }] }
  ]);
  await p.waitForTimeout(900);
  console.log('after the other tab saved: ' + JSON.stringify(await read()));
  await pick('news');
  await p.waitForTimeout(300);
  const after = await read();
  console.log('picked news: ' + JSON.stringify(after));
  assert.ok(after.heads.some(h => h.indexOf('news') >= 0),
    'the comparison is against the playlist the panel names: the panel says ' + JSON.stringify(after.shown) + ' and compared ' + JSON.stringify(after.heads));
  const newsGroup = after.lists[after.heads.findIndex(h => h.indexOf('news') >= 0)] || [];
  assert.ok(newsGroup.indexOf('Four') >= 0, 'the group headed news holds news own video: ' + JSON.stringify(newsGroup));
});

// Round 13376 (playlists lane, UI): two cuts in the playlists card lose whole playlists - the save path's merge with another
// tab, and the storage listener's own repair - and only the first said anything. The repair cut to 30 in silence, so a
// playlist could vanish while the person was not even saving. This guard drives both cuts for real and proves three things
// about the one sentence they now share: it names the playlists that went, it is not repeated for the same set, and it IS
// said for a different set (a dedupe that swallowed a new loss would look like it was working).
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  const seed = (pls) => p.evaluate((list) => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [{ id: 'aaaaaaaaaaa', title: 'One', ts: Date.now(), t: 0, dur: 60 }], favs: [], later: [], hist: [] }));
    localStorage.setItem('vp-playlists.v1', JSON.stringify(list));
  }, pls);
  const many = (prefix, n) => { const out = []; for (let i = 1; i <= n; i++) out.push({ name: prefix + i, items: [] }); return out; };
  await seed([]);
  await boot();
  await p.waitForFunction(() => window.__vpMainOk325);
  await p.waitForTimeout(800);
  // The toast's own sentence goes into a span inside #vpToast, not into the element's own text, and window.toast is only
  // the export - the app's internal calls use the function declaration. So this records what the toast REGION renders:
  // every mutation of its subtree whose text names the cap. A repeat would render again (the app forces one with a
  // zero-width space), so a count of renders is a count of things said. The header says that is what is measured.
  await p.evaluate(() => {
    window.__vpToasts = [];
    // Observed on the body and re-queried each time: the toast element is created on first use, and a node held here
    // would go deaf the moment the app replaced it.
    let last = '';
    new MutationObserver(() => {
      const host = document.getElementById('vpToast');
      if (!host) return;
      const t = (host.textContent || '').replace(/\u200b/g, '').trim();
      if (!/keeps 30 at most/.test(t) || t === last) return;
      last = t;
      window.__vpToasts.push(t);
    }).observe(document.body, { childList: true, subtree: true, characterData: true });
  });
  const cutLines = () => p.evaluate(() => (window.__vpToasts || []).filter((m) => /keeps 30 at most/.test(m)));
  const push = (list) => p.evaluate(async (l) => {
    const val = JSON.stringify(l);
    localStorage.setItem('vp-playlists.v1', val);
    window.dispatchEvent(new StorageEvent('storage', { key: 'vp-playlists.v1', newValue: val, oldValue: '[]', storageArea: localStorage }));
    await new Promise((r) => setTimeout(r, 600));
  }, list);

  // 1. The listener's repair: 31 in the store, none in this tab, so the merge cuts one - and it must say which one.
  await push(many('L', 31));
  const first = await cutLines();
  console.log('READING repair-cut: ' + JSON.stringify(first));
  assert.equal(first.length, 1, 'the repair that drops a playlist says so: ' + JSON.stringify(first));
  assert.match(first[0], /keeps 30 at most - L\d+ was left out of the list\./, 'and names the playlist it dropped: ' + JSON.stringify(first[0]));

  // The toast queue holds one note at a time, so each case waits for the screen to clear before the next one pushes.
  await p.waitForTimeout(4500);
  // 2. The same set dropped again is the same news and is not repeated.
  await push(many('L', 31));
  const second = await cutLines();
  console.log('READING same-set-again: ' + JSON.stringify(second));
  assert.equal(second.length, 1, 'the same loss is not said twice: ' + JSON.stringify(second));

  await p.waitForTimeout(4500);
  // 3. A different set is news, and is said.
  await push(many('M', 32));
  const third = await cutLines();
  console.log('READING different-set: ' + JSON.stringify(third));
  assert.equal(third.length, 2, 'a different loss is said: ' + JSON.stringify(third));
  assert.match(third[1], /keeps 30 at most - M\d+ and 1 more were left out of the list\./, 'and names it: ' + JSON.stringify(third[1]));

  // 4. The save path's own merge, driven by a real Save: 31 in the store, one saved from this tab, so two go.
  // 4. The save path needs a page that holds fewer than 30 playlists, or the Save is refused before the merge runs -
  // which is why this case reloads: seed the store empty, boot, then put 31 in it and save one from the tab.
  await seed([]);
  await boot();
  await p.waitForFunction(() => window.__vpMainOk325);
  await p.waitForTimeout(800);
  await p.evaluate(() => {
    window.__vpToasts = [];
    let last = '';
    new MutationObserver(() => {
      const host = document.getElementById('vpToast');
      if (!host) return;
      const t = (host.textContent || '').replace(/\u200b/g, '').trim();
      if (!/keeps 30 at most/.test(t) || t === last) return;
      last = t;
      window.__vpToasts.push(t);
    }).observe(document.body, { childList: true, subtree: true, characterData: true });
  });
  await p.evaluate(() => {
    const many31 = [];
    for (let i = 1; i <= 31; i++) many31.push({ name: 'S' + i, items: [] });
    localStorage.setItem('vp-playlists.v1', JSON.stringify(many31));
  });
  await p.fill('#plName', 'Mine');
  await p.click('#plSaveBtn');
  await p.waitForTimeout(800);
  const saved = await cutLines();
  console.log('READING save-cut: ' + JSON.stringify(saved));
  assert.equal(saved.length, 1, 'the save path says what it dropped: ' + JSON.stringify(saved));
  assert.match(saved[0], /keeps 30 at most - S\d+ and 1 more were left out of the list\./, 'and names it, not just how many: ' + JSON.stringify(saved[0]));
});

// Round 13703 (w15): a stored history cap the picker cannot show came back as the default, and the next save wrote that over
// the store. The boot loader accepted the stored value only when it was one of 20/50/100/200 and otherwise left prefs at 20, so
// a store that asked for 400 rows was served the fewest the page can show - and because savePrefs writes the whole prefs object,
// the first save after that turned the store's 400 into 20. This guard seeds a store with 400 and a 60-row history: the page has
// to show more than 20 of those 60 rows, and after a save the store has to carry the nearest cap the picker offers (200) rather
// than the default. On the base tree it shows 20 and stores 20.
const assert = require('node:assert');
const harness = require('./round538-harness.cjs');
const mkRows = (n, pre) => Array.from({ length: n }, (_, i) => ({ id: (pre + i.toString(36) + 'abcdefghijklmnop').slice(0, 11), title: 'Video ' + i + ' about a fairly ordinary subject', ts: Date.now() - i * 3600000, t: 20, dur: 600 }));

harness(async ({ p, boot }) => {
  await p.evaluate((data) => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', histCap395: 400 }));
    localStorage.setItem('vp-library.v1', JSON.stringify(data));
  }, { hist: mkRows(60, 'h'), favs: mkRows(30, 'f'), later: mkRows(10, 'l'), queue: mkRows(5, 'q') });
  await boot();
  await p.evaluate(() => new Promise((r) => setTimeout(r, 700)));
  const out = await p.evaluate(async () => {
    const hist = document.getElementById('histList');
    const rows = hist ? hist.querySelectorAll('li.lib-item').length : -1;
    const storedAtBoot = JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}').histCap395;
    const sortBtn = document.getElementById('favSortAzBtn');
    if (sortBtn) sortBtn.click();
    await new Promise((r) => setTimeout(r, 700));
    const storedAfterSave = JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}').histCap395;
    const storedAfterBoot = storedAtBoot;
    return { rows, storedAtBoot, storedAfterBoot, storedAfterSave, hadSortBtn: !!sortBtn };
  });
  console.log('history rows for a store that asked for 400: ' + out.rows + ' of 60; stored at boot: ' + out.storedAtBoot + '; after a save: ' + out.storedAfterSave);
  assert.ok(out.rows > 0, 'the history list painted no rows, so this guard measured nothing');
  // The app saves during boot, so the store is rewritten before anyone touches it: on the base tree it already reads 20 here.
  // That is why the round names the save as the place the truncation happens and the loader as the place the value is dropped.
  assert.ok(out.rows > 20, 'a store that asked for 400 history rows came back with ' + out.rows + ' of the 60 the page holds, which is the default 20 rather than the nearest cap the picker offers');
  assert.ok(out.hadSortBtn, 'the Favourites sort chip is not on the page, so this guard cannot make the app save');
  assert.equal(out.storedAfterSave, 200, 'after a save the store carries histCap395 ' + out.storedAfterSave + ' where the nearest cap the picker offers is 200');
});

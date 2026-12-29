// The search line counted the rows it drew and called them "saved items". Continue watching is a shortcut
// over Recently watched, not a separate store, so one video drawn in both lists was counted twice: three
// saved videos read as "Showing 6 of 6 saved items" over six rows. The count describes the page, so it
// says rows now. The numbers, the per-list parts and the word "Showing" are unchanged.
// Round 8401.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.evaluate(() => {
    const now = Date.now();
    const mk = (id, t, ts) => ({ id, title: t, dur: 600, t: 120, ts });
    localStorage.setItem('vp-library.v1', JSON.stringify({
      hist: [mk('histtoday01', 'Alpha one', now - 600000), mk('histtoday02', 'Alpha two', now - 1200000), mk('histtoday03', 'Alpha three', now - 1800000)],
      queue: [{ id: 'queue000001', title: 'Bravo queued', dur: 600 }],
      favs: [{ id: 'favs0000001', title: 'Bravo favourite', dur: 600 }],
      later: [], qcur: null,
    }));
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en' }));
  });
  await boot();
  await p.waitForFunction(() => window.__vpMainOk325);
  if (await p.locator('#library').evaluate(e => e.classList.contains('sec-collapsed'))) await p.locator('#library .sec-toggle').click();
  await p.waitForTimeout(800);

  const state = () => p.evaluate(() => {
    const rows = (sel) => [...document.querySelectorAll(sel + ' > li')].filter(li => li.style.display !== 'none' && li.offsetParent !== null && li.querySelector('.lib-open')).length;
    return {
      msg: (document.getElementById('libSearchMsg') || {}).textContent || '',
      cont: rows('#continueList'), hist: rows('#histList'),
    };
  });

  // Three videos, drawn once in Continue watching and once in Recently watched.
  await p.fill('#libSearch', 'alpha');
  await p.waitForTimeout(800);
  let st = await state();
  assert.equal(st.cont, 3, 'three rows in Continue watching (' + st.cont + ')');
  assert.equal(st.hist, 3, 'the same three in Recently watched (' + st.hist + ')');
  // Round 9447: 9204 dropped the words "matching rows" from this line; the counts are what it says now.
  assert.equal(st.msg, 'Showing 6 of 8 \u00b7 Continue watching 3 \u00b7 History 3',
    'the line counts the rows it draws and calls them rows (' + st.msg + ')');
  assert.ok(!/saved items/.test(st.msg), 'and no longer claims to count saved items (' + st.msg + ')');

  // No overlap: a queue row and a favourite, nothing in both lists.
  await p.fill('#libSearch', 'bravo');
  await p.waitForTimeout(900);
  st = await state();
  assert.match(st.msg, /^Showing 2 of 8 \u00b7/, 'an ordinary search reads the same way (' + st.msg + ')');
  assert.match(st.msg, /Queue 1/, 'with its list parts intact (' + st.msg + ')');
  assert.match(st.msg, /Favourites 1/, 'and both of them (' + st.msg + ')');

  assert.deepEqual(errors, []);
  console.log('PASS the search line counts the rows it draws, not saved items');
});

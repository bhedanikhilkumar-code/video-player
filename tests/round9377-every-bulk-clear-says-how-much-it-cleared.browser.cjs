// Round 9377: the bulk clears ask no question - they clear at once and offer an Undo, which is a fair trade - but
// the sentence they leave behind said only "History cleared", with no number in it. A person who clears 3 rows and a
// person who clears 214 saw the same four words. The count is knowable at the moment of the click, so the notice
// carries it now, and the Undo still restores every row (asserted here for each of the four lists).
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  const seed = () => p.evaluate(() => {
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({
      hist: [{ id: 'dQw4w9WgXcQ', title: 'One', t: Date.now() }, { id: 'aaaaaaaaaaa', title: 'Two', t: Date.now() - 1000 }, { id: 'bbbbbbbbbbb', title: 'Three', t: Date.now() - 2000 }],
      favs: [{ id: 'ccccccccccc', title: 'Fav one' }, { id: 'ddddddddddd', title: 'Fav two' }],
      later: [{ id: 'eeeeeeeeeee', title: 'Later one' }],
      queue: [{ id: 'dQw4w9WgXcQ', title: 'Queued one' }, { id: 'aaaaaaaaaaa', title: 'Queued two' }],
      playlists: []
    }));
  });
  const read = () => p.evaluate(() => {
    const lib = JSON.parse(localStorage.getItem('vp-library.v1') || '{}');
    const dlg = document.getElementById('vpAskBg');
    const t = document.getElementById('vpToast');
    return { hist: (lib.hist || []).length, queue: (lib.queue || []).length, favs: (lib.favs || []).length, later: (lib.later || []).length,
      dialog: !!(dlg && !dlg.hidden && dlg.offsetParent !== null),
      toast: t && t.classList.contains('show') ? (t.textContent || '').replace(/\s+/g, ' ').trim() : '', undo: !!(t && t.querySelector('.vp-undo')) };
  });
  await boot();
  const cases = [
    { label: 'history', btn: '#clearHistBtn', said: /History cleared · 3 videos/, key: 'hist', seeded: 3 },
    { label: 'queue', btn: '#clearQueueBtn', said: /Queue cleared · 2 videos/, key: 'queue', seeded: 2 },
    { label: 'favourites', btn: '#favClearBtn', said: /Favourites cleared · 2 videos/, key: 'favs', seeded: 2 },
    { label: 'watch later', btn: '#laterClearBtn', said: /Watch later list cleared · 1 video/, key: 'later', seeded: 1 }
  ];
  for (const c of cases) {
    await seed();
    await p.reload();
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
    await p.waitForTimeout(800);
    await p.evaluate(s => document.querySelector(s).click(), c.btn);
    await p.waitForFunction(() => { const t = document.getElementById('vpToast'); return t && t.classList.contains('show') && /cleared/.test(t.textContent || ''); }, null, { timeout: 10000 });
    const after = await read();
    assert.equal(after.dialog, false, c.label + ': the clear asks no question, which is why the notice has to say what it did (' + JSON.stringify(after) + ')');
    assert.match(after.toast, c.said, c.label + ': the notice carries the count (' + JSON.stringify(after.toast) + ')');
    assert.equal(after[c.key], 0, c.label + ': the list is empty');
    assert.equal(after.undo, true, c.label + ': the Undo is offered (' + JSON.stringify(after.toast) + ')');
    await p.evaluate(() => document.querySelector('#vpToast .vp-undo').click());
    await p.waitForTimeout(900);
    const back = await read();
    assert.equal(back[c.key], c.seeded, c.label + ': the Undo restores every row, not some of them (' + JSON.stringify(back) + ')');
  }
  console.log('PASS every bulk clear names how much it cleared, asks nothing, and its Undo restores every row');
}).catch(e => { console.error(e); process.exitCode = 1; });

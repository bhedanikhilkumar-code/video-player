// Round 12518 (playlists lane): the row's play button answers once - on the toast that carries the Undo.
//
// Pressing a video row's own button in the card's Videos box starts the playlist at that row. It answered twice: a toast
// "Playing the playlist: <name>" that carries the Undo, and the card's status line "Playing "<name>" (1/3)." - the double
// round 11232 refuses, and the one round 12414 removed from the Play chip without removing it here.
//
// Mutation check: put the card line back and this test names it.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-playlists.v1', JSON.stringify([{ name: 'Lesson', items: [
      { id: 'fff00000001', title: 'c' }, { id: 'fff00000002', title: 'a' }, { id: 'fff00000003', title: 'b' }
    ] }]));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], later: [], hist: [] }));
  });
  await boot();
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });

  const pressed = await p.evaluate(async () => {
    const li = document.querySelector('#plList .pl-item');
    if (!li.querySelector('.plv-row')) {
      const openBtn = Array.prototype.slice.call(li.querySelectorAll('button')).filter((b) => /Videos/.test((b.textContent || '')))[0];
      if (!openBtn) return { err: 'no Videos chip' };
      openBtn.click();
      await new Promise((r) => setTimeout(r, 500));
    }
    const row = li.querySelector('.plv-row');
    const play = row && row.querySelector('.plv-open');
    if (!play) return { err: 'no row play button' };
    play.click();
    await new Promise((r) => setTimeout(r, 700));
    return {
      toast: (document.querySelector('#vpToast') || {}).textContent || '',
      card: (document.getElementById('plMsg') || {}).textContent || '',
      queue: (JSON.parse(localStorage.getItem('vp-library.v1') || '{}').queue || []).map((x) => x.id)
    };
  });
  assert.ok(!pressed.err, pressed.err);
  assert.deepEqual(pressed.queue, ['fff00000001', 'fff00000002', 'fff00000003'], 'the press starts the playlist at that row: ' + JSON.stringify(pressed.queue));
  assert.match(String(pressed.toast), /Playing the playlist: Lesson/, 'the toast that carries the Undo says what it did: ' + JSON.stringify(pressed.toast));
  assert.doesNotMatch(String(pressed.card), /^Playing /, 'and the card line does not say it a second time: ' + JSON.stringify(pressed.card));
  console.log('PASS the row play button answers once, on the toast that carries the Undo');
}).catch((e) => { console.error(e); process.exitCode = 1; });

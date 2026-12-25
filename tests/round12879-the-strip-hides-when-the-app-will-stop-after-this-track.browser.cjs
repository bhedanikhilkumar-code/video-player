// Round 12879 (queue lane): the up-next strip said "Plays after this: Two, Three" with Stop after this track on, which is
// the app saying nothing plays next. Same family as round 12869 - what plays next changed and no node in the queue list
// moved - with a different trigger: a one-shot playback mode rather than a queue mode. The strip's own rule is that it
// hides when nothing follows, and here nothing does.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-playlists.v1', JSON.stringify([]));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [
      { id: 'aaaaaaaaaaa', title: 'One' }, { id: 'bbbbbbbbbbb', title: 'Two' }, { id: 'ccccccccccc', title: 'Three' }],
      favs: [], later: [], hist: [] }));
  });
  await boot();
  await p.waitForFunction(() => window.__vpMainOk325);
  const strip = () => p.evaluate(() => {
    const h = document.getElementById('upnext3');
    if (!h) return { missing: true };
    return { hidden: h.hidden, text: Array.prototype.slice.call(h.querySelectorAll('.uq3-t')).map(x => x.textContent) };
  });
  const msg = () => p.evaluate(() => (document.getElementById('queueModeMsg') || {}).textContent || '');

  await p.evaluate(() => { const b = document.querySelector('#queueList .lib-item .lib-open'); if (b) b.click(); });
  await p.waitForTimeout(1000);
  const before = await strip();
  console.log('PLAYING: ' + JSON.stringify(before));
  assert.deepEqual(before, { hidden: false, text: ['Two', 'Three'] }, 'with nothing stopping it the strip names the rows that follow: ' + JSON.stringify(before));

  // Stop after this track: the app will not play them.
  await p.evaluate(() => { const b = document.getElementById('stopAfterBtn'); if (b) b.click(); });
  await p.waitForTimeout(1200);
  const on = await strip();
  const line = await msg();
  console.log('STOP-AFTER-ON: ' + JSON.stringify(on) + ' line ' + JSON.stringify(line));
  assert.ok(/Stop after this track: on/.test(line), 'the app says it will stop after this track: ' + JSON.stringify(line));
  assert.ok(on.hidden, 'nothing plays next, so the strip hides rather than naming rows that will not play: ' + JSON.stringify(on));

  // And off again: the strip comes back with the same rows.
  await p.evaluate(() => { const b = document.getElementById('stopAfterBtn'); if (b) b.click(); });
  await p.waitForTimeout(1200);
  const back = await strip();
  console.log('STOP-AFTER-OFF: ' + JSON.stringify(back));
  assert.deepEqual(back, { hidden: false, text: ['Two', 'Three'] }, 'with the stop off the strip names them again: ' + JSON.stringify(back));
});

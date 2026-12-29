// Round 13744 (w19), from measuring what the refused panel's restore cost: it wrote the store and then reopened the app,
// so a person who had something open lost it. Measured on main with a local file playing: before the restore the file was
// loaded and playing, after it window.lpVideo had no source and vp-lp-pos.v1 was empty - the file and the place in it both
// gone, for pressing Restore on a row in a panel.
//
// This guard holds the person's state still while the repair happens: a local file is loaded and playing, a marker is set
// on the window, then the row is restored. The row has to appear in the list on screen, and the marker has to survive -
// which it cannot if the page restarted.
const R = __dirname + '/';
require(R + 'round538-harness.cjs')(async ({ p, boot, openSource }) => {
  await boot();
  await p.evaluate(() => {
    localStorage.setItem('vp-library.refused.v1', JSON.stringify({ v: 1, rows: [], dropped: 0 }));
    localStorage.setItem('vp-library.v1', JSON.stringify({
      hist: [{ id: 'shortid12', url: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ', title: 'Wrong-shape id row', t: 11 }],
      favs: [], queue: [], later: []
    }));
  });
  await boot();
  await p.waitForTimeout(1000);

  const opened = await openSource();
  await p.evaluate(() => { lpVideo.play(); });
  await p.waitForTimeout(600);
  // a marker that only a page which never reloaded can still hold
  await p.evaluate(() => { window.__w19stillHere = 'yes'; });

  await p.evaluate(() => document.getElementById('refusedShow9418').click());
  await p.waitForTimeout(400);
  const listed = await p.evaluate(() => document.querySelectorAll('#refusedList9418 [data-restore9418]').length);
  assert1(listed === 1, 'the refused row is offered with a Restore: ' + listed);

  await p.evaluate(() => { const b = document.querySelector('#refusedList9418 [data-restore9418]'); if (b) b.click(); });
  await p.waitForTimeout(900);

  const after = await p.evaluate(() => ({
    stillHere: window.__w19stillHere || '',
    hasVideo: !!(window.lpVideo && (lpVideo.currentSrc || lpVideo.src)),
    time: window.lpVideo ? Math.round(lpVideo.currentTime * 10) / 10 : null,
    hist: (JSON.parse(localStorage.getItem('vp-library.v1') || '{}').hist || []).map(r => ({ id: r.id, title: r.title })),
    refusedLeft: (JSON.parse(localStorage.getItem('vp-library.refused.v1') || '{}').rows || []).length,
    onScreen: (function () { var el = document.getElementById('refusedList9418'); return !!el && (el.innerText || el.textContent || '').includes('Wrong-shape id row'); })(),
    say: (document.getElementById('refusedSay9418') || {}).textContent || ''
  }));

  assert1(after.stillHere === 'yes', 'the page did not restart under the repair: ' + JSON.stringify({ stillHere: after.stillHere }));
  assert1(after.hasVideo, 'the file the person had open is still open: ' + JSON.stringify({ hasVideo: after.hasVideo, time: after.time }));
  assert1(after.hist.some(r => r.id === 'dQw4w9WgXcQ' && r.title === 'Wrong-shape id row'),
    'the repaired row is in the library store: ' + JSON.stringify(after.hist));
  assert1(after.refusedLeft === 0, 'and it has left the refused list: ' + JSON.stringify({ left: after.refusedLeft }));
  assert1(after.onScreen, 'the repaired row is on the page without a restart: ' + JSON.stringify({ onScreen: after.onScreen, say: after.say }));
  console.log('PASS the row comes back in place: the page never restarted, the open file stayed open, the row is in the list and off the refused list');

  for (const w of [390, 320]) {
    await p.setViewportSize({ width: w, height: 844 });
    await p.waitForTimeout(250);
    const v = await p.evaluate(() => ({
      stillHere: window.__w19stillHere || '',
      overflowX: document.documentElement.scrollWidth - innerWidth
    }));
    assert1(v.stillHere === 'yes' && v.overflowX === 0, 'still the same page at ' + w + ' wide, with no horizontal overflow: ' + JSON.stringify(v));
    console.log('PASS at ' + w + ': same page, no overflow');
  }
  console.log('restoring a refused row does not cost the person what they had open');
});
function assert1(cond, msg) { if (!cond) { const e = new Error(msg); e.name = 'AssertionError'; throw e; } }

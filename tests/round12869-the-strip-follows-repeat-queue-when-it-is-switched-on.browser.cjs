// Round 12869 (queue lane): the up-next strip did not follow Repeat queue when it was switched on at the last row.
// The strip ("Plays after this:") rebuilds from a MutationObserver watching childList on the queue list, so it follows
// adds, removes and reorders - but a queue MODE is not a node, so switching Repeat on at the last row left the strip
// hidden while the queue now wraps to its first row (the rule round 12773 gave it). Same state, two routes, two answers:
// seeded with Repeat on it shows One, Two, Three; switched on live it shows nothing. This guard drives the switch.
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
  const mode = () => p.evaluate(() => { try { return JSON.parse(localStorage.getItem('vp-queue-modes.v1') || 'null'); } catch (e) { return 'unreadable'; } });

  // The last row plays, Repeat is off: nothing follows, and the strip hiding is the truth.
  await p.evaluate(() => { const rows = document.querySelectorAll('#queueList .lib-item .lib-open'); if (rows[2]) rows[2].click(); });
  await p.waitForTimeout(1200);
  const off = await strip();
  console.log('REPEAT-OFF-LAST: ' + JSON.stringify(off));
  assert.ok(off.hidden, 'with Repeat off at the last row nothing follows, so the strip hides: ' + JSON.stringify(off));

  // Switch Repeat on. Nothing in the queue list changes; what plays after this row does.
  await p.evaluate(() => { const b = document.getElementById('repeatQueueBtn'); if (b) b.click(); });
  await p.waitForTimeout(1200);
  const on = await strip();
  const modes = await mode();
  console.log('REPEAT-ON-LAST: ' + JSON.stringify(on) + ' modes ' + JSON.stringify(modes));
  assert.equal(modes && modes.repeat, true, 'the switch took: ' + JSON.stringify(modes));
  assert.deepEqual(on, { hidden: false, text: ['One', 'Two', 'Three'] },
    'with Repeat on at the last row the queue wraps, so the strip names the rows that follow: ' + JSON.stringify(on));

  // Switch it off again: the strip must follow that too, and hide.
  await p.evaluate(() => { const b = document.getElementById('repeatQueueBtn'); if (b) b.click(); });
  await p.waitForTimeout(1200);
  const back = await strip();
  console.log('REPEAT-OFF-AGAIN: ' + JSON.stringify(back));
  assert.ok(back.hidden, 'with Repeat off again nothing follows, so the strip hides: ' + JSON.stringify(back));
});

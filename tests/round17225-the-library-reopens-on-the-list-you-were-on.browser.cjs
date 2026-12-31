// The library's scope chips (All / Queue / Playlists / Favourites / Watch later / Archived / History) chose the list you
// were looking at and then forgot it: every reload dropped you back on All, so a person who keeps their favourites open
// re-picked it every visit. Measured with vp-prefs.v1 holding libScope "favs": the app booted with All pressed and the
// favourites rows hidden. The choice rides prefs now, and the chip that is pressed at boot is the list on screen.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  await p.evaluate(() => {
    const now = Date.now();
    const mk = (id, t, dur) => ({ id, title: t, dur: dur, ts: now - 10 });
    localStorage.setItem('vp-library.v1', JSON.stringify({
      queue: [mk('qqqqqqqqqq1', 'Queue one', 300)],
      later: [],
      favs: [mk('ffffffffff1', 'Fav one', 300)],
      hist: [mk('hhhhhhhhhh1', 'Hist one', 300)],
    }));
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true, libScope: 'favs' }));
  });
  await boot();
  const openLib = async () => {
    await p.evaluate(() => {
      const s = document.getElementById('library');
      if (s && s.classList.contains('sec-collapsed')) { const t = s.querySelector('.sec-toggle'); if (t) t.click(); }
    });
    await p.waitForTimeout(600);
  };
  const look = () => p.evaluate(() => {
    const chip = (sc) => document.querySelector('#libScope button[data-scope="' + sc + '"]');
    const pressed = [...document.querySelectorAll('#libScope button[data-scope]')]
      .filter((b) => b.getAttribute('aria-pressed') === 'true').map((b) => b.getAttribute('data-scope'));
    const rows = (sel) => [...document.querySelectorAll(sel)].filter((li) => li.checkVisibility())
      .map((li) => (li.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 10));
    return { pressed, favs: rows('#favList > li'), queue: rows('#queueList > li'), hist: rows('#histList > li'),
      favChip: chip('favs') ? chip('favs').textContent.trim() : null };
  });

  await openLib();
  let st = await look();
  assert.deepEqual(st.pressed, ['favs'], 'the stored list is the one the app opens on - pressed chips were ' + JSON.stringify(st.pressed));
  assert.ok(st.favs.some((r) => /Fav one/.test(r)), 'and its rows are on screen, got ' + JSON.stringify(st.favs));
  assert.ok(!st.queue.some((r) => /Queue one/.test(r)), 'while the other lists stay out of the way, got ' + JSON.stringify(st.queue));

  // A different list is chosen, and that choice is the one the next load opens on.
  await p.evaluate(() => document.querySelector('#libScope button[data-scope="hist"]').click());
  await p.waitForTimeout(500);
  await p.reload({ waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 20000 });
  await openLib();
  st = await look();
  assert.deepEqual(st.pressed, ['hist'], 'the list picked before the reload is the one pressed after it, got ' + JSON.stringify(st.pressed));
  assert.ok(st.hist.some((r) => /Hist one/.test(r)), 'and its rows are on screen, got ' + JSON.stringify(st.hist));

  // The way back to All is a choice too, and it is remembered like any other.
  await p.evaluate(() => document.querySelector('#libScope button[data-scope="all"]').click());
  await p.waitForTimeout(400);
  await p.reload({ waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 20000 });
  st = await look();
  assert.deepEqual(st.pressed, ['all'], 'choosing All is remembered too, got ' + JSON.stringify(st.pressed));
});

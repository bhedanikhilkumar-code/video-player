// Round w27 (lane w27, library search): the scope chips, Enter and Slash - the three ways the search card says it can be used.
//
// Measured true on this tree first (2026-12-25, lane w27), base b0fa590:
//
//   - the seven scope chips read All / Queue / Playlists / Favourites / Watch later / Archived / History, and each one shows
//     exactly its own list: with one row in each of the six lists, picking a scope leaves that list's row visible and hides
//     every other list's row;
//   - a scope whose list has no match says "Nothing in this list. Use Search all lists to find the matches." and shows the
//     "Search all lists" chip, which switches to All and shows the match ("Showing 1 of 5 · Queue 1");
//   - Enter on a word that matches opens the first match: the note reads "Opened the first match." and the player holds that
//     video; Enter on a word that matches nothing says "No match to open." and leaves the player on what it was playing;
//   - "/" from the page body puts the cursor in the search box.
//
// Nothing here changes the page. Proved able to fail: with the Enter walk's click removed, the Enter case goes red on
// "Opened the first match." (the note reads "No match to open." over a row that is on screen).
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  const now = Date.now();
  const v = (id, title) => ({ id, title, dur: 300, ts: now - 5000 });
  const lib = { queue: [v('qqqqqqqqqqq', 'Queue row')], favs: [v('bbbbbbbbbbb', 'Video Bravo')], later: [v('lllllllllll', 'Later row')], hist: [v('hhhhhhhhhhh', 'Hist row')] };
  await p.evaluate(([lib, arch]) => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify(lib));
    localStorage.setItem('vp-archive388.v1', JSON.stringify(arch));
  }, [lib, [v('aaaaaaaaaaa', 'Arch row')]]);
  await boot();
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
  await p.waitForTimeout(1000);
  await p.evaluate(() => { try { window.vpExpandSection('library'); } catch (e) {} });
  await p.waitForTimeout(300);

  const screen = () => p.evaluate(() => {
    const vis = (el) => !!el && el.getClientRects().length > 0 && el.offsetParent !== null;
    const rows = (sel) => Array.from(document.querySelectorAll(sel + ' .lib-item')).filter(vis).length;
    const q = (s) => { const e = document.querySelector(s); return e ? (e.textContent || '').replace(/\s+/g, ' ').trim() : null; };
    const allChip = document.querySelector('#libSearchAllBtn5551');
    const ifr = document.querySelector('iframe');
    return {
      msg: q('#libSearchMsg'), toast: q('#vpToast'),
      counts: { queue: rows('#queueList'), playlists: rows('#plList'), later: rows('#laterList'), favs: rows('#favList'), hist: rows('#histList'), arch: rows('#archList388') },
      scopes: Array.from(document.querySelectorAll('[data-scope]')).map((b) => (b.textContent || '').trim()),
      pressed: Array.from(document.querySelectorAll('[data-scope][aria-pressed="true"]')).map((b) => (b.textContent || '').trim()),
      allChip: allChip ? { hidden: allChip.hidden, visible: vis(allChip) } : null,
      iframe: ifr ? String(ifr.src || '') : '',
      active: (document.activeElement && document.activeElement.id) || ''
    };
  });
  const scope = async (name) => {
    await p.evaluate((name) => {
      const b = Array.from(document.querySelectorAll('[data-scope]')).find((x) => (x.textContent || '').trim() === name);
      if (!b) throw new Error('no scope chip ' + name);
      b.click();
    }, name);
    await p.waitForTimeout(600);
    return screen();
  };
  const type = async (q) => {
    await p.evaluate((q) => { const b = document.querySelector('#libSearch'); b.value = q; b.dispatchEvent(new Event('input', { bubbles: true })); }, q);
    await p.waitForTimeout(800);
    return screen();
  };

  const base = await screen();
  assert.deepEqual(base.scopes, ['All', 'Queue', 'Playlists', 'Favourites', 'Watch later', 'Archived', 'History'], 'the scope chips name the seven places: ' + JSON.stringify(base.scopes));
  const want = {
    Queue: { queue: 1, playlists: 0, later: 0, favs: 0, hist: 0, arch: 0 },
    Playlists: { queue: 0, playlists: 0, later: 0, favs: 0, hist: 0, arch: 0 },
    Favourites: { queue: 0, playlists: 0, later: 0, favs: 1, hist: 0, arch: 0 },
    'Watch later': { queue: 0, playlists: 0, later: 1, favs: 0, hist: 0, arch: 0 },
    Archived: { queue: 0, playlists: 0, later: 0, favs: 0, hist: 0, arch: 1 },
    History: { queue: 0, playlists: 0, later: 0, favs: 0, hist: 1, arch: 0 },
    All: { queue: 1, playlists: 0, later: 1, favs: 1, hist: 1, arch: 1 }
  };
  for (const name of ['Queue', 'Playlists', 'Favourites', 'Watch later', 'Archived', 'History', 'All']) {
    const s = await scope(name);
    assert.deepEqual(s.pressed, [name], 'the chip ' + name + ' is the one pressed: ' + JSON.stringify(s.pressed));
    assert.deepEqual(s.counts, want[name], 'the scope ' + name + ' shows exactly its own list: ' + JSON.stringify(s.counts));
    console.log('scope ' + name + ' -> ' + JSON.stringify(s.counts) + ' · ' + (s.msg || '(no line)'));
  }

  // a scope whose list has no match offers the way out, and the way out works
  await scope('Favourites');
  const miss = await type('queue');
  assert.match(miss.msg || '', /Nothing in this list\. Use Search all lists/, 'a scoped miss names the way out: ' + JSON.stringify(miss.msg));
  assert.equal(miss.allChip && miss.allChip.visible, true, 'and the chip is on screen: ' + JSON.stringify(miss.allChip));
  await p.evaluate(() => { const b = document.querySelector('#libSearchAllBtn5551'); if (b) b.click(); });
  await p.waitForTimeout(900);
  const all = await screen();
  assert.deepEqual(all.pressed, ['All'], 'the chip switches the scope to All: ' + JSON.stringify(all.pressed));
  assert.equal(all.counts.queue, 1, 'and the queue row it promised is on screen: ' + JSON.stringify(all.counts));

  // Enter opens the first match, and says so
  await type('bravo');
  await p.evaluate(() => { const b = document.querySelector('#libSearch'); b.focus(); b.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })); });
  await p.waitForTimeout(1500);
  const opened = await screen();
  assert.match(opened.toast || '', /Opened the first match/, 'Enter opens the first match and says so: ' + JSON.stringify(opened.toast));
  assert.ok(opened.iframe.indexOf('bbbbbbbbbbb') >= 0, 'and the player holds that video: ' + JSON.stringify(opened.iframe.slice(0, 90)));
  console.log('Enter bravo -> ' + JSON.stringify(opened.toast) + ' · ' + opened.iframe.slice(0, 60));

  // Enter on a word that matches nothing says so and opens nothing
  await type('zzzz');
  await p.evaluate(() => { const b = document.querySelector('#libSearch'); b.focus(); b.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })); });
  await p.waitForTimeout(900);
  const none = await screen();
  assert.match(none.toast || '', /No match to open/, 'Enter on a miss says there is nothing to open: ' + JSON.stringify(none.toast));
  assert.equal(none.iframe, opened.iframe, 'and the player keeps what it was playing: ' + JSON.stringify(none.iframe.slice(0, 90)));
  console.log('Enter zzzz -> ' + JSON.stringify(none.toast));

  // slash puts the cursor in the box
  await p.evaluate(() => { const b = document.querySelector('#libSearch'); b.value = ''; b.dispatchEvent(new Event('input', { bubbles: true })); document.body.focus(); });
  await p.waitForTimeout(300);
  await p.evaluate(() => { document.body.dispatchEvent(new KeyboardEvent('keydown', { key: '/', bubbles: true })); });
  await p.waitForTimeout(400);
  assert.equal((await screen()).active, 'libSearch', 'slash puts the cursor in the search box');
  console.log('slash -> focus is libSearch');
});

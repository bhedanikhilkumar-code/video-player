// Round w27: a note that says no playlist matches must not sit under the playlist that matches.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  const vid = (pre, i) => (pre + i.toString(36) + 'abcdefghijklmnop').slice(0, 11);
  const lib = {
    queue: [{ id: vid('q', 1), title: 'Queue alpha', dur: 600 }],
    favs: [{ id: vid('f', 1), title: 'Fav mango', dur: 600 }],
    later: [], hist: [], playlists: []
  };
  const pls = [{ id: 'p1', name: 'Mango trips', items: [{ id: vid('p', 1), title: 'Penguin film' }] }];
  await p.evaluate(({ lib, pls }) => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-lang-offer.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify(lib));
    localStorage.setItem('vp-playlists.v1', JSON.stringify(pls));
  }, { lib, pls });
  await boot();
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
  await p.waitForTimeout(900);
  await p.evaluate(() => { try { window.vpExpandSection('library'); } catch (e) {} });
  await p.waitForTimeout(300);

  const screen = () => p.evaluate(() => {
    const box = (el) => { const r = el.getBoundingClientRect(); return { w: Math.round(r.width), h: Math.round(r.height) }; };
    const laidOut = (el) => { const b = box(el); return b.w > 0 && b.h > 0; };
    const plRows = Array.from(document.querySelectorAll('#plList li.pl-item')).filter(laidOut)
      .map((li) => (li.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 40));
    const notes = Array.from(document.querySelectorAll('#plList li')).filter((li) => !li.classList.contains('pl-item'))
      .filter((li) => /playlist/i.test(li.textContent || ''))
      .map((li) => ({ text: (li.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 60), laidOut: laidOut(li), box: box(li) }));
    const drawn = (sel) => Array.from(document.querySelectorAll(sel + ' li.lib-item')).filter(laidOut).length;
    const lists = ['#queueList', '#favList', '#laterList', '#histList'];
    const msg = (document.querySelector('#libSearchMsg') || {}).innerText || '';
    return { msg: msg.replace(/\s+/g, ' ').trim(), plRows, notes, drawnLists: lists.reduce((n, s) => n + drawn(s), 0) };
  });
  const scope = async (name) => {
    const hit = await p.evaluate((n) => {
      const b = Array.from(document.querySelectorAll('button')).find((x) => (x.innerText || '').trim() === n);
      if (!b) return false;
      b.click();
      return true;
    }, name);
    assert.equal(hit, true, 'the library offers a "' + name + '" scope chip');
    await p.waitForTimeout(900);
  };
  const type = async (word) => {
    await p.evaluate((w) => { const b = document.querySelector('#libSearch'); b.value = w; b.dispatchEvent(new Event('input', { bubbles: true })); }, word);
    await p.waitForTimeout(1400);
    return screen();
  };
  const noMatchNote = (s) => s.notes.filter((n) => n.laidOut);

  const a = await type('mango');
  console.log('A plain search: ' + JSON.stringify(a));
  assert.equal(a.plRows.length, 1, 'the search draws the playlist whose name matches: ' + JSON.stringify(a.plRows));
  assert.equal(noMatchNote(a).length, 0, 'and no note says no playlist matches: ' + JSON.stringify(a.notes));

  await scope('Favourites');
  const b1 = await type('mango');
  console.log('B inside Favourites: ' + JSON.stringify(b1));
  assert.equal(b1.plRows.length, 0, 'the Favourites scope draws no playlist: ' + JSON.stringify(b1.plRows));

  await scope('All');
  const b2 = await screen();
  console.log('B back on All: ' + JSON.stringify(b2));
  assert.equal(b2.plRows.length, 1, 'coming back to All draws the playlist that matches the word: ' + JSON.stringify(b2.plRows));
  assert.equal(noMatchNote(b2).length, 0, 'and the screen does not also say that no playlist matches: '
    + JSON.stringify({ drawnPlaylists: b2.plRows, notesLaidOut: noMatchNote(b2), msg: b2.msg }));

  await p.waitForTimeout(2500);
  const c = await screen();
  assert.equal(noMatchNote(c).length, 0, 'two and a half seconds later the screen still does not contradict itself: '
    + JSON.stringify({ drawnPlaylists: c.plRows, notesLaidOut: noMatchNote(c) }));
  const d = await type('zzzz');
  console.log('D a word that matches nothing: ' + JSON.stringify(d));
  assert.equal(d.plRows.length, 0, 'a word that matches nothing draws no playlist: ' + JSON.stringify(d.plRows));
  assert.equal(noMatchNote(d).length, 1, 'and there the note saying no playlist matches is right to be on the screen: '
    + JSON.stringify(d.notes));
});

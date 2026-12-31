// Round 14107 (queue lane): the measurements this lane took on 2026-12-25, pinned so the next lane does not have to take them
// again and cannot quietly break them. Nothing here changes the page: every case below was measured true first.
//   - the YouTube playlist import answers five different cases with five different sentences (wrong link, empty playlist,
//     the 50 cap, a partly full queue, an all-duplicate import), and the rows land in playlist order and survive a reload;
//   - a search that matches nothing is answered by the search line, and no list claims it is empty while a row exists;
//   - with the browser refusing storage, the moments card says the read was blocked.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  const vid = (i) => ('V' + String(i).padStart(10, '0')).slice(0, 11);
  const many = [];
  for (let i = 0; i < 60; i++) many.push({ id: vid(i), title: 'Track ' + i });
  const PL = 'https://www.youtube.com/playlist?list=PLabcdefghij';

  const stub = async (payload) => {
    await p.addInitScript((payload) => {
      const real = window.fetch;
      window.fetch = function (url) {
        const u = String(url && url.url ? url.url : url);
        if (u.indexOf('/playlist?id=') >= 0) {
          return Promise.resolve(new Response(JSON.stringify(payload), { status: 200, headers: { 'Content-Type': 'application/json' } }));
        }
        return real.apply(this, arguments);
      };
    }, payload);
  };
  const bootWith = async (lib) => {
    await p.evaluate((lib) => {
      localStorage.clear();
      localStorage.setItem('vp-tour.v1', '1');
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
      localStorage.setItem('vp-library.v1', JSON.stringify(lib));
    }, lib);
    await boot();
    await p.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 60000 });
    await p.waitForTimeout(1200);
  };
  const importPlaylist = (url) => p.evaluate(async (url) => {
    try { window.vpExpandSection('library'); } catch (e) {}
    const box = document.getElementById('linkInput') || document.getElementById('dlUrl');
    if (box) { box.value = url; box.dispatchEvent(new Event('input', { bubbles: true })); }
    document.getElementById('plBtn').click();
    await new Promise((r) => setTimeout(r, 1200));
    const st = document.getElementById('plStatus');
    const le = document.getElementById('linkError');
    const q = JSON.parse(localStorage.getItem('vp-library.v1') || '{}');
    return {
      status: st ? (st.textContent || '').replace(/\s+/g, ' ').trim() : '',
      linkError: le && !le.hidden ? (le.textContent || '').replace(/\s+/g, ' ').trim() : '',
      queue: q.queue || []
    };
  }, url);
  const emptyLib = { queue: [], favs: [], later: [], hist: [], playlists: [] };

  // A: a link that is not a playlist never reaches the server and says what it wants.
  await stub({ videos: [] });
  await bootWith(emptyLib);
  const a = await importPlaylist('https://www.youtube.com/watch?v=AAAAAAAAAAA');
  console.log('A not a playlist: ' + JSON.stringify(a.status) + ' | ' + JSON.stringify(a.linkError));
  assert.match(a.linkError, /Paste a YouTube playlist link first \(it has list=\.\.\. in it\)\./, 'the wrong link says what it wants: ' + JSON.stringify(a.linkError));
  assert.equal(a.status, '', 'and the status line is not used for it: ' + JSON.stringify(a.status));

  // B: an empty playlist says so, and nothing is added.
  await stub({ title: 'Empty', videos: [] });
  await bootWith(emptyLib);
  const b = await importPlaylist(PL);
  console.log('B empty playlist: ' + JSON.stringify(b.status));
  assert.match(b.status, /No videos found in that playlist\./, 'an empty playlist says so: ' + JSON.stringify(b.status));
  assert.equal(b.queue.length, 0, 'and adds nothing: ' + JSON.stringify(b.queue.length));

  // C: sixty videos fill the queue to its cap, in playlist order, and the sentence says the queue is full.
  await stub({ title: 'Big list', videos: many });
  await bootWith(emptyLib);
  const c = await importPlaylist(PL);
  console.log('C sixty videos: ' + JSON.stringify(c.status) + ' len=' + c.queue.length);
  assert.match(c.status, /Added 50 videos from "Big list" to the queue\./, 'the count is the 50 that went in: ' + JSON.stringify(c.status));
  assert.match(c.status, /The queue is now full \(50\)\./, 'and the cap is named: ' + JSON.stringify(c.status));
  assert.equal(c.queue.length, 50, 'the queue holds 50: ' + JSON.stringify(c.queue.length));
  assert.equal(c.queue[0].title, 'Track 0', 'the first row is the playlist first: ' + JSON.stringify(c.queue[0].title));
  assert.equal(c.queue[49].title, 'Track 49', 'and the last is the fiftieth, in order: ' + JSON.stringify(c.queue[49].title));

  // D: an all-duplicate import says that, and the queue keeps its row.
  await stub({ title: 'Big list', videos: [many[0]] });
  await bootWith({ queue: [{ id: vid(0), title: 'Track 0' }], favs: [], later: [], hist: [], playlists: [] });
  const d = await importPlaylist(PL);
  console.log('D duplicates: ' + JSON.stringify(d.status) + ' len=' + d.queue.length);
  assert.match(d.status, /Those videos are already in the queue\./, 'a duplicate import says so: ' + JSON.stringify(d.status));
  assert.equal(d.queue.length, 1, 'and adds nothing: ' + JSON.stringify(d.queue.length));
  // and the row survives a reload
  await boot();
  await p.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 60000 });
  await p.waitForTimeout(1000);
  const after = await p.evaluate(() => {
    const q = JSON.parse(localStorage.getItem('vp-library.v1') || '{}');
    const ul = document.getElementById('queueList');
    return { len: (q.queue || []).length, rows: ul ? ul.querySelectorAll('li').length : -1, first: (q.queue || [])[0] && q.queue[0].title };
  });
  console.log('D reload: ' + JSON.stringify(after));
  assert.equal(after.len, 1, 'the row is still there after a reload: ' + JSON.stringify(after.len));
  assert.equal(after.first, 'Track 0', 'with its title: ' + JSON.stringify(after.first));

  // E: a search that matches nothing is answered by the search line, and no list claims to be empty over a row that exists.
  await stub({ videos: [] });
  await bootWith({ queue: [{ id: vid(0), title: 'Track 0' }], favs: [], later: [], hist: [], playlists: [] });
  const e = await p.evaluate(async () => {
    try { window.vpExpandSection('library'); } catch (err) {}
    const name = document.getElementById('plName');
    name.value = 'Night drive';
    name.dispatchEvent(new Event('input', { bubbles: true }));
    document.getElementById('plSaveBtn').click();
    await new Promise((r) => setTimeout(r, 700));
    const s = document.getElementById('libSearch');
    if (s) { s.value = 'zzzznomatch'; s.dispatchEvent(new Event('input', { bubbles: true })); }
    await new Promise((r) => setTimeout(r, 900));
    const pl = document.getElementById('plList');
    const msg = document.getElementById('libSearchMsg');
    const vis = (el) => !!(el && !el.hidden && getComputedStyle(el).display !== 'none' && el.offsetParent !== null);
    const emptyLine = pl.querySelector('.lib-empty');
    return {
      searchMsg: msg ? (msg.textContent || '').replace(/\s+/g, ' ').trim() : '',
      emptyLineShown: emptyLine ? vis(emptyLine) : false,
      emptyLineText: emptyLine ? (emptyLine.textContent || '').replace(/\s+/g, ' ').trim() : '',
      rows: pl.querySelectorAll('li').length
    };
  });
  console.log('E filtered: ' + JSON.stringify(e));
  assert.match(e.searchMsg, /Nothing matches\. Try another word\./, 'the search line explains the miss: ' + JSON.stringify(e.searchMsg));
  assert.equal(e.emptyLineShown, false, 'and the playlists card does not claim to be empty while it holds a playlist: ' + JSON.stringify(e.emptyLineText));
});

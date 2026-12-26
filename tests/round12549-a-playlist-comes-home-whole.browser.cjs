// Round 12549 (playlists lane): a playlist's own settings come home with it.
//
// The Export chip writes {name, items} and says "Playlist saved as a file. Share it or keep it as a backup." The rows do
// come home whole - same order, nothing dropped, nothing duplicated - but the playlist's own settings did not: its note,
// group, default speed, saved volume, pin and lock were all dropped, so a locked playlist came back unlocked and a noted
// one came back bare. A backup that quietly drops half the thing it backs up is the kind of promise a person relies on
// once and never checks.
//
// Mutation check: drop any one setting from the file and this test names it.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-playlists.v1', JSON.stringify([{ name: 'Gym', note: 'for the gym', group: 'fit', speed: 1.5, vol: 50, pinned: true, lock: true,
      items: [{ id: 'aaa00000001', title: 'one' }, { id: 'bbb00000002', title: 'two' }, { id: 'ccc00000003', title: 'three' }] }]));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], later: [], hist: [] }));
  });
  await boot();
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });

  const out = await p.evaluate(async () => {
    window.__blob = null;
    const realCreate = URL.createObjectURL;
    URL.createObjectURL = function (b) { window.__blob = b; return 'blob:probe'; };
    const li = document.querySelector('#plList .pl-item');
    const more = li.querySelector('.pl-more-btn');
    if (more) { more.click(); await new Promise((r) => setTimeout(r, 200)); }
    const chips = () => Array.prototype.slice.call(document.querySelectorAll('#plList .pl-item .pl-acts button, #plList .pl-item .pl-more-menu button'));
    const exp = chips().filter((b) => (b.textContent || '').trim() === 'Export')[0];
    if (!exp) return { err: 'no Export chip: ' + chips().map((b) => (b.textContent || '').trim()).join('|') };
    exp.click(); await new Promise((r) => setTimeout(r, 400));
    const text = window.__blob ? await window.__blob.text() : 'no blob';
    URL.createObjectURL = realCreate;
    const before = JSON.parse(localStorage.getItem('vp-playlists.v1'))[0];
    const dt = new DataTransfer();
    dt.items.add(new File([text], 'playlist-Gym.json', { type: 'application/json' }));
    const input = document.getElementById('plImportFile');
    input.files = dt.files;
    input.dispatchEvent(new Event('change'));
    await new Promise((r) => setTimeout(r, 900));
    const after = JSON.parse(localStorage.getItem('vp-playlists.v1'));
    const copy = after.filter((x) => x.name !== 'Gym')[0] || {};
    return {
      file: JSON.parse(text),
      before: { note: before.note, group: before.group, speed: before.speed, vol: before.vol, pinned: before.pinned, lock: before.lock, ids: before.items.map((x) => x.id) },
      copy: { name: copy.name, note: copy.note, group: copy.group, speed: copy.speed, vol: copy.vol, pinned: copy.pinned, lock: copy.lock, ids: (copy.items || []).map((x) => x.id) }
    };
  });
  assert.ok(!out.err, out.err);
  assert.deepEqual(out.copy.ids, out.before.ids, 'the rows come home in the same order, nothing dropped or doubled: ' + JSON.stringify(out.copy));
  assert.equal(out.copy.note, out.before.note, 'the note comes home: ' + JSON.stringify(out.copy));
  assert.equal(out.copy.group, out.before.group, 'the group comes home: ' + JSON.stringify(out.copy));
  assert.equal(out.copy.speed, out.before.speed, 'the default speed comes home: ' + JSON.stringify(out.copy));
  assert.equal(out.copy.vol, out.before.vol, 'the saved volume comes home: ' + JSON.stringify(out.copy));
  assert.equal(out.copy.pinned, out.before.pinned, 'the pin comes home: ' + JSON.stringify(out.copy));
  assert.equal(out.copy.lock, out.before.lock, 'the lock comes home: ' + JSON.stringify(out.copy));
  // A file written before this round carries no settings, and must still import as its rows alone.
  const old = await p.evaluate(async () => {
    const dt = new DataTransfer();
    dt.items.add(new File([JSON.stringify({ app: 'hd-video-player', type: 'playlist', version: 1, name: 'Old', items: [{ id: 'ddd00000004', title: 'd' }] })], 'old.json', { type: 'application/json' }));
    const input = document.getElementById('plImportFile');
    input.files = dt.files;
    input.dispatchEvent(new Event('change'));
    await new Promise((r) => setTimeout(r, 900));
    return JSON.parse(localStorage.getItem('vp-playlists.v1')).filter((x) => x.name === 'Old')[0] || {};
  });
  assert.deepEqual((old.items || []).map((x) => x.id), ['ddd00000004'], 'a file without settings still imports its rows: ' + JSON.stringify(old));
  assert.equal(old.lock, undefined, 'and it comes in unlocked, as the file says: ' + JSON.stringify(old));
  console.log('PASS a playlist comes home from its own file whole - rows, note, group, speed, volume, pin and lock');
}).catch((e) => { console.error(e); process.exitCode = 1; });

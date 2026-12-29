// Round 12564 (playlists lane): a file whose settings the app refuses says so, instead of quietly dropping them.
//
// The import puts a playlist's settings back through the same checks Duplicate uses, so a hand-edited file with a note that
// is a number, a lock that is a string or a speed of 99 comes in as rows only. That part is right. What was wrong is that
// it said nothing: the card read "Imported playlist "Bad" with 1 video." and a locked backup came home unlocked with no
// word - the same defect round 12549 fixed one level out, reachable with an ordinary file rather than a failing store.
//
// The app already carries the sentence for this, so nothing new is translated: "Your settings could not be read from that
// file." A file with no settings at all - every file written before round 12549 - still imports in silence, because there
// was nothing in it to lose, and that case is asserted here so nobody later "fixes" it by warning about nothing.
//
// Mutation check: drop the sentence and this test names the refused-settings file.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-playlists.v1', JSON.stringify([]));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], later: [], hist: [] }));
  });
  await boot();
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });

  const importText = (obj, name) => p.evaluate(async (a) => {
    const dt = new DataTransfer();
    dt.items.add(new File([JSON.stringify(a.obj)], a.name, { type: 'application/json' }));
    const input = document.getElementById('plImportFile');
    input.files = dt.files;
    input.dispatchEvent(new Event('change'));
    await new Promise((r) => setTimeout(r, 900));
    const pls = JSON.parse(localStorage.getItem('vp-playlists.v1') || '[]');
    const last = pls[pls.length - 1] || {};
    return { card: (document.getElementById('plMsg') || {}).textContent || '', rows: (last.items || []).length, lock: last.lock, note: last.note };
  }, { obj, name });

  const base = { app: 'hd-video-player', type: 'playlist', version: 1 };

  const refused = await importText({ ...base, name: 'Bad', items: [{ id: 'bbb00000002', title: 'two' }],
    settings: { note: 42, lock: 'yes', speed: 99 } }, 'bad.json');
  assert.equal(refused.rows, 1, 'the rows still land: ' + JSON.stringify(refused));
  assert.match(String(refused.card), /Your settings could not be read from that file\./,
    'and the card says the settings were not read: ' + JSON.stringify(refused.card));

  const old = await importText({ ...base, name: 'Old', items: [{ id: 'ddd00000004', title: 'd' }] }, 'old.json');
  assert.equal(old.rows, 1, 'a file with no settings still imports its rows: ' + JSON.stringify(old));
  assert.doesNotMatch(String(old.card), /settings could not be read/, 'and says nothing about settings it never had: ' + JSON.stringify(old.card));

  const good = await importText({ ...base, name: 'Good', items: [{ id: 'ggg00000007', title: 'g' }],
    settings: { note: 'n', lock: true, speed: 1.5 } }, 'good.json');
  assert.equal(good.lock, true, 'a good file still comes in locked: ' + JSON.stringify(good));
  assert.equal(good.note, 'n', 'and keeps its note: ' + JSON.stringify(good));
  assert.doesNotMatch(String(good.card), /settings could not be read/, 'and says nothing about settings it did read: ' + JSON.stringify(good.card));
  // The other half of the same promise: a playlist's .m3u file comes home whole too.
  const m3u = await p.evaluate(async () => {
    window.__blob = null;
    const realCreate = URL.createObjectURL;
    URL.createObjectURL = function (b) { window.__blob = b; return 'blob:probe'; };
    const items = Array.prototype.slice.call(document.querySelectorAll('#plList .pl-item'));
    const li = items.filter((x) => /Good/.test((x.textContent || '').slice(0, 40)))[0];
    if (!li) return { err: 'no Good row: ' + items.map((x) => (x.textContent || '').slice(0, 20)).join('|') };
    const more = li.querySelector('.pl-more-btn');
    if (more) { more.click(); await new Promise((r) => setTimeout(r, 200)); }
    const chips = () => Array.prototype.slice.call(li.querySelectorAll('.pl-acts button, .pl-more-menu button'));
    const exp = chips().filter((b) => (b.textContent || '').trim() === 'Save as .m3u')[0];
    if (!exp) return { err: 'no .m3u chip: ' + chips().map((b) => (b.textContent || '').trim()).join('|') };
    exp.click(); await new Promise((r) => setTimeout(r, 400));
    const text = window.__blob ? await window.__blob.text() : '';
    URL.createObjectURL = realCreate;
    const dt = new DataTransfer();
    dt.items.add(new File([text], 'Good.m3u', { type: 'audio/x-mpegurl' }));
    const input = document.getElementById('plImportFile');
    input.files = dt.files;
    input.dispatchEvent(new Event('change'));
    await new Promise((r) => setTimeout(r, 1000));
    const pls = JSON.parse(localStorage.getItem('vp-playlists.v1') || '[]');
    const copy = pls.filter((x) => x.name !== 'Good' && /Good/.test(x.name))[0] || pls[pls.length - 1] || {};
    return { head: text.slice(0, 40), ids: (copy.items || []).map((x) => x.id), titles: (copy.items || []).map((x) => x.title) };
  });
  assert.ok(!m3u.err, m3u.err);
  assert.match(String(m3u.head), /^#EXTM3U/, 'the .m3u file is an extended M3U: ' + JSON.stringify(m3u.head));
  assert.deepEqual(m3u.ids, ['ggg00000007'], 'and its rows come home in order: ' + JSON.stringify(m3u));
  assert.deepEqual(m3u.titles, ['g'], 'with their names: ' + JSON.stringify(m3u));

  console.log('PASS a refused-settings file says so, a file with none or with good ones stays silent, and the .m3u comes home whole');
}).catch((e) => { console.error(e); process.exitCode = 1; });

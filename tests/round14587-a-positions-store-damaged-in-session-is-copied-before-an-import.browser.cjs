// Measure: a positions store corrupted WHILE the page is open, then an import that adds a position.
// Does the import copy the damaged bytes, keep the device's rows, and say anything?
// Round 14587 (w3-storage): a positions store that went bad while the page was open is copied before an import replaces it.
//
// The import merge for the saved media positions parsed the store inside its own try and answered a damaged value with an
// empty list, so a store that went bad after boot looked like a device with nothing saved: the import wrote the file's
// rows over it, the bytes were never copied to vp-corrupt-<store>, and nothing was said. Measured on the base with two
// positions on the device, the store damaged in-session and a file carrying three - after the import the store held the
// file's three rows, vp-corrupt-vp-media-progress347.v1 did not exist and no sentence was raised.
//
// The boot scan covers damage that is there at load; this is the window it cannot see.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  const pos = (n, t) => ({ url: 'https://media.example.test/' + n + '.mp4', time: t, duration: 600 });
  const clean = () => p.evaluate(() => {
    localStorage.clear(); sessionStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], hist: [], later: [] }));
  });
  // one real export to use as the file
  await clean();
  await p.evaluate((d) => {
    localStorage.setItem('vp-media-shelf346.v1', JSON.stringify([{ url: 'https://media.example.test/shelf.mp4', name: 'shelf' }]));
    localStorage.setItem('vp-media-progress347.v1', JSON.stringify(d));
  }, [pos('seedpos', 10)]);
  await boot();
  await p.evaluate(() => {
    window.__cap = null;
    URL.createObjectURL = function (b) { try { b.text().then(function (t) { window.__cap = t; }); } catch (e) {} return 'blob:captured'; };
    HTMLAnchorElement.prototype.click = function () {};
  });
  await p.evaluate(() => document.getElementById('libExport').click());
  await p.waitForFunction(() => window.__cap !== null, null, { timeout: 20000 });
  const baseFile = JSON.parse(await p.evaluate(() => window.__cap));

  // the app's own notice entry point, wrapped so the guard reads the call rather than the toast plumbing
  await p.evaluate(() => {
    window.__said = [];
    const orig = window.__vpCorruptNotice9389;
    window.__vpCorruptNotice9389 = function (key, copied) {
      try { window.__said.push(String(key) + ' | copied=' + String(copied)); } catch (e) {}
      if (typeof orig === 'function') return orig.apply(this, arguments);
    };
  });
  // the device now holds two positions of its own, and the store goes bad while the page is open
  await p.evaluate((d) => {
    localStorage.setItem('vp-media-progress347.v1', JSON.stringify(d));
  }, [pos('devone', 100), pos('devtwo', 200)]);
  await p.evaluate(() => localStorage.setItem('vp-media-progress347.v1', '[{"url":"https://media.example.test/broken.mp4"'));

  const f = JSON.parse(JSON.stringify(baseFile));
  f.queue = []; f.queuePos = null; f.favourites = []; f.later = []; f.playlists = []; f.history = [];
  f.moments = {}; f.notes = {}; f.lyrics = {}; f.lyricSync = {}; f.practiceLoops = {}; f.channels = [];
  f.ratings = {}; f.dlHistory = []; f.bin = []; f.stats = null; f.settings = {};
  f.settings['vp-media-progress347.v1'] = [pos('fromfile1', 300), pos('fromfile2', 400), pos('fromfile3', 500)];

  const said = [];
  p.on('console', (m) => said.push(m.text()));
  await p.evaluate(() => { window.__said = []; });
  await p.setInputFiles('#libImportFile', { name: 'backup.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(f), 'utf8') });
  await p.waitForTimeout(2500);
  const card = await p.evaluate(() => {
    const c = document.querySelector('#vpAskBg .vp-ask-card');
    return c ? c.textContent.replace(/\s+/g, ' ').trim().slice(0, 300) : null;
  });
  const go = await p.evaluate(() => {
    const b = [...document.querySelectorAll('#vpAskBg button')].find((x) => /restore|import|add/i.test(x.textContent));
    if (b) { b.click(); return b.textContent.trim(); }
    return null;
  });
  await p.waitForTimeout(2500);
  const after = await p.evaluate(() => {
    const raw = localStorage.getItem('vp-media-progress347.v1');
    const copy = localStorage.getItem('vp-corrupt-vp-media-progress347.v1');
    let rows = null;
    try { rows = (JSON.parse(raw || '[]') || []).map((x) => String(x.url).split('/').pop().replace('.mp4', '')); } catch (e) { rows = 'unparseable:' + String(raw).slice(0, 40); }
    return { rows, copy: copy ? String(copy).slice(0, 60) : null, said: window.__said || [] };
  });
  assert.ok(card && /Media positions/.test(card), 'the dialog names the positions the file would add: ' + card);
  assert.ok(go, 'the import was confirmed');
  assert.ok(after.copy, 'the damaged bytes were copied to vp-corrupt-<store> before the import wrote over them: ' + JSON.stringify(after.copy));

  assert.deepEqual(after.rows, ['fromfile1', 'fromfile2', 'fromfile3'], 'the import still adds the file\'s rows: ' + JSON.stringify(after.rows));
  assert.deepEqual(errors, []);
  console.log('PASS a positions store damaged in-session is copied before an import replaces it');
}).catch((e) => { console.error(e); process.exitCode = 1; });

// Guard: the downloads history store (vp-dl-hist) damaged WHILE the page is open, then an import that adds a download.
// Round 14614 (w3-storage): a downloads history damaged in-session is copied before an import replaces it.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  const dl = (n, t) => ({ url: 'https://media.example.test/' + n + '.mp4', name: n + '.mp4', t: t, size: 1234 });
  await p.evaluate(() => {
    localStorage.clear(); sessionStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], hist: [], later: [] }));
  });
  await p.evaluate((d) => localStorage.setItem('vp-dl-hist', JSON.stringify(d)), [dl('seed', 1700000000)]);
  await boot();
  await p.evaluate(() => {
    window.__cap = null;
    URL.createObjectURL = function (b) { try { b.text().then(function (t) { window.__cap = t; }); } catch (e) {} return 'blob:captured'; };
    HTMLAnchorElement.prototype.click = function () {};
  });
  await p.evaluate(() => document.getElementById('libExport').click());
  await p.waitForFunction(() => window.__cap !== null, null, { timeout: 20000 });
  const baseFile = JSON.parse(await p.evaluate(() => window.__cap));

  // the device now holds two downloads of its own, and the store goes bad while the page is open
  await p.evaluate((d) => localStorage.setItem('vp-dl-hist', JSON.stringify(d)), [dl('devone', 1790000000), dl('devtwo', 1780000000)]);
  const BROKEN = '[{"url":"https://media.example.test/broken.mp4","name":"broken.mp4",';
  await p.evaluate((b) => localStorage.setItem('vp-dl-hist', b), BROKEN);

  const f = JSON.parse(JSON.stringify(baseFile));
  f.queue = []; f.queuePos = null; f.favourites = []; f.later = []; f.playlists = []; f.history = [];
  f.moments = {}; f.notes = {}; f.lyrics = {}; f.lyricSync = {}; f.practiceLoops = {}; f.channels = [];
  f.ratings = {}; f.bin = []; f.stats = null; f.settings = {};
  f.dlHistory = [dl('fromfile1', 1800000000)];

  await p.evaluate(() => {
    window.__said = [];
    ['toast', 'toastFail9064'].forEach((name) => {
      const v = window[name];
      if (typeof v !== 'function') return;
      window[name] = function () { try { window.__said.push(String(arguments[0])); } catch (e) {} return v.apply(this, arguments); };
    });
  });
  await p.setInputFiles('#libImportFile', { name: 'backup.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(f), 'utf8') });
  await p.waitForTimeout(2500);
  const card = await p.evaluate(() => {
    const c = document.querySelector('#vpAskBg .vp-ask-card');
    return c ? c.textContent.replace(/\s+/g, ' ').trim().slice(0, 400) : null;
  });
  await p.evaluate(() => {
    const b = [...document.querySelectorAll('#vpAskBg button')].find((x) => /restore|import|add/i.test(x.textContent));
    if (b) b.click();
  });
  await p.waitForTimeout(3000);
  const after = await p.evaluate(() => {
    let rows = null;
    try { rows = (JSON.parse(localStorage.getItem('vp-dl-hist') || '[]') || []).map((x) => String(x.url || x.name).split('/').pop().replace('.mp4', '')); }
    catch (e) { rows = 'unparseable:' + String(localStorage.getItem('vp-dl-hist')).slice(0, 40); }
    return {
      rows: rows,
      copy: localStorage.getItem('vp-corrupt-vp-dl-hist'),
      said: window.__said || [],
      msg: (document.getElementById('libBackupMsg') || {}).textContent || null,
      toasts: [...document.querySelectorAll('.vp-toast, .vp-toast-fail')].map((x) => x.textContent.replace(/\s+/g, ' ').trim()).slice(0, 6)
    };
  });
  assert.equal(after.copy, BROKEN, 'the damaged bytes were copied to vp-corrupt-vp-dl-hist before the import wrote over them: ' + JSON.stringify(after.copy));
  // the damaged bytes cannot be read back as rows, so the file's row is what lands - the copy is what makes the device's
  // own downloads recoverable at all.
  assert.deepEqual(after.rows, ['fromfile1'], 'the import still adds the file\'s row: ' + JSON.stringify(after.rows));
  assert.deepEqual(errors, []);
  console.log('PASS a downloads history store damaged in-session is copied before an import replaces it');
}).catch((e) => { console.error(e); process.exitCode = 1; });

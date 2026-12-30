// Measure: the recent-files store (vp-lphist.v1) corrupted WHILE the page is open, then an import that adds a recent file.
// Does the import copy the damaged bytes, keep the device's rows, and say anything?
// Round 14599 (w3-storage): a recent-files store that went bad while the page was open is copied before an import replaces it.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  const clean = () => p.evaluate(() => {
    localStorage.clear(); sessionStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], hist: [], later: [] }));
  });
  await clean();
  await p.evaluate(() => {
    localStorage.setItem('vp-lphist.v1', JSON.stringify({ 'https://media.example.test/seed.mp4': { p: 1, t: 1700000000, d: 600 } }));
  });
  await boot();
  await p.evaluate(() => {
    window.__cap = null;
    URL.createObjectURL = function (b) { try { b.text().then(function (t) { window.__cap = t; }); } catch (e) {} return 'blob:captured'; };
    HTMLAnchorElement.prototype.click = function () {};
  });
  await p.evaluate(() => document.getElementById('libExport').click());
  await p.waitForFunction(() => window.__cap !== null, null, { timeout: 20000 });
  const baseFile = JSON.parse(await p.evaluate(() => window.__cap));

  await p.evaluate(() => {
    localStorage.setItem('vp-lphist.v1', JSON.stringify({
      'https://media.example.test/devone.mp4': { p: 2, t: 1790000000, d: 600 },
      'https://media.example.test/devtwo.mp4': { p: 1, t: 1780000000, d: 600 }
    }));
  });
  const BROKEN = '{"https://media.example.test/broken.mp4": {"p": 1,';
  await p.evaluate((b) => localStorage.setItem('vp-lphist.v1', b), BROKEN);

  const f = JSON.parse(JSON.stringify(baseFile));
  f.queue = []; f.queuePos = null; f.favourites = []; f.later = []; f.playlists = []; f.history = [];
  f.moments = {}; f.notes = {}; f.lyrics = {}; f.lyricSync = {}; f.practiceLoops = {}; f.channels = [];
  f.ratings = {}; f.dlHistory = []; f.bin = []; f.stats = null;
  f.settings = { 'vp-lphist.v1': { 'https://media.example.test/fromfile1.mp4': { p: 1, t: 1800000000, d: 600 } } };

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
    return c ? c.textContent.replace(/\s+/g, ' ').trim().slice(0, 300) : null;
  });
  const go = await p.evaluate(() => {
    const b = [...document.querySelectorAll('#vpAskBg button')].find((x) => /restore|import|add/i.test(x.textContent));
    if (b) { b.click(); return b.textContent.trim(); }
    return null;
  });
  await p.waitForTimeout(2500);
  const after = await p.evaluate(() => {
    const raw = localStorage.getItem('vp-lphist.v1');
    const copy = localStorage.getItem('vp-corrupt-vp-lphist.v1');
    let rows = null;
    try { rows = Object.keys(JSON.parse(raw || '{}') || {}).map((u) => String(u).split('/').pop().replace('.mp4', '')).sort(); }
    catch (e) { rows = 'unparseable:' + String(raw).slice(0, 60); }
    return { rows, copy: copy === null ? null : String(copy), said: window.__said || [] };
  });
  assert.ok(card && /Recent files/.test(card), 'the dialog names the recent files the file would add: ' + card);
  assert.ok(go, 'the import was confirmed');
  assert.equal(after.copy, BROKEN, 'the damaged bytes were copied to vp-corrupt-vp-lphist.v1 before the import wrote over them: ' + JSON.stringify(after.copy));
  // the damaged bytes cannot be read back as rows, so the file's row is what lands - the copy above is what makes the
  // device's own recent files recoverable at all.
  assert.deepEqual(after.rows, ['fromfile1'], 'the import still adds the file\'s row: ' + JSON.stringify(after.rows));
  // the import reloads the page, so a toast said before the write does not survive to be read here; what does survive is
  // the copy and the rows, which is what this guard holds the round to.
  assert.deepEqual(errors, []);
  assert.deepEqual(errors, []);
  console.log('PASS a recent-files store damaged in-session is copied before an import replaces it');
}).catch((e) => { console.error(e); process.exitCode = 1; });

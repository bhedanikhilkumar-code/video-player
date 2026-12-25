// Round 10113 (found by w11): with the channel list already at its 30, a backup carrying five channels and no settings
// block exits through the all-zero branch, which says "Nothing new to import - use a backup file made by this app."
// That is false twice: the file is one of this app's own backups, and it did carry five channels that were refused
// because the list is full. The cap clause that follows names the refusal, so the sentence in front of it must not
// tell the person their file is the wrong kind. Same for notes at 200 and a file of five notes.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  const chans = Array.from({ length: 30 }, (_, i) => ({ n: 'Channel ' + (i + 1), u: 'https://www.youtube.com/@c' + i }));
  await p.evaluate((chans) => {
    localStorage.clear();
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], hist: [], later: [] }));
    localStorage.setItem('vp-chans.v1', JSON.stringify(chans));
  }, chans);
  await boot();
  await p.evaluate(() => { window.__capR = null; const o = URL.createObjectURL.bind(URL); URL.createObjectURL = function (b) { try { b.text().then(t => { window.__capR = t; }); } catch (e) {} return o(b); }; });
  await p.evaluate(() => document.getElementById('libExport').click());
  await p.waitForFunction(() => window.__capR !== null, null, { timeout: 20000 });
  const text = await p.evaluate(() => window.__capR);
  const j = JSON.parse(text);
  delete j.settings;
  j.channels = Array.from({ length: 5 }, (_, i) => ({ n: 'New channel ' + (i + 1), u: 'https://www.youtube.com/@n' + i }));
  await p.evaluate(() => { window.vpConfirm = () => Promise.resolve(true); });
  await p.setInputFiles('#libImportFile', { name: 'backup.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(j), 'utf8') });
  await p.waitForTimeout(3500);
  const out = await p.evaluate(() => ({ line: (document.getElementById('libBackupMsg') || {}).textContent.trim(), chans: JSON.parse(localStorage.getItem('vp-chans.v1') || '[]').length }));
  assert.equal(out.chans, 30, 'the channel list is full and stays at 30: ' + out.chans);
  assert.match(out.line, /channel list is full at 30: 5/, 'the refusal is named: ' + out.line);
  assert.doesNotMatch(out.line, /use a backup file made by this app/, 'and the file is not called the wrong kind of file: ' + out.line);
  assert.deepEqual(errors, []);
  console.log('PASS a file whose rows were refused is not told to go and use this app\'s backup');
}).catch(error => { console.error(error); process.exitCode = 1; });

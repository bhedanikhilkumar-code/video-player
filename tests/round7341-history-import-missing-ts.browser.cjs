// A backup row with no saved date was imported with a timestamp of 1 millisecond, which is 1 January
// 1970 - so Group by day grew a "Thu, 1 Jan 1970" heading for a video watched last week. A row with
// no date now lands in the "Earlier" group, where the app already puts rows it has no date for.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.evaluate(() => {
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], later: [], hist: [] }));
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ histDay478: true }));
  });
  await boot();
  await p.waitForFunction(() => window.__vpMainOk325);
  await p.evaluate(() => { window.vpConfirm = null; });
  const backup = { app: 'hd-video-player', version: 2, history: [
    { id: 'nodate00001', title: 'a row with no date' },
    { id: 'dated000001', title: 'a row with a date', ts: Date.now() - 3600000 }
  ] };
  await p.locator('#libImportFile').setInputFiles({ name: 'backup.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(backup)) });
  await p.evaluate(() => new Promise(r => setTimeout(r, 1400)));
  const state = await p.evaluate(() => ({
    hist: JSON.parse(localStorage.getItem('vp-library.v1') || '{}').hist || [],
    heads: Array.prototype.map.call(document.querySelectorAll('#histList .hist-day span'), e => e.textContent)
  }));
  const row = state.hist.find(x => x.id === 'nodate00001');
  assert.ok(row, 'the undated row imported: ' + JSON.stringify(state.hist.map(x => x.id)));
  assert.ok(!/1970/.test(state.heads.join(' | ')), 'no 1970 heading: ' + JSON.stringify(state.heads));
  assert.deepEqual(errors, []);
  console.log('PASS a history row with no date lands in Earlier, not 1970');
}).catch(e => { console.error(e); process.exitCode = 1; });

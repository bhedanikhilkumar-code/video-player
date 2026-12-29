// Guard: a chapters store damaged WHILE the page is open is copied before an import replaces it.
// Round 14652 (w3-storage): chapters damaged in-session are copied before an import replaces them.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  const KEY = 'vp-chapters.v1';
  await p.evaluate(() => { localStorage.clear(); sessionStorage.clear();
    localStorage.setItem('vp-tour.v1','1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({lang:'en',langPick360:true,lowFxHinted:true}));
    localStorage.setItem('vp-library.v1', JSON.stringify({queue:[],favs:[],hist:[],later:[]})); });
  await boot();
  // the device holds two chapter sets of its own, then the store goes bad while the page is open
  await p.evaluate((KEY) => localStorage.setItem(KEY, JSON.stringify({ aaaaaaaaaaa: [{ t: 10, title: 'intro' }], bbbbbbbbbbb: [{ t: 20, title: 'chorus' }] })), KEY);
  const BROKEN = '{"aaaaaaaaaaa": [{"t": 10, "title": "intro"},';
  await p.evaluate(({ KEY, BROKEN }) => localStorage.setItem(KEY, BROKEN), { KEY, BROKEN });
  const file = JSON.stringify({ app: 'vp', version: 1, exportedAt: Date.now(), queue: [], favourites: [], later: [], playlists: [], history: [],
    moments: {}, notes: {}, lyrics: {}, lyricSync: {}, practiceLoops: {}, channels: [], ratings: {}, dlHistory: [], bin: [], stats: null,
    settings: { [KEY]: { ccccccccccc: [{ t: 30, title: 'from file' }] } } });
  await p.evaluate((txt) => {
    const dt = new DataTransfer(); dt.items.add(new File([txt], 'backup.json', { type: 'application/json' }));
    const inp = document.getElementById('libImportFile'); inp.files = dt.files; inp.dispatchEvent(new Event('change', { bubbles: true }));
  }, file);
  await p.waitForTimeout(2500);
  await p.evaluate(() => { const b = [...document.querySelectorAll('#vpAskBg button')].find((x) => /restore|import|add/i.test(x.textContent)); if (b) b.click(); });
  await p.waitForTimeout(3000);
  const after = await p.evaluate((KEY) => ({
    raw: localStorage.getItem(KEY),
    copy: localStorage.getItem('vp-corrupt-' + KEY),
    msg: (document.getElementById('libBackupMsg') || {}).textContent || null
  }), KEY);
  assert.equal(after.copy, BROKEN, 'the damaged bytes were copied to vp-corrupt-vp-chapters.v1 before the import wrote over them: ' + JSON.stringify(after.copy));
  assert.ok(/from file/.test(String(after.raw)) || /"ccccccccccc"/.test(String(after.raw)), 'the import still lands the file\'s chapter set: ' + String(after.raw).slice(0, 160));
  assert.deepEqual(errors, []);
  console.log('PASS a chapters store damaged in-session is copied before an import replaces it');
}).catch((e) => { console.error(e); process.exitCode = 1; });

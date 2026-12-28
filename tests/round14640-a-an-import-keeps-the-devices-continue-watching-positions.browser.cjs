// Guard: an import keeps the device's continue-watching positions, copies a damaged store, and counts what the file brought.
// Round 14640 (w3-storage): the raw-key import loop replaced vp-lp-pos.v1 with the file's value.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  const KEY = 'vp-lp-pos.v1';
  const row = (t) => ({ t: t, a: 1790000000000 + t });
  const seedDevice = (rows) => p.evaluate(({ KEY, rows }) => {
    localStorage.setItem(KEY, rows === null ? '' : JSON.stringify(rows));
  }, { KEY, rows });
  const readStore = () => p.evaluate((KEY) => {
    const raw = localStorage.getItem(KEY);
    let keys = null;
    try { keys = Object.keys(JSON.parse(raw || '{}')).sort(); } catch (e) { keys = 'unparseable'; }
    return { raw: raw, keys: keys, copy: localStorage.getItem('vp-corrupt-' + KEY), msg: (document.getElementById('libBackupMsg') || {}).textContent || null };
  }, KEY);
  const importFile = async (positions) => {
    const file = JSON.stringify({ app: 'vp', version: 1, exportedAt: Date.now(), queue: [], favourites: [], later: [], playlists: [], history: [],
      moments: {}, notes: {}, lyrics: {}, lyricSync: {}, practiceLoops: {}, channels: [], ratings: {}, dlHistory: [], bin: [], stats: null,
      settings: { [KEY]: positions } });
    await p.evaluate((txt) => {
      const dt = new DataTransfer();
      dt.items.add(new File([txt], 'backup.json', { type: 'application/json' }));
      const inp = document.getElementById('libImportFile');
      inp.files = dt.files;
      inp.dispatchEvent(new Event('change', { bubbles: true }));
    }, file);
    await p.waitForTimeout(2000);
    // Round 16083 (w3-storage): the app says "Reloading to apply..." and then reloads to put the import in place, and this
    // guard slept a fixed 2.5 s and read the page that was about to go away - so the reload landed inside the NEXT case's
    // evaluate and killed it. Measured on the tip: three runs in three, "Execution context was destroyed, most likely
    // because of a navigation" at the third import. The reload is awaited where the app makes it, so each case reads the
    // page the import actually landed on.
    const nav = p.waitForNavigation({ waitUntil: 'domcontentloaded', timeout: 15000 }).catch(() => null);
    await p.evaluate(() => { const b = [...document.querySelectorAll('#vpAskBg button')].find((x) => /restore|import|add/i.test(x.textContent)); if (b) b.click(); });
    await nav;
    await p.waitForTimeout(400);
    return readStore();
  };

  // 1. a healthy store keeps the device's rows and adds the file's
  await p.evaluate(() => { localStorage.clear(); sessionStorage.clear();
    localStorage.setItem('vp-tour.v1','1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({lang:'en',langPick360:true,lowFxHinted:true}));
    localStorage.setItem('vp-library.v1', JSON.stringify({queue:[],favs:[],hist:[],later:[]})); });
  await boot();
  await seedDevice({ aaaaaaaaaaa: row(55), ccccccccccc: row(66) });
  const healthy = await importFile({ bbbbbbbbbbb: row(77) });
  assert.deepEqual(healthy.keys, ['aaaaaaaaaaa', 'bbbbbbbbbbb', 'ccccccccccc'], 'the device\'s positions survive and the file\'s is added: ' + JSON.stringify(healthy.keys));
  assert.ok(/restored: 1\./.test(healthy.msg || ''), 'the result line counts only what the file brought: ' + healthy.msg);

  // 2. a damaged store is copied exactly and said once
  const BROKEN = '{"aaaaaaaaaaa": {"t": 55,';
  await seedDevice(null);
  await p.evaluate(({ KEY, BROKEN }) => localStorage.setItem(KEY, BROKEN), { KEY, BROKEN });
  const damaged = await importFile({ bbbbbbbbbbb: row(77) });
  assert.equal(damaged.copy, BROKEN, 'the damaged bytes are in vp-corrupt-vp-lp-pos.v1 exactly: ' + JSON.stringify(damaged.copy));
  assert.deepEqual(damaged.keys, ['bbbbbbbbbbb'], 'the file\'s position still lands: ' + JSON.stringify(damaged.keys));

  // 3. a full device store plus three file positions: nothing is silently dropped
  await seedDevice(null);
  const full = {};
  for (let i = 0; i < 20; i++) full['p' + String(i).padStart(10, '0')] = row(100 + i);
  await seedDevice(full);
  const capCase = await importFile({ f1111111111: row(200), f2222222222: row(201), f3333333333: row(202) });
  assert.equal(Array.isArray(capCase.keys) ? capCase.keys.length : capCase.keys, 23, 'twenty device positions and three from the file all survive: ' + JSON.stringify(capCase.keys && capCase.keys.length));
  assert.ok(/restored: 3\./.test(capCase.msg || ''), 'the result line counts the three the file brought: ' + capCase.msg);
  assert.deepEqual(errors, []);
  console.log('PASS an import keeps the device\'s continue-watching positions');
}).catch((e) => { console.error(e); process.exitCode = 1; });

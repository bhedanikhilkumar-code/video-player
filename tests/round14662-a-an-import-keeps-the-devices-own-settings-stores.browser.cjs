// Guard: an import keeps the device's subtitle timing, view record and lock pick; a damaged store is copied; the
// subtitle line counts only what the file brought.
// Round 14662 (w3-storage): three stores the raw-key import loop replaced with the file's value.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  const SUB = 'vp-suboff.v1', VIEW = 'vp-lpview.v1', LOCK = 'vp-lock288.v1';
  const DEV = { [SUB]: { aaaaaaaaaaa: 0.5, bbbbbbbbbbb: -1.2 }, [VIEW]: { aaaaaaaaaaa: 1, bbbbbbbbbbb: 1 }, [LOCK]: { aaaaaaaaaaa: 1, bbbbbbbbbbb: 1 } };
  const FILE = { [SUB]: { ccccccccccc: 2.5 }, [VIEW]: { ccccccccccc: 1 }, [LOCK]: { ccccccccccc: 1 } };
  const keysOf = (raw) => { try { return Object.keys(JSON.parse(raw || '{}')).sort(); } catch (e) { return 'unparseable'; } };
  const importFile = async (settings) => {
    const file = JSON.stringify({ app: 'vp', version: 1, exportedAt: Date.now(), queue: [], favourites: [], later: [], playlists: [], history: [],
      moments: {}, notes: {}, lyrics: {}, lyricSync: {}, practiceLoops: {}, channels: [], ratings: {}, dlHistory: [], bin: [], stats: null, settings });
    await p.evaluate((txt) => {
      const dt = new DataTransfer(); dt.items.add(new File([txt], 'backup.json', { type: 'application/json' }));
      const inp = document.getElementById('libImportFile'); inp.files = dt.files; inp.dispatchEvent(new Event('change', { bubbles: true }));
    }, file);
    await p.waitForTimeout(2200);
    await p.evaluate(() => { const b = [...document.querySelectorAll('#vpAskBg button')].find((x) => /restore|import|add/i.test(x.textContent)); if (b) b.click(); });
    await p.waitForTimeout(2600);
  };
  await p.evaluate(() => { localStorage.clear(); sessionStorage.clear();
    localStorage.setItem('vp-tour.v1','1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({lang:'en',langPick360:true,lowFxHinted:true}));
    localStorage.setItem('vp-library.v1', JSON.stringify({queue:[],favs:[],hist:[],later:[]})); });
  await boot();

  // 1. a healthy device keeps its own rows in all three stores, the file's rows join, and the subtitle line speaks once
  await p.evaluate((DEV) => { Object.keys(DEV).forEach((k) => localStorage.setItem(k, JSON.stringify(DEV[k]))); }, DEV);
  await importFile(FILE);
  const healthy = await p.evaluate(({ SUB, VIEW, LOCK }) => ({
    sub: localStorage.getItem(SUB), view: localStorage.getItem(VIEW), lock: localStorage.getItem(LOCK),
    msg: (document.getElementById('libBackupMsg') || {}).textContent || null
  }), { SUB, VIEW, LOCK });
  assert.deepEqual(keysOf(healthy.sub), ['aaaaaaaaaaa', 'bbbbbbbbbbb', 'ccccccccccc'], 'subtitle timing keeps the device\'s rows and adds the file\'s: ' + healthy.sub);
  assert.deepEqual(keysOf(healthy.view), ['aaaaaaaaaaa', 'bbbbbbbbbbb', 'ccccccccccc'], 'the view record keeps the device\'s rows and adds the file\'s: ' + healthy.view);
  assert.deepEqual(keysOf(healthy.lock), ['aaaaaaaaaaa', 'bbbbbbbbbbb', 'ccccccccccc'], 'the lock pick keeps the device\'s rows and adds the file\'s: ' + healthy.lock);
  assert.ok(/Subtitle timing: 1 files from the backup\./.test(healthy.msg || ''), 'the result line names the one timing the file brought: ' + healthy.msg);

  // 2. a damaged store is copied exactly, and its file row still lands
  const BROKEN = '{"aaaaaaaaaaa": 0.5,';
  await p.evaluate(({ SUB, BROKEN }) => localStorage.setItem(SUB, BROKEN), { SUB, BROKEN });
  await importFile({ [SUB]: { ddddddddddd: 4.5 } });
  const damaged = await p.evaluate((SUB) => ({
    sub: localStorage.getItem(SUB), copy: localStorage.getItem('vp-corrupt-' + SUB),
    msg: (document.getElementById('libBackupMsg') || {}).textContent || null
  }), SUB);
  assert.equal(damaged.copy, BROKEN, 'the damaged bytes are in vp-corrupt-vp-suboff.v1 exactly: ' + JSON.stringify(damaged.copy));
  assert.ok(/"ddddddddddd"/.test(String(damaged.sub)), 'the file\'s timing still lands: ' + String(damaged.sub).slice(0, 120));
  assert.deepEqual(errors, []);
  console.log('PASS an import keeps the device\'s subtitle timing, view record and lock pick');
}).catch((e) => { console.error(e); process.exitCode = 1; });

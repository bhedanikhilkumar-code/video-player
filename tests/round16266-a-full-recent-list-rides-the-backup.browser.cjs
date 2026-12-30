// Round 16266 (w3-storage): a full recent-files list rides the backup, and the device that restores it gets it back.
//
// The store keeps up to __vpRecentMax12836 rows and the backup's shape table allowed 8000 characters for it, so 40 rows
// with ordinary long file names (8501 characters) failed the test that decides what rides the file - and a failed test
// there is not an error, so the store simply vanished from the backup while the message said it was safe. Measured on the
// tip: the copy button wrote a backup whose rawKeys carried no vp-lphist.v1, and a second device imported it with 0 rows.
const fs = require('node:fs'), http = require('node:http'), path = require('node:path'), assert = require('node:assert/strict');
const { chromium } = require('playwright');
const root = process.cwd();
const ROWS = 40;
const NAME = (i) => 'Some Very Long Movie Title ' + i + ' (2024) 1080p BluRay x264-GROUP.mkv';
const seed = {};
for (let i = 0; i < ROWS; i++) {
  const k = 'file:' + NAME(i) + '|' + (1284400000 + i * 977) + '|' + (1798513925200 + i);
  seed[k] = { p: 1 + (i % 5), t: 1798513947 + i, d: 1, n: NAME(i), pf: 'aaaa' + String(i).padStart(4, '0') };
}
const RAW = JSON.stringify(seed);
const BACKUP = '/tmp/round16266-backup.json';

(async () => {
  const srv = http.createServer((q, r) => { try { const f = path.join(root, new URL(q.url, 'http://l').pathname.replace(/^\//, '') || 'index.html'); r.setHeader('Content-Type', f.endsWith('.html') ? 'text/html' : 'application/octet-stream'); r.end(fs.readFileSync(f)); } catch (e) { r.writeHead(404); r.end(); } });
  const origin = await new Promise((res, rej) => { srv.once('error', rej); srv.listen(0, '127.0.0.1', () => res('http://127.0.0.1:' + srv.address().port)); });
  const br = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox', '--disable-gpu'] });
  const boot = async (withSeed) => {
    const ctx = await br.newContext({ viewport: { width: 390, height: 844 }, permissions: ['clipboard-read', 'clipboard-write'] });
    await ctx.route('**/*', (r) => (r.request().url().startsWith(origin) ? r.continue() : r.abort()));
    await ctx.addInitScript(({ raw }) => {
      if (location.hostname !== '127.0.0.1') return;
      if (localStorage.getItem('vp-seeded-once') === '1') return;
      localStorage.setItem('vp-seeded-once', '1');
      localStorage.setItem('vp-tour.v1', '1');
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
      localStorage.setItem('vp-library.v1', JSON.stringify({ hist: [], favs: [], queue: [], later: [] }));
      if (raw) localStorage.setItem('vp-lphist.v1', raw);
    }, { raw: withSeed ? RAW : '' });
    const p = await ctx.newPage(); p.setDefaultTimeout(30000);
    await p.goto(origin + '/', { waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 60000 });
    await p.waitForTimeout(1000);
    return p;
  };

  const A = await boot(true);
  const kept = await A.evaluate(() => { const v = localStorage.getItem('vp-lphist.v1') || '{}'; return { len: v.length, rows: Object.keys(JSON.parse(v)).length }; });
  console.log('A: seeded ' + ROWS + ' rows, ' + RAW.length + ' characters; the store holds ' + kept.rows + ' rows, ' + kept.len + ' characters');
  assert.equal(kept.rows, ROWS, 'premise: the device holds all ' + ROWS + ' recent files');

  await A.evaluate(() => { const b = document.getElementById('libCopyBackup'); if (b) b.click(); });
  let clip = '';
  for (let i = 0; i < 40; i++) { clip = await A.evaluate(() => navigator.clipboard.readText().catch(() => '')); if (clip && clip.length > 50) break; await A.waitForTimeout(250); }
  let data = null; try { data = JSON.parse(clip); } catch (e) {}
  assert.ok(data && data.settings, 'the copy button wrote a backup');
  const rawKeys = data.settings.rawKeys || {};
  assert.ok(Object.prototype.hasOwnProperty.call(rawKeys, 'vp-lphist.v1'), 'the backup carries the recent-files store in rawKeys, where the import reads it (' + Object.keys(rawKeys).length + ' stores rode)');
  const carried = JSON.parse(rawKeys['vp-lphist.v1']);
  console.log('A: the backup carries ' + Object.keys(carried).length + ' recent files, ' + rawKeys['vp-lphist.v1'].length + ' characters');
  assert.equal(Object.keys(carried).length, ROWS, 'every row the device holds rides the file: ' + Object.keys(carried).length + ' of ' + ROWS);
  fs.writeFileSync(BACKUP, clip);

  const B = await boot(false);
  await B.setInputFiles('#libImportFile', BACKUP, { timeout: 20000 });
  // the file input only offers the backup; the Import button in the app's own sheet is what takes it, and the sheet
  // opens a moment after the file is chosen - wait for the button, then press it
  await B.waitForFunction(() => { const d = document.getElementById('vpAskBg'); if (!d) return false; return [...d.querySelectorAll('button')].some((x) => /^\s*Import\s*$/i.test((x.textContent || '').trim())); }, null, { timeout: 20000, polling: 100 }).catch(() => {});
  await B.evaluate(() => { const d = document.getElementById('vpAskBg'); if (!d) return; const b = [...d.querySelectorAll('button')].find((x) => /^\s*Import\s*$/i.test((x.textContent || '').trim())); if (b) b.click(); });
  await B.waitForFunction((n) => { try { return Object.keys(JSON.parse(localStorage.getItem('vp-lphist.v1') || '{}')).length >= n; } catch (e) { return false; } }, ROWS, { timeout: 30000, polling: 150 }).catch(() => {});
  const got = await B.evaluate(() => { const v = localStorage.getItem('vp-lphist.v1') || '{}'; try { return Object.keys(JSON.parse(v)); } catch (e) { return []; } });
  const missing = Object.keys(seed).filter((k) => got.indexOf(k) < 0);
  console.log('B after the import: ' + got.length + ' recent files, ' + missing.length + ' missing');
  // the app reloads itself once the import lands, so the message is read before that navigation takes the context away
  const said = await B.evaluate(() => { const m = document.getElementById('libBackupMsg'); return m ? (m.textContent || '').trim() : ''; }).catch(() => '');
  assert.deepEqual(missing, [], 'the second device holds every recent file the first one had: ' + missing.length + ' missing of ' + ROWS);
  console.log('B said: ' + said.slice(0, 220));
  console.log('PASS a full recent-files list rides the backup and the second device gets every row back.');
  await br.close(); srv.close();
})().catch((e) => { console.error('FAIL ' + (e && e.message)); process.exit(1); });

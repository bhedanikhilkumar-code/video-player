/* Round 14852 (lane w27): the settings export must not carry the lists inside the restore points.
 *
 * What the screen promises: the chip reads "Export settings, without lists" and the line under it says "Settings download
 * started (no lists). Import this file on another device to carry the same settings over." (The sentence used to read
 * "Settings saved (no lists)"; it changed with the round that stopped claiming a save the app cannot see, and this guard
 * follows the new words while still pinning the same promise: no list rows in the file.) On the base the settings object
 * carried vp-restorepoints.v1, and a restore point is a snapshot of the lists - measured: a Watch later row and a queue
 * row sat in the settings file with their titles and ids, so a person who shared their setup shared their saved videos.
 *
 * This guard reads the file the chip actually writes and looks for the two row titles it seeded.
 */
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require(process.env.VP_PLAYWRIGHT || 'playwright');

const ROOT = process.env.VP_ROOT || path.resolve(__dirname, '..');
const SECRET_QUEUE = 'SecretQueueRow27240';
const SECRET_LATER = 'SecretLaterRow27240';

function serve(root) {
  return http.createServer((q, r) => {
    try {
      const rel = new URL(q.url, 'http://local').pathname.replace(/^\//, '') || 'index.html';
      const f = path.join(root, rel);
      r.setHeader('Content-Type', f.endsWith('.html') ? 'text/html' : f.endsWith('.js') ? 'application/javascript' : 'application/octet-stream');
      r.end(fs.readFileSync(f));
    } catch (e) { r.writeHead(404); r.end(); }
  });
}

const fail = [];
function want(ok, what) { if (!ok) fail.push(what); }

(async () => {
  const srv = serve(ROOT);
  const origin = await new Promise((res, rej) => { srv.once('error', rej); srv.listen(0, '127.0.0.1', () => res('http://127.0.0.1:' + srv.address().port)); });
  const br = await chromium.launch({ executablePath: process.env.VP_CHROME || '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage'] });
  const ctx = await br.newContext({ viewport: { width: 1280, height: 1000 }, serviceWorkers: 'block', acceptDownloads: true });
  await ctx.route('**/*', (r) => (r.request().url().startsWith(origin) ? r.continue() : r.abort()));
  const p = await ctx.newPage();
  p.setDefaultTimeout(20000);
  const dls = [];
  p.on('download', async (d) => {
    try { const f = '/tmp/w27round-settings-' + dls.length + '.json'; await d.saveAs(f); dls.push({ name: d.suggestedFilename(), path: f }); } catch (e) {}
  });
  try {
    const now = Date.now();
    const lib = {
      queue: [{ id: 'n0000000011', title: SECRET_QUEUE, dur: 300, ts: now - 900000 }],
      later: [{ id: 'o0000000011', title: SECRET_LATER, dur: 300, ts: now - 900000 }],
      favs: [], hist: [],
    };
    await p.goto(origin + '/', { waitUntil: 'domcontentloaded' });
    await p.evaluate((d) => {
      localStorage.clear();
      localStorage.setItem('vp-tour.v1', '1');
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true, laterUnwatched: true }));
      localStorage.setItem('vp-library.v1', JSON.stringify(d));
    }, lib);
    await p.goto(origin + '/?cb=w27round' + Date.now(), { waitUntil: 'domcontentloaded', timeout: 60000 });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
    await p.waitForTimeout(1600);

    await p.evaluate(() => document.getElementById('libExpSet289').click());
    await p.waitForTimeout(1800);

    const msg = await p.evaluate(() => (document.getElementById('libBackupMsg') || {}).textContent || '');
    want(/Settings download started \(no lists\)/.test(msg), 'the panel should say "Settings download started (no lists)", it said: ' + JSON.stringify(msg));
    want(dls.length === 1, 'the chip should write one file, it wrote: ' + dls.length);

    if (dls.length) {
      const text = fs.readFileSync(dls[0].path, 'utf8');
      want(!text.includes(SECRET_LATER), 'the settings file must not carry the Watch later row title');
      want(!text.includes(SECRET_QUEUE), 'the settings file must not carry the queue row title');
      want(!text.includes('vp-restorepoints.v1'), 'the settings file must not carry the restore points');
      // ...and it is still a settings file: the prefs ride along.
      let parsed = null;
      try { parsed = JSON.parse(text); } catch (e) {}
      want(parsed && parsed.settings && parsed.settings.prefs, 'the file should still carry settings.prefs');
      want(parsed && parsed.settings && parsed.settings.prefs && parsed.settings.prefs.laterUnwatched === true,
        'the file should carry the pref that was on (laterUnwatched)');

      /* A second device: its own list, then the settings file imported. Settings must arrive and the lists must not
         move - a restore point riding along would put the other device's rows back on this one. */
      await p.evaluate(() => {
        localStorage.clear();
        localStorage.setItem('vp-tour.v1', '1');
        localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en' }));
        localStorage.setItem('vp-library.v1', JSON.stringify({
          queue: [], favs: [], hist: [],
          later: [{ id: 'o0000000022', title: 'DeviceRow27240', dur: 60, ts: Date.now() }],
        }));
      });
      await p.goto(origin + '/?cb=w27round2' + Date.now(), { waitUntil: 'domcontentloaded', timeout: 60000 });
      await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
      await p.waitForTimeout(1500);
      await p.setInputFiles('#libImportFile', dls[0].path);
      await p.waitForTimeout(1500);
      const confirmBtn = await p.evaluate(() => {
        const bg = document.getElementById('vpAskBg');
        if (!bg) return false;
        const btns = Array.from(bg.querySelectorAll('button'));
        const ok = btns[btns.length - 1];
        if (ok) { ok.click(); return true; }
        return false;
      });
      await p.waitForTimeout(1800);
      const after = await p.evaluate(() => {
        const l = JSON.parse(localStorage.getItem('vp-library.v1') || '{}');
        const pr = JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}');
        return {
          later: (l.later || []).map((x) => x.title),
          queue: (l.queue || []).map((x) => x.title),
          unw: pr.laterUnwatched,
          points: localStorage.getItem('vp-restorepoints.v1'),
        };
      });
      // A settings-only file adds no rows, so the app may import it without the add-rows confirm; either way the
      // lists must not move. (The confirm appears when the file would add rows - measured separately.)
      void confirmBtn;
      want(JSON.stringify(after.later) === JSON.stringify(['DeviceRow27240']),
        'the other device\'s Watch later must stay as it was, it became: ' + JSON.stringify(after.later));
      want(!JSON.stringify(after.later).includes(SECRET_LATER) && !JSON.stringify(after.queue).includes(SECRET_QUEUE),
        'no row from the exporting device may appear on this one: ' + JSON.stringify(after));
      want(after.unw === true, 'the setting should have arrived (laterUnwatched), it read: ' + JSON.stringify(after.unw));
    }
  } catch (e) {
    fail.push('threw: ' + (e && e.message ? e.message : String(e)));
  } finally {
    await br.close();
    srv.close();
  }
  if (fail.length) { console.error('FAIL\n- ' + fail.join('\n- ')); process.exit(1); }
  console.log('PASS: the settings file holds settings and no list rows, and the panel says so.');
})();

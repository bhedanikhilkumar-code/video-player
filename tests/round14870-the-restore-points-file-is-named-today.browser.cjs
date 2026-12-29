/* Round 14870 (lane w27): the restore points file must be named with today's date, not the UTC date.
 *
 * What the screen promises: the chip says "Save all points as file" and the toast says "All restore points saved as a
 * file." The name it writes is the date the person sees. On the base the name came from the UTC date, so a file saved
 * after midnight (before 5:30 am in India) carried yesterday's date - measured at 03:18 IST on Dec 27: the file was
 * named restore-points-2026-12-26.json while the backup beside it, fixed in round 245 for exactly this reason, was
 * named for the 27th.
 *
 * The guard pins the browser clock to 2026-12-26T20:30Z in Asia/Kolkata, which is 02:00 on Dec 27 locally, so the two
 * dates disagree no matter when the guard runs.
 */
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require(process.env.VP_PLAYWRIGHT || 'playwright');

const ROOT = process.env.VP_ROOT || path.resolve(__dirname, '..');
const FIXED = '2026-12-26T20:30:00Z';   // 02:00 on 2026-12-27 in Asia/Kolkata
const LOCAL_DAY = '2026-12-27';
const UTC_DAY = '2026-12-26';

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
  const ctx = await br.newContext({ viewport: { width: 1280, height: 1000 }, serviceWorkers: 'block', acceptDownloads: true, timezoneId: 'Asia/Kolkata' });
  await ctx.route('**/*', (r) => (r.request().url().startsWith(origin) ? r.continue() : r.abort()));
  const p = await ctx.newPage();
  p.setDefaultTimeout(20000);
  const dls = [];
  p.on('download', async (d) => { try { const f = '/tmp/w27round-points-' + dls.length + '.json'; await d.saveAs(f); dls.push({ name: d.suggestedFilename(), path: f }); } catch (e) {} });
  try {
    await p.clock.setFixedTime(new Date(FIXED));
    const now = Date.parse(FIXED);
    const lib = {
      queue: [{ id: 'n0000000011', title: 'queue row', dur: 300, ts: now - 900000 }],
      later: [{ id: 'o0000000011', title: 'later row', dur: 300, ts: now - 900000 }],
      favs: [], hist: [],
    };
    await p.goto(origin + '/', { waitUntil: 'domcontentloaded' });
    await p.evaluate((d) => {
      localStorage.clear();
      localStorage.setItem('vp-tour.v1', '1');
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
      localStorage.setItem('vp-library.v1', JSON.stringify(d));
    }, lib);
    await p.goto(origin + '/?cb=w27round' + Date.now(), { waitUntil: 'domcontentloaded', timeout: 60000 });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
    await p.waitForTimeout(1500);

    // The browser really is on the 27th locally and the 26th in UTC.
    const clock = await p.evaluate(() => {
      const d = new Date();
      const local = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
      return { local, utc: d.toISOString().slice(0, 10), text: d.toString() };
    });
    want(clock.local === LOCAL_DAY, 'the guard needs the page clock on ' + LOCAL_DAY + ', it read: ' + JSON.stringify(clock));
    want(clock.utc === UTC_DAY, 'the guard needs UTC on ' + UTC_DAY + ', it read: ' + JSON.stringify(clock));

    // There has to be a point to export.
    const points = await p.evaluate(() => (JSON.parse(localStorage.getItem('vp-restorepoints.v1') || '[]') || []).length);
    want(points > 0, 'the app should have made an automatic restore point, the store held: ' + points);

    await p.evaluate(() => document.getElementById('rpExportAll484').click());
    await p.waitForTimeout(1600);

    const toast = await p.evaluate(() => { const t = document.querySelector('#toast,.toast,#vpToast'); return t && t.getClientRects().length ? (t.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 90) : null; });
    want(dls.length === 1, 'the chip should write one file, it wrote: ' + dls.length);
    if (dls.length) {
      const name = dls[0].name;
      want(/^restore-points-\d{4}-\d{2}-\d{2}\.json$/.test(name), 'the file name should be restore-points-<date>.json, it was: ' + name);
      want(name.includes(LOCAL_DAY), 'the file should be named for today (' + LOCAL_DAY + '), it was: ' + name);
      want(!name.includes(UTC_DAY), 'the file must not be named with the UTC date (' + UTC_DAY + '), it was: ' + name);
      const body = JSON.parse(fs.readFileSync(dls[0].path, 'utf8'));
      want(body && Array.isArray(body.vpRestorePoints484) && body.vpRestorePoints484.length === points,
        'the file should carry every point (' + points + '), it carried: ' + JSON.stringify(body && Object.keys(body)));
      want(!!toast && /restore points saved as a file/i.test(toast), 'the toast should say the points were saved, it said: ' + JSON.stringify(toast));
    }
  } catch (e) {
    fail.push('threw: ' + (e && e.message ? e.message : String(e)));
  } finally {
    await br.close();
    srv.close();
  }
  if (fail.length) { console.error('FAIL\n- ' + fail.join('\n- ')); process.exit(1); }
  console.log('PASS: the restore points file is named for today, not the UTC day.');
})();

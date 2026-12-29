/* Round 14767 (lane w27): a Google Takeout history import must not save an ad or a removed video.
 *
 * What the screen promises: the import panel lists the videos it found and how many are new, and pressing Add puts
 * those videos into Watch later. A Takeout file carries two entries that are not videos at all - "Watched an ad" and
 * "Watched a video that has been removed" - and on the base both came through as ordinary rows: the list took four
 * entries from a file with two real videos, and the summary counted four, so "an ad" and "a video that has been
 * removed" sat in Watch later looking like anything the person chose to save.
 *
 * Measured on the base (app-1.7a33bd252f.js, tip 93394d33): 4 entries -> "4 videos found - 4 new in this range",
 * Watch later 4 rows. With this round: "2 videos found - 2 new in this range . 1 ad skipped, 1 removed video skipped",
 * Watch later 2 rows.
 */
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require(process.env.VP_PLAYWRIGHT || 'playwright');

const ROOT = process.env.VP_ROOT || path.resolve(__dirname, '..');
const FIXTURE = path.join(__dirname, 'fixtures', 'w27-takeout-ads-and-removed.json');

const TAIL = [
  { header: 'YouTube', title: 'Watched Alpha imported', titleUrl: 'https://www.youtube.com/watch?v=a0000000011',
    subtitles: [{ name: 'Chan A', url: 'https://www.youtube.com/channel/UCa' }], time: '2026-12-26T10:15:00.000Z', products: ['YouTube'] },
  { header: 'YouTube', title: 'Watched Beta imported', titleUrl: 'https://www.youtube.com/watch?v=a0000000012',
    subtitles: [{ name: 'Chan B', url: 'https://www.youtube.com/channel/UCb' }], time: '2026-12-26T21:05:00.000Z', products: ['YouTube'] },
  { header: 'YouTube', title: 'Watched an ad', titleUrl: 'https://www.youtube.com/watch?v=a0000000013',
    time: '2026-12-26T22:00:00.000Z', products: ['YouTube'] },
  { header: 'YouTube', title: 'Watched a video that has been removed', titleUrl: 'https://www.youtube.com/watch?v=a0000000014',
    time: '2026-12-26T22:01:00.000Z', products: ['YouTube'] },
];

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
  fs.mkdirSync(path.dirname(FIXTURE), { recursive: true });
  fs.writeFileSync(FIXTURE, JSON.stringify(TAIL, null, 1));

  const srv = serve(ROOT);
  const origin = await new Promise((res, rej) => { srv.once('error', rej); srv.listen(0, '127.0.0.1', () => res('http://127.0.0.1:' + srv.address().port)); });
  const br = await chromium.launch({ executablePath: process.env.VP_CHROME || '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage'] });
  const ctx = await br.newContext({ viewport: { width: 1280, height: 1000 }, serviceWorkers: 'block' });
  await ctx.route('**/*', (r) => (r.request().url().startsWith(origin) ? r.continue() : r.abort()));
  const p = await ctx.newPage();
  p.setDefaultTimeout(20000);
  try {
    await p.goto(origin + '/', { waitUntil: 'domcontentloaded' });
    await p.evaluate(() => {
      localStorage.clear();
      localStorage.setItem('vp-tour.v1', '1');
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    });
    await p.goto(origin + '/?cb=w27round' + Date.now(), { waitUntil: 'domcontentloaded', timeout: 60000 });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
    await p.waitForTimeout(1500);

    await p.evaluate(() => document.getElementById('hxBtn').click());
    await p.waitForTimeout(500);
    await p.setInputFiles('#hxFile', FIXTURE);
    await p.waitForTimeout(1800);

    const sum = await p.evaluate(() => (document.getElementById('hxSum') || {}).textContent || '');
    const preview = await p.evaluate(() => (document.getElementById('hxPrev') || {}).textContent || '');
    const addLabel = await p.evaluate(() => (document.getElementById('hxAdd') || {}).textContent || '');

    // The summary counts the two real videos, not the four entries.
    want(/2 videos found/.test(sum), 'the summary should say "2 videos found", it said: ' + JSON.stringify(sum));
    // ...and it says what it left out.
    want(/1 ad skipped/.test(sum), 'the summary should say "1 ad skipped", it said: ' + JSON.stringify(sum));
    want(/1 removed video skipped/.test(sum), 'the summary should say "1 removed video skipped", it said: ' + JSON.stringify(sum));
    // The preview lists only the two real videos.
    want(!/an ad/i.test(preview), 'the preview should not list the ad, it listed: ' + JSON.stringify(preview));
    want(!/removed/i.test(preview), 'the preview should not list the removed video, it listed: ' + JSON.stringify(preview));
    want(/Alpha imported/.test(preview) && /Beta imported/.test(preview), 'the preview should list both real videos, it listed: ' + JSON.stringify(preview));
    // The button counts the two it will add.
    want(/\(2\)/.test(addLabel), 'the add button should count 2, it read: ' + JSON.stringify(addLabel));

    await p.evaluate(() => { const b = document.getElementById('hxAdd'); if (b && !b.hidden && !b.disabled) b.click(); });
    await p.waitForTimeout(1800);

    const rows = await p.evaluate(() => {
      const ul = document.getElementById('laterList');
      return ul ? Array.from(ul.querySelectorAll('li')).filter((li) => li.getClientRects().length).map((li) => (li.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 40)) : null;
    });
    want(Array.isArray(rows) && rows.length === 2, 'Watch later should hold 2 rows, it held: ' + JSON.stringify(rows));
    want(Array.isArray(rows) && rows.every((r) => /imported/.test(r)), 'Watch later should hold only the two real videos, it held: ' + JSON.stringify(rows));
    want(!Array.isArray(rows) || !rows.some((r) => /\ban ad\b/i.test(r)), 'Watch later must not hold the ad row: ' + JSON.stringify(rows));
    want(!Array.isArray(rows) || !rows.some((r) => /removed/i.test(r)), 'Watch later must not hold the removed-video row: ' + JSON.stringify(rows));

    if (process.env.VP_SHOT) {
      // Keep the import panel open so the shot carries the summary line this round is about.
      await p.evaluate(() => { const panel = document.getElementById('hxPanel'); if (panel && panel.hidden) document.getElementById('hxBtn').click(); });
      await p.waitForTimeout(500);
      await p.evaluate(() => { const panel = document.getElementById('hxPanel'); if (panel && panel.scrollIntoView) panel.scrollIntoView({ block: 'center' }); });
      await p.waitForTimeout(400);
      const shotSum = await p.evaluate(() => (document.getElementById('hxSum') || {}).textContent || '');
      console.log('summary on screen: ' + JSON.stringify(shotSum));
      await p.screenshot({ path: process.env.VP_SHOT, fullPage: false });
    }
  } catch (e) {
    fail.push('threw: ' + (e && e.message ? e.message : String(e)));
  } finally {
    await br.close();
    srv.close();
  }
  if (fail.length) { console.error('FAIL\n- ' + fail.join('\n- ')); process.exit(1); }
  console.log('PASS: an ad and a removed video are left out, and the summary says how many of each it skipped.');
})();

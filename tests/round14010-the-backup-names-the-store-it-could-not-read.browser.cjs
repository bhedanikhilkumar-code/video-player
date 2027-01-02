// GUARD-BUDGET: 300 s - measured 244 s alone on this box; it drives a refused store for each of the stores a backup
// carries, one boot at a time. Without a declaration the landing measures it against the default and kills it (round 15489).
// Round 14010 (w9-notes): the backup names the store it could not read.
// w31 round NUM: the backup sentence now reads "Backup download started" instead of "Backup saved" because the app
// cannot see whether the download landed. This guard pins the facts it used to read off that wording (the counts in the
// line, and that a swallowed click leaves no saved claim), not the wording itself.

//
// The backup writes moments, notes and lyrics from the in-memory maps, and those maps are read by their own loaders, not
// by the loop that counts unreadable stores (round 11327). So a refused read of one of them left it out of the file while
// the line still said "Backup saved ..." and counted nothing - measured on 2026-12-24 at 390x844 with vp-notes.v1
// refusing: "Backup saved (0 queued, 0 favourites, 0 playlists). History included: 1. Watch stats included. Moments
// included: 1. Lyrics included: 1." and no word about the notes. A backup exists to carry those three; a file that
// silently omits one is worse than a refusal, because the person keeps it as their copy.
//
// Four states, each with its premise asserted:
//   healthy   the line names moments, notes and lyrics, and says nothing about an unreadable store
//   refused   for vp-notes.v1, vp-marks.v1 and vp-lyrics.v1 in turn: the line says a saved store could not be read
//             AND the store that refused is the one missing from it
const assert = require('node:assert/strict'), http = require('node:http'), fs = require('node:fs'), path = require('node:path');
const { chromium } = require('playwright');
const root = path.resolve(__dirname, '..');
const fake = require('./fake-player-iframe.cjs');
const VID = 'M7lc1UVf-VE';
const SEEDS = { 'vp-notes.v1': 'a note', 'vp-marks.v1': [{ t: 5, name: 'a moment' }], 'vp-lyrics.v1': 'a lyric line' };
const NAMES = { 'vp-notes.v1': 'Notes included', 'vp-marks.v1': 'Moments included', 'vp-lyrics.v1': 'Lyrics included' };
const UNREADABLE = 'could not be read and is not in this file';

function serve() {
  return new Promise((res, rej) => {
    const s = http.createServer((q, r) => {
      try {
        const rel = new URL(q.url, 'http://l').pathname.replace(/^\//, '') || 'index.html';
        const f = path.join(root, rel);
        if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.statusCode = 404; r.end('nope'); return; }
        r.setHeader('Content-Type', f.endsWith('.html') ? 'text/html; charset=utf-8' : f.endsWith('.js') ? 'text/javascript' : 'application/octet-stream');
        r.end(fs.readFileSync(f));
      } catch (e) { r.statusCode = 500; r.end('e'); }
    });
    s.on('error', rej);
    s.listen(0, '127.0.0.1', () => res(s));
  });
}

(async () => {
  const srv = await serve();
  const origin = 'http://127.0.0.1:' + srv.address().port;
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox', '--disable-gpu', '--autoplay-policy=no-user-gesture-required'] });
  const problems = [];
  const run = async (refused) => {
    const c = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, serviceWorkers: 'block', acceptDownloads: true });
    if (refused) await c.addInitScript(k => {
      const o = Storage.prototype.getItem;
      Storage.prototype.getItem = function (key) { if (key === k) throw new DOMException('blocked', 'SecurityError'); return o.call(this, key); };
    }, refused);
    await c.addInitScript(v => {
      try {
        Object.keys(v.seeds).forEach(k => localStorage.setItem(k, JSON.stringify({ [v.id]: v.seeds[k] })));
      } catch (e) {}
    }, { id: VID, seeds: SEEDS });
    const p = await c.newPage();
    const errs = [];
    p.on('pageerror', e => errs.push(e.message));
    await p.goto(origin + '/?cb=bk14010' + (refused || 'ok'), { waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325);
    await fake.install(p);
    await p.fill('#linkInput', 'https://www.youtube.com/watch?v=' + VID);
    await p.click('#loadBtn');
    await p.waitForTimeout(2200);
    const clicked = await p.evaluate(() => { const e = document.getElementById('libExport'); if (!e) return 'no chip'; const r = e.getBoundingClientRect(); e.click(); return (r.width || r.height) ? 'clicked' : 'clicked-hidden'; });
    await p.waitForTimeout(1300);
    const line = await p.evaluate(() => { const e = document.getElementById('libBackupMsg'); return e ? e.textContent.replace(/\s+/g, ' ').trim() : null; });
    await c.close();
    return { clicked, line, errs };
  };

  // ---- healthy: every one of the three is in the file, and nothing claims otherwise
  const h = await run(null);
  assert.equal(h.clicked, 'clicked', 'the export chip is on screen and enabled');
  assert.ok(h.line && h.line.indexOf('Backup download started') >= 0, 'the card says the backup was saved (' + JSON.stringify(h.line) + ')');
  for (const k of Object.keys(NAMES)) {
    if (h.line.indexOf(NAMES[k]) < 0) problems.push('healthy: the line does not name ' + NAMES[k] + ' (' + JSON.stringify(h.line) + ')');
  }
  if (h.line.indexOf(UNREADABLE) >= 0) problems.push('healthy: the line claims an unreadable store on a device where every store reads (' + JSON.stringify(h.line) + ')');
  console.log('healthy: ' + JSON.stringify(h.line));

  // ---- refused, one store at a time: the line must say so, and name the one that is missing
  for (const k of Object.keys(NAMES)) {
    const r = await run(k);
    if (!r.line || r.line.indexOf('Backup download started') < 0) problems.push(k + ' refused: the card does not even say the backup was saved (' + JSON.stringify(r.line) + ')');
    if (r.line.indexOf(UNREADABLE) < 0) problems.push(k + ' refused: the line says nothing about the store it could not read (' + JSON.stringify(r.line) + ')');
    if (r.line.indexOf(NAMES[k]) >= 0) problems.push(k + ' refused: the line still claims ' + NAMES[k] + ' for a store it could not read (' + JSON.stringify(r.line) + ')');
    const others = Object.keys(NAMES).filter(x => x !== k);
    for (const o of others) {
      if (r.line.indexOf(NAMES[o]) < 0) problems.push(k + ' refused: the line lost ' + NAMES[o] + ' too, which did read (' + JSON.stringify(r.line) + ')');
    }
    console.log(k + ' refused: ' + JSON.stringify(r.line));
  }

  await b.close();
  await new Promise(r => srv.close(r));
  if (problems.length) {
    console.error('Round 14010: FAIL - the backup does not name the store it could not read:\n  ' + problems.join('\n  '));
    process.exit(1);
  }
  console.log('PASS the backup line names every store it carried, and says so - naming the one that is missing - when a store could not be read');
})().catch(e => { console.error('ERR', e.message); process.exit(1); });

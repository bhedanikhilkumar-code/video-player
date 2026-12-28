// Round 14039 (w9-notes): the restore does not count lyrics the browser refused to store.
//
// Round 14028 taught the import to name a notes or moments write the browser refused. The lyrics merge had the same rollback
// and could not fire: its verdict is lyricsSave(), which calls vpMergeSave467, and that helper catches the refused write and
// returns the value the store already held (round 9324), so the call returns true and the count kept rows the device never
// took. Measured on 84872a75 at 390x844, importing a backup that carried one lyric line with vp-lyrics.v1 refusing:
//   "Imported 0 queued, 0 favourites and 0 playlists. One more kind of saved data restored."
// over an empty store - a restore that says a kind of saved data came back when nothing did.
//
// Two phases, each with its premise asserted:
//   healthy          the line counts the kind it restored and says nothing about a refused store, and the line is in the store
//   lyrics refused   the line says the browser refused the save, and it no longer counts that kind - the store really is empty
const http = require('node:http'), fs = require('node:fs'), os = require('node:os'), path = require('node:path');
const { chromium } = require('playwright');
const root = path.resolve(__dirname, '..');
const fake = require('./fake-player-iframe.cjs');
const VID = 'M7lc1UVf-VE';
const LYRIC = 'a lyric line that must come back';
const SENT = 'Could not store the saved rows from that file - the browser refused the save.';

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

async function boot(b, origin, refuse, seed) {
  const c = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, serviceWorkers: 'block', acceptDownloads: true });
  if (refuse) await c.addInitScript(k => {
    const orig = Storage.prototype.setItem;
    Storage.prototype.setItem = function (key, v) {
      if (key === k) throw new DOMException('blocked by this browser', 'SecurityError');
      return orig.call(this, key, v);
    };
  }, refuse);
  if (seed) await c.addInitScript(l => {
    try { localStorage.setItem('vp-lyrics.v1', JSON.stringify({ [l.id]: l.line })); } catch (e) {}
  }, { id: VID, line: LYRIC });
  const p = await c.newPage();
  const errs = [];
  p.on('pageerror', e => errs.push(e.message));
  await p.goto(origin + '/?cb=r14039' + Math.random().toString(36).slice(2, 7), { waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__vpMainOk325);
  await fake.install(p);
  await p.fill('#linkInput', 'https://www.youtube.com/watch?v=' + VID);
  await p.click('#loadBtn');
  await p.waitForTimeout(2200);
  return { c, p, errs };
}

const msg = p => p.evaluate(() => { const e = document.getElementById('libBackupMsg'); return e ? (e.textContent || '').trim().replace(/\s+/g, ' ') : ''; });
const store = p => p.evaluate(() => { try { return localStorage.getItem('vp-lyrics.v1'); } catch (e) { return 'THREW'; } });

// the import may schedule a reload ("Reloading to apply..."), so the first message that starts with "Imported " is judged
async function waitMessage(p) {
  const until = Date.now() + 20000;
  while (Date.now() < until) {
    let t = '';
    try { t = await msg(p); } catch (e) { t = ''; }
    if (t.indexOf('Imported ') === 0) return t;
    await p.waitForTimeout(120);
  }
  return await msg(p);
}

(async () => {
  const srv = await serve();
  const origin = 'http://127.0.0.1:' + srv.address().port;
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox', '--disable-gpu', '--autoplay-policy=no-user-gesture-required'] });
  const problems = [];
  try {
    // the backup both phases import: one seeded lyric line
    const A = await boot(b, origin, null, true);
    const file = path.join(os.tmpdir(), 'round14039-backup-' + process.pid + '.json');
    const dl = await Promise.all([A.p.waitForEvent('download'), A.p.click('#libExport')]).then(x => x[0]);
    await dl.saveAs(file);
    const exportLine = await msg(A.p);
    if (exportLine.indexOf('Lyrics included: 1') < 0) problems.push('premise: the backup this file imports does not carry the lyric line (' + JSON.stringify(exportLine.slice(0, 200)) + ')');
    console.log('backup: ' + JSON.stringify(exportLine));
    await A.c.close();

    const phase = async (refuse) => {
      const B = await boot(b, origin, refuse, false);
      await B.p.setInputFiles('#libImportFile', file);
      const line = await waitMessage(B.p);
      const st = await store(B.p);
      await B.c.close();
      return { line, st, errs: B.errs };
    };

    // healthy: the kind is counted, no refusal is claimed, and the line really is in the store
    const ok = await phase(null);
    console.log('healthy: ' + JSON.stringify(ok.line));
    if (ok.line.indexOf('One more kind of saved data restored') < 0) problems.push('healthy: the line does not count the lyric line it restored (' + JSON.stringify(ok.line) + ')');
    if (ok.line.indexOf(SENT) >= 0) problems.push('healthy: the line claims a refused store while every write lands (' + JSON.stringify(ok.line) + ')');
    if (!ok.st || ok.st.indexOf(LYRIC) < 0) problems.push('healthy: the lyric line is not in vp-lyrics.v1 after the import (' + JSON.stringify(ok.st) + ')');
    if (ok.errs.length) problems.push('healthy: page errors ' + JSON.stringify(ok.errs.slice(0, 2)));

    // lyrics refused: the store is empty (the premise), the line says so, and the kind is not counted
    const no = await phase('vp-lyrics.v1');
    console.log('lyrics refused: ' + JSON.stringify(no.line));
    if (no.st && no.st !== 'null' && no.st !== '{}') problems.push('lyrics refused: premise failed - vp-lyrics.v1 still holds ' + JSON.stringify(String(no.st).slice(0, 80)) + ', so the browser did not refuse the write and this phase proves nothing');
    if (no.line.indexOf(SENT) < 0) problems.push('lyrics refused: the line says nothing about the store the browser refused to write (' + JSON.stringify(no.line) + ')');
    if (no.line.indexOf('One more kind of saved data restored') >= 0) problems.push('lyrics refused: the line counts a kind of saved data that never reached the store (' + JSON.stringify(no.line) + ')');
    if (no.errs.length) problems.push('lyrics refused: page errors ' + JSON.stringify(no.errs.slice(0, 2)));
  } finally {
    await b.close();
    await new Promise(r => srv.close(r));
  }
  if (problems.length) {
    console.error('Round 14039: FAIL - the restore counts lyrics the browser refused to store:\n  ' + problems.join('\n  '));
    process.exit(1);
  }
  console.log('PASS a restore that could not write the lyric line says the browser refused the save, and does not count that kind as restored');
})().catch(e => { console.error('ERR', e.message); process.exit(1); });

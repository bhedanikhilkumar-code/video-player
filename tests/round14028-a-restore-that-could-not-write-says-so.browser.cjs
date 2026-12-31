// Round 14028 (w9-notes): a restore that could not write the notes, moments or lyrics says so.
//
// The three merges roll a refused save back so the result line cannot count rows that never landed (rounds 10013/10413),
// but they rolled it back in silence. Measured on 031ff059 at 390x844, importing a backup that carried a note, a moment
// and a lyric line, with one store's localStorage.setItem throwing SecurityError:
//   vp-notes.v1 refused   -> "Imported 0 queued, 0 favourites and 0 playlists. Moments restored: 1."  and the note was gone
//   vp-marks.v1 refused   -> "Imported 0 queued, 0 favourites and 0 playlists. Notes restored: 1."    and the moment was gone
// A person restoring on a new phone reads that line as "this backup had no notes" - the same lie round 14010 closed on
// the export side, one step later. The app already owns a sentence for a refused store write (round 11290), and it is the
// one this file asks for.
//
// Four phases, each with its premise asserted:
//   healthy           the line names the notes and the moments it restored, and says nothing about a refused store
//   notes refused     the line says a store could not be written, does not claim the notes, and still names the moments
//   moments refused   the same with the two stores swapped
// The lyrics merge takes the same rollback, but this file could not drive its refusal to a named line, so the round does
// not claim it and this guard does not phase it.
// Every phase reads the store back, so "refused" means the write really did not land - a phase whose refusal did not
// happen would otherwise pass by accident.
const assert = require('node:assert/strict'), http = require('node:http'), fs = require('node:fs'), os = require('node:os'), path = require('node:path');
const { chromium } = require('playwright');
const root = path.resolve(__dirname, '..');
const fake = require('./fake-player-iframe.cjs');
const VID = 'M7lc1UVf-VE';
const NOTE = 'a note that must come back';
const MOMENT = 'a moment that must come back';
const LYRIC = 'a lyric line that must come back';
const SENT = 'Could not store the saved rows from that file - the browser refused the save.';
const KEYS = { notes: 'vp-notes.v1', marks: 'vp-marks.v1', lyrics: 'vp-lyrics.v1' };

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
  if (seed) await c.addInitScript(s => {
    try {
      localStorage.setItem('vp-marks.v1', JSON.stringify({ [s.id]: [{ t: 5, name: s.moment }] }));
      localStorage.setItem('vp-lyrics.v1', JSON.stringify({ [s.id]: s.lyric }));
    } catch (e) {}
  }, { id: VID, moment: MOMENT, lyric: LYRIC });
  const p = await c.newPage();
  const errs = [];
  p.on('pageerror', e => errs.push(e.message));
  await p.goto(origin + '/?cb=r14028' + Math.random().toString(36).slice(2, 7), { waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__vpMainOk325);
  await fake.install(p);
  await p.fill('#linkInput', 'https://www.youtube.com/watch?v=' + VID);
  await p.click('#loadBtn');
  await p.waitForTimeout(2200);
  return { c, p, errs };
}

const openCard = p => p.evaluate(() => {
  const nb = document.getElementById('noteBox'); const sec = nb && nb.closest('.sec');
  if (sec && /collapsed/.test(sec.className)) { const t = sec.querySelector('.sec-toggle'); if (t) t.click(); }
});

const msg = p => p.evaluate(() => { const e = document.getElementById('libBackupMsg'); return e ? (e.textContent || '').trim().replace(/\s+/g, ' ') : ''; });

const stores = p => p.evaluate(keys => {
  const g = k => { try { return localStorage.getItem(k); } catch (e) { return 'THREW'; } };
  return { notes: g(keys.notes), marks: g(keys.marks), lyrics: g(keys.lyrics) };
}, KEYS);

// the import may schedule a reload ("Reloading to apply..."), so the first message that starts with "Imported " is the
// one this file judges; waiting for it to stop changing would read the page after the reload instead.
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
    // the backup every phase imports: a note typed through the card, a moment and a lyric line seeded in the stores
    const A = await boot(b, origin, null, true);
    await openCard(A.p);
    await A.p.fill('#noteBox', NOTE);
    await A.p.waitForTimeout(1600);
    const file = path.join(os.tmpdir(), 'round14028-backup-' + process.pid + '.json');
    const dl = await Promise.all([A.p.waitForEvent('download'), A.p.click('#libExport')]).then(x => x[0]);
    await dl.saveAs(file);
    const exportLine = await msg(A.p);
    for (const [what, phrase] of [['moments', 'Moments included: 1'], ['notes', 'Notes included: 1'], ['lyrics', 'Lyrics included: 1']]) {
      if (exportLine.indexOf(phrase) < 0) problems.push('premise: the backup this file imports does not carry the ' + what + ' (' + JSON.stringify(exportLine.slice(0, 200)) + ')');
    }
    console.log('backup: ' + JSON.stringify(exportLine));
    await A.c.close();

    const phase = async (label, refuse) => {
      const B = await boot(b, origin, refuse, false);
      await B.p.setInputFiles('#libImportFile', file);
      const line = await waitMessage(B.p);
      const st = await stores(B.p);
      await B.c.close();
      return { line, st, errs: B.errs };
    };

    // healthy: the line names what landed and says nothing about a refused store
    const ok = await phase('healthy', null);
    for (const [what, phrase] of [['notes', 'Notes restored'], ['moments', 'Moments restored']]) {
      if (ok.line.indexOf(phrase) < 0) problems.push('healthy: the line does not name the ' + what + ' it restored (' + JSON.stringify(ok.line) + ')');
    }
    if (ok.line.indexOf(SENT) >= 0) problems.push('healthy: the line claims a store could not be written while every store writes fine (' + JSON.stringify(ok.line) + ')');
    if (!ok.st.notes || ok.st.notes.indexOf(NOTE) < 0) problems.push('healthy: the note is not in vp-notes.v1 after the import (' + JSON.stringify(ok.st.notes) + ')');
    if (!ok.st.marks || ok.st.marks.indexOf(MOMENT) < 0) problems.push('healthy: the moment is not in vp-marks.v1 after the import (' + JSON.stringify(ok.st.marks) + ')');
    console.log('healthy: ' + JSON.stringify(ok.line));

    // refused: the store that refused is named as refused, never as restored, and the other store is still named
    const refused = [
      { key: KEYS.notes, label: 'notes', missing: 'Notes restored', kept: 'Moments restored', store: 'notes' },
      { key: KEYS.marks, label: 'moments', missing: 'Moments restored', kept: 'Notes restored', store: 'marks' },
    ];
    for (const r of refused) {
      const got = await phase(r.label + ' refused', r.key);
      console.log(r.label + ' refused: ' + JSON.stringify(got.line));
      if (!got.st[r.store] || got.st[r.store] === '{}' || got.st[r.store] === 'null') { /* the refusal landed, as it must */ }
      else problems.push(r.label + ' refused: premise failed - ' + r.store + ' still holds ' + JSON.stringify(String(got.st[r.store]).slice(0, 80)) + ', so the browser did not refuse the write and this phase proves nothing');
      if (got.line.indexOf(SENT) < 0) problems.push(r.label + ' refused: the line says nothing about a store it could not write (' + JSON.stringify(got.line) + ')');
      if (r.missing && got.line.indexOf(r.missing) >= 0) problems.push(r.label + ' refused: the line claims the ' + r.label + ' were restored while the store refused the write (' + JSON.stringify(got.line) + ')');
      if (got.line.indexOf(r.kept) < 0) problems.push(r.label + ' refused: the line stops naming the store that did land (' + JSON.stringify(got.line) + ')');
      if (got.errs.length) problems.push(r.label + ' refused: page errors ' + JSON.stringify(got.errs.slice(0, 2)));
    }
  } finally {
    await b.close();
    await new Promise(r => srv.close(r));
  }
  if (problems.length) {
    console.error('Round 14028: FAIL - a restore that could not write a store does not say so:\n  ' + problems.join('\n  '));
    process.exit(1);
  }
  console.log('PASS a restore that could not write the notes or the moments says the browser refused the save, and never counts that store as restored');
})().catch(e => { console.error('ERR', e.message); process.exit(1); });

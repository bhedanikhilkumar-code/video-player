// GUARD-BUDGET: 180 s - measured 138 s alone; the landing runs it beside other guards on one CPU (round 15431)
// Round 14065 (w9-notes): the refused-store sentence is said once, however many stores refused.
//
// Two counters answer the same file: rawRefused11288 (round 11290, the raw-key stores) and impStoreRefused14028 (the notes
// and moments). Each had its own copy of the same 200-character sentence, so a restore where both refused printed it twice.
// Measured on 44ade791 at 390x844, importing a backup that carried a note and a raw-key store with vp-favsort.v1 and
// vp-notes.v1 both refusing:
//   "Imported 0 queued, 0 favourites and 0 playlists. Could not store the saved rows from that file - the browser refused
//    the save. Free some space or allow storage for this site, then import again. Could not store the saved rows from that
//    file - the browser refused the save. Free some space or allow storage for this site, then import again. Settings
//    restored. Reloading to apply..."
//
// Four phases, each with its premise asserted, and each counting the sentence rather than merely finding it:
//   healthy            no sentence, and the note is named as restored
//   notes only         one sentence, and the note is not named as restored
//   raw only           one sentence, and the note is still named as restored
//   notes and raw      one sentence - not two - and the note is not named as restored
const http = require('node:http'), fs = require('node:fs'), os = require('node:os'), path = require('node:path');
const { chromium } = require('playwright');
const root = path.resolve(__dirname, '..');
const fake = require('./fake-player-iframe.cjs');
const VID = 'M7lc1UVf-VE';
const NOTE = 'a note that must come back';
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

async function boot(b, origin, refuseKeys, seed) {
  const c = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, serviceWorkers: 'block', acceptDownloads: true });
  if (refuseKeys) await c.addInitScript(keys => {
    const orig = Storage.prototype.setItem;
    Storage.prototype.setItem = function (key, v) {
      if (keys.indexOf(key) >= 0) throw new DOMException('blocked by this browser', 'SecurityError');
      return orig.call(this, key, v);
    };
  }, refuseKeys);
  if (seed) await c.addInitScript(() => { try { localStorage.setItem('vp-favsort.v1', 'az'); } catch (e) {} });
  const p = await c.newPage();
  const errs = [];
  p.on('pageerror', e => errs.push(e.message));
  await p.goto(origin + '/?cb=r14065' + Math.random().toString(36).slice(2, 7), { waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__vpMainOk325);
  await fake.install(p);
  await p.fill('#linkInput', 'https://www.youtube.com/watch?v=' + VID);
  await p.click('#loadBtn');
  await p.waitForTimeout(2200);
  return { c, p, errs };
}

const msg = p => p.evaluate(() => { const e = document.getElementById('libBackupMsg'); return e ? (e.textContent || '').trim().replace(/\s+/g, ' ') : ''; });
const stores = p => p.evaluate(() => {
  const g = k => { try { return localStorage.getItem(k); } catch (e) { return 'THREW'; } };
  return { notes: g('vp-notes.v1'), favsort: g('vp-favsort.v1') };
});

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

const countOf = (line, needle) => line.split(needle).length - 1;

(async () => {
  const srv = await serve();
  const origin = 'http://127.0.0.1:' + srv.address().port;
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox', '--disable-gpu', '--autoplay-policy=no-user-gesture-required'] });
  const problems = [];
  try {
    // the backup every phase imports: a typed note and a seeded raw-key store
    const A = await boot(b, origin, null, true);
    await A.p.evaluate(() => { const nb = document.getElementById('noteBox'); const sec = nb && nb.closest('.sec'); if (sec && /collapsed/.test(sec.className)) { const t = sec.querySelector('.sec-toggle'); if (t) t.click(); } });
    await A.p.fill('#noteBox', NOTE);
    await A.p.waitForTimeout(1600);
    const file = path.join(os.tmpdir(), 'round14065-backup-' + process.pid + '.json');
    const dl = await Promise.all([A.p.waitForEvent('download'), A.p.click('#libExport')]).then(x => x[0]);
    await dl.saveAs(file);
    const exportLine = await msg(A.p);
    if (exportLine.indexOf('Notes included: 1') < 0) problems.push('premise: the backup this file imports does not carry the note (' + JSON.stringify(exportLine.slice(0, 200)) + ')');
    const rawCarried = await A.p.evaluate(() => { try { return localStorage.getItem('vp-favsort.v1'); } catch (e) { return null; } });
    if (rawCarried !== 'az') problems.push('premise: vp-favsort.v1 is not seeded before the export (' + JSON.stringify(rawCarried) + ')');
    console.log('backup: ' + JSON.stringify(exportLine));
    await A.c.close();

    const phase = async (keys) => {
      const B = await boot(b, origin, keys, false);
      /* The library card starts collapsed, and the file input's change handler does not run while it is - a person opens
         the card before choosing the file, so the guard does too. */
      await B.p.evaluate(() => { try { if (window.vpExpandSection) window.vpExpandSection('library'); } catch (e) {} });
      await B.p.waitForTimeout(400);
      const inputState = await B.p.evaluate(() => { const i = document.getElementById('libImportFile'); return i ? { disabled: i.disabled, hidden: i.offsetParent === null } : null; });
      if (!inputState || inputState.disabled) problems.push('premise: the import file input is not usable ' + JSON.stringify(inputState));
      await B.p.setInputFiles('#libImportFile', file);
      /* Round 15431 (w9-notes): the import shows its preview card first ("This backup file would add: ...") and only runs
         when that card is confirmed - the guard never confirmed it, so all four phases read an empty line and asserted on
         nothing while the import flow never ran. Each phase confirms the card the way a person does. */
      let confirmed = false;
      for (let i = 0; i < 40 && !confirmed; i++) {
        confirmed = await B.p.evaluate(() => {
          const bg = document.getElementById('vpAskBg');
          /* The card is a popover, and a popover's offsetParent is null - the visibility test has to be the popover state,
             not the layout one, or a visible card reads as absent and the confirm is never clicked. */
          if (!bg) return false;
          const shown = (bg.matches && bg.matches(':popover-open')) || getComputedStyle(bg).display !== 'none';
          if (!shown) return false;
          const btns = [...bg.querySelectorAll('button')];
          const yes = btns.find((x) => /^Import$/i.test((x.textContent || '').trim()));
          if (yes) { yes.click(); return true; }
          return false;
        });
        if (!confirmed) await B.p.waitForTimeout(150);
      }
      if (!confirmed) problems.push('premise: the import preview card never offered a way to confirm');
      const line = await waitMessage(B.p);
      const st = await stores(B.p);
      await B.c.close();
      return { line, st, errs: B.errs };
    };

    const ok = await phase(null);
    console.log('healthy: ' + JSON.stringify(ok.line).slice(0, 260));
    if (countOf(ok.line, SENT) !== 0) problems.push('healthy: the line says a store was refused while every write lands (' + JSON.stringify(ok.line) + ')');
    if (ok.line.indexOf('Notes restored') < 0) problems.push('healthy: the line does not name the note it restored (' + JSON.stringify(ok.line) + ')');

    const notesOnly = await phase(['vp-notes.v1']);
    console.log('notes only: sentence x' + countOf(notesOnly.line, SENT) + ' | ' + JSON.stringify(notesOnly.line).slice(0, 240));
    if (notesOnly.st.notes && notesOnly.st.notes !== 'null') problems.push('notes only: premise failed - vp-notes.v1 still holds ' + JSON.stringify(String(notesOnly.st.notes).slice(0, 60)) + ', so the browser did not refuse and this phase proves nothing');
    if (countOf(notesOnly.line, SENT) !== 1) problems.push('notes only: the sentence appears ' + countOf(notesOnly.line, SENT) + ' times, not once (' + JSON.stringify(notesOnly.line) + ')');
    if (notesOnly.line.indexOf('Notes restored') >= 0) problems.push('notes only: the line claims the note was restored while the store refused (' + JSON.stringify(notesOnly.line) + ')');

    const rawOnly = await phase(['vp-favsort.v1']);
    console.log('raw only: sentence x' + countOf(rawOnly.line, SENT) + ' | ' + JSON.stringify(rawOnly.line).slice(0, 240));
    if (rawOnly.st.favsort && rawOnly.st.favsort !== 'null') problems.push('raw only: premise failed - vp-favsort.v1 still holds ' + JSON.stringify(String(rawOnly.st.favsort).slice(0, 40)) + ', so the browser did not refuse and this phase proves nothing');
    if (countOf(rawOnly.line, SENT) !== 1) problems.push('raw only: the sentence appears ' + countOf(rawOnly.line, SENT) + ' times, not once (' + JSON.stringify(rawOnly.line) + ')');
    if (rawOnly.line.indexOf('Notes restored') < 0) problems.push('raw only: the line stops naming the store that did land (' + JSON.stringify(rawOnly.line) + ')');

    const both = await phase(['vp-favsort.v1', 'vp-notes.v1']);
    console.log('notes and raw: sentence x' + countOf(both.line, SENT) + ' | ' + JSON.stringify(both.line).slice(0, 300));
    if ((both.st.notes && both.st.notes !== 'null') || (both.st.favsort && both.st.favsort !== 'null')) problems.push('notes and raw: premise failed - a store still holds data (' + JSON.stringify(both.st) + '), so both refusals did not happen and this phase proves nothing');
    if (countOf(both.line, SENT) !== 1) problems.push('notes and raw: the sentence appears ' + countOf(both.line, SENT) + ' times, and it is one sentence for one restore (' + JSON.stringify(both.line) + ')');
    if (both.line.indexOf('Notes restored') >= 0) problems.push('notes and raw: the line claims the note was restored while its store refused (' + JSON.stringify(both.line) + ')');

    for (const [label, got] of [['healthy', ok], ['notes only', notesOnly], ['raw only', rawOnly], ['notes and raw', both]]) {
      if (got.errs.length) problems.push(label + ': page errors ' + JSON.stringify(got.errs.slice(0, 2)));
    }
  } finally {
    await b.close();
    await new Promise(r => srv.close(r));
  }
  if (problems.length) {
    console.error('Round 14065: FAIL - the refused-store sentence is not said exactly once:\n  ' + problems.join('\n  '));
    process.exit(1);
  }
  console.log('PASS the refused-store sentence is said once whether one store refused or two, and the stores that did land are still named');
})().catch(e => { console.error('ERR', e.message); process.exit(1); });

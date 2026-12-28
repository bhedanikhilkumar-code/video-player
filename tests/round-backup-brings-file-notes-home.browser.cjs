// GUARD-BUDGET: 240 s - measured 32 s alone; the landing ran it at 110 s of 120 s on a loaded box (round 15333)
// Guard: a note and a lyric saved against a file opened from this device survive a backup round trip. Built on one device,
// exported, imported on an empty one, and read back from the same file there.
const http = require('node:http'), fs = require('node:fs'), path = require('node:path');
const { chromium } = require('playwright');
// Round 15333 (w9-notes): this guard hands the file input a path under /tmp that nothing wrote on a clean box, so it
// died at "ENOENT: no such file or directory, stat '/tmp/fixture-30s.mp4'" before a single assertion. The shared
// fixture module writes it once per process, so the guard can fail for the reason it names.
require('./local-fixture.cjs')();
const root = process.env.ROOT || process.cwd();
const OUT = '/tmp/guard-backup-keys.json';
const fail = (m) => { console.log('FAIL ' + m); process.exitCode = 1; };
(async () => {
  const srv = http.createServer((q, r) => { try { const f = path.join(root, new URL(q.url, 'http://l').pathname.replace(/^\//, '') || 'index.html'); r.setHeader('Content-Type', f.endsWith('.html') ? 'text/html' : 'application/octet-stream'); r.end(fs.readFileSync(f)); } catch (e) { r.writeHead(404); r.end(); } });
  const origin = await new Promise((res, rej) => { srv.once('error', rej); srv.listen(0, '127.0.0.1', () => res('http://127.0.0.1:' + srv.address().port)); });
  const br = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox', '--disable-gpu', '--autoplay-policy=no-user-gesture-required'] });
  const device = async () => {
    const ctx = await br.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block', permissions: ['clipboard-read', 'clipboard-write'] });
    await ctx.route('**/*', (r) => (r.request().url().startsWith(origin) ? r.continue() : r.abort()));
    await ctx.addInitScript(() => { if (location.hostname !== '127.0.0.1') return; localStorage.setItem('vp-tour.v1', '1'); localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en' })); localStorage.setItem('vp-library.v1', JSON.stringify({ hist: [], favs: [], queue: [], later: [] })); });
    const p = await ctx.newPage(); p.setDefaultTimeout(30000);
    await p.goto(origin + '/', { waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
    await p.waitForTimeout(1400);
    return { ctx, p };
  };
  const openFile = async (p) => {
    await p.setInputFiles('#lpFile', '/tmp/fixture-30s.mp4');
    await p.waitForFunction(() => { const v = document.getElementById('lpVideo'); return v && v.readyState >= 2 && v.duration > 1; }, null, { timeout: 60000 });
    await p.waitForTimeout(900);
  };
  try {
    const A = await device();
    await openFile(A.p);
    await A.p.evaluate(() => { const b = document.getElementById('lyricsBox'); b.value = 'LYRIC LINE ONE'; b.dispatchEvent(new Event('input', { bubbles: true })); });
    await A.p.waitForTimeout(1000);
    await A.p.evaluate(() => { const n = document.getElementById('noteBox'); n.value = 'NOTE TEXT ONE'; n.dispatchEvent(new Event('input', { bubbles: true })); });
    await A.p.waitForTimeout(900);
    const made = await A.p.evaluate(() => ({ lyrics: localStorage.getItem('vp-lyrics.v1'), notes: localStorage.getItem('vp-notes.v1') }));
    if (!made.lyrics || !made.notes) { fail('the first device did not keep the lyrics or the note: ' + JSON.stringify(made)); return; }
    await A.p.evaluate(() => document.getElementById('libCopyBackup').click());
    await A.p.waitForTimeout(900);
    const clip = await A.p.evaluate(async () => await navigator.clipboard.readText());
    fs.writeFileSync(OUT, clip);
    await A.ctx.close();
    const B = await device();
    await B.p.setInputFiles('#libImportFile', OUT);
    await B.p.waitForTimeout(2000);
    await B.p.evaluate(() => { const b = [...document.querySelectorAll('#vpAskBg button')].find((x) => /^Import$/i.test((x.textContent || '').trim())); if (b) b.click(); });
    await B.p.waitForTimeout(2500);
    await openFile(B.p);
    const back = await B.p.evaluate(() => ({ lyrics: (document.getElementById('lyricsBox') || {}).value || '',
      note: (document.getElementById('noteBox') || {}).value || '' }));
    console.log('second device reads lyrics ' + JSON.stringify(back.lyrics.slice(0, 40)) + ' and note ' + JSON.stringify(back.note.slice(0, 40)));
    if (!/LYRIC LINE ONE/.test(back.lyrics)) { fail('the lyric did not come back: ' + JSON.stringify(back.lyrics.slice(0, 60))); return; }
    if (!/NOTE TEXT ONE/.test(back.note)) { fail('the note did not come back: ' + JSON.stringify(back.note.slice(0, 60))); return; }
    console.log('PASS a file note and a file lyric survive export and import');
    await B.ctx.close();
  } finally { await br.close(); srv.close(); }
})().catch((e) => { fail('threw: ' + (e && e.message)); });

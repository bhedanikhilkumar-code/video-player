// GUARD-BUDGET: 240 s - measured 32 s alone; the landing ran it at 110 s of 120 s on a loaded box (round 15333)
// Guard: a note and a lyric saved against a file opened from this device survive a backup round trip. Built on one device,
// exported, imported on an empty one, and read back from the same file there.
const http = require('node:http'), fs = require('node:fs'), path = require('node:path');
const { chromium } = require('playwright');
// Round 17360 repair (w6): the shared fixture it used to open is an h264 mp4, which this box's Chrome does not decode -
// measured: the video never reached readyState 2 and the guard died at "page.waitForFunction: Timeout 60000ms exceeded"
// before a single assertion. It opens tests/fixtures/w30-two-seconds.webm (VP8 + opus, 20.008 s) through the app's own
// picker now; both devices open the same file, so the note and the lyric are keyed the same way on both.
const CLIP = path.resolve(__dirname, 'fixtures/w30-two-seconds.webm');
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
    await p.setInputFiles('#lpFile', CLIP);
    await p.waitForFunction(() => { const v = document.getElementById('lpVideo'); return !!v && isFinite(v.duration) && v.duration > 0; }, null, { timeout: 30000 });
    await p.waitForTimeout(900);
  };
  try {
    const A = await device();
    await openFile(A.p);
    // Round 17360 repair (w6): the note was written by setting .value and dispatching input, which the card does not
    // keep - measured on the base with the same file: the box held "NOTE TEXT ONE" and vp-notes.v1 stayed null while the
    // status line said nothing, so the guard failed on a drive that never saved anything. Typing into the box saves it
    // ("Note saved").
    await A.p.fill('#noteBox', 'NOTE TEXT ONE');
    await A.p.waitForTimeout(900);
    await A.p.evaluate(() => { const b = document.getElementById('lyricsBox'); b.value = 'LYRIC LINE ONE'; b.dispatchEvent(new Event('input', { bubbles: true })); });
    await A.p.waitForTimeout(1000);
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
    // Round 17360 repair (w6): an import that restores settings reloads the page 1.2 s later, and opening the file while
    // that reload was in flight left a page that never reached a duration - measured: "page.waitForFunction: Timeout
    // 30000ms exceeded" on the second device. The reload is waited out first.
    await B.p.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 30000 }).catch(() => {});
    await B.p.waitForTimeout(800);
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

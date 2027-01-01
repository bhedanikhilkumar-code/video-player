// Guard: the dialog in front of an import names the notes and the lyrics the backup would add, not only the lists.
const http = require('node:http'), fs = require('node:fs'), path = require('node:path');
const { chromium } = require('playwright');
const root = process.env.ROOT || process.cwd();
const OUT = '/tmp/guard-import-preview.json';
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
  try {
    const A = await device();
    await A.p.setInputFiles('#lpFile', '/tmp/fixture-30s.mp4');
    await A.p.waitForFunction(() => { const v = document.getElementById('lpVideo'); return v && v.readyState >= 2 && v.duration > 1; }, null, { timeout: 30000 });
    await A.p.waitForTimeout(900);
    await A.p.evaluate(() => { const b = document.getElementById('lyricsBox'); b.value = 'LYRIC LINE ONE'; b.dispatchEvent(new Event('input', { bubbles: true })); });
    await A.p.waitForTimeout(1000);
    await A.p.evaluate(() => { const n = document.getElementById('noteBox'); n.value = 'NOTE TEXT ONE'; n.dispatchEvent(new Event('input', { bubbles: true })); });
    await A.p.waitForTimeout(900);
    await A.p.evaluate(() => document.getElementById('libCopyBackup').click());
    await A.p.waitForTimeout(900);
    fs.writeFileSync(OUT, await A.p.evaluate(async () => await navigator.clipboard.readText()));
    await A.ctx.close();
    const B = await device();
    await B.p.setInputFiles('#libImportFile', OUT);
    await B.p.waitForTimeout(2200);
    const dialog = await B.p.evaluate(() => { const bg = document.getElementById('vpAskBg'); return bg ? (bg.innerText || '').replace(/\n+/g, ' ').trim() : ''; });
    console.log('dialog: ' + JSON.stringify(dialog.slice(0, 220)));
    if (!dialog) { fail('no confirm dialog appeared, so there is nothing to read'); return; }
    if (!/Notes\s*\+1/i.test(dialog)) { fail('the dialog does not name the note it would add: ' + JSON.stringify(dialog.slice(0, 160))); return; }
    if (!/Lyrics\s*\+1/i.test(dialog)) { fail('the dialog does not name the lyric it would add: ' + JSON.stringify(dialog.slice(0, 160))); return; }
    console.log('PASS the dialog names the note and the lyric it would add');
    await B.ctx.close();
  } finally { await br.close(); srv.close(); }
})().catch((e) => { fail('threw: ' + (e && e.message)); });

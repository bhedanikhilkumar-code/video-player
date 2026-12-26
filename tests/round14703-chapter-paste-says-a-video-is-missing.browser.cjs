// With a device file open, the chapter paste box and the text-file import must not tell the person to load a video -
// a video is already on screen, and what these paths need is a saved video. The card's add button already says that.
const assert = require('node:assert/strict');
const http = require('node:http'), fs = require('node:fs'), path = require('node:path');
const { chromium } = require('playwright');
require('./local-fixture.cjs')();
const root = path.resolve(__dirname, '..');
const SAVED = 'This needs a saved video, not a file opened from this device.';
const NOVIDEO = 'Load a video first, then add chapters.';
(async () => {
  const srv = http.createServer((q, r) => {
    try {
      const f = path.join(root, new URL(q.url, 'http://local').pathname.replace(/^\//, '') || 'index.html');
      r.setHeader('Content-Type', f.endsWith('.html') ? 'text/html' : 'application/octet-stream');
      r.end(fs.readFileSync(f));
    } catch (e) { r.writeHead(404); r.end(); }
  });
  const origin = await new Promise((res, rej) => { srv.once('error', rej); srv.listen(0, '127.0.0.1', () => res('http://127.0.0.1:' + srv.address().port)); });
  const br = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox', '--disable-gpu', '--autoplay-policy=no-user-gesture-required'] });
  const chapters = '/tmp/chapters-14703.txt';
  fs.writeFileSync(chapters, '0:10 A\n1:00 B\n');
  try {
    const ctx = await br.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
    await ctx.route('**/*', (r) => (r.request().url().startsWith(origin) ? r.continue() : r.abort()));
    await ctx.addInitScript(() => {
      if (location.hostname !== '127.0.0.1') return;
      localStorage.setItem('vp-tour.v1', '1');
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en' }));
      localStorage.setItem('vp-library.v1', JSON.stringify({ hist: [], favs: [], queue: [], later: [] }));
    });
    const p = await ctx.newPage();
    p.setDefaultTimeout(30000);
    await p.goto(origin + '/', { waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
    await p.waitForTimeout(1400);
    const msg = () => p.evaluate(() => (document.getElementById('markPasteMsg') || {}).textContent || '');
    const paste = async (text) => {
      await p.evaluate((t) => { const ta = document.getElementById('markPasteText'); ta.value = t; ta.dispatchEvent(new Event('input', { bubbles: true })); }, text);
      await p.evaluate(() => document.getElementById('markPasteAdd').click());
      await p.waitForTimeout(500);
      return msg();
    };
    const importFile = async () => {
      await p.setInputFiles('#markFileIn', chapters);
      await p.waitForTimeout(600);
      return msg();
    };
    // nothing open: the old sentence is the true one on both paths
    const emptyPaste = await paste('0:10 A');
    assert.equal(emptyPaste, NOVIDEO, 'with nothing open the paste path still asks for a video: ' + JSON.stringify(emptyPaste));
    const emptyImport = await importFile();
    assert.equal(emptyImport, NOVIDEO, 'with nothing open the import path still asks for a video: ' + JSON.stringify(emptyImport));
    // a device file open and seeked: the card knows a video is on screen
    await p.setInputFiles('#lpFile', '/tmp/fixture-30s.mp4');
    await p.waitForFunction(() => { const v = document.getElementById('lpVideo'); return v && v.readyState >= 2 && v.duration > 1; }, null, { timeout: 30000 });
    await p.evaluate(() => { document.getElementById('lpVideo').currentTime = 12; });
    await p.waitForTimeout(900);
    const openState = await p.evaluate(() => { const v = document.getElementById('lpVideo'); return { src: !!(v.currentSrc || v.src), dur: v.duration, t: v.currentTime }; });
    assert.ok(openState.src && openState.dur > 1, 'a device file is open: ' + JSON.stringify(openState));
    // the card's own add button is the control for this state
    await p.evaluate(() => document.getElementById('markAddBtn').click());
    await p.waitForTimeout(500);
    const addToast = await p.evaluate(() => { const t = document.getElementById('vpToast'); return t && !t.hidden ? t.textContent.trim() : ''; });
    assert.ok(addToast.indexOf(SAVED) === 0, 'the add button says what this state needs: ' + JSON.stringify(addToast));
    const filePaste = await paste('0:10 A');
    assert.equal(filePaste, SAVED, 'with a device file open the paste path must not ask for a video: ' + JSON.stringify(filePaste));
    const fileImport = await importFile();
    assert.equal(fileImport, SAVED, 'with a device file open the import path must not ask for a video: ' + JSON.stringify(fileImport));
    console.log('ok: paste and import ask for a saved video while a device file is open, and for a video when nothing is open');
  } finally { await br.close(); srv.close(); }
})().catch((e) => { console.error('FAIL ' + (e && e.message)); process.exit(1); });

/* Round 16008 (w30): a section that needs a video says so instead of doing nothing.

"Every section on this page" lists 21 entries. Seven of them point into #controls, which is
hidden until a video is loaded. Measured on the tip with no video: choosing one closes the list,
moves the page nowhere and says nothing at all.

This guard drives both states: with no video the entry must say why it cannot go there, and with
a file open the same entry must still land on its section. */
const http = require('node:http'), fs = require('node:fs'), path = require('node:path');
const { chromium } = require('playwright');
const root = path.resolve(__dirname, '..');

function fail(msg, extra) {
  console.log('GUARD FAILED: ' + msg + (extra ? ': ' + JSON.stringify(extra) : ''));
  process.exit(1);
}

(async () => {
  const srv = http.createServer((q, r) => {
    try {
      const f = path.join(root, new URL(q.url, 'http://local').pathname.replace(/^\//, '') || 'index.html');
      r.setHeader('Content-Type', f.endsWith('.html') ? 'text/html' : f.endsWith('.js') ? 'text/javascript' : 'application/octet-stream');
      r.end(fs.readFileSync(f));
    } catch (e) { r.writeHead(404); r.end(); }
  });
  const origin = await new Promise((res, rej) => { srv.once('error', rej); srv.listen(0, '127.0.0.1', () => res('http://127.0.0.1:' + srv.address().port)); });
  const br = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox', '--disable-gpu'] });
  try {
    const ctx = await br.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
    await ctx.route('**/*', async (route) => { const u = route.request().url(); if (u.startsWith(origin)) return route.continue(); return route.abort(); });
    await ctx.addInitScript(() => {
      if (location.hostname !== '127.0.0.1') return;
      localStorage.setItem('vp-tour.v1', '1');
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en' }));
    });
    const p = await ctx.newPage();
    p.setDefaultTimeout(30000);
    await p.goto(origin + '/', { waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
    await p.waitForTimeout(1300);

    const noteWords = () => p.evaluate(() => {
      const x = document.getElementById('vpToastClose');
      return x && x.offsetParent !== null ? (x.parentElement.textContent || '').trim() : null;
    });
    /* the app queues notes, so clear whatever is already up: the only note this guard reads is
       the one its own click caused. */
    const drain = async () => {
      for (let i = 0; i < 6; i++) {
        const up = await p.evaluate(() => { const x = document.getElementById('vpToastClose'); return !!x && x.offsetParent !== null; });
        if (!up) return;
        await p.evaluate(() => { const x = document.getElementById('vpToastClose'); if (x) x.click(); });
        await p.waitForTimeout(250);
      }
    };
    const choose = async (label) => {
      await drain();
      await p.evaluate(() => window.scrollTo(0, 0));
      await p.waitForTimeout(250);
      await p.evaluate(() => { const b = document.getElementById('secAllOpen'); if (b) b.click(); });
      await p.waitForTimeout(400);
      const found = await p.evaluate((t) => {
        const d = document.getElementById('secAllDlg');
        const b = d && Array.from(d.querySelectorAll('button')).find((x) => (x.textContent || '').trim() === t);
        if (!b) return false;
        b.click();
        return true;
      }, label);
      if (!found) fail('the section list has no entry called ' + label + ', so that path was not driven');
      await p.waitForTimeout(900);
    };

    // case 1: no video - the entry must say why, not do nothing
    const hiddenBefore = await p.evaluate(() => { const c = document.getElementById('controls'); return !!(c && c.hidden); });
    if (!hiddenBefore) fail('the controls panel is not hidden on a fresh boot, so this case cannot be driven here');
    await choose('Sound');
    const said = await noteWords();
    const moved = await p.evaluate(() => Math.round(window.scrollY));
    const soundBox = await p.evaluate(() => { const s = document.getElementById('ctl-sound'); const r = s ? s.getBoundingClientRect() : null; return r ? Math.round(r.height) : null; });
    console.log('no video: said ' + JSON.stringify(said) + ' scrollY ' + moved + ' sound height ' + soundBox);
    if (soundBox !== 0) fail('the Sound card is visible without a video, so this case cannot be driven here');
    if (!said || !/load a video first|saved video/i.test(said)) {
      fail('choosing a section that needs a video did nothing and said nothing', { said: said, scrollY: moved });
    }

    // case 2: with a file open the same entry still lands on its section
    await p.setInputFiles('#lpFile', path.join(root, 'tests/fixtures/w17-two-seconds.mp4'));
    await p.waitForFunction(() => { const v = document.getElementById('lpVideo'); return v && v.readyState > 0; }, null, { timeout: 30000 });
    await p.waitForTimeout(900);
    await choose('Sound');
    /* the jump scrolls smoothly over a long page, so wait for the landing rather than a fixed beat */
    for (let i = 0; i < 20; i++) {
      const t = await p.evaluate(() => { const s = document.getElementById('ctl-sound'); const r = s ? s.getBoundingClientRect() : null; return r ? Math.round(r.top) : null; });
      if (t !== null && t < 844 && t > -20) break;
      await p.waitForTimeout(200);
    }
    const landed = await p.evaluate(() => {
      const s = document.getElementById('ctl-sound');
      const r = s ? s.getBoundingClientRect() : null;
      return { top: r ? Math.round(r.top) : null, height: r ? Math.round(r.height) : null, scrollY: Math.round(window.scrollY) };
    });
    console.log('with a file: ' + JSON.stringify(landed));
    if (!landed.height || landed.top === null || landed.top >= 844 || landed.top < -20) {
      fail('with a file open the section entry no longer lands on its section', landed);
    }
    console.log('PASS a section that needs a video says so, and still lands when one is open');
  } finally { await br.close(); srv.close(); }
})().catch((e) => { console.error('FAIL ' + e.message); process.exit(1); });

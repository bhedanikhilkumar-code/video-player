// GUARD-BUDGET: 90 s - one boot, one queued download whose Save link is gone; measured ~25 s on this box 2026-12-25
// Round w30 (download announcements): one failure, said once.
//
// When a queued download finishes and its Save link is already gone, the row's own region says
// "Save link is no longer available. Download again from this row." (#dlQSr) and then the card's result line says the
// SAME sentence into #dlStatus, which is a role="status" of its own. Measured on the base: the sentence arrives twice,
// once per region, so a screen-reader user hears it twice in a row.
//
// The card keeps its sentence on screen - it is the batch's result - but it does not say it a second time when the row
// has just said the same words. This guard counts how many live regions carry that sentence and requires one.
const assert = require('node:assert/strict');
const http = require('node:http'), fs = require('node:fs'), path = require('node:path');
const { chromium } = require('playwright');
const root = path.resolve(__dirname, '..');
const API = 'https://vp-downloader.onrender.com';
const GONE = /Save link is no longer available/i;

(async () => {
  const srv = http.createServer((q, r) => {
    try {
      const f = path.join(root, new URL(q.url, 'http://local').pathname.replace(/^\//, '') || 'index.html');
      r.setHeader('Content-Type', f.endsWith('.html') ? 'text/html' : 'application/octet-stream');
      r.end(fs.readFileSync(f));
    } catch (e) { r.writeHead(404); r.end(); }
  });
  const origin = await new Promise((res, rej) => { srv.once('error', rej); srv.listen(0, '127.0.0.1', () => res('http://127.0.0.1:' + srv.address().port)); });
  const br = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox', '--disable-gpu'] });
  try {
    const ctx = await br.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
    let seq = 0; const polls = {};
    await ctx.route('**/*', async (route) => {
      const u = route.request().url();
      if (u.startsWith(origin)) return route.continue();
      if (!u.startsWith(API)) return route.abort();
      const p = u.slice(API.length).split('?')[0];
      if (p === '/health') return route.fulfill({ status: 200, body: 'ok' });
      if (p === '/sites') return route.fulfill({ status: 200, contentType: 'application/json', body: '[]' });
      if (p === '/tasks' && route.request().method() === 'POST') { seq++; return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ id: 't' + seq }) }); }
      if (p === '/files/t2') return route.fulfill({ status: 200, contentType: 'video/mp4', body: 'x' });   // this one arrived
      if (p.startsWith('/files/')) return route.fulfill({ status: 404, body: '' });                        // t1's Save link is gone
      const m = /^\/tasks\/(t\d+)$/.exec(p);
      if (m) {
        const id = m[1]; polls[id] = (polls[id] || 0) + 1; const n = polls[id];
        const body = n > 1 ? { status: 'done', progress: 100, file: '/files/' + id } : { status: 'running', progress: n * 30 };
        return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(body) });
      }
      return route.fulfill({ status: 404, body: '{}' });
    });
    await ctx.addInitScript(() => {
      if (location.hostname !== '127.0.0.1') return;
      localStorage.setItem('vp-tour.v1', '1');
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en' }));
    });
    const p = await ctx.newPage();
    p.setDefaultTimeout(30000);
    await p.goto(origin + '/', { waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
    await p.waitForTimeout(1000);
    await p.evaluate(() => {
      document.querySelectorAll('details:not([open])').forEach((d) => { d.open = true; });
      document.querySelectorAll('.sec-toggle[aria-expanded="false"]').forEach((b) => { try { b.click(); } catch (e) {} });
    });
    await p.waitForTimeout(1000);
    await p.evaluate(() => {
      window.__said = [];
      const live = (n) => {
        let e = n && (n.nodeType === 1 ? n : n.parentElement);
        while (e) {
          if (e.getAttribute) {
            const al = e.getAttribute('aria-live'); const ro = e.getAttribute('role');
            if (al === 'off') return null;
            if (al === 'polite' || al === 'assertive' || ro === 'status' || ro === 'alert' || ro === 'log') return e;
          }
          e = e.parentElement;
        }
        return null;
      };
      const note = (el, txt) => {
        if (!el) return;
        const l = live(el); if (!l) return;
        const t = ((txt || el.textContent || '') + '').trim().slice(0, 120);
        if (!t) return;
        window.__said.push({ id: l.id || 'live', txt: t });
      };
      new MutationObserver((recs) => {
        for (const r of recs) {
          if (r.type === 'characterData') note(r.target.parentElement, r.target.data);
          else for (const n of r.addedNodes) if (n.nodeType === 1 || n.nodeType === 3) note(n.nodeType === 3 ? n.parentElement : n, n.nodeType === 3 ? n.data : n.textContent);
        }
      }).observe(document.body, { childList: true, subtree: true, characterData: true });
    });
    await p.locator('#dlUrl').fill('https://soundcloud.com/one https://soundcloud.com/two');
    await p.locator('#dlQAllBtn').click();
    await p.waitForTimeout(1200);
    const start = p.locator('#dlQStart');
    if (await start.count() && !(await start.isHidden())) await start.click();
    await p.waitForTimeout(15000);
    const said = await p.evaluate(() => window.__said);
    const gone = said.filter((s) => GONE.test(s.txt));
    console.log('said: ' + JSON.stringify(said.map((s) => s.id + ': ' + s.txt)));
    console.log('regions that said the gone sentence: ' + JSON.stringify(gone.map((s) => s.id)));
    const regions = [...new Set(gone.map((s) => s.id))];
    assert.ok(gone.length >= 1, 'the gone sentence is said at all: ' + JSON.stringify(said));
    assert.deepEqual(regions, ['dlQSr'], 'the row says it, and the card does not say it again: ' + JSON.stringify(gone));
    const batch = said.filter((s) => /downloads? finished|The download finished/i.test(s.txt)).map((s) => s.txt);
    console.log('batch line: ' + JSON.stringify(batch));
    assert.ok(batch.length >= 1, 'the card says how the batch ended: ' + JSON.stringify(said));
    assert.ok(!batch.some((b) => /\b2\b/.test(b)), 'the card counts the one that arrived, not the one whose file is gone: ' + JSON.stringify(batch));
    console.log('PASS the download failure is said once, and the batch counts what arrived');
  } finally { await br.close(); srv.close(); }
})().catch((e) => { console.error('GUARD FAILED: ' + (e && e.message)); process.exit(1); });

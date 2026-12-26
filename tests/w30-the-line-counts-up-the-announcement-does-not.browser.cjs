// GUARD-BUDGET: 150 s - two boots (one clean five-poll download, one download that fails between polls); measured ~50 s on this box 2026-12-26
// Round w30 (download progress): the line counts up, the announcement does not.
//
// The single download wrote a new percentage into #dlStatus on every poll, and #dlStatus is a role="status" - so a
// five-poll download said "20%", "40%", "60%", "80%", and a real one that reports finer steps says a hundred of them.
// The queue's own region refuses percentages on purpose (round 13054's guard asserts exactly that), so the same app
// treats a percentage as noise in one place and streams it in another.
//
// The repair keeps the visible line counting up every poll and moves the number into a span the accessibility tree does
// not carry, so the sentence is said once when the work starts. This guard drives the stubbed download and requires:
// no percentage in any announcement, at most four announcements in all, and a visible line that still changes.
const assert = require('node:assert/strict');
const http = require('node:http'), fs = require('node:fs'), path = require('node:path');
const { chromium } = require('playwright');
const root = path.resolve(__dirname, '..');
const API = 'https://vp-downloader.onrender.com';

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
    let seq = 0; const polls = {}; let failId = null, failNextDl = false; const kinds = {};
    await ctx.route('**/*', async (route) => {
      const u = route.request().url();
      if (u.startsWith(origin)) return route.continue();
      if (!u.startsWith(API)) return route.abort();
      const p = u.slice(API.length).split('?')[0];
      if (p === '/health') return route.fulfill({ status: 200, body: 'ok' });
      if (p === '/sites') return route.fulfill({ status: 200, contentType: 'application/json', body: '[]' });
      if (p === '/tasks' && route.request().method() === 'POST') {
        seq++;
        const id = 't' + seq;
        // the formats lookup posts a bare url; a download posts the chosen kind/format
        kinds[id] = /"(kind|format|codec)"/.test(route.request().postData() || '') ? 'dl' : 'info';
        if (kinds[id] === 'dl' && failNextDl) failId = id;
        return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ id }) });
      }
      if (p.startsWith('/files/')) return route.fulfill({ status: 200, contentType: 'video/mp4', headers: { 'Content-Disposition': 'attachment; filename="clip.mp4"' }, body: 'x' });
      const m = /^\/tasks\/(t\d+)$/.exec(p);
      if (m) {
        const id = m[1]; polls[id] = (polls[id] || 0) + 1; const n = polls[id];
        if (failId && id === failId) {
          // the second case: two running polls, then the server gives up on the file
          if (n <= 2) return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ status: 'running', progress: n * 20 }) });
          return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ status: 'error', error: { code: 'extract_failed', message: 'boom' } }) });
        }
        if (kinds[id] === 'info') return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ status: 'done', progress: 100, result: { title: 'One', formats: [{ id: 'v1', kind: 'video', height: 720, ext: 'mp4', size: 1048576, tbr: 1200 }] } }) });
        const pr = Math.min(100, n * 20);
        return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(pr >= 100 ? { status: 'done', progress: 100, file: '/files/' + id, title: 'One' } : { status: 'running', progress: pr }) });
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
    const armObserver = (pg) => pg.evaluate(() => {
      window.__said = [];
      window.__seen = [];
      // a write inside an aria-hidden subtree is not announced - the browser keeps it out of the accessibility tree
      const hiddenForAT = (n) => { let e = n; while (e && e.getAttribute) { if (e.getAttribute('aria-hidden') === 'true') return true; e = e.parentElement; } return false; };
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
        if (!el || hiddenForAT(el)) return;
        const l = live(el); if (!l) return;
        const t = ((txt || el.textContent || '') + '').trim().slice(0, 100);
        if (!t) return;
        // one innerHTML write arrives as several records (the text node, the span); the same sentence twice in a row is
        // one announcement, not two
        const last = window.__said[window.__said.length - 1];
        if (last && last.txt === t) return;
        window.__said.push({ id: l.id || 'live', txt: t });
      };
      new MutationObserver((recs) => {
        for (const r of recs) {
          if (r.type === 'characterData') note(r.target.parentElement, r.target.data);
          else for (const n of r.addedNodes) if (n.nodeType === 1 || n.nodeType === 3) note(n.nodeType === 3 ? n.parentElement : n, n.nodeType === 3 ? n.data : n.textContent);
        }
      }).observe(document.body, { childList: true, subtree: true, characterData: true });
      // what a person sees in the line, sampled while the download runs
      setInterval(() => {
        const s = document.getElementById('dlStatus');
        if (!s) return;
        const t = (s.textContent || '').trim();
        if (t && window.__seen[window.__seen.length - 1] !== t) window.__seen.push(t);
      }, 120);
    });
    await armObserver(p);
    await p.locator('#dlUrl').fill('https://soundcloud.com/one');
    await p.locator('#dlInfoBtn').click();
    await p.waitForTimeout(2500);
    assert.equal(await p.evaluate(() => { const b = document.getElementById('dlBox'); return !!(b && !b.hidden); }), true, 'the formats box opened');
    const before = await p.evaluate(() => window.__said.length);
    await p.locator('#dlMp3Btn').click();
    await p.waitForTimeout(11000);
    const all = await p.evaluate(() => window.__said);
    const said = all.slice(before);   // only what the download itself said
    const seen = await p.evaluate(() => window.__seen);
    console.log('announcements: ' + JSON.stringify(said.map((s) => s.txt)));
    console.log('visible line saw: ' + JSON.stringify(seen.filter((s) => /%/.test(s))));
    const pctSaid = said.filter((s) => /\d+\s*%/.test(s.txt));
    assert.deepEqual(pctSaid, [], 'no percentage is announced: ' + JSON.stringify(pctSaid));
    assert.ok(said.length <= 4, 'at most four announcements in one download: ' + JSON.stringify(said.map((s) => s.txt)));
    const pcts = seen.filter((s) => /%/.test(s)).map((s) => parseInt(s.match(/(\d+)%/)[1], 10));
    assert.ok(pcts.length >= 2, 'the visible line still counts up: ' + JSON.stringify(seen));
    assert.ok(pcts.every((v, i) => i === 0 || v >= pcts[i - 1]), 'the visible count never goes backwards: ' + JSON.stringify(pcts));
    assert.ok(pcts[pcts.length - 1] >= 60, 'the visible line reached the last reported step: ' + JSON.stringify(pcts));
    // Second case (asked for with this round): the download fails between two polls. The start sentence is said once,
    // the failure is said once, and no percentage is said at all - the same rule, on the path where the work ends badly.
    const p2 = await ctx.newPage();
    p2.setDefaultTimeout(30000);
    await p2.goto(origin + '/', { waitUntil: 'domcontentloaded' });
    await p2.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
    await p2.waitForTimeout(1000);
    await p2.evaluate(() => {
      document.querySelectorAll('details:not([open])').forEach((d) => { d.open = true; });
      document.querySelectorAll('.sec-toggle[aria-expanded="false"]').forEach((b) => { try { b.click(); } catch (e) {} });
    });
    await p2.waitForTimeout(1000);
    await armObserver(p2);
    await p2.locator('#dlUrl').fill('https://soundcloud.com/one');
    await p2.locator('#dlInfoBtn').click();
    await p2.waitForTimeout(2500);
    assert.equal(await p2.evaluate(() => { const b = document.getElementById('dlBox'); return !!(b && !b.hidden); }), true, 'the formats box opened on the second page');
    failNextDl = true;   // the task this page's download is about to start
    const before2 = await p2.evaluate(() => window.__said.length);
    await p2.locator('#dlMp3Btn').click();
    await p2.waitForTimeout(11000);
    const said2 = (await p2.evaluate(() => window.__said)).slice(before2);
    console.log('a failing download said: ' + JSON.stringify(said2.map((s) => s.txt)));
    assert.deepEqual(said2.filter((s) => /\d+\s*%/.test(s.txt)), [], 'a failing download says no percentage: ' + JSON.stringify(said2.map((s) => s.txt)));
    assert.equal(said2.filter((s) => /Could not get a video/.test(s.txt)).length, 1, 'the failure is said once: ' + JSON.stringify(said2.map((s) => s.txt)));
    assert.ok(said2.length <= 2, 'start plus one failure sentence, nothing more: ' + JSON.stringify(said2.map((s) => s.txt)));
    console.log('PASS the line counts up and the announcement does not');
  } finally { await br.close(); srv.close(); }
})().catch((e) => { console.error('GUARD FAILED: ' + (e && e.message)); process.exit(1); });

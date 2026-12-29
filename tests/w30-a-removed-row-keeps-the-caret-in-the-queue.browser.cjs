// GUARD-BUDGET: 120 s - one boot, a stubbed formats lookup and three queue rows; measured ~40 s on this box 2026-12-26
// Round w30 (download queue): taking a row away keeps the caret in the queue.
//
// The download queue's render puts the caret back on the same row's same control, and on the row itself when that
// control is gone (rounds 12987 and 13038). Neither helps when the ROW is gone - Remove, Clear, Clear finished, or the
// batch drain taking finished rows - nor when the control that was pressed is a queue-head chip that the render hides.
// In both cases the caret fell to BODY, the top of the document, so a person reading the queue with a keyboard lost
// their place and had to tab through the whole page to find the queue again.
//
// This guard drives both shapes and requires the caret to stay inside the download card: on a row for a row that was
// removed, on the queue's own heading for a head chip that was hidden.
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
    let seq = 0; const polls = {}; const kinds = {};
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
        return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ id }) });
      }
      if (p.startsWith('/files/')) return route.fulfill({ status: 200, contentType: 'video/mp4', headers: { 'Content-Disposition': 'attachment; filename="clip.mp4"' }, body: 'x' });
      const m = /^\/tasks\/(t\d+)$/.exec(p);
      if (m) {
        const id = m[1]; polls[id] = (polls[id] || 0) + 1; const n = polls[id];
        if (kinds[id] === 'info') return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ status: 'done', progress: 100, result: { title: 'One', formats: [{ id: 'v1', kind: 'video', height: 720, ext: 'mp4', size: 1048576, tbr: 1200 }] } }) });
        // a download that keeps running, so the first row stays a running row and the rest stay waiting
        return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ status: 'running', progress: Math.min(95, n * 10) }) });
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
    const add = async (url) => {
      await p.locator('#dlUrl').fill(url);
      await p.locator('#dlInfoBtn').click();
      await p.waitForTimeout(2200);
      await p.locator('#dlQVideoBtn').click();
      await p.waitForTimeout(1200);
    };
    const caret = () => p.evaluate(() => {
      const a = document.activeElement;
      if (!a || a === document.body) return { where: 'body' };
      const inQ = !!(a.closest && a.closest('#dlQ'));
      return {
        where: inQ ? 'row' : (a.closest && a.closest('#dl') ? 'card' : 'outside'),
        tag: a.tagName.toLowerCase(), id: a.id || '',
        label: (a.getAttribute('aria-label') || a.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 40),
        rows: document.querySelectorAll('#dlQ > li').length,
      };
    });

    await add('https://soundcloud.com/one');   // row 1 runs
    await add('https://soundcloud.com/two');   // row 2 waits
    assert.equal((await caret()).rows, 2, 'two rows are queued');

    // shape 1: the Clear chip has the caret and the render hides it
    const clear = p.locator('#dlQClear');
    assert.equal(await clear.isVisible(), true, 'the Clear chip is on screen with two rows');
    await clear.focus();
    await clear.click();
    await p.waitForTimeout(900);
    const afterClear = await caret();
    console.log('caret after Clear: ' + JSON.stringify(afterClear));
    assert.notEqual(afterClear.where, 'body', 'the caret does not fall to the page when Clear hides itself');
    assert.notEqual(afterClear.where, 'outside', 'the caret stays inside the download card');
    assert.equal(afterClear.id, 'lhDlQ', 'the caret goes to the queue heading: ' + JSON.stringify(afterClear));

    // shape 2: a waiting row's Remove chip has the caret and the row goes away
    await add('https://soundcloud.com/three');
    const rm = p.locator('#dlQ > li [data-qkind="remove"]').last();
    assert.ok(await rm.count(), 'the waiting row has a Remove chip');
    await rm.focus();
    await rm.click();
    await p.waitForTimeout(900);
    const afterRemove = await caret();
    console.log('caret after Remove: ' + JSON.stringify(afterRemove));
    assert.notEqual(afterRemove.where, 'body', 'the caret does not fall to the page when its row is removed');
    assert.equal(afterRemove.where, 'row', 'the caret lands on a row that is still in the queue: ' + JSON.stringify(afterRemove));
    // shape 3: the last row goes, so the whole queue block hides - the caret goes to the card's own heading
    const p2 = await ctx.newPage();
    p2.setDefaultTimeout(30000);
    await p2.addInitScript(() => {
      if (location.hostname !== '127.0.0.1') return;
      localStorage.setItem('vp-dl-queue.v1', JSON.stringify([{ body: { kind: 'video', url: 'https://soundcloud.com/restored' }, title: 'Restored one' }]));
    });
    await p2.goto(origin + '/', { waitUntil: 'domcontentloaded' });
    await p2.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
    await p2.waitForTimeout(1000);
    await p2.evaluate(() => {
      document.querySelectorAll('details:not([open])').forEach((d) => { d.open = true; });
      document.querySelectorAll('.sec-toggle[aria-expanded="false"]').forEach((b) => { try { b.click(); } catch (e) {} });
    });
    await p2.waitForTimeout(800);
    assert.equal(await p2.evaluate(() => document.querySelectorAll('#dlQ > li').length), 1, 'the restored row is in the queue');
    const rm2 = p2.locator('#dlQ > li [data-qkind="remove"]').first();
    await rm2.focus();
    await rm2.click();
    await p2.waitForTimeout(900);
    const afterLast = await p2.evaluate(() => {
      const a = document.activeElement;
      return { where: !a || a === document.body ? 'body' : (a.closest && a.closest('#dl') ? 'card' : 'outside'), id: (a && a.id) || '', wrapHidden: document.getElementById('dlQWrap').hidden };
    });
    console.log('caret after the last row goes: ' + JSON.stringify(afterLast));
    assert.notEqual(afterLast.where, 'body', 'the caret does not fall to the page when the queue empties');
    assert.equal(afterLast.id, 'dlHeading', 'an emptied queue hands the caret to the card heading: ' + JSON.stringify(afterLast));
    console.log('PASS a removed row keeps the caret in the queue');
  } finally { await br.close(); srv.close(); }
})().catch((e) => { console.error('GUARD FAILED: ' + (e && e.message)); process.exit(1); });

// GUARD-BUDGET: 90 s - one first visit and one Escape; measured ~14 s on this box 2026-12-27
// Round w30 (tour focus): dismissing the tour leaves a keyboard user in the app, not on the page body.
//
// Measured on main, first visit (no vp-tour.v1 marker): the tour opens with focus on Next, Tab stays inside it, and Escape
// removes it - then focus is the page body, because the tour has no opener and "put focus back where it was" means the body.
// The next Tab starts again at the top of a page with 790 stops.
//
// The guard holds: on a first visit Escape closes the tour and leaves focus in the link box the tour points at; the tour's
// own Skip button does the same.
const assert = require('node:assert/strict');
const http = require('node:http'), fs = require('node:fs'), path = require('node:path');
const { chromium } = require('playwright');
const root = path.resolve(__dirname, '..');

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
    // a FIRST visit: the tour marker is deliberately not set
    await ctx.addInitScript(() => { if (location.hostname !== '127.0.0.1') return; localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en' })); });
    const p = await ctx.newPage();
    p.setDefaultTimeout(30000);
    await p.goto(origin + '/', { waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
    await p.waitForTimeout(1800);
    const state = () => p.evaluate(() => {
      const card = document.querySelector('.tour-card');
      const a = document.activeElement;
      return { tour: !!card, focus: a === document.body ? 'body' : (a.id || a.tagName) };
    });
    const start = await state();
    console.log('first visit ' + JSON.stringify(start));
    assert.equal(start.tour, true, 'the tour is on screen on a first visit: ' + JSON.stringify(start));

    await p.keyboard.press('Escape');
    await p.waitForTimeout(700);
    const afterEsc = await state();
    console.log('after Escape ' + JSON.stringify(afterEsc));
    assert.equal(afterEsc.tour, false, 'Escape closes the tour: ' + JSON.stringify(afterEsc));
    assert.equal(afterEsc.focus, 'linkInput', 'focus lands in the link box the tour points at: ' + JSON.stringify(afterEsc));

    // the tour's own Skip button does the same, on a fresh first visit
    await p.evaluate(() => { try { localStorage.removeItem('vp-tour.v1'); } catch (e) {} });
    await p.reload({ waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
    await p.waitForTimeout(1600);
    const shown = await p.evaluate(() => !!document.querySelector('.tour-card'));
    console.log('tour again ' + shown);
    assert.equal(shown, true, 'the tour comes back for a first visit');
    await p.evaluate(() => { const b = document.getElementById('tourSkip'); if (b) b.click(); });
    await p.waitForTimeout(700);
    const afterSkip = await p.evaluate(() => { const a = document.activeElement; return { tour: !!document.querySelector('.tour-card'), focus: a === document.body ? 'body' : (a.id || a.tagName) }; });
    console.log('after Skip ' + JSON.stringify(afterSkip));
    assert.equal(afterSkip.tour, false, 'Skip closes the tour: ' + JSON.stringify(afterSkip));
    assert.equal(afterSkip.focus, 'linkInput', 'Skip leaves focus in the link box too: ' + JSON.stringify(afterSkip));
    console.log('PASS the tour hands focus to the app');
  } finally { await br.close(); srv.close(); }
})().catch((e) => { console.error('GUARD FAILED: ' + (e && e.message)); process.exit(1); });

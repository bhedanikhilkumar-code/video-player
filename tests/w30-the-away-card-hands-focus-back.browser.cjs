// GUARD-BUDGET: 90 s - one boot with the app's own away store seeded; measured ~14 s on this box 2026-12-27
// Round w30 (away card focus): closing the away card leaves focus in the app, not on the page body.
//
// The card appears unbidden after a sleep timer or an alarm fired while the tab was hidden, and it takes focus onto its one
// button - which is right. Measured on main: pressing Escape (or the button) removes the card and leaves document.activeElement
// as the body, because the button that had focus went with it; the next Tab starts again at the top of the page.
//
// The guard holds: the card opens with focus on its button, Escape closes it and leaves focus in the link box (there was no
// other control to go back to), and the button path does the same.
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
    await ctx.addInitScript(() => {
      if (location.hostname !== '127.0.0.1') return;
      localStorage.setItem('vp-tour.v1', '1');
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en' }));
      // the app's own away record: one sleep-timer line written while the tab was hidden
      localStorage.setItem('vp-away.v1', JSON.stringify([{ k: 'sleep', ts: Date.now() - 60000, h: 1 }]));
      localStorage.removeItem('vp-away-seen.v1');
    });
    const p = await ctx.newPage();
    p.setDefaultTimeout(30000);
    await p.goto(origin + '/', { waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
    await p.waitForFunction(() => !!document.getElementById('vpAway'), null, { timeout: 20000 });
    await p.waitForTimeout(400);
    const state = () => p.evaluate(() => {
      const card = document.getElementById('vpAway');
      const a = document.activeElement;
      return { card: !!card, focus: a === document.body ? 'body' : (a.id || a.tagName), cardButton: card ? !!card.querySelector('button') : false };
    });
    const start = await state();
    console.log('card open ' + JSON.stringify(start));
    assert.equal(start.card, true, 'the away card is on screen: ' + JSON.stringify(start));
    assert.equal(start.cardButton, true, 'the card carries its one button: ' + JSON.stringify(start));
    assert.notEqual(start.focus, 'body', 'the card took focus when it opened: ' + JSON.stringify(start));

    await p.keyboard.press('Escape');
    await p.waitForTimeout(600);
    const afterEsc = await state();
    console.log('after Escape ' + JSON.stringify(afterEsc));
    assert.equal(afterEsc.card, false, 'Escape closes the card: ' + JSON.stringify(afterEsc));
    assert.equal(afterEsc.focus, 'linkInput', 'focus lands in the link box, not on the body: ' + JSON.stringify(afterEsc));

    // the button path, on a fresh card
    await p.evaluate(() => {
      localStorage.setItem('vp-away.v1', JSON.stringify([{ k: 'alarm', ts: Date.now() - 30000, h: 1 }]));
      localStorage.removeItem('vp-away-seen.v1');
    });
    await p.reload({ waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
    await p.waitForFunction(() => !!document.getElementById('vpAway'), null, { timeout: 20000 });
    await p.waitForTimeout(400);
    await p.evaluate(() => { const b = document.querySelector('#vpAway button'); if (b) b.click(); });
    await p.waitForTimeout(600);
    const afterBtn = await state();
    console.log('after the button ' + JSON.stringify(afterBtn));
    assert.equal(afterBtn.card, false, 'the button closes the card: ' + JSON.stringify(afterBtn));
    assert.equal(afterBtn.focus, 'linkInput', 'focus lands in the link box here too: ' + JSON.stringify(afterBtn));
    console.log('PASS the away card hands focus back');
  } finally { await br.close(); srv.close(); }
})().catch((e) => { console.error('GUARD FAILED: ' + (e && e.message)); process.exit(1); });

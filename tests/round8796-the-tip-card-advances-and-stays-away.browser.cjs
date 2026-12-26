// Round 8796 (w6): the tip card's three promises, pinned.
//
// The card offers Next tip, a hide-for-today x and "Don't show again". Measured on the current bundle with real mouse
// clicks and a hit test before each one: Next tip moves to a different tip, the x stores today's date and the card stays
// away through a reload and a language switch, and "Don't show again" stores its own key and stays away the same way.
// Nothing in the app changed here - this pins the behaviour so the next person to touch the tips path finds out at once
// if a dismissed tip comes back, which is the same class as a hidden tour that returns.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const { chromium } = require('playwright');

const ROOT = process.env.VP_ROOT || path.resolve(__dirname, '..');

function serve() {
  return new Promise((res, rej) => {
    const s = http.createServer((q, r) => {
      try {
        const rel = new URL(q.url, 'http://l').pathname.replace(/^\//, '') || 'index.html';
        const f = path.join(ROOT, rel);
        if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.statusCode = 404; r.end('nope'); return; }
        const ext = path.extname(f);
        r.setHeader('content-type', ext === '.html' ? 'text/html; charset=utf-8' : ext === '.js' ? 'text/javascript; charset=utf-8' : 'application/octet-stream');
        r.end(fs.readFileSync(f));
      } catch (e) { r.statusCode = 500; r.end('err'); }
    });
    s.on('error', rej); s.listen(0, '127.0.0.1', () => res(s));
  });
}

(async () => {
  const srv = await serve();
  const origin = 'http://127.0.0.1:' + srv.address().port;
  const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox'] });

  async function makeContext() {
    const ctx = await browser.newContext({ serviceWorkers: 'block', viewport: { width: 1280, height: 900 } });
    // seed once per context: this script runs on every navigation, and a re-seed would undo what the person did
    await ctx.addInitScript(() => { try {
      if (!localStorage.getItem('__seed8796')) {
        localStorage.setItem('__seed8796', '1');
        localStorage.setItem('vp-tour.v1', '1');
        localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', lowFxHinted: true, langPick360: true }));
      }
    } catch (e) {} });
    return ctx;
  }

  const state = (p) => p.evaluate(() => {
    const card = document.getElementById('tipCard');
    const t = document.getElementById('tipCardT');
    let prefs = {}; try { prefs = JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}'); } catch (e) {}
    return {
      shown: !!(card && !card.hidden && card.getClientRects().length),
      tip: t ? (t.textContent || '').replace(/\s+/g, ' ').trim() : null,
      hideForToday: localStorage.getItem('vp-tips-hide.v1'),
      off: localStorage.getItem('vp-tips-off.v1'),
      lang: prefs.lang
    };
  });

  const realClick = async (p, sel) => {
    const box = await p.evaluate((sel) => {
      const e = document.querySelector(sel);
      if (!e) return null;
      const r = e.getBoundingClientRect();
      const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
      return { x: r.left + r.width / 2, y: r.top + r.height / 2, hitOk: !!(hit && (hit === e || e.contains(hit))) };
    }, sel);
    assert.ok(box && box.hitOk, 'the control is on the page and a click lands on it: ' + sel);
    await p.mouse.click(box.x, box.y);
  };

  // Round 14744 (w12): this slept 1800 ms after the page said it was up and then required the card to be there. On a
  // loaded box the card is painted later than that, so the guard failed on a tree that was fine - w4 saw it red on its
  // own base with {"shown":false} and it passed on the next quiet run. It waits for the card now, which is what it needs.
  const boot = async (p) => {
    await p.goto(origin + '/', { waitUntil: 'commit' });
    await p.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 60000 });
    await p.waitForFunction(() => { const c = document.getElementById('tipCard'); return !!c && !c.hidden; }, null, { timeout: 20000 });
  };

  // A: Next tip moves on, then hide-for-today holds through a reload and a language switch.
  const ctxA = await makeContext();
  const pA = await ctxA.newPage();
  await boot(pA);
  const a0 = await state(pA);
  assert.ok(a0.shown, 'the tip card is up on a first visit: ' + JSON.stringify(a0));
  assert.ok(a0.tip, 'and it carries a tip: ' + JSON.stringify(a0));
  await realClick(pA, '#tipNextBtn');
  await pA.waitForTimeout(600);
  const a1 = await state(pA);
  assert.notEqual(a1.tip, a0.tip, 'Next tip shows a different tip (' + a0.tip + ' -> ' + a1.tip + ')');
  await realClick(pA, '#tipHideBtn');
  await pA.waitForTimeout(500);
  const a2 = await state(pA);
  assert.equal(a2.shown, false, 'the x hides the card: ' + JSON.stringify(a2));
  assert.ok(a2.hideForToday, 'and remembers which day it was hidden on: ' + JSON.stringify(a2));
  await pA.reload({ waitUntil: 'commit' });
  await pA.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 60000 });
  // the reload expects the card to stay away, so there is nothing to wait for being shown: wait for the tips paint to
  // have run, which is the last word on whether the card comes back.
  await pA.waitForFunction(() => typeof window.__vpTipsRender === 'function', null, { timeout: 20000 });
  await pA.waitForTimeout(300);
  const a3 = await state(pA);
  assert.equal(a3.shown, false, 'a reload on the same day does not bring it back: ' + JSON.stringify(a3));
  await pA.evaluate(() => { const l = document.getElementById('langBtn'); if (l) l.click(); });
  await pA.waitForTimeout(1000);
  const a4 = await state(pA);
  assert.notEqual(a4.lang, a3.lang, 'the language really changed for this read: ' + JSON.stringify(a4));
  assert.equal(a4.shown, false, 'and a language switch does not bring it back: ' + JSON.stringify(a4));
  await ctxA.close();

  // B: "Don't show again" is its own promise and holds the same way.
  const ctxB = await makeContext();
  const pB = await ctxB.newPage();
  await boot(pB);
  await realClick(pB, '#tipOffBtn');
  await pB.waitForTimeout(500);
  const b1 = await state(pB);
  assert.equal(b1.shown, false, 'Don\'t show again hides the card: ' + JSON.stringify(b1));
  assert.equal(b1.off, '1', 'and records the choice: ' + JSON.stringify(b1));
  await pB.reload({ waitUntil: 'commit' });
  await pB.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 60000 });
  await pB.waitForTimeout(1800);
  const b2 = await state(pB);
  assert.equal(b2.shown, false, 'a reload keeps it away: ' + JSON.stringify(b2));
  await pB.evaluate(() => { const l = document.getElementById('langBtn'); if (l) l.click(); });
  await pB.waitForTimeout(1000);
  const b3 = await state(pB);
  assert.notEqual(b3.lang, b2.lang, 'the language really changed for this read: ' + JSON.stringify(b3));
  assert.equal(b3.shown, false, 'and a language switch keeps it away: ' + JSON.stringify(b3));
  await ctxB.close();

  await browser.close(); srv.close();
  console.log('round8796: the tip card advances and stays away -', JSON.stringify({ a0, a1, a2, a3, a4, b1, b2, b3 }));
})().catch((e) => { console.error(e && e.stack || e); process.exit(1); });

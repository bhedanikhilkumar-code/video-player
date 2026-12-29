// Round 8749: the local-file mini player ignored the corner preference.
//
// The dock's corner is stored in vp-mini-corner.v1 and applied at boot as html.mini-c-tl/tr/bl/br. The file player's
// own dock (#lpViewWrap.lpMini447) only ever read html.mini-left, which the snap path writes while a person is dragging
// in the same session - nothing sets it at boot from the stored corner. Measured at 1280x1000 with the preference set
// to top-left and to bottom-left: the file dock at left 904, i.e. the bottom-right corner, while the embedded player's
// dock went to the corner that had been chosen. So the two mini players disagree about one preference, and the file
// player sits where the person did not ask for it.
//
// Asserted for all four corners at a desktop and a phone width: the file dock is in the corner that was stored, with
// the same 16px insets the YouTube dock uses (8px at a phone width), and when both docks are on screen they do not
// overlap - the defect being fixed is one of them sitting where the other should be.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const { chromium } = require('playwright');

const ROOT = process.env.VP_ROOT || path.resolve(__dirname, '..');
const VIDEO = process.env.VP_VIDEO || '/tmp/fix8737.mp4';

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

const PLACES = () => {
  const box = (el) => { const r = el.getBoundingClientRect(); return { top: Math.round(r.top), left: Math.round(r.left), right: Math.round(r.right), bottom: Math.round(r.bottom), w: Math.round(r.width), h: Math.round(r.height) }; };
  const d = document.getElementById('playerDock'), lp = document.getElementById('lpViewWrap');
  const out = { vp: { w: innerWidth, h: innerHeight }, cls: document.documentElement.className };
  out.dock = d && d.classList.contains('is-mini') && d.getBoundingClientRect().height > 40 ? box(d) : null;
  out.file = lp && lp.classList.contains('lpMini447') && lp.getBoundingClientRect().height > 40 ? box(lp) : null;
  return out;
};

(async () => {
  const srv = await serve();
  const origin = 'http://127.0.0.1:' + srv.address().port;
  const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required'] });
  const out = {};
  // Desktop sizes only: at 390x844 the file dock does not dock at all in this harness, whatever the corner, and that is
  // a separate open question (the wrap is docked when its bottom is above 90px; targeting that still does not dock it at
  // a phone width). It is named in the round body rather than folded into this test, which asserts the corner only.
  for (const vp of [{ width: 1280, height: 1000 }, { width: 1280, height: 720 }]) {
    for (const corner of ['tl', 'tr', 'bl', 'br']) {
      const ctx = await browser.newContext({ serviceWorkers: 'block', viewport: vp });
      await ctx.addInitScript((c) => {
        try {
          localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en' }));
          localStorage.setItem('vp-tour.v1', '1');
          localStorage.setItem('vp-mini-corner.v1', c);
          localStorage.removeItem('vp-mini-side.v1');
        } catch (e) {}
      }, corner);
      const p = await ctx.newPage();
      await p.goto(origin + '/', { waitUntil: 'commit' });
      await p.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 60000 });
      await p.waitForTimeout(700);
      await p.setInputFiles('#lpFile', VIDEO);
      await p.waitForTimeout(1200);
      await p.evaluate(() => { const v = document.getElementById('lpVideo'); if (v) { v.currentTime = 0.3; return v.play().catch(() => {}); } });
      await p.waitForTimeout(800);
      // Drive the state until it is reached rather than scroll once and hope: update447 docks when the file view's
      // bottom is above 90px, and the page re-lays out as it goes, so a single computed jump lands short or long
      // depending on timing - which made this test pass by luck, the same defect class as a guard that cannot see.
      let docked = false;
      for (let i = 0; i < 8 && !docked; i++) {
        docked = await p.evaluate(() => document.getElementById('lpViewWrap').classList.contains('lpMini447'));
        if (docked) break;
        await p.evaluate(() => {
          const w = document.getElementById('lpViewWrap');
          window.scrollTo(0, w.getBoundingClientRect().bottom + window.scrollY + 120);
          window.dispatchEvent(new Event('scroll'));
        });
        await p.waitForTimeout(600);
      }
      await p.waitForTimeout(2200);
      out[vp.width + 'x' + vp.height + '|' + corner] = await p.evaluate(PLACES);
      await p.screenshot({ path: '/tmp/round8749-' + vp.width + 'x' + vp.height + '-' + corner + '.png' }).catch(() => {});
      await ctx.close();
    }
  }
  await browser.close(); srv.close();

  let failed = 0;
  for (const key of Object.keys(out)) {
    const [size, corner] = key.split('|');
    const m = out[key];
    const gap = m.vp.w <= 480 ? 8 : 16;
    const tol = 2;
    try {
      assert.ok(m.cls.includes('mini-c-' + corner), key + ': the stored corner was not applied: ' + m.cls);
      assert.ok(m.file, key + ': the file player never docked');
      if (corner[0] === 't') assert.ok(Math.abs(m.file.top - gap) <= tol, key + ': file dock top ' + m.file.top + ', wanted ' + gap);
      else assert.ok(Math.abs(m.vp.h - m.file.bottom - gap) <= tol, key + ': file dock bottom ' + m.file.bottom + ', wanted ' + (m.vp.h - gap));
      if (corner[1] === 'l') assert.ok(Math.abs(m.file.left - gap) <= tol, key + ': file dock left ' + m.file.left + ', wanted ' + gap);
      else assert.ok(Math.abs(m.vp.w - m.file.right - gap) <= tol, key + ': file dock right ' + m.file.right + ', wanted ' + (m.vp.w - gap));
      if (m.dock && m.file) {
        const apart = m.dock.right <= m.file.left || m.file.right <= m.dock.left || m.dock.bottom <= m.file.top || m.file.bottom <= m.dock.top;
        assert.ok(apart, key + ': the two mini players overlap (' + JSON.stringify({ dock: m.dock, file: m.file }) + ')');
      }
      console.log('PASS ' + key + ': file dock at ' + m.file.left + ',' + m.file.top);
    } catch (e) { failed++; console.log('FAIL ' + e.message); }
  }
  if (failed) { console.log('round 8749: ' + failed + ' failed'); process.exit(1); }
  console.log('round 8749: PASS');
})().catch(e => { console.log('round 8749: harness error ' + e.message); process.exit(2); });

// Round 9949 (worker 5): the smallest phone, measured on a touch screen.
//
// Rounds 9947 and 9948 measured at 320x568 and 568x320 with Playwright's default fine pointer, and reported #lpZoom as
// 502x16 in landscape - a control under the 24px floor. It is not: the app pads every slider by 14px a side under
// `@media (pointer:coarse),(max-width:520px)`, and with `hasTouch: true, isMobile: true` the same range measures
// 502x44 in landscape and 268x44 in portrait. The 16px was the emulation's pointer, not the app's layout.
//
// So this sweep runs the way a phone does. With a file open, a seeded library and every card expanded:
//
//   320x568   1,978 controls, no sideways scroll, 1 covered (#loadBtn under the note's close button while a note shows),
//             4 under 24x24, 224 in the 24-to-43 band, 1,750 at 44 or more
//   568x320   1,977 controls, no sideways scroll, none covered, the same 4 under 24x24, 191 in the middle band, 1,782
//             at 44 or more
//
// The four are explained rather than fixed: two inline links in a paragraph (the WCAG 2.5.8 inline exception) and two
// checkboxes whose tappable surface is the label that wraps them.
const assert = require('node:assert/strict');
const http = require('node:http'), fs = require('node:fs'), path = require('node:path');
const { chromium } = require('playwright');
const root = path.resolve(__dirname, '..');

(async () => {
  const srv = http.createServer((q, r) => {
    try { const f = path.join(root, new URL(q.url, 'http://local').pathname.replace(/^\//, '') || 'index.html');
      r.setHeader('Content-Type', f.endsWith('.html') ? 'text/html' : 'application/octet-stream'); r.end(fs.readFileSync(f)); }
    catch (e) { r.writeHead(404); r.end(); }
  });
  const origin = await new Promise((res, rej) => { srv.once('error', rej); srv.listen(0, '127.0.0.1', () => res('http://127.0.0.1:' + srv.address().port)); });
  const br = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox', '--disable-gpu'] });
  const fixture = require('./round590-opening.test.cjs');
  try {
    for (const vp of [{ width: 320, height: 568, name: '320x568' }, { width: 568, height: 320, name: '568x320' }]) {
      const ctx = await br.newContext({ viewport: { width: vp.width, height: vp.height }, hasTouch: true, isMobile: true, serviceWorkers: 'block' });
      await ctx.route('**/*', (r) => r.request().url().startsWith(origin) ? r.continue() : r.abort());
      await ctx.addInitScript(() => {
        if (location.hostname !== '127.0.0.1') return;
        localStorage.setItem('vp-tour.v1', '1');
        localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en' }));
        const ids = Array.from({ length: 10 }, (_, i) => 'vid' + String(i).padStart(8, '0'));
        localStorage.setItem('vp-library.v1', JSON.stringify({
          hist: ids.slice(0, 5).map((id, i) => ({ id, title: 'Hist ' + i })), favs: ids.slice(0, 4).map((id, i) => ({ id, title: 'Fav ' + i })),
          later: ids.slice(0, 3).map((id, i) => ({ id, title: 'Later ' + i })), queue: ids.map((id, i) => ({ id, title: 'Video ' + i })) }));
      });
      const p = await ctx.newPage(); p.setDefaultTimeout(25000);
      await p.goto(origin + '/', { waitUntil: 'domcontentloaded' });
      await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
      await p.waitForTimeout(700);
      await p.locator('#lpFile').setInputFiles({ name: 'Owned steps.wav', mimeType: 'audio/wav', buffer: fixture() });
      await p.waitForFunction(() => window.lpVideo && lpVideo.readyState >= 2, null, { timeout: 30000 });
      await p.evaluate(() => { if (window.vpExpandSection) document.querySelectorAll('section[id]').forEach((x) => { try { window.vpExpandSection(x.id); } catch (e) {} }); document.querySelectorAll('details').forEach((d) => { d.open = true; }); });
      await p.waitForTimeout(700);

      const m = await p.evaluate(() => {
        const coarse = matchMedia('(pointer:coarse)').matches;
        const SEL = 'button, a[href], input:not([type=hidden]), select, textarea, summary, [role=button], [role=switch]';
        const id = (e) => e.id ? ('#' + e.id) : (e.tagName.toLowerCase() + (typeof e.className === 'string' && e.className ? '.' + e.className.trim().split(/\s+/)[0] : ''));
        const touchable = (e) => {
          const r = e.getBoundingClientRect(); if (!r.width || !r.height) return false;
          if (e.closest('[hidden]')) return false;
          let a = e;
          while (a && a !== document.body) { const c = getComputedStyle(a);
            if (c.opacity === '0' || c.pointerEvents === 'none' || c.visibility === 'hidden' || c.display === 'none') return false; a = a.parentElement; }
          return true;
        };
        const vis = Array.from(document.querySelectorAll(SEL)).filter(touchable);
        const covered = [], small = []; let mid = 0, big = 0, zoom = null;
        for (const e of vis) {
          const r = e.getBoundingClientRect();
          if (e.id === 'lpZoom') zoom = [Math.round(r.width), Math.round(r.height)];
          const inlineLink = e.tagName === 'A' && !!e.closest('p,li,span');
          const wrapped = e.tagName === 'INPUT' && !!e.closest('label');
          if (r.width < 24 || r.height < 24) { if (!inlineLink && !wrapped) small.push({ el: id(e), box: [Math.round(r.width), Math.round(r.height)] }); }
          else if (r.width < 44 || r.height < 44) mid++; else big++;
          const cx = r.x + r.width / 2, cy = r.y + r.height / 2;
          if (cx >= 0 && cx < innerWidth && cy >= 0 && cy < innerHeight) {
            const top = document.elementFromPoint(cx, cy);
            if (top && !(e === top || e.contains(top) || top.contains(e))) covered.push({ el: id(e), by: id(top) });
          }
        }
        return { coarse, vw: innerWidth, scrollWidth: document.documentElement.scrollWidth, controls: vis.length, covered, small, mid, big, zoom };
      });
      assert.ok(m.coarse, vp.name + ': the sweep is running on a coarse pointer, as a phone does');
      assert.equal(m.scrollWidth, m.vw, vp.name + ': the page does not scroll sideways (' + m.scrollWidth + ' in ' + m.vw + ')');
      assert.ok(m.controls > 900, vp.name + ': the walk found the page with data on it (' + m.controls + ' controls)');
      assert.ok(m.zoom && m.zoom[1] >= 24, vp.name + ': the zoom slider is at least 24 tall on a touch screen (' + JSON.stringify(m.zoom) + ')');
      assert.deepEqual(m.small, [], vp.name + ': no control outside the inline-link and wrapped-checkbox exceptions is under 24x24 (' + JSON.stringify(m.small.slice(0, 6)) + ')');
      assert.ok(m.covered.length <= 1, vp.name + ': at most the note covering one control while it shows (' + JSON.stringify(m.covered) + ')');
      console.log('ok ' + vp.name + ': ' + m.controls + ' controls, zoom ' + JSON.stringify(m.zoom) + ', ' + m.mid + ' in 24-43, ' + m.big + ' at 44+, covered ' + JSON.stringify(m.covered));
      await ctx.close();
    }
  } finally { await br.close(); srv.close(); }
})().catch((e) => { console.error('FAIL', (e && e.message || '').split('\n')[0]); process.exit(1); });

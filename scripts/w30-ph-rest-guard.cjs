// GUARD-BUDGET: 120 s - four boots (English at 360 and 390, Hindi and Gujarati at 360); measured ~55 s on this box 2026-12-28
// Round w30 (placeholder room, rest): the other four fields that state a rule or example in their placeholder show it whole,
// and fixing them does not cost a control beside them.
//
// Measured on main at 360 and 390 wide: the tag box leaves 112-142px of text area for a 128px label, the where box is squeezed
// to 41-71px by the two chips beside it, the direct-link box leaves 161-191px for 225px, and the circuits search leaves
// 210-240px for 278px. Each repair is its own rule - a blanket rule made the link box and the circuits search narrower.
//
// The guard holds four things per field, in the three languages the app ships: the whole placeholder fits, the field is still
// drawn (width > 0), its row grew by no more than one line, and every control beside it is still drawn.
const assert = require('node:assert/strict');
const http = require('node:http'), fs = require('node:fs'), path = require('node:path');
const { chromium } = require('playwright');
const root = path.resolve(__dirname, '..');

const FIELDS = ['tgIn', 'whIn', 'lpLinkIn303', 'clSearch422'];
const BASE_ROW_H = { tgIn: 92, whIn: 44, lpLinkIn303: 48, clSearch422: 306 };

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
    for (const [lang, vw] of [['en', 360], ['en', 390], ['hi', 360], ['gu', 360]]) {
      const ctx = await br.newContext({ viewport: { width: vw, height: 844 }, serviceWorkers: 'block' });
      await ctx.route('**/*', async (route) => { const u = route.request().url(); if (u.startsWith(origin)) return route.continue(); return route.abort(); });
      await ctx.addInitScript((l) => {
        if (location.hostname !== '127.0.0.1') return;
        localStorage.setItem('vp-tour.v1', '1');
        localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: l }));
      }, lang);
      const p = await ctx.newPage();
      p.setDefaultTimeout(30000);
      await p.goto(origin + '/', { waitUntil: 'domcontentloaded' });
      await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
      await p.waitForTimeout(1200);
      await p.evaluate(() => {
        document.querySelectorAll('section.collapsible').forEach((s) => { if (window.vpExpandSection) window.vpExpandSection(s.id); });
        document.querySelectorAll('details:not([open])').forEach((d) => { d.open = true; });
      });
      await p.waitForTimeout(600);
      const rows = await p.evaluate((fields) => {
        const cv = document.createElement('canvas').getContext('2d');
        const out = {};
        fields.forEach((id) => {
          const e = document.getElementById(id);
          if (!e) { out[id] = null; return; }
          const cs = getComputedStyle(e);
          cv.font = cs.fontStyle + ' ' + cs.fontWeight + ' ' + cs.fontSize + ' ' + cs.fontFamily;
          const avail = e.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
          const row = e.parentElement;
          const kids = Array.from(row.children).filter((k) => k !== e).map((k) => {
            const kb = k.getBoundingClientRect();
            return { id: k.id || k.tagName, w: Math.round(kb.width), h: Math.round(kb.height) };
          });
          out[id] = { ph: e.placeholder, w: Math.round(e.getBoundingClientRect().width), avail: Math.round(avail),
            textW: Math.round(cv.measureText(e.placeholder).width), rowH: Math.round(row.getBoundingClientRect().height), kids: kids };
        });
        return out;
      }, FIELDS);
      for (const id of FIELDS) {
        const r = rows[id];
        const where = lang + ' ' + vw + ' ' + id;
        assert.ok(r, where + ': the field is drawn');
        console.log(where + ' ' + JSON.stringify(r));
        assert.ok(r.w > 0, where + ': the field is not collapsed');
        assert.ok(r.textW <= r.avail + 0.5, where + ': the whole placeholder fits (' + r.textW + ' into ' + r.avail + ')');
        assert.ok(r.rowH <= BASE_ROW_H[id] + 60, where + ': the row grew by no more than one line (' + r.rowH + ' from ' + BASE_ROW_H[id] + ')');
        r.kids.forEach((k) => {
          if (k.h > 0) assert.ok(k.w > 0, where + ': the control beside it is still drawn: ' + JSON.stringify(k));
        });
      }
      const sr = await p.evaluate(() => { const e = document.getElementById('clSearch422'); return e ? { ph: e.placeholder, label: e.getAttribute('aria-label') } : null; });
      assert.ok(sr && sr.label && sr.label.length >= sr.ph.length, lang + ': the accessible name still names the box: ' + JSON.stringify(sr));
      await ctx.close();
    }
    console.log('PASS the four fields show their whole placeholder and keep their row');
  } finally { await br.close(); srv.close(); }
})().catch((e) => { console.error('GUARD FAILED: ' + (e && e.message)); process.exit(1); });

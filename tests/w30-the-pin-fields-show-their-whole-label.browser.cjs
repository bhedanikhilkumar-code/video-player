// GUARD-BUDGET: 90 s - three boots at 360/390/430; measured ~35 s on this box 2026-12-28
// Round w30 (placeholder room): a field that states a rule in its placeholder has to show the whole placeholder.
//
// Measured on main at 360, 390 and 430 wide: both PIN fields are 130px wide and the app's input padding leaves a 64px text
// area, so they show "New PIN (4-6" and "Repeat the PI" - the 4-6 digit rule the app enforces is never on screen, and the two
// boxes look the same.
//
// The guard holds that claim only: at three widths, each PIN field's rendered placeholder must fit its text area, and the two
// placeholders must still state the rule and differ from each other.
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
    for (const vw of [360, 390, 430]) {
      const ctx = await br.newContext({ viewport: { width: vw, height: 844 }, serviceWorkers: 'block' });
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
      await p.waitForTimeout(1200);
      // draw the controls that live behind a fold, so every field can be measured on one boot
      await p.evaluate(() => {
        document.querySelectorAll('section.collapsible').forEach((s) => { if (window.vpExpandSection) window.vpExpandSection(s.id); });
        document.querySelectorAll('details:not([open])').forEach((d) => { d.open = true; });
        const b = document.getElementById('lockSetBtn288'); if (b) b.click();
      });
      await p.waitForTimeout(800);
      const rows = await p.evaluate(() => {
        const cv = document.createElement('canvas').getContext('2d');
        const out = [];
        document.querySelectorAll('input').forEach((e) => {
          if (!e.placeholder || !e.clientWidth) return;
          const cs = getComputedStyle(e);
          cv.font = cs.fontStyle + ' ' + cs.fontWeight + ' ' + cs.fontSize + ' ' + cs.fontFamily;
          const avail = e.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
          out.push({ id: e.id || e.type, ph: e.placeholder, avail: Math.round(avail), textW: Math.round(cv.measureText(e.placeholder).width) });
        });
        return out;
      });
      const pinRows = rows.filter((r) => r.id === 'lockIn1' || r.id === 'lockIn2');
      assert.equal(pinRows.length, 2, 'both PIN fields are drawn at ' + vw + ': ' + JSON.stringify(rows.map((r) => r.id)));
      const cut = pinRows.filter((r) => r.textW > r.avail + 0.5);
      console.log('vw ' + vw + ' ' + JSON.stringify(pinRows) + ' cut ' + cut.length);
      assert.equal(cut.length, 0, 'each PIN placeholder fits its box at ' + vw + ' wide: ' + JSON.stringify(cut));
      assert.deepEqual(pinRows.map((r) => r.ph).sort(), ['New PIN (4-6 digits)', 'Repeat the PIN'], 'the PIN fields still state their rule at ' + vw + ': ' + JSON.stringify(pinRows.map((r) => r.ph)));
      await ctx.close();
    }
    console.log('PASS the PIN fields show their whole label');
  } finally { await br.close(); srv.close(); }
})().catch((e) => { console.error('GUARD FAILED: ' + (e && e.message)); process.exit(1); });

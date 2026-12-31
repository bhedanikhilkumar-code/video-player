// Guard (red-first): the r15461 key pass and the w16 aria-hidden pass each scan the whole document twice at boot - once at
// DOMContentLoaded and once on the load event - and both force layout while the DOM is still dirty. The second scan belongs
// after first paint, so the app's own ready moment carries one scan, not two.
// Red on main: the load-time scan has already run by the time the app says it is ready (innerText reads stop rising), and the
// deferred scan the guard asks for never comes. Behaviour is pinned too: the K shortcut and the aria-hidden repair still land.
const assert = require('node:assert/strict');
const http = require('node:http'), fs = require('node:fs'), path = require('node:path');
const { chromium } = require('playwright');
const root = path.resolve(__dirname, '..');

(async () => {
  const srv = http.createServer((q, r) => {
    try { const f = path.join(root, new URL(q.url, 'http://local').pathname.replace(/^\//, '') || 'index.html'); r.end(fs.readFileSync(f)); }
    catch (e) { r.writeHead(404); r.end(); }
  });
  const origin = await new Promise((res, rej) => { srv.once('error', rej); srv.listen(0, '127.0.0.1', () => res('http://127.0.0.1:' + srv.address().port)); });
  const br = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox', '--disable-gpu'] });
  try {
    const ctx = await br.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
    await ctx.route('**/*', async (route) => { const u = route.request().url(); if (u.startsWith(origin)) return route.continue(); return route.abort(); });
    const p = await ctx.newPage(); p.setDefaultTimeout(60000);
    await p.addInitScript(() => {
      if (location.hostname !== '127.0.0.1') return;
      localStorage.setItem('vp-tour.v1', '1'); localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en' }));
      window.__scan = { it: 0, rect: 0 };
      const d = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'innerText');
      if (d && d.get) Object.defineProperty(HTMLElement.prototype, 'innerText', { configurable: true, get() { window.__scan.it++; return d.get.call(this); }, set(v) { return d.set.call(this, v); } });
      const g = Element.prototype.getBoundingClientRect;
      Element.prototype.getBoundingClientRect = function () { window.__scan.rect++; return g.call(this); };
      // two controls of our own, in the page before the app's passes run: one names its key, one sits inside an aria-hidden host
      document.addEventListener('DOMContentLoaded', function () {
        const wrap = document.createElement('div');
        wrap.id = 'w16902';
        wrap.setAttribute('aria-hidden', 'true');
        wrap.style.cssText = 'position:fixed;left:0;top:0;width:120px;height:40px';
        const b = document.createElement('button');
        b.id = 'w16902in'; b.type = 'button'; b.textContent = 'Inside'; b.setAttribute('aria-label', 'Inside control');
        wrap.appendChild(b);
        document.body.appendChild(wrap);
        const k = document.createElement('button');
        k.id = 'w16902key'; k.type = 'button'; k.textContent = 'Pause with the P key';
        document.body.appendChild(k);
        // registered here, inside DOMContentLoaded, so this load listener runs AFTER the app's own load listeners
        window.addEventListener('load', function () { window.__atLoad = { it: window.__scan.it, rect: window.__scan.rect }; }, { once: true });
      }, { once: true });
    });
    await p.goto(origin + '/', { waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
    const ready = await p.evaluate(() => ({ ...window.__scan }));
    await p.waitForTimeout(2500);
    const later = await p.evaluate(() => ({
      ...window.__scan,
      key: (document.getElementById('w16902key') || {}).getAttribute && document.getElementById('w16902key').getAttribute('aria-keyshortcuts'),
      hidden: (document.getElementById('w16902') || {}).getAttribute && document.getElementById('w16902').getAttribute('aria-hidden'),
      atLoad: window.__atLoad || null,
    }));
    assert.ok(ready.it > 1000, 'premise: the key pass does read the document at boot (' + JSON.stringify(ready) + ')');
    assert.ok(later.atLoad && later.atLoad.it > 1000, 'premise: the load event was reached (' + JSON.stringify(later.atLoad) + ')');
    assert.ok(later.it - later.atLoad.it >= 1000, 'the second full scan is scheduled, not run, at the load event: at load ' + JSON.stringify(later.atLoad) + ' later ' + JSON.stringify({ it: later.it, rect: later.rect }));
    assert.equal(later.key, 'P', 'and the K shortcut still lands: ' + JSON.stringify(later.key));
    assert.equal(later.hidden, null, 'and the aria-hidden host with a drawn control still stops hiding: ' + JSON.stringify(later.hidden));
    console.log('PASS the second boot scan waits for first paint and both passes still do their work');
  } finally { await br.close(); srv.close(); }
})().catch((e) => { console.error('GUARD FAILED: ' + (e && e.message)); process.exit(1); });

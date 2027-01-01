// Round 10283 (worker 5, single-switch): every control the keyboard reaches shows a ring.
//
// This app is used with one switch as well as with a mouse, and a control that takes focus without any visible change
// leaves a keyboard user guessing where they are. The walk starts at the library search box and tabs through the library
// cards, reading the computed outline and shadow of whatever has focus.
//
// The state is set, not reached: the library section is collapsed at boot and this harness has no network, so the test
// opens the panel with the app's own window.vpExpandSection and says so in its name and header.
const assert = require('node:assert/strict');
const http = require('node:http'), fs = require('node:fs'), path = require('node:path');
const { chromium } = require('playwright');
const root = path.resolve(__dirname, '..');
const STEPS = 22;

(async () => {
  const srv = http.createServer((q, r) => {
    try { const f = path.join(root, new URL(q.url, 'http://local').pathname.replace(/^\//, '') || 'index.html');
      r.setHeader('Content-Type', f.endsWith('.html') ? 'text/html' : f.endsWith('.js') ? 'application/javascript' : 'application/octet-stream'); r.end(fs.readFileSync(f)); }
    catch (e) { r.writeHead(404); r.end(); }
  });
  const origin = await new Promise((res, rej) => { srv.once('error', rej); srv.listen(0, '127.0.0.1', () => res('http://127.0.0.1:' + srv.address().port)); });
  const br = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage'] });

  try {
    const ctx = await br.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
    await ctx.route('**/*', (r) => r.request().url().startsWith(origin) ? r.continue() : r.abort());
    await ctx.addInitScript((seed) => { if (location.hostname !== '127.0.0.1') return;
      localStorage.setItem('vp-tour.v1', '1'); localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en' }));
      localStorage.setItem('vp-library.v1', JSON.stringify(seed)); },
      { queue: [{ id: 'aaaaaaaaaaa', title: 'Zebra', dur: 30 }, { id: 'bbbbbbbbbbb', title: 'Apple', dur: 1200 }], favs: [{ id: 'ddddddddddd', title: 'Kite', dur: 300 }], later: [], hist: [] });
    const p = await ctx.newPage(); p.setDefaultTimeout(25000);
    await p.goto(origin + '/', { waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
    await p.waitForTimeout(1500);
    await p.evaluate(() => { if (window.vpExpandSection) window.vpExpandSection('library'); });
    await p.waitForTimeout(400);
    await p.locator('#libSearch').scrollIntoViewIfNeeded();
    await p.locator('#libSearch').click();
    await p.waitForTimeout(200);

    const walk = [];
    for (let i = 0; i < STEPS; i++) {
      await p.keyboard.press('Tab');
      /* Round 17461 (lane w27): a flat 90 ms between the Tab and the style read, so a loaded box whose frames are
         longer than that read a control before its ring was painted and called a healthy app broken. Two frames are
         waited for instead - the same settle, measured on the page's own clock rather than guessed. */
      await p.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
      walk.push(await p.evaluate(() => {
        const a = document.activeElement;
        if (!a) return null;
        const cs = getComputedStyle(a);
        const w = parseFloat(cs.outlineWidth) || 0;
        return { name: a.id || a.tagName, outline: cs.outlineStyle, width: w, shadow: cs.boxShadow };
      }));
    }

    const reached = walk.filter(Boolean);
    assert.equal(reached.length, STEPS, 'every Tab landed on something focusable: ' + reached.length + ' of ' + STEPS);
    const distinct = new Set(reached.map((x) => x.name));
    assert.ok(distinct.size >= 10, 'the walk covers more than a couple of controls: ' + distinct.size + ' distinct');

    const bare = reached.filter((x) => !(x.outline !== 'none' && x.width >= 1) && !/rgb|#|hsl/.test(x.shadow || ''));
    assert.equal(bare.length, 0, 'every control that takes focus shows a ring: ' + JSON.stringify(bare.map((x) => x.name + ' ' + x.outline + ' ' + x.width)));

    console.log('ok: ' + reached.length + ' Tabs over ' + distinct.size + ' distinct controls, every one with a visible ring | walk ' + reached.slice(0, 6).map((x) => x.name).join(' > ') + ' ...');
    await ctx.close();
  } finally { await br.close(); srv.close(); }
})().catch((e) => { console.error('FAIL', (e && e.message || '').split('\n')[0]); process.exit(1); });

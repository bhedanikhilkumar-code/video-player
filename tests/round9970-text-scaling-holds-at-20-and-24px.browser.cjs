// Round 9970 (worker 5): the app when a person sets their browser font size to 20px or 24px.
//
// The page is built on rem (468 rem lengths against 16 px ones), and it never overrides the root font size, so a reader
// who sets their browser font to 20 px gets a page 25% larger and one who sets 24 px gets 50% larger. That state is the
// one nobody had measured. This walks the three roots through the two surfaces a reader meets first - the home page and
// the finder - and asserts, in each: the root font size really is the one that was set (so a run that fails to change the
// browser font fails instead of quietly measuring 16 px), the page does not scroll sideways, and no visible text is
// clipped or truncated by a box that did not grow with it.
//
// The instrument follows the two lessons in docs/guard-discipline.md: the visibility walk drops anything an ancestor has
// made untouchable (opacity 0, pointer-events none, hidden), and a control is judged by its own measured box rather than
// by pairwise rectangle overlap.
const assert = require('node:assert/strict');
const http = require('node:http'), fs = require('node:fs'), path = require('node:path');
const { chromium } = require('playwright');
const root = path.resolve(__dirname, '..');

// Walks every visible element with its own text and reports the ones whose box is smaller than their content.
const SWEEP = `(() => {
  const untouchable = (e) => {
    for (let n = e; n && n.nodeType === 1; n = n.parentElement) {
      const cs = getComputedStyle(n);
      if (cs.display === 'none' || cs.visibility === 'hidden' || cs.opacity === '0') return true;
      if (cs.pointerEvents === 'none' && n !== e) return true;
      if (n.hasAttribute && n.hasAttribute('hidden')) return true;
    }
    return false;
  };
  const nameOf = (e) => { let s = e.tagName.toLowerCase(); if (e.id) s += '#' + e.id;
    if (typeof e.className === 'string' && e.className.trim()) s += '.' + e.className.trim().split(/\\s+/).slice(0, 2).join('.');
    return s; };
  const clipped = [], truncated = [];
  for (const e of document.querySelectorAll('body *')) {
    if (untouchable(e)) continue;
    const cs = getComputedStyle(e), r = e.getBoundingClientRect();
    // A visually hidden span (sr-only) is a 1px box on purpose: it is read out, never painted, and counting it as
    // clipped text would fail every run. Anything this small is hidden by design, not clipped by a box that did not grow.
    if (r.width < 3 || r.height < 3) continue;
    const ownText = [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim());
    if (!ownText) continue;
    const t = (e.textContent || '').trim().slice(0, 40);
    if (/hidden|clip/.test(cs.overflowY) && e.scrollHeight > e.clientHeight + 2)
      clipped.push({ el: nameOf(e), t, box: e.clientHeight, text: e.scrollHeight, fs: cs.fontSize });
    if (/hidden|clip/.test(cs.overflowX) && e.scrollWidth > e.clientWidth + 2)
      truncated.push({ el: nameOf(e), t, box: e.clientWidth, text: e.scrollWidth, fs: cs.fontSize });
  }
  return { rootFont: getComputedStyle(document.documentElement).fontSize,
    sideways: document.documentElement.scrollWidth - document.documentElement.clientWidth,
    clipped, truncated,
    dock: (() => { const d = document.querySelector('#playerDock'); if (!d) return null;
      const r = d.getBoundingClientRect(); return { w: Math.round(r.width), h: Math.round(r.height), bottom: Math.round(r.bottom) }; })(),
    chips: [...document.querySelectorAll('.chip')].filter((c) => c.getBoundingClientRect().height > 0)
      .map((c) => Math.round(c.getBoundingClientRect().height)).slice(0, 8) };
})()`;

// Round 9998 (worker 5): the stylesheet has rules behind `(pointer: coarse)` that a mouse-driven harness never enters, so a
// 390 measurement in the default state is the mouse branch rather than what a phone gets. The last two cases run the same
// sweep on a touch pointer and assert the emulation matched first, so a run that fails to emulate fails instead of quietly
// measuring the mouse branch again.
const CASES = [
  { name: 'phone, mouse pointer, browser font 16px', viewport: { width: 390, height: 844 }, font: 16, expect: '16px', query: '(pointer: fine)' },
  { name: 'phone, mouse pointer, browser font 20px', viewport: { width: 390, height: 844 }, font: 20, expect: '20px', query: '(pointer: fine)' },
  { name: 'phone, mouse pointer, browser font 24px', viewport: { width: 390, height: 844 }, font: 24, expect: '24px', query: '(pointer: fine)' },
  { name: 'small phone, mouse pointer, browser font 20px', viewport: { width: 320, height: 568 }, font: 20, expect: '20px', query: '(pointer: fine)' },
  { name: 'phone, touch pointer, browser font 20px', viewport: { width: 390, height: 844 }, font: 20, expect: '20px', query: '(pointer: coarse)', opts: { hasTouch: true, isMobile: true } },
  { name: 'phone, touch pointer, browser font 24px', viewport: { width: 390, height: 844 }, font: 24, expect: '24px', query: '(pointer: coarse)', opts: { hasTouch: true, isMobile: true } }
];

(async () => {
  const srv = http.createServer((q, r) => {
    try { const f = path.join(root, new URL(q.url, 'http://local').pathname.replace(/^\//, '') || 'index.html');
      r.setHeader('Content-Type', f.endsWith('.html') ? 'text/html' : 'application/octet-stream'); r.end(fs.readFileSync(f)); }
    catch (e) { r.writeHead(404); r.end(); }
  });
  const origin = await new Promise((res, rej) => { srv.once('error', rej); srv.listen(0, '127.0.0.1', () => res('http://127.0.0.1:' + srv.address().port)); });
  const br = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox', '--disable-gpu'] });

  try {
    const seen = [];
    for (const c of CASES) {
      const ctx = await br.newContext({ viewport: c.viewport, serviceWorkers: 'block', ...(c.opts || {}) });
      await ctx.route('**/*', (r) => r.request().url().startsWith(origin) ? r.continue() : r.abort());
      await ctx.addInitScript(() => { if (location.hostname !== '127.0.0.1') return;
        localStorage.setItem('vp-tour.v1', '1'); localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en' })); });
      const p = await ctx.newPage(); p.setDefaultTimeout(25000);
      // The browser's own font-size setting, which is what a reader changes - not a stylesheet override.
      const cdp = await ctx.newCDPSession(p);
      await cdp.send('Page.enable').catch(() => {});
      await cdp.send('Page.setFontSizes', { fontSizes: { standard: c.font, fixed: Math.round(c.font * 0.8125) } });
      await p.goto(origin + '/', { waitUntil: 'domcontentloaded' });
      await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
      await p.waitForTimeout(600);

      const pointer = await p.evaluate((q) => ({ matched: matchMedia(q).matches }), c.query);
      assert.equal(pointer.matched, true, c.name + ': the pointer emulation matched ' + c.query + ' before anything was measured');
      const home = await p.evaluate(SWEEP);
      assert.equal(home.rootFont, c.expect, c.name + ': the browser font setting took effect (root font is ' + home.rootFont + ')');
      assert.ok(home.sideways <= 0, c.name + ': the page does not scroll sideways on the home screen (overflow ' + home.sideways + 'px)');
      assert.deepEqual(home.clipped, [], c.name + ': no visible text is clipped on the home screen');
      assert.deepEqual(home.truncated, [], c.name + ': no visible text is truncated on the home screen');

      await p.keyboard.press('Control+k');
      await p.waitForSelector('#vpPal[open]', { timeout: 15000 });
      await p.locator('#vpPalIn').fill('play');
      await p.waitForTimeout(400);
      const pal = await p.evaluate(SWEEP);
      assert.equal(pal.rootFont, c.expect, c.name + ': the root font is still ' + c.expect + ' in the finder');
      assert.ok(pal.sideways <= 0, c.name + ': the page does not scroll sideways with the finder open (overflow ' + pal.sideways + 'px)');
      assert.deepEqual(pal.clipped, [], c.name + ': no visible text is clipped in the finder');
      assert.deepEqual(pal.truncated, [], c.name + ': no visible text is truncated in the finder');
      const rows = await p.locator('.vp-pal-item').count();
      assert.ok(rows > 0, c.name + ': the finder found rows to measure (' + rows + ')');
      // A larger root font makes the list shorter in rows, never unreachable: the last row has to be reachable by the
      // list's own scroll, or the cap is hiding results rather than shortening the view.
      const end = await p.evaluate(() => {
        const list = document.querySelector('.vp-pal-list');
        if (!list) return null;
        list.scrollTop = list.scrollHeight;
        const last = [...list.querySelectorAll('.vp-pal-item')].pop();
        const lb = list.getBoundingClientRect(), rb = last.getBoundingClientRect();
        return { scrollable: list.scrollHeight > list.clientHeight, lastBottom: Math.round(rb.bottom), listBottom: Math.round(lb.bottom) };
      });
      assert.ok(end && end.scrollable, c.name + ': the finder list scrolls when it has more rows than fit');
      assert.ok(end.lastBottom <= end.listBottom + 1, c.name + ': the last finder row is reachable by scrolling (row bottom ' + end.lastBottom + ' vs list bottom ' + end.listBottom + ')');

      seen.push(c.name + ' root=' + home.rootFont + ' chips=' + home.chips.join('/') + ' rows=' + rows);
      await ctx.close();
    }
    // The units a headless browser cannot tell apart: with no browser chrome, vh, svh and dvh all resolve to the same
    // height, so the choice between them is asserted from the source instead. On a phone the URL bar makes vh the large
    // viewport, and a sheet capped in vh then runs past the visible area with its last rows under the bar.
    const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
    for (const [sel, want] of [['.vp-pal-list{max-height:', '46dvh'], ['#vpPal[open]', '12dvh'], ['.sc-help-card{background', '80dvh']]) {
      const i = html.indexOf(sel);
      assert.ok(i > 0, 'the source still carries ' + sel);
      assert.ok(html.slice(i, i + 600).includes(want), sel + ' caps in dvh (' + want + '), not in vh');
    }
    console.log('ok: ' + seen.join(' | '));
  } finally { await br.close(); srv.close(); }
})().catch((e) => { console.error('FAIL', (e && e.message || '').split('\n')[0]); process.exit(1); });

// Round 9950 (worker 5): the app's media queries, each measured in the state it claims to handle.
//
// The page carries 56 media queries over eleven feature families. This walks the emulable ones, asserts the emulation
// actually matched before measuring anything, and then asserts the app's own rule took effect:
//
//   prefers-reduced-motion: reduce     a chip's transition-duration is 0s (no-preference: 0.16s and up)
//   prefers-color-scheme: dark         the page background is the dark surface, rgb(19, 16, 18) (light: rgb(244, 241, 239))
//   forced-colors: active              the chip's border becomes the system colour, rgb(0, 0, 0)
//   prefers-contrast: more             the chip's border darkens to rgb(63, 57, 60)
//   pointer: coarse / fine             both match when emulated with and without a touch screen
//   hover: none                        matches on a touch screen
//   orientation: landscape             matches in a 568x320 viewport
//
// States the page has no rule for, measured and recorded rather than fixed: `prefers-reduced-transparency: reduce` is
// Safari-only - Chromium reports it unsupported, so the two rules written for it never apply here - and `print` has a
// single rule, so the page prints as it is drawn.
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

  const CASES = [
    { name: 'reduced motion', opts: { reducedMotion: 'reduce' }, query: '(prefers-reduced-motion: reduce)', read: 'transition', expect: (v) => v === '0s' },
    { name: 'motion allowed', opts: { reducedMotion: 'no-preference' }, query: '(prefers-reduced-motion: no-preference)', read: 'transition', expect: (v) => v !== '0s' },
    { name: 'dark scheme', opts: { colorScheme: 'dark' }, query: '(prefers-color-scheme: dark)', read: 'bg', expect: (v) => v === 'rgb(19, 16, 18)' },
    { name: 'light scheme', opts: { colorScheme: 'light' }, query: '(prefers-color-scheme: light)', read: 'bg', expect: (v) => v === 'rgb(244, 241, 239)' },
    { name: 'forced colors', opts: { forcedColors: 'active' }, query: '(forced-colors: active)', read: 'border', expect: (v) => v === 'rgb(0, 0, 0)' },
    { name: 'more contrast', opts: { contrast: 'more' }, query: '(prefers-contrast: more)', read: 'border', expect: (v) => v === 'rgb(63, 57, 60)' },
    { name: 'coarse pointer', opts: { hasTouch: true, isMobile: true }, query: '(pointer: coarse)', read: 'none', expect: () => true },
    { name: 'fine pointer', opts: {}, query: '(pointer: fine)', read: 'none', expect: () => true },
    { name: 'no hover', opts: { hasTouch: true, isMobile: true }, query: '(hover: none)', read: 'none', expect: () => true },
    { name: 'landscape', opts: { viewport: { width: 568, height: 320 } }, query: '(orientation: landscape)', read: 'none', expect: () => true }
  ];

  try {
    const seen = [];
    for (const c of CASES) {
      const ctx = await br.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block', ...c.opts });
      await ctx.route('**/*', (r) => r.request().url().startsWith(origin) ? r.continue() : r.abort());
      await ctx.addInitScript(() => { if (location.hostname !== '127.0.0.1') return; localStorage.setItem('vp-tour.v1', '1'); localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en' })); });
      const p = await ctx.newPage(); p.setDefaultTimeout(25000);
      await p.goto(origin + '/', { waitUntil: 'domcontentloaded' });
      await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
      await p.waitForTimeout(500);
      const got = await p.evaluate((cc) => {
        const chip = document.querySelector('.chip');
        const cs = chip ? getComputedStyle(chip) : null;
        return { matched: matchMedia(cc.query).matches, transition: cs ? cs.transitionDuration : null,
          bg: getComputedStyle(document.body).backgroundColor, border: cs ? cs.borderTopColor : null };
      }, { query: c.query });
      assert.equal(got.matched, true, c.name + ': the emulation matched ' + c.query + ' before anything was measured');
      const value = got[c.read] !== undefined ? got[c.read] : 'none';
      assert.ok(c.expect(value), c.name + ': the app\'s rule took effect (' + c.read + ' = ' + JSON.stringify(value) + ')');
      seen.push(c.name + ' ' + (c.read === 'none' ? 'matched' : c.read + '=' + value));
      await ctx.close();
    }
    console.log('ok: ' + seen.join(' | '));
  } finally { await br.close(); srv.close(); }
})().catch((e) => { console.error('FAIL', (e && e.message || '').split('\n')[0]); process.exit(1); });

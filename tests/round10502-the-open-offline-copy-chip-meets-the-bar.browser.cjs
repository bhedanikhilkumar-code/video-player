// Run with: node tests/round10502-the-open-offline-copy-chip-meets-the-bar.browser.cjs
//
// Worker 14, round 10502. Fifth component of the offline/update surface: the shelf row's "Open offline copy" chip
// (.offline-open432) - the control a person presses to reach something they already saved, which makes it the worst
// place for a small target or a missing focus ring.
//
// Measured: 46 px high in en, hi and gu (143 / 145 / 142 px wide), labels translated rather than English fallbacks;
// hover takes the border from rgba(255,255,255,0.6) to rgb(58,138,119) and lifts the chip 2 px with a shadow; active
// adds an inset teal ring; after a key press, focus() gives :focus-visible with a solid 3 px teal outline.
//
// The harness avoids one trap worth naming: pressing the chip actually opens the copy and repaints the row, so a
// mouse-up on the chip replaces the node the state readings came from. The active reading is taken with the button held
// down and the pointer moved away before release, and focus is measured on the repainted node.
//
// Shown able to fail, by name: delete the ".chip:hover { border-color: var(--teal); }" rule and the hover assertion
// fails; put the English label in the Gujarati entry and the language assertion fails.
const { chromium } = require('playwright');
const https = require('node:https');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const assert = require('node:assert/strict');

const root = path.resolve(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'application/javascript', '.png': 'image/png', '.json': 'application/json', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json', '.webp': 'image/webp', '.css': 'text/css' };
const CLIP = '/tmp/t.mp4';
const MIN = 44;

function serve(req, res) {
  const url = new URL(req.url, 'http://localhost');
  const file = path.join(root, url.pathname === '/' ? 'index.html' : decodeURIComponent(url.pathname));
  try {
    const b = fs.readFileSync(file);
    res.setHeader('content-type', TYPES[path.extname(file)] || 'application/octet-stream');
    res.setHeader('cache-control', 'no-cache');
    res.end(b);
  } catch (e) { res.statusCode = 404; res.end(); }
}
const read = (page) => page.evaluate(() => {
  const b = document.querySelector('.offline-open432');
  const r = b.getBoundingClientRect();
  const cs = getComputedStyle(b);
  return { label: b.textContent.trim(), w: Math.round(r.width), h: Math.round(r.height), border: cs.borderTopColor, transform: cs.transform, shadow: cs.boxShadow, disabled: b.disabled, hovered: b.matches(':hover') };
});

(async () => {
  if (!fs.existsSync(CLIP)) {
    execFileSync('ffmpeg', ['-v', 'error', '-y', '-f', 'lavfi', '-i', 'testsrc=size=64x64:rate=10', '-t', '1', '-pix_fmt', 'yuv420p', CLIP], { stdio: 'ignore' });
  }
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'vp-10502-'));
  const key = path.join(tmp, 'k.pem'), cert = path.join(tmp, 'c.pem');
  execFileSync('openssl', ['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-keyout', key, '-out', cert, '-days', '2',
    '-subj', '/CN=localhost', '-addext', 'subjectAltName=DNS:localhost'], { stdio: 'ignore' });
  const server = https.createServer({ key: fs.readFileSync(key), cert: fs.readFileSync(cert) }, serve);
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const origin = 'https://localhost:' + server.address().port;
  const browser = await chromium.launch({
    executablePath: '/usr/bin/google-chrome', headless: true,
    args: ['--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage', '--ignore-certificate-errors', '--allow-insecure-localhost'],
  });
  const seen = {};
  try {
    for (const lang of ['en', 'hi', 'gu']) {
      const ctx = await browser.newContext({ ignoreHTTPSErrors: true });
      await ctx.addInitScript((l) => {
        try {
          localStorage.setItem('vp-tour.v1', '1');
          localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: l, langPick360: true, lowFxHinted: true }));
          localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], later: [], hist: [] }));
        } catch (e) {}
      }, lang);
      const page = await ctx.newPage();
      await page.goto(origin + '/', { waitUntil: 'domcontentloaded', timeout: 60000 });
      await page.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 120000 });
      await page.evaluate(() => { document.getElementById('offlineShelf432').open = true; });
      await page.setInputFiles('#offlineFiles432', CLIP);
      await page.waitForTimeout(2500);

      const def = await read(page);
      assert.equal(def.h >= MIN, true, 'the chip must be at least ' + MIN + ' px tall in ' + lang + ': ' + JSON.stringify(def));
      assert.equal(def.w >= MIN, true, 'the chip must be at least ' + MIN + ' px wide in ' + lang + ': ' + JSON.stringify(def));
      assert.equal(def.disabled, false, 'the chip must be pressable in ' + lang + ': ' + JSON.stringify(def));
      seen[lang] = { label: def.label, h: def.h, w: def.w, border: def.border, shadow: def.shadow };

      let hovered = false;
      for (let i = 0; i < 4 && !hovered; i++) {
        await page.hover('.offline-open432');
        await page.waitForTimeout(350);
        hovered = await page.evaluate(() => document.querySelector('.offline-open432').matches(':hover'));
        if (!hovered) {
          const r = await page.evaluate(() => { const b = document.querySelector('.offline-open432'); b.scrollIntoView({ block: 'center' }); const q = b.getBoundingClientRect(); return { x: q.x + q.width / 2, y: q.y + q.height / 2 }; });
          await page.mouse.move(r.x, r.y);
          await page.waitForTimeout(350);
          hovered = await page.evaluate(() => document.querySelector('.offline-open432').matches(':hover'));
        }
      }
      assert.equal(hovered, true, 'the harness must actually hover the chip in ' + lang);
      const hov = await read(page);
      assert.notEqual(hov.border, def.border, 'hover must change the border colour in ' + lang + ': ' + JSON.stringify({ def: def.border, hov: hov.border }));

      const box = await page.evaluate(() => { const r = document.querySelector('.offline-open432').getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; });
      await page.mouse.move(box.x, box.y);
      await page.mouse.down();
      await page.waitForTimeout(250);
      const act = await read(page);
      await page.mouse.move(5, 5);
      await page.mouse.up();
      assert.notEqual(act.shadow, hov.shadow, 'the active state must be visible as well as the hover state in ' + lang + ': ' + JSON.stringify({ hov: hov.shadow.slice(0, 40), act: act.shadow.slice(0, 40) }));

      await page.keyboard.press('Shift');
      const foc = await page.evaluate(() => { const b = document.querySelector('.offline-open432'); b.focus(); const cs = getComputedStyle(b); return { active: document.activeElement === b, fv: b.matches(':focus-visible'), outline: cs.outlineStyle + ' ' + cs.outlineWidth + ' ' + cs.outlineColor }; });
      assert.equal(foc.active, true, 'the chip must take keyboard focus in ' + lang + ': ' + JSON.stringify(foc));
      assert.equal(foc.fv, true, 'keyboard focus must be :focus-visible in ' + lang + ': ' + JSON.stringify(foc));
      assert.match(foc.outline, /^solid [2-9]px/, 'the keyboard focus ring must be drawn in ' + lang + ': ' + JSON.stringify(foc));
      seen[lang].focus = foc.outline;
      await ctx.close();
    }
    assert.notEqual(seen.hi.label, seen.en.label, 'the Hindi label must be translated: ' + JSON.stringify(seen.hi.label));
    assert.notEqual(seen.gu.label, seen.en.label, 'the Gujarati label must be translated: ' + JSON.stringify(seen.gu.label));
    console.log('the open-offline-copy chip meets the bar: ' + JSON.stringify({ size: { en: [seen.en.w, seen.en.h], hi: [seen.hi.w, seen.hi.h], gu: [seen.gu.w, seen.gu.h] }, labels: { en: seen.en.label, hi: seen.hi.label, gu: seen.gu.label }, focus: seen.en.focus }));
  } finally {
    await browser.close();
    await new Promise(r => server.close(r));
    fs.rmSync(tmp, { recursive: true, force: true });
  }
})().catch(e => { console.error(String(e && e.message || e).slice(0, 400)); process.exitCode = 1; });

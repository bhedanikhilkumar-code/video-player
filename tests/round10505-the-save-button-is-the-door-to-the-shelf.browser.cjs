// Run with: node tests/round10505-the-save-button-is-the-door-to-the-shelf.browser.cjs
//
// Worker 14, round 10505. Eighth component of the offline/update surface: the shelf's "Save device files offline"
// button (#offlinePick432), the door to the whole shelf.
//
// Measured on an EMPTY shelf, in en, hi and gu: visible, enabled, 46 px high (180 / 225 / 209 px wide), labels
// translated rather than English fallbacks; hover takes the border to rgb(58,138,119); keyboard focus gives a solid 3 px
// outline. Pressing it with a file lands one copy and the status line says "Saved: 1...". A door that is shut when the
// shelf is empty would lock a person out of the only way to add a copy, which is why the empty case is the one this
// round pins.
//
// Shown able to fail, by name: disable the button on an empty shelf and the "pressable when the shelf is empty"
// assertion fails; delete the .chip:hover rule and the hover assertion fails.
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
  try { const b = fs.readFileSync(file); res.setHeader('content-type', TYPES[path.extname(file)] || 'application/octet-stream'); res.setHeader('cache-control', 'no-cache'); res.end(b); }
  catch (e) { res.statusCode = 404; res.end(); }
}
const read = (page) => page.evaluate(() => {
  const b = document.getElementById('offlinePick432');
  const r = b.getBoundingClientRect();
  const cs = getComputedStyle(b);
  return { label: b.textContent.trim(), w: Math.round(r.width), h: Math.round(r.height), border: cs.borderTopColor, shadow: cs.boxShadow, disabled: b.disabled, visible: r.width > 0 && r.height > 0 };
});
const rows = (page) => page.evaluate(() => document.querySelectorAll('#offlineRows432 article').length);
(async () => {
  if (!fs.existsSync(CLIP)) execFileSync('ffmpeg', ['-v','error','-y','-f','lavfi','-i','testsrc=size=64x64:rate=10','-t','1','-pix_fmt','yuv420p',CLIP], { stdio: 'ignore' });
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'vp-10505-'));
  const key = path.join(tmp, 'k.pem'), cert = path.join(tmp, 'c.pem');
  execFileSync('openssl', ['req','-x509','-newkey','rsa:2048','-nodes','-keyout',key,'-out',cert,'-days','2','-subj','/CN=localhost','-addext','subjectAltName=DNS:localhost'], { stdio: 'ignore' });
  const server = https.createServer({ key: fs.readFileSync(key), cert: fs.readFileSync(cert) }, serve);
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const origin = 'https://localhost:' + server.address().port;
  const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox','--disable-gpu','--disable-dev-shm-usage','--ignore-certificate-errors','--allow-insecure-localhost'] });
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
      await page.waitForTimeout(400);
      const empty = await read(page);
      assert.equal(await rows(page), 0, 'the shelf must be empty for this reading in ' + lang);
      assert.equal(empty.visible, true, 'the door must be on screen on an empty shelf in ' + lang + ': ' + JSON.stringify(empty));
      assert.equal(empty.disabled, false, 'the door must be pressable on an empty shelf in ' + lang + ': ' + JSON.stringify(empty));
      assert.equal(empty.h >= MIN, true, 'the door must be at least ' + MIN + ' px tall in ' + lang + ': ' + JSON.stringify(empty));
      assert.equal(empty.w >= MIN, true, 'the door must be at least ' + MIN + ' px wide in ' + lang + ': ' + JSON.stringify(empty));
      let hovered = false;
      for (let i = 0; i < 4 && !hovered; i++) {
        await page.hover('#offlinePick432');
        await page.waitForTimeout(350);
        hovered = await page.evaluate(() => document.getElementById('offlinePick432').matches(':hover'));
        if (!hovered) {
          const q = await page.evaluate(() => { const b = document.getElementById('offlinePick432'); b.scrollIntoView({ block: 'center' }); const r = b.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; });
          await page.mouse.move(q.x, q.y);
          await page.waitForTimeout(350);
          hovered = await page.evaluate(() => document.getElementById('offlinePick432').matches(':hover'));
        }
      }
      assert.equal(hovered, true, 'the harness must actually hover the door in ' + lang);
      const hov = await read(page);
      assert.notEqual(hov.border, empty.border, 'hover must change the border colour in ' + lang + ': ' + JSON.stringify({ def: empty.border, hov: hov.border }));
      await page.keyboard.press('Shift');
      const foc = await page.evaluate(() => { const b = document.getElementById('offlinePick432'); b.focus(); const cs = getComputedStyle(b); return { active: document.activeElement === b, fv: b.matches(':focus-visible'), outline: cs.outlineStyle + ' ' + cs.outlineWidth }; });
      assert.equal(foc.active, true, 'the door must take keyboard focus in ' + lang + ': ' + JSON.stringify(foc));
      assert.equal(foc.fv, true, 'keyboard focus must be :focus-visible in ' + lang + ': ' + JSON.stringify(foc));
      assert.match(foc.outline, /^solid [2-9]px/, 'the focus ring must be drawn in ' + lang + ': ' + JSON.stringify(foc));
      await page.setInputFiles('#offlineFiles432', CLIP);
      await page.waitForTimeout(2500);
      const saved = await rows(page);
      const status = await page.evaluate(() => document.getElementById('offlineStatus432').textContent.trim());
      assert.equal(saved, 1, 'pressing the door must land the copy in ' + lang + ': ' + JSON.stringify({ saved, status }));
      assert.ok(status.length > 0, 'the status must report the save in ' + lang + ': ' + JSON.stringify(status));
      seen[lang] = { label: empty.label, w: empty.w, h: empty.h, status: status.slice(0, 40) };
      await ctx.close();
    }
    assert.notEqual(seen.hi.label, seen.en.label, 'the door label must be translated into hi: ' + JSON.stringify(seen.hi.label));
    assert.notEqual(seen.gu.label, seen.en.label, 'the door label must be translated into gu: ' + JSON.stringify(seen.gu.label));
    console.log('the save button is the door to the shelf: ' + JSON.stringify({ size: { en: [seen.en.w, seen.en.h], hi: [seen.hi.w, seen.hi.h], gu: [seen.gu.w, seen.gu.h] }, labels: { en: seen.en.label, hi: seen.hi.label, gu: seen.gu.label }, status: seen.en.status }));
  } finally {
    await browser.close();
    await new Promise(r => server.close(r));
    fs.rmSync(tmp, { recursive: true, force: true });
  }
})().catch(e => { console.error(String(e && e.message || e).slice(0, 400)); process.exitCode = 1; });

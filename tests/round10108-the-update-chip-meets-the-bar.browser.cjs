// Run with: node tests/round10108-the-update-chip-meets-the-bar.browser.cjs
//
// Worker 14, round 10108. The update chip is one of the two controls a person meets at their worst moment with this
// app, so it has to meet the app's own bar: a 44-pixel target, both pointer states, keyboard focus that can be seen,
// and English plus Hindi and Gujarati. This measures all four and pins them.
//
// Measured before writing this test: 46 px high in all three languages (178 / 107 / 112 px wide); the label and the
// offline answer are translated, not English fallbacks; hover takes the border from white to teal and lifts the chip
// 2 px with a shadow; active adds an inset teal ring; after a key press, focus() gives :focus-visible with a solid
// 3 px teal outline at -3 px offset.
//
// Shown able to fail, by name, both measured: delete the ".chip:hover { border-color: var(--teal); }" rule from
// index.html and assertion 3 fails with the border unchanged; shrink the winning rule - the ".chip { min-height: 46px;
// padding: 8px 16px; ... }" block - to min-height 20px / padding 2px 4px and assertion 1 fails on the height. A first
// attempt changed a different ".chip" rule and the chip stayed 46 px, which is how a mutation that wins no cascade
// proves nothing.
const { chromium } = require('playwright');
const https = require('node:https');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const assert = require('node:assert/strict');

const root = path.resolve(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'application/javascript', '.png': 'image/png', '.json': 'application/json', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json', '.webp': 'image/webp', '.css': 'text/css' };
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
  const b = document.getElementById('updateCheckBtn');
  const r = b.getBoundingClientRect();
  const cs = getComputedStyle(b);
  return {
    label: b.textContent.trim(), w: Math.round(r.width), h: Math.round(r.height),
    border: cs.borderTopColor, shadow: cs.boxShadow, transform: cs.transform,
    outline: cs.outlineStyle + ' ' + cs.outlineWidth + ' ' + cs.outlineColor + ' off ' + cs.outlineOffset,
    fv: b.matches(':focus-visible'), disabled: b.disabled,
  };
});

(async () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'vp-10108-'));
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
  const open = async (lang) => {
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
    await page.evaluate(() => { const a = document.querySelector('a.feat[href="#help"]'); if (a) a.click(); });
    await page.waitForTimeout(800);
    await page.evaluate(() => { document.querySelectorAll('details').forEach(d => { d.open = true; }); document.getElementById('updateCheckBtn').scrollIntoView({ block: 'center' }); });
    await page.waitForTimeout(300);
    return { ctx, page };
  };
  try {
    // 1 and 2: the target size and the three languages.
    const seen = {};
    for (const lang of ['en', 'hi', 'gu']) {
      const { ctx, page } = await open(lang);
      const base = await read(page);
      seen[lang] = base;
      assert.equal(base.h >= MIN, true, 'the chip must be at least ' + MIN + ' px tall in ' + lang + ': ' + JSON.stringify(base));
      assert.equal(base.w >= MIN, true, 'the chip must be at least ' + MIN + ' px wide in ' + lang + ': ' + JSON.stringify(base));
      assert.equal(base.disabled, false, 'the chip must be pressable in ' + lang + ': ' + JSON.stringify(base));
      assert.ok(base.label.length > 0, 'the chip must have a label in ' + lang);
      await page.evaluate(() => document.getElementById('updateCheckBtn').click());
      await page.waitForTimeout(1200);
      const msg = await page.evaluate(() => (document.getElementById('updateCheckMsg') || {}).textContent || '');
      assert.ok(msg.length > 0, 'the chip must answer in ' + lang);
      seen[lang].msg = msg;
      await ctx.close();
    }
    assert.notEqual(seen.hi.label, seen.en.label, 'the Hindi label must be translated, not an English fallback: ' + JSON.stringify(seen.hi.label));
    assert.notEqual(seen.gu.label, seen.en.label, 'the Gujarati label must be translated, not an English fallback: ' + JSON.stringify(seen.gu.label));
    assert.notEqual(seen.hi.msg, seen.en.msg, 'the Hindi answer must be translated: ' + JSON.stringify(seen.hi.msg));
    assert.notEqual(seen.gu.msg, seen.en.msg, 'the Gujarati answer must be translated: ' + JSON.stringify(seen.gu.msg));

    // 3, 4 and 5: the pointer and keyboard states, on the English page.
    const { ctx, page } = await open('en');
    const def = await read(page);
    // Put the pointer on the chip and confirm the browser agrees it is hovered, retrying after the layout settles: the
    // Help card is long and the chip moves when it is opened.
    let hovered = false;
    for (let i = 0; i < 4 && !hovered; i++) {
      await page.hover('#updateCheckBtn');
      await page.waitForTimeout(350);
      hovered = await page.evaluate(() => document.getElementById('updateCheckBtn').matches(':hover'));
      if (!hovered) {
        const r = await page.evaluate(() => { const b = document.getElementById('updateCheckBtn'); b.scrollIntoView({ block: 'center' }); const q = b.getBoundingClientRect(); return { x: q.x + q.width / 2, y: q.y + q.height / 2 }; });
        await page.mouse.move(r.x, r.y);
        await page.waitForTimeout(350);
        hovered = await page.evaluate(() => document.getElementById('updateCheckBtn').matches(':hover'));
      }
    }
    assert.equal(hovered, true, 'the harness must actually hover the chip before reading the hover state');
    const hov = await read(page);
    assert.notEqual(hov.border, def.border, 'hover must change the border colour: ' + JSON.stringify({ def: def.border, hov: hov.border }));
    const box = await page.evaluate(() => { const r = document.getElementById('updateCheckBtn').getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; });
    await page.mouse.move(box.x, box.y);
    await page.mouse.down();
    await page.waitForTimeout(250);
    const act = await read(page);
    await page.mouse.up();
    assert.notEqual(act.shadow, hov.shadow, 'the active state must be visible as well as the hover state: ' + JSON.stringify({ hov: hov.shadow.slice(0, 60), act: act.shadow.slice(0, 60) }));
    await page.keyboard.press('Shift');
    const foc = await page.evaluate(() => { const b = document.getElementById('updateCheckBtn'); b.focus(); const cs = getComputedStyle(b); return { active: document.activeElement === b, fv: b.matches(':focus-visible'), outline: cs.outlineStyle + ' ' + cs.outlineWidth + ' ' + cs.outlineColor }; });
    assert.equal(foc.active, true, 'the chip must take keyboard focus: ' + JSON.stringify(foc));
    assert.equal(foc.fv, true, 'keyboard focus must be :focus-visible: ' + JSON.stringify(foc));
    assert.match(foc.outline, /^solid [2-9]px/, 'the keyboard focus ring must be drawn: ' + JSON.stringify(foc));

    console.log('the update chip meets the bar: ' + JSON.stringify({ size: { en: seen.en.h, hi: seen.hi.h, gu: seen.gu.h }, labels: { en: seen.en.label, hi: seen.hi.label, gu: seen.gu.label }, messages: { hi: seen.hi.msg.slice(0, 30), gu: seen.gu.msg.slice(0, 30) }, hoverBorder: [def.border, hov.border], active: act.shadow.slice(0, 40), focus: foc }));
    await ctx.close();
  } finally {
    await browser.close();
    await new Promise(r => server.close(r));
    fs.rmSync(tmp, { recursive: true, force: true });
  }
})().catch(e => { console.error(String(e && e.message || e).slice(0, 400)); process.exitCode = 1; });

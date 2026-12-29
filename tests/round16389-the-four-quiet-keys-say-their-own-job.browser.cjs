// GUARD-BUDGET: 120 s
// Round 16389 (w4): four keys did nothing at all with a link open - N, P, Y and Q are queue and copy keys that aim at
// a saved YouTube video. Each now says its own job. This guard serves the app and a clip from its own loopback server,
// opens the clip through the app's own direct-link row, and checks each key says its own sentence, that none of them
// changes a state (no queue, no clipboard, no picture-in-picture), and that the reader can be seen to fail.
const assert = require('node:assert');
const http = require('node:http');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { chromium } = require('playwright');
const root = path.join(__dirname, '..');
console.log('tree ' + root);

const CLIP = Buffer.from('__CLIP__', 'base64');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.webm': 'video/webm' };
function serve() {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      const url = decodeURIComponent((req.url || '/').split('?')[0]);
      if (url === '/clip.webm') { res.writeHead(200, { 'Content-Type': 'video/webm', 'Content-Length': CLIP.length, 'Access-Control-Allow-Origin': '*' }); res.end(CLIP); return; }
      const file = path.join(root, url === '/' ? 'index.html' : url);
      if (!file.startsWith(root) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404); res.end('no'); return; }
      res.writeHead(200, { 'Content-Type': TYPES[path.extname(file)] || 'application/octet-stream' });
      fs.createReadStream(file).pipe(res);
    });
    server.listen(0, '127.0.0.1', () => resolve(server));
  });
}

(async () => {
  const server = await serve();
  const port = server.address().port;
  const app = 'http://127.0.0.1:' + port + '/index.html';
  const clip = 'http://127.0.0.1:' + port + '/clip.webm';
  const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox', '--disable-gpu', '--autoplay-policy=no-user-gesture-required'] });
  const ctx = await browser.newContext({ serviceWorkers: 'block', viewport: { width: 1280, height: 900 }, permissions: ['clipboard-read', 'clipboard-write'] });
  // the first-run tour and tips are dismissed before the page ever paints, so nothing can swallow a click
  await ctx.addInitScript(() => { try { localStorage.setItem('vp-tour.v1', '1'); localStorage.setItem('vp-tips-off.v1', '1'); localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en' })); } catch (e) {} });
  const page = await ctx.newPage();
  const state = () => page.evaluate(() => {
    const v = document.querySelector('video#lpVideo');
    const lib = (() => { try { const o = JSON.parse(localStorage.getItem('vp-library.v1') || 'null'); return o ? { q: (o.queue || []).length, f: (o.favs || []).length, l: (o.later || []).length } : null; } catch (e) { return null; } })();
    return { ready: v ? v.readyState : -1, src: v ? (v.currentSrc || v.src || '') : '', local: window.__vpSourceLocal, paused: v ? v.paused : null,
      pip: !!(document.pictureInPictureElement), lib, t: v ? Math.round(v.currentTime * 10) / 10 : null };
  });
  const toastText = () => page.evaluate(() => { const t = document.getElementById('vpToast'); if (!t) return null; return { vis: !!t.getClientRects().length, text: (t.textContent || '').trim() }; });
  const watchToast = () => page.evaluate(() => {
    window.__toasts = [];
    const t = document.getElementById('vpToast');
    if (!t) return false;
    t.className = ''; t.textContent = '';
    if (window.__toastMo) window.__toastMo.disconnect();
    window.__toastMo = new MutationObserver(() => { const x = (t.textContent || '').trim(); if (x) window.__toasts.push(x); });
    window.__toastMo.observe(t, { subtree: true, childList: true, characterData: true });
    return true;
  });
  const toastSaid = async (want) => {
    for (let i = 0; i < 10; i++) {
      const got = await page.evaluate((w) => (window.__toasts || []).some((x) => x.indexOf(w) !== -1), want);
      if (got) return true;
      await page.waitForTimeout(250);
    }
    return false;
  };
  const press = async (k) => { await page.evaluate(() => { if (document.activeElement) document.activeElement.blur(); document.body.focus(); }); await page.keyboard.press(k); await page.waitForTimeout(500); };

  try {
    await page.goto(app);
    await page.waitForTimeout(1500);
    await page.evaluate(() => { const x = [...document.querySelectorAll('button, a')].find((e) => /keep english/i.test(e.innerText || '')); if (x) x.click(); });
    await page.waitForTimeout(700);
    for (let i = 0; i < 6; i++) {
      const gone = await page.evaluate(() => { const o = document.getElementById('tourOverlay'); if (!o || !o.getClientRects().length) return true; const s = [...o.querySelectorAll('button')].find((y) => /^\s*skip\s*$/i.test(y.innerText || '')); if (s) s.click(); return false; });
      if (gone) break;
      await page.waitForTimeout(350);
    }
    // the tour can still be up on a slow boot: wait for it to go before driving the link row
    for (let i = 0; i < 20; i++) {
      const up = await page.evaluate(() => { const o = document.getElementById('tourOverlay'); return !!(o && o.getClientRects().length); });
      if (!up) break;
      await page.evaluate(() => { const o = document.getElementById('tourOverlay'); const s = o && [...o.querySelectorAll('button')].find((y) => /^\s*skip\s*$/i.test(y.innerText || '')); if (s) s.click(); });
      await page.waitForTimeout(250);
    }
    // the link row is filled the way a person fills it (real input events), and the row is asked again if the clip
    // does not arrive - a slow boot can swallow the first ask
    for (let i = 0; i < 20; i++) {
      const up = await page.evaluate(() => { const o = document.getElementById('tourOverlay'); return !!(o && o.getClientRects().length); });
      if (!up) break;
      await page.evaluate(() => { const o = document.getElementById('tourOverlay'); const s = o && [...o.querySelectorAll('button')].find((y) => /^\s*skip\s*$/i.test(y.innerText || '')); if (s) s.click(); });
      await page.waitForTimeout(250);
    }
    await page.waitForSelector('#lpLinkIn303', { timeout: 15000 });
    const ask = async () => {
      await page.evaluate((c) => { const i = document.getElementById('lpLinkIn303'); if (i) { i.value = c; i.dispatchEvent(new Event('input', { bubbles: true })); } const b = document.getElementById('lpLinkGo303'); if (b) b.click(); }, clip);
    };
    await ask();
    let loaded = await state();
    const isLink = (s) => s && s.src && s.src.indexOf('/clip.webm') !== -1 && s.local === false;
    for (let i = 0; i < 40 && !isLink(loaded); i++) {
      await page.waitForTimeout(250);
      loaded = await state();
      if (i === 10 || i === 25) await ask();
    }
    // the app's own two signs that a link is open: the clip's url in the player and its own "this is not a device file"
    // flag. Whether the bytes have finished decoding is not part of the state under test.
    assert(loaded && loaded.src && loaded.src.indexOf('/clip.webm') !== -1, 'the direct-link row did not put the link in the player: ' + JSON.stringify(loaded && loaded.src).slice(0, 80));
    assert.strictEqual(loaded.local, false, 'the app called a link a device file');
    await page.evaluate(() => navigator.clipboard.writeText('guard-clip-sentinel').catch(() => {}));

    const CASES = [
      ['n', 'Next in the queue needs a YouTube video.'],
      ['p', 'Previous in the queue needs a YouTube video.'],
      ['y', 'Copying the link needs a YouTube video.'],
      ['q', 'Finding the video in the queue needs a YouTube video.'],
    ];
    for (const [key, sentence] of CASES) {
      const before = await state();
      await watchToast();
      await press(key);
      const after = await state();
      const said = await toastText();
      assert(await toastSaid(sentence), key + ' did not say its own job with a link open: ' + JSON.stringify(said));
      assert.strictEqual(JSON.stringify(after.lib), JSON.stringify(before.lib), key + ' changed a library list with a link open');
      assert.strictEqual(after.pip, false, key + ' opened picture in picture with a link open');
      assert.strictEqual(after.paused, before.paused, key + ' changed playback with a link open');
      const clipNow = await page.evaluate(() => navigator.clipboard.readText().catch(() => '')).catch(() => '');
      assert.strictEqual(clipNow, 'guard-clip-sentinel', key + ' put something on the clipboard with a link open: ' + JSON.stringify(clipNow).slice(0, 50));
    }

    // the probe: the line reader is shown able to fail
    const probeToast = await page.evaluate(() => { const t = document.getElementById('vpToast'); if (!t) return 'absent'; const was = t.textContent; t.textContent = 'guard probe line'; const got = (document.getElementById('vpToast').textContent || '').trim(); t.textContent = was; return got; });
    assert.strictEqual(probeToast, 'guard probe line', 'the toast reader cannot see a line, so the four checks cannot fail');
    console.log('N, P, Y and Q each say their own job with a link open, and none of them changes a state');
  } finally {
    await browser.close();
    server.close();
  }
})().catch((e) => { console.error(e && e.stack || e); process.exit(1); });

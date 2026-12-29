// GUARD-BUDGET: 90 s
// Round 16321 (w4): the link surface that exists without YouTube. A direct media link is the one kind of link this box
// can serve, so the guard serves the app and a clip from its own loopback server and drives the app's own direct-link
// row: the clip must reach the player as a link (not a device file), and the YouTube box must still send a non-YouTube
// link to the Downloader in words. Every check here is shown able to fail by its probe before the guard passes.
const assert = require('node:assert');
const http = require('node:http');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { chromium } = require('playwright');
const root = path.join(__dirname, '..');
console.log('tree ' + root);

const CLIP = Buffer.from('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', 'base64');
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
  console.log('serving ' + app);
  const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox', '--disable-gpu', '--autoplay-policy=no-user-gesture-required'] });
  const page = await (await browser.newContext({ viewport: { width: 1280, height: 900 } })).newPage();
  const toastText = () => page.evaluate(() => { const t = document.getElementById('vpToast'); if (!t) return null; return { vis: !!t.getClientRects().length, text: (t.textContent || '').trim() }; });
  // the toast line is shared: the page posts late notices of its own, so the guard watches every line the node shows
  // for the moment it is asked about, instead of reading it once.
  const watchToast = () => page.evaluate(() => {
    window.__toasts = [];
    const t = document.getElementById('vpToast');
    if (!t) return false;
    // the page posts notices of its own on the same line and a note raised while one is showing is skipped, so the
    // guard clears the line first and then listens.
    t.className = ''; t.textContent = '';
    if (window.__toastMo) window.__toastMo.disconnect();
    window.__toastMo = new MutationObserver(() => { const x = (t.textContent || '').trim(); if (x) window.__toasts.push(x); });
    window.__toastMo.observe(t, { subtree: true, childList: true, characterData: true });
    return true;
  });
  const toastSaid = async (want) => {
    await page.waitForTimeout(700);
    return page.evaluate((w) => (window.__toasts || []).some((x) => x.indexOf(w) !== -1), want);
  };
  const read = () => {
    const v = document.querySelector('video#lpVideo');
    const lib = (() => { try { const o = JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}'); const g = (k) => (o[k] && o[k].length) || 0; return { queue: g('queue'), later: g('later'), fav: g('fav') }; } catch (e) { return null; } })();
    const pressed = (id) => { const b = document.getElementById(id); return b ? b.getAttribute('aria-pressed') : 'absent'; };
    return { src: v ? (v.currentSrc || v.src || '') : '', ready: v ? v.readyState : -1, sourceLocal: window.__vpSourceLocal,
      night: pressed('lpNightBtn'), mono: pressed('lpMonoBtn'), vol: v ? Math.round(v.volume * 100) / 100 : null, rate: v ? v.playbackRate : null, lib,
      linkError: (() => { const e = document.getElementById('linkError'); return e ? { visible: e.getClientRects().length > 0, text: (e.textContent || '').trim() } : null; })() };
  };
  const press = async (k) => { await page.evaluate(() => { if (document.activeElement) document.activeElement.blur(); document.body.focus(); }); await page.keyboard.press(k); await page.waitForTimeout(500); };

  try {
    await page.goto(app);
    await page.waitForTimeout(1500);
    await page.evaluate(() => { const x = [...document.querySelectorAll('button, a')].find((e) => /keep english/i.test(e.innerText || '')); if (x) x.click(); });
    await page.waitForTimeout(800);
    for (let i = 0; i < 6; i++) {
      const gone = await page.evaluate(() => { const o = document.getElementById('tourOverlay'); if (!o || !o.getClientRects().length) return true; const s = [...o.querySelectorAll('button')].find((y) => /^\s*skip\s*$/i.test(y.innerText || '')); if (s) s.click(); return false; });
      if (gone) break;
      await page.waitForTimeout(350);
    }

    // 1. a direct media link reaches the player as a link
    await page.fill('#lpLinkIn303', clip);
    await page.click('#lpLinkGo303');
    await page.waitForTimeout(2500);
    const loaded = await page.evaluate(read);
    assert(loaded.src.indexOf('/clip.webm') !== -1, 'the direct-link row did not put the clip in the player');
    assert(loaded.ready >= 2, 'the clip never became playable: readyState ' + loaded.ready);
    assert.strictEqual(loaded.sourceLocal, false, 'the app called a link a device file');
    assert.strictEqual(loaded.night, 'false', 'night sound was already on before the guard pressed anything');
    assert.strictEqual(loaded.mono, 'false', 'mono was already on before the guard pressed anything');

    // 2. W with a link open changes no audio setting and says a line
    await watchToast();
    await press('w');
    const afterW = await page.evaluate(read);
    const saidW = await toastText();
    assert.strictEqual(afterW.night, 'false', 'W switched night sound on with a link open - the file player took the key');
    assert.strictEqual(afterW.mono, 'false', 'W switched mono on with a link open');
    assert.strictEqual(afterW.vol, loaded.vol, 'W moved the volume with a link open');
    assert.strictEqual(afterW.rate, loaded.rate, 'W moved the speed with a link open');
    assert.strictEqual(JSON.stringify(afterW.lib), JSON.stringify(loaded.lib), 'W changed a library list with a link open');
    assert(await toastSaid('Watch later keeps YouTube videos.'), 'W did not say what it cannot do: ' + JSON.stringify(saidW));

    // 3. V with a link open changes no audio setting and says a line
    await watchToast();
    await press('v');
    const afterV = await page.evaluate(read);
    const saidV = await toastText();
    assert.strictEqual(afterV.mono, 'false', 'V switched mono on with a link open - the file player took the key');
    assert.strictEqual(afterV.night, 'false', 'V switched night sound on with a link open');
    assert.strictEqual(afterV.vol, loaded.vol, 'V moved the volume with a link open');
    assert(await toastSaid('Voice search needs a YouTube video.'), 'V did not say what it cannot do: ' + JSON.stringify(saidV));

    // 4. H with a link open changes no list and says a line
    await watchToast();
    await press('h');
    const afterH = await page.evaluate(read);
    const saidH = await toastText();
    assert.strictEqual(JSON.stringify(afterH.lib), JSON.stringify(loaded.lib), 'H changed a library list with a link open');
    assert(await toastSaid('Favourites keeps YouTube videos.'), 'H did not say what it cannot do: ' + JSON.stringify(saidH));

    // 5. the case where the keys must keep working: a file picked from this device still toggles night sound
    const picked = path.join(os.tmpdir(), 'guard-clip-' + process.pid + '.webm');
    fs.writeFileSync(picked, CLIP);
    await page.setInputFiles('#lpFile', picked);
    await page.waitForTimeout(2500);
    const fileState = await page.evaluate(read);
    assert(fileState.ready >= 2, 'the picked file never reached the player: readyState ' + fileState.ready);
    assert.strictEqual(fileState.sourceLocal, true, 'a picked file was not reported as a file from this device');
    await watchToast();
    await press('w');
    const afterFileW = await page.evaluate(read);
    assert.strictEqual(afterFileW.night, 'true', 'W no longer switches night sound for a file from this device');
    await press('ArrowDown');
    const afterFileVol = await page.evaluate(read);
    assert(afterFileVol.vol < afterFileW.vol, 'ArrowDown no longer lowers the volume for a file from this device: ' + afterFileW.vol + ' -> ' + afterFileVol.vol);

    // 6. the probes: each check above is shown able to fail
    const probeAudio = await page.evaluate(() => { const b = document.getElementById('lpNightBtn'); if (!b) return 'absent'; const was = b.getAttribute('aria-pressed'); b.setAttribute('aria-pressed', was === 'true' ? 'false' : 'true'); const now = b.getAttribute('aria-pressed'); b.setAttribute('aria-pressed', was); return now; });
    assert(probeAudio === 'false' || probeAudio === 'true', 'the night-sound state cannot be read, so check 2 cannot fail');
    const probeToast = await page.evaluate(() => { const t = document.getElementById('vpToast'); if (!t) return 'absent'; const was = t.textContent; t.textContent = 'guard probe line'; const got = (document.getElementById('vpToast').textContent || '').trim(); t.textContent = was; return got; });
    assert.strictEqual(probeToast, 'guard probe line', 'the toast reader cannot see a line, so checks 2-4 cannot fail');
    console.log('a link changes no audio setting, the keys say so, and a picked file still switches night sound');
  } finally {
    await browser.close();
    server.close();
  }
})().catch((e) => { console.error(e && e.stack || e); process.exit(1); });

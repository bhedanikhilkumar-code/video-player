// Round 17681 (w14): with the network cut, the app still comes up from its cache, says what a network action could not
// do, and keeps an edit made offline.
//
// The app registers /sw.js only when the page is https (index.html), so this guard serves the tree's own build over a
// self-signed https server and lets the worker take control. Then it cuts the network and asks three things of the app:
// the shell still comes up from the cache, a download press says the server could not be reached instead of going quiet,
// and a note typed offline is saved and is still there after a reload. Measured on the base: all three hold, which is why
// this is a guard and not a fix - the area had no coverage at all.
const assert = require('node:assert');
const { spawn, spawnSync } = require('node:child_process');
const https = require('node:https');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');
const TMP = path.join(ROOT, '.sw-offline-17681-' + process.pid);
const KEY = path.join(TMP, 'key.pem');
const CRT = path.join(TMP, 'cert.pem');
const DIR = path.join(TMP, 'site');

const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.json': 'application/json', '.css': 'text/css', '.map': 'application/json', '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.svg': 'image/svg+xml', '.ico': 'image/x-icon' };

function bundleName(html) {
  const m = html.match(/app-1\.[0-9a-f]{10}\.js/);
  assert.ok(m, 'the document names an app-1 bundle');
  return m[0];
}

function rewrite(files, from, to) {
  for (const f of files) {
    const p = path.join(DIR, f);
    if (!fs.existsSync(p)) continue;
    fs.writeFileSync(p, fs.readFileSync(p, 'utf8').split(from).join(to));
  }
}

(async () => {
  fs.rmSync(TMP, { recursive: true, force: true });
  fs.mkdirSync(TMP, { recursive: true });
  const gen = spawnSync('openssl', ['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-keyout', KEY, '-out', CRT, '-days', '1', '-subj', '/CN=localhost'], { encoding: 'utf8' });
  assert.equal(gen.status, 0, 'a self-signed certificate is generated: ' + String(gen.stderr || '').split('\n')[0]);

  const build = spawnSync('node', ['scripts/package-static.mjs'], { cwd: ROOT, encoding: 'utf8', timeout: 240000 });
  assert.equal(build.status, 0, 'the static build runs: ' + String(build.stderr || build.stdout).split('\n').slice(-3).join(' '));
  const dist = path.join(ROOT, 'dist');
  const built = fs.existsSync(path.join(dist, 'index.html')) ? dist : path.join(dist, 'video-player');
  fs.cpSync(built, DIR, { recursive: true });

  const before = bundleName(fs.readFileSync(path.join(DIR, 'index.html'), 'utf8'));
  assert.ok(fs.existsSync(path.join(DIR, before)), 'the build carries the bundle its document names: ' + before);

  const server = https.createServer({ key: fs.readFileSync(KEY), cert: fs.readFileSync(CRT) }, (req, res) => {
    let p = decodeURIComponent(req.url.split('?')[0]);
    if (p.endsWith('/')) p += 'index.html';
    const full = path.join(DIR, p);
    if (!full.startsWith(DIR) || !fs.existsSync(full) || fs.statSync(full).isDirectory()) { res.statusCode = 404; res.end('not found'); return; }
    res.setHeader('content-type', types[path.extname(full)] || 'application/octet-stream');
    fs.createReadStream(full).pipe(res);
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const base = 'https://localhost:' + server.address().port + '/';

  const { chromium } = require('playwright');
  const browser = await chromium.launch({ headless: true, args: ['--no-sandbox', '--ignore-certificate-errors'], executablePath: fs.existsSync('/usr/bin/google-chrome') ? '/usr/bin/google-chrome' : undefined });
  try {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'allow' });
    const page = await ctx.newPage();
    // a returning visitor's device already has a library row, written before the app boots
    await page.addInitScript(() => {
      try {
        if (sessionStorage.getItem('offline-probe-seeded')) return;
        sessionStorage.setItem('offline-probe-seeded', '1');
        localStorage.setItem('vp-tour.v1', '1');
        localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
        localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [{ id: 'probexxxxxx', title: 'Probe video', dur: 60, url: 'https://vimeo.com/151515151' }], favs: [], later: [], hist: [] }));
      } catch (e) {}
    });
    await page.goto(base, { waitUntil: 'domcontentloaded', timeout: 45000 });
    await page.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 45000 });
    await page.waitForFunction(() => !!(navigator.serviceWorker && navigator.serviceWorker.controller), null, { timeout: 20000 }).catch(() => {});
    const first = await page.evaluate(() => ({
      ctl: !!(navigator.serviceWorker && navigator.serviceWorker.controller),
      scripts: Array.from(document.scripts).map((s) => s.src.split('/').pop()).filter(Boolean),
    }));
    assert.equal(first.ctl, true, 'the service worker controls the page before the deploy is played, or there is no cache to get stuck in: ' + JSON.stringify(first.scripts));

    // ---- a video is opened while the network is still up, so the note has a row to belong to
    const opened = await page.evaluate(async () => {
      if (window.vpExpandSection) window.vpExpandSection('library');
      await new Promise((r) => setTimeout(r, 800));
      const row = document.querySelector('#queueList li .lib-open');
      if (!row) return false;
      row.click();
      return true;
    });
    assert.equal(opened, true, 'a video was opened so the note has a row to belong to');
    await page.waitForTimeout(4000);

    // ---- 1. the network is cut: a download press must say what it could not do (polled, a notice is not a one-read thing)
    await ctx.setOffline(true);
    const dl = await page.evaluate(async () => {
      const input = document.getElementById('dlUrl');
      const err = document.getElementById('dlError');
      const status = document.getElementById('dlStatus');
      if (!input) return { pressed: false, why: 'no link field' };
      input.value = 'https://vimeo.com/151515151';
      input.dispatchEvent(new Event('input', { bubbles: true }));
      input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', code: 'Enter', bubbles: true }));
      input.dispatchEvent(new KeyboardEvent('keyup', { key: 'Enter', code: 'Enter', bubbles: true }));
      const btn = document.querySelector('#dl button.btn:not([hidden]), #dl button[type=submit]');
      if (btn) btn.click();
      const seen = [];
      for (let i = 0; i < 15; i++) {
        await new Promise((r) => setTimeout(r, 200));
        const e = err ? err.textContent.trim() : '';
        const s2 = status ? status.textContent.trim() : '';
        const now = e || s2;
        if (now && seen[seen.length - 1] !== now) seen.push(now.slice(0, 200));
      }
      return { pressed: true, seen };
    });
    assert.equal(dl.pressed, true, 'the download control was found: ' + JSON.stringify(dl));
    assert.ok(dl.seen.length > 0, 'the press is answered at all: ' + JSON.stringify(dl.seen));
    const said = dl.seen.join(' | ');
    assert.ok(/could not reach the server|check your connection|offline/i.test(said), 'the app says the server could not be reached instead of going quiet: ' + said.slice(0, 200));
    console.log('1 offline download: ' + JSON.stringify(dl.seen.slice(-1)));

    // ---- 2. an edit made offline is saved (the save is debounced, so poll until it lands)
    const typed = await page.evaluate(async () => {
      const box = document.getElementById('noteBox');
      const status = document.getElementById('noteStatus');
      if (!box) return { typed: false };
      box.focus();
      box.value = 'offline note ' + Date.now();
      box.dispatchEvent(new Event('input', { bubbles: true }));
      const seen = [];
      for (let i = 0; i < 40; i++) {
        await new Promise((r) => setTimeout(r, 250));
        const t = status ? status.textContent.trim() : '';
        if (t && seen[seen.length - 1] !== t) seen.push(t.slice(0, 80));
        const store = localStorage.getItem('vp-notes.v1') || '';
        if (box.value && store.indexOf(box.value) >= 0) break;
      }
      return { typed: true, value: box.value, status: seen, stored: localStorage.getItem('vp-notes.v1') || '' };
    });
    assert.equal(typed.typed, true, 'the note box is there with a video open');
    assert.ok(typed.stored.indexOf(typed.value) >= 0, 'the note reached the device store while offline: ' + JSON.stringify({ status: typed.status, stored: typed.stored.slice(0, 120) }));
    console.log('2 offline note saved: ' + JSON.stringify(typed.status.slice(-1)));

    // ---- 3. the shell still comes up from the cache after a reload, and the note is still there
    await page.reload({ waitUntil: 'domcontentloaded', timeout: 45000 }).catch(() => {});
    const booted = await page.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 25000 }).then(() => true).catch(() => false);
    const shell = await page.evaluate(() => {
      const b = document.getElementById('offlineBanner');
      return {
        ok: window.__vpMainOk325 === true,
        banner: b ? { hidden: b.hidden, text: (b.textContent || '').trim() } : null,
        rows: document.querySelectorAll('#queueList li').length,
        bodyLen: (document.body.innerText || '').length,
        stored: localStorage.getItem('vp-notes.v1') || '',
      };
    });
    assert.equal(booted, true, 'the page boots with the network cut: ' + JSON.stringify(shell));
    assert.ok(shell.bodyLen > 2000, 'the offline page is the app, not an error page: ' + shell.bodyLen + ' characters of text');
    assert.ok(shell.rows >= 1, 'the library is drawn from the device while offline: ' + shell.rows + ' row(s)');
    assert.ok(shell.banner && shell.banner.hidden === false && /offline/i.test(shell.banner.text), 'the page says it is offline: ' + JSON.stringify(shell.banner));
    assert.ok(shell.stored.indexOf(typed.value) >= 0, 'the offline note is still there after a reload: ' + shell.stored.slice(0, 120));
    console.log('3 offline shell after reload: ' + JSON.stringify({ rows: shell.rows, banner: shell.banner.text.split('\n')[0].slice(0, 40), noteKept: true }));
    console.log('PASS round 17681');

  } finally {
    await browser.close();
    server.close();
    fs.rmSync(TMP, { recursive: true, force: true });
  }
})().catch((e) => {
  console.log('FAIL round 17681: ' + String((e && e.message) || e).split('\n')[0].slice(0, 300));
  process.exitCode = 1;
});

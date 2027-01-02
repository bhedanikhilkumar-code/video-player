// Round 17667 (w14): an update is picked up on the first reload, with the service worker in charge.
//
// The app registers /sw.js only when the page is https (index.html), so this guard serves the tree's own build over a
// self-signed https server, lets the worker take control, then plays a deploy: the app-1 bundle is renamed and
// index.html plus scripts/bundles.manifest are pointed at the new name. The first reload after that must already load
// the new bundle and boot - a page that keeps serving the old one from its cache is the defect this names.
const assert = require('node:assert');
const { spawn, spawnSync } = require('node:child_process');
const https = require('node:https');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');
const TMP = path.join(ROOT, '.sw-update-17667');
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
    await page.goto(base, { waitUntil: 'domcontentloaded', timeout: 45000 });
    await page.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 45000 });
    await page.waitForFunction(() => !!(navigator.serviceWorker && navigator.serviceWorker.controller), null, { timeout: 20000 }).catch(() => {});
    const first = await page.evaluate(() => ({
      ctl: !!(navigator.serviceWorker && navigator.serviceWorker.controller),
      scripts: Array.from(document.scripts).map((s) => s.src.split('/').pop()).filter(Boolean),
    }));
    assert.equal(first.ctl, true, 'the service worker controls the page before the deploy is played, or there is no cache to get stuck in: ' + JSON.stringify(first.scripts));

    // the deploy: the same app under a new bundle name
    const after = before.replace(/[0-9a-f]{10}/, 'abcdef0123');
    fs.renameSync(path.join(DIR, before), path.join(DIR, after));
    rewrite(['index.html', 'scripts/bundles.manifest'], before, after);

    const reloads = [];
    for (let i = 0; i < 3; i++) {
      await page.reload({ waitUntil: 'domcontentloaded', timeout: 45000 });
      await page.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 45000 }).catch(() => {});
      await page.waitForTimeout(1500);
      reloads.push(await page.evaluate(() => ({
        scripts: Array.from(document.scripts).map((s) => s.src.split('/').pop()).filter(Boolean),
        ok: window.__vpMainOk325 === true,
        ctl: !!(navigator.serviceWorker && navigator.serviceWorker.controller),
      })));
    }
    const one = reloads[0];
    assert.ok(one.scripts.includes(after), 'the first reload after the deploy loads the new bundle ' + after + ': ' + JSON.stringify(one.scripts));
    assert.ok(!one.scripts.includes(before), 'the first reload no longer loads the bundle the deploy replaced: ' + JSON.stringify(one.scripts));
    assert.equal(one.ok, true, 'the page boots on the bundle the deploy brought: ' + JSON.stringify(one));
    assert.ok(reloads.every((r) => r.scripts.includes(after)), 'every reload after the deploy keeps the new bundle: ' + JSON.stringify(reloads.map((r) => r.scripts.filter((s) => /^app-1\./.test(s)))));
    console.log('first reload after the deploy: ' + JSON.stringify({ from: before, to: after, ctl: one.ctl, ok: one.ok }));
    console.log('PASS round 17667');
  } finally {
    await browser.close();
    server.close();
    fs.rmSync(TMP, { recursive: true, force: true });
  }
})().catch((e) => {
  console.log('FAIL round 17667: ' + String((e && e.message) || e).split('\n')[0].slice(0, 300));
  process.exitCode = 1;
});

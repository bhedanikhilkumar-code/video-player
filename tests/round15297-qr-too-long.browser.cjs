// GUARD-BUDGET: 60 s - measured 47.6 s alone on 2026-12-29, after round 15404 added the Watch later and favourites
// chips to the same sweep (the 36.9 s of 2026-12-28 was the queue alone)
/* Round 15297 (w19): a queue too long for one QR code told the person their browser could not
   make QR codes, and offered no way forward. Measured: 40 queued videos overflow the QR payload, the
   library throws, and the toast blamed the browser. The truth is the list length, and Share already
   copies a link that carries up to fifty videos. This guard holds the honest message.

   Round 15404 (w19): the same chip sits beside the Watch later and favourites Share chips, and
   all three go through one showQr. The queue case alone would let a later change to that function
   keep the queue honest while the other two went back to blaming the browser, so all three are
   checked here. */
const { chromium } = require('playwright');
const https = require('node:https');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const root = path.resolve(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'application/javascript', '.png': 'image/png', '.json': 'application/json', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json', '.webp': 'image/webp', '.css': 'text/css' };
function body(p) {
  p = p.replace(/\/{2,}/g, '/');
  if (p === '/' || p === '/index.html') return { type: 'text/html', data: fs.readFileSync(root + '/index.html') };
  try { const f = path.join(root, p); return { type: TYPES[path.extname(f)] || 'application/octet-stream', data: fs.readFileSync(f) }; } catch (e) { return null; }
}
function serve(req, res) {
  const url = new URL(req.url, 'http://localhost');
  const b = body(decodeURIComponent(url.pathname));
  if (!b) { res.statusCode = 404; return res.end(); }
  res.setHeader('content-type', b.type); res.setHeader('cache-control', 'no-cache'); res.end(b.data);
}
const assert = (ok, why) => { if (!ok) { console.log('FAIL ' + why); process.exit(1); } };
async function openPage(browser, base) {
  const ctx = await browser.newContext({ ignoreHTTPSErrors: true });
  const A = await ctx.newPage();
  await A.goto(base, { waitUntil: 'load' });
  await A.waitForTimeout(1200);
  return A;
}
const CHIP = { queue: 'shareQueueBtn', later: 'laterShareBtn', favs: 'favShareBtn282' };
async function qrFor(A, count, source) {
  source = source || 'queue';
  await A.evaluate(({ n, src }) => {
    const items = [];
    for (let i = 0; i < n; i++) items.push({ id: ('id' + i).padEnd(11, 'x').slice(0, 11), title: 'Video number ' + i + ' with a fairly typical title length here' });
    const lib = { queue: [], later: [], favs: [] };
    lib[src] = items;
    localStorage.setItem('vp-library.v1', JSON.stringify(lib));
  }, { n: count, src: source });
  await A.reload({ waitUntil: 'load' });
  await A.waitForTimeout(1800);
  return await A.evaluate(async (shareId) => {
    const share = document.getElementById(shareId);
    const btn = share && share.parentNode ? Array.from(share.parentNode.querySelectorAll('button')).find((b) => b.textContent.trim() === 'QR') : null;
    if (!btn) return { err: 'no QR button beside ' + shareId };
    btn.click();
    await new Promise((r) => setTimeout(r, 1600));
    const t = document.getElementById('vpToast');
    const dlg = document.querySelector('dialog[open]');
    const hintEl = dlg ? dlg.querySelector('p.hint') : null;
    const svg = dlg ? dlg.querySelector('svg') : null;
    return {
      toast: t ? (t.innerText || t.textContent || '') : '',
      open: !!dlg,
      code: !!svg,
      hint: hintEl ? (hintEl.innerText || hintEl.textContent || '') : ''
    };
  }, CHIP[source]);
}
(async () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'vp-qr-'));
  const key = path.join(tmp, 'k.pem'), cert = path.join(tmp, 'c.pem');
  execFileSync('openssl', ['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-keyout', key, '-out', cert, '-days', '1', '-subj', '/CN=localhost', '-addext', 'subjectAltName=DNS:localhost'], { stdio: 'ignore' });
  const server = https.createServer({ key: fs.readFileSync(key), cert: fs.readFileSync(cert) }, serve);
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const base = 'https://localhost:' + server.address().port + '/';
  const browser = await chromium.launch({ args: ['--ignore-certificate-errors'] });
  try {
    const A = await openPage(browser, base);
    const big = await qrFor(A, 40);
    assert(!big.err, big.err || '');
    assert(big.open && big.code, 'a long queue showed no QR at all: toast ' + JSON.stringify(big.toast));
    const m = /first (\d+) videos?; (\d+) are left out/.exec(big.hint);
    assert(m, 'the hint does not say how many videos travel and how many are left out: ' + JSON.stringify(big.hint));
    const travel = Number(m[1]), left = Number(m[2]);
    assert(travel + left === 40, 'the two numbers do not add up to the 40 queued videos: ' + travel + '+' + left);
    assert(travel > 0 && left > 0, 'the split is not a real split: ' + travel + '+' + left);
    assert(/Share/i.test(big.hint) && /link/i.test(big.hint), 'the hint does not point at Share for the rest: ' + JSON.stringify(big.hint));
    assert(!/browser/i.test(big.hint) && !/browser/i.test(big.toast), 'the browser is still being blamed: ' + JSON.stringify(big.hint + ' / ' + big.toast));
    const small = await qrFor(A, 3);
    assert(small.open && small.code, 'a three-video queue showed no QR: toast ' + JSON.stringify(small.toast));
    assert(!/left out/i.test(small.hint), 'a three-video queue claims videos are left out: ' + JSON.stringify(small.hint));
    assert(/camera/i.test(small.hint), 'a three-video queue lost its plain hint: ' + JSON.stringify(small.hint));
    const twin = {};
    for (const src of ['later', 'favs']) {
      const r = await qrFor(A, 40, src);
      assert(!r.err, r.err || '');
      assert(r.open && r.code, 'the ' + src + ' list showed no QR for 40 videos: ' + JSON.stringify(r.toast));
      const t = /first (\d+) videos?; (\d+) are left out/.exec(r.hint);
      assert(t, 'the ' + src + ' hint does not say how many travel and how many are left out: ' + JSON.stringify(r.hint));
      assert(Number(t[1]) + Number(t[2]) === 40, 'the ' + src + ' numbers do not add up to 40: ' + r.hint);
      assert(!/browser/i.test(r.hint), 'the ' + src + ' hint blames the browser: ' + JSON.stringify(r.hint));
      twin[src] = r.hint;
      await A.evaluate(() => { const d = document.querySelector('dialog[open]'); if (d) d.close(); });
      await A.waitForTimeout(300);
    }
    console.log('OK 40 videos -> ' + JSON.stringify(big.hint) + ' | 3 videos -> ' + JSON.stringify(small.hint) + ' | twins -> ' + JSON.stringify(twin));
    process.exit(0);
  } finally { await browser.close(); server.close(); }
})().catch((e) => { console.log('FAILED ' + (e && e.message || e)); process.exit(1); });

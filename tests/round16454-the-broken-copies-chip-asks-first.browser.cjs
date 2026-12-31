// Round 16454 (w14): the broken-copies chip asks before it removes, like the two remove chips beside it.
//
// Worker 14. Measured on the base: the shelf's two other removals both ask first - "Remove offline copy" asks "Remove this
// offline copy? The original file stays on your device." and "Remove all offline copies" asks with the count and the size -
// but "Remove the broken copies (1)" removed the rows on the first press with no question at all, though each row it takes
// away is the app's own record of which file was saved and needs saving again. The chip asks now, with the count, and says
// the healthy copies stay. Cancel keeps everything; the press after the question removes only the broken rows.
//
// Run with: node tests/round16454-the-broken-copies-chip-asks-first.browser.cjs
const { chromium } = require('playwright');
const https = require('node:https');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const assert = require('node:assert/strict');

const root = path.resolve(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'application/javascript', '.png': 'image/png', '.json': 'application/json', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json', '.webp': 'image/webp', '.css': 'text/css' };

function serve(req, res) {
  const url = new URL(req.url, 'http://localhost');
  const p = url.pathname === '/' ? '/index.html' : decodeURIComponent(url.pathname);
  try {
    const b = fs.readFileSync(path.join(root, p));
    res.setHeader('content-type', TYPES[path.extname(p)] || 'application/octet-stream');
    res.setHeader('cache-control', 'no-cache');
    res.end(b);
  } catch (e) { res.statusCode = 404; res.end(); }
}

const shelf = (p) => p.evaluate(() => {
  const g = (id) => { const e = document.getElementById(id); return e ? (e.textContent || '').replace(/\s+/g, ' ').trim() : null; };
  const rows = Array.from(document.querySelectorAll('#offlineRows432 .offline-row432')).map((r) => ({
    name: ((r.querySelector('strong') || {}).textContent || '').trim(),
    health: (() => { const h = r.querySelector('.offline-health437'); return h ? !h.hidden : null; })(),
  }));
  const chip = document.getElementById('offlineClearBroken10511');
  return {
    count: g('offlineCount432'), status: g('offlineStatus432'), rows,
    chip: chip ? { hidden: chip.hidden, text: (chip.textContent || '').trim() } : null,
  };
});

const askOpen = (p) => p.evaluate(() => {
  const bg = document.getElementById('vpAskBg');
  const card = document.querySelector('#vpAskBg .vp-ask-card');
  const open = !!bg && !bg.hidden && !!card && card.getBoundingClientRect().height > 0;
  return {
    open,
    text: open ? (card.textContent || '').replace(/\s+/g, ' ').trim() : '',
    buttons: open ? Array.from(card.querySelectorAll('button')).map((b) => (b.textContent || '').trim()) : [],
  };
});

async function clickAsk(p, label) {
  await p.evaluate((l) => {
    const card = document.querySelector('#vpAskBg .vp-ask-card');
    if (!card) return;
    const b = Array.from(card.querySelectorAll('button')).find((x) => (x.textContent || '').trim() === l)
      || Array.from(card.querySelectorAll('button'))[0];
    if (b) b.click();
  }, label);
  await p.waitForTimeout(1500);
}

(async () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'vp-brokenask-'));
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
  try {
    const ctx = await browser.newContext({ ignoreHTTPSErrors: true, viewport: { width: 390, height: 844 } });
    const p = await ctx.newPage();
    await p.goto(origin + '/', { waitUntil: 'domcontentloaded', timeout: 60000 });
    await p.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 120000 });
    await p.waitForTimeout(2500);
    await p.evaluate(() => { const c = document.getElementById('offlineShelf432'); if (c) c.open = true; });
    await p.setInputFiles('#offlineFiles432', [
      { name: 'one.mp4', mimeType: 'video/mp4', buffer: Buffer.alloc(2 * 1024 * 1024, 7) },
      { name: 'two.mp4', mimeType: 'video/mp4', buffer: Buffer.alloc(2 * 1024 * 1024, 9) },
    ]);
    await p.waitForFunction(() => { const s = document.getElementById('offlineStatus432'); return s && /^Saved: 2\./.test((s.textContent || '').trim()); }, null, { timeout: 60000 });
    await p.waitForTimeout(1200);
    const two = await shelf(p);
    assert.ok(two.rows.length === 2 && two.chip && two.chip.hidden === true, 'setup: two healthy copies and no broken-copies chip: ' + JSON.stringify(two));

    // the bytes of one.mp4 are gone - the row the app keeps to say which file needs saving again
    const broke = await p.evaluate(() => new Promise((res) => {
      const r = indexedDB.open('vp-offline-media432.v1');
      r.onsuccess = () => {
        const db = r.result;
        const tx = db.transaction(['meta', 'files'], 'readonly');
        const m = tx.objectStore('meta').getAll();
        tx.oncomplete = () => {
          const metas = m.result || [];
          const victim = metas.find((x) => x.name === 'one.mp4');
          if (!victim) { res('no-meta'); db.close(); return; }
          const tx2 = db.transaction('files', 'readwrite');
          tx2.objectStore('files').delete(victim.id);
          tx2.oncomplete = () => { res({ broke: victim.name, metas: metas.length }); db.close(); };
          tx2.onerror = () => { res('del-error'); db.close(); };
        };
        tx.onerror = () => { res('read-error'); db.close(); };
      };
      r.onerror = () => res('open-error');
    }));
    assert.ok(broke && broke.broke === 'one.mp4', 'setup: one copy lost its bytes: ' + JSON.stringify(broke));

    await p.reload({ waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 120000 });
    await p.waitForTimeout(2500);
    await p.evaluate(() => { const c = document.getElementById('offlineShelf432'); if (c) c.open = true; });
    await p.waitForTimeout(1500);
    const broken = await shelf(p);
    assert.ok(broken.rows.length === 2 && broken.chip && broken.chip.hidden === false, 'setup: one broken row and the chip that offers to remove it: ' + JSON.stringify(broken));
    assert.ok(/\(1\)/.test(broken.chip.text), 'setup: the chip counts the one broken copy: ' + JSON.stringify(broken));

    // (a) the press asks first, and the question carries the count and what stays
    await p.evaluate(() => { const b = document.getElementById('offlineClearBroken10511'); if (b) b.click(); });
    await p.waitForTimeout(1500);
    const ask = await askOpen(p);
    assert.ok(ask.open, '(a) pressing "Remove the broken copies" asks before it removes anything: ' + JSON.stringify({ ask, shelf: await shelf(p) }));
    assert.ok(/^Remove the broken copy\?/.test(ask.text), '(a) the question names the one broken copy it is about: ' + JSON.stringify(ask));
    assert.ok(/stay/i.test(ask.text), '(a) and says the healthy copies stay: ' + JSON.stringify(ask));
    console.log('(a) PASS - ' + ask.text);

    // (b) Cancel keeps the broken row, the chip and the count line
    await clickAsk(p, 'Cancel');
    const kept = await shelf(p);
    assert.ok(kept.rows.length === 2 && kept.chip && kept.chip.hidden === false,
      '(b) Cancel keeps the broken row and the chip: ' + JSON.stringify(kept));
    console.log('(b) PASS - ' + kept.count);

    // (c) the press after the question removes only the broken row
    await p.evaluate(() => { const b = document.getElementById('offlineClearBroken10511'); if (b) b.click(); });
    await p.waitForTimeout(1500);
    const ask2 = await askOpen(p);
    assert.ok(ask2.open, '(c) the second press asks too: ' + JSON.stringify(ask2));
    await clickAsk(p, 'Remove the broken copies');
    await p.waitForTimeout(2000);
    const done = await shelf(p);
    assert.ok(done.rows.length === 1 && done.rows[0].name === 'two.mp4' && done.rows[0].health === false,
      '(c) only the broken row went, the healthy copy stays: ' + JSON.stringify(done));
    assert.ok(done.chip && done.chip.hidden === true, '(c) and the chip is gone with it: ' + JSON.stringify(done));
    assert.ok(/^Offline files: 1/.test(done.count || ''), '(c) the count line still names the one copy that is there: ' + JSON.stringify(done));
    console.log('(c) PASS - ' + done.count + ' | ' + done.status);
  } finally {
    await browser.close();
    await new Promise(r => server.close(r));
    fs.rmSync(tmp, { recursive: true, force: true });
  }
})().catch((e) => { console.error('FAIL ' + String((e && e.message) || e).slice(0, 700)); process.exitCode = 1; });

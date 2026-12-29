// Run with: node tests/round10506-the-clear-all-sentence-names-a-real-size.browser.cjs
//
// Worker 14, round 10506. A fix round on the shelf's "Remove all offline copies" confirm. The sentence named the count
// and said the originals stay, but its size was computed as megabytes rounded to one decimal, so three copies of 2.8 KB
// each read "Remove all 3 offline copies (0.0 MB)?" - telling a person they were losing nothing measurable, which is the
// opposite of what a destructive confirm should say.
//
// The fix uses the rule the app already has (window.__vpSize9485): megabytes above 1048576, kilobytes below, one decimal
// under 10 KB. The templates lose their hardcoded " MB" so {size} carries its own unit.
//
// Red on the tree before the fix: the tiny-copy case reads "0.0 MB" and the first assertion fails.
const { chromium } = require('playwright');
const https = require('node:https');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const assert = require('node:assert/strict');

const root = path.resolve(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'application/javascript', '.png': 'image/png', '.json': 'application/json', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json', '.webp': 'image/webp', '.css': 'text/css' };
const TINY = ['/tmp/t.mp4', '/tmp/t2.mp4', '/tmp/t3.mp4'];
const BIG = '/tmp/big.mp4';

// Round 15409 (w9-notes): this guard plays /tmp/t.mp4, /tmp/t2.mp4, /tmp/t3.mp4 and /tmp/big.mp4, and nothing in the repo
// wrote them - on a clean box it died at "ENOENT: no such file or directory" before a single assertion, so it read as a
// guard that exists rather than one that proves anything. The four files are written here, once, only when they are
// missing: a plain tone in a WAV container, the shape tests/local-fixture.cjs writes for the same reason (round 14633).
function toneWav15409(secs, rate) {
  rate = rate || 8000;
  const frames = rate * secs;
  const b = Buffer.alloc(44 + frames * 4);
  b.write('RIFF'); b.writeUInt32LE(b.length - 8, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16);
  b.writeUInt16LE(1, 20); b.writeUInt16LE(2, 22); b.writeUInt32LE(rate, 24); b.writeUInt32LE(rate * 4, 28);
  b.writeUInt16LE(4, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(frames * 4, 40);
  for (let i = 0; i < frames; i++) {
    const t = i / rate;
    const tone = Math.round(4000 * Math.sin(2 * Math.PI * 220 * t));
    b.writeInt16LE(tone, 44 + i * 4); b.writeInt16LE(tone, 46 + i * 4);
  }
  return b;
}
TINY.forEach((f) => { try { if (fs.statSync(f).size > 44) return; } catch (e) {} try { fs.writeFileSync(f, toneWav15409(2)); } catch (e) {} });
try { if (fs.statSync(BIG).size <= 44) throw new Error('small'); } catch (e) { try { fs.writeFileSync(BIG, toneWav15409(20, 44100)); } catch (e2) {} }
function serve(req, res) {
  const url = new URL(req.url, 'http://localhost');
  const file = path.join(root, url.pathname === '/' ? 'index.html' : decodeURIComponent(url.pathname));
  try { const b = fs.readFileSync(file); res.setHeader('content-type', TYPES[path.extname(file)] || 'application/octet-stream'); res.setHeader('cache-control', 'no-cache'); res.end(b); }
  catch (e) { res.statusCode = 404; res.end(); }
}
const ask = (page) => page.evaluate(() => {
  const card = Array.from(document.querySelectorAll('[role="dialog"][aria-modal="true"]')).filter(c => c.offsetParent !== null)[0];
  if (!card) return null;
  const id = card.getAttribute('aria-labelledby');
  const label = id ? document.getElementById(id) : null;
  return { question: label ? label.textContent.trim() : card.textContent.trim().slice(0, 200), buttons: Array.from(card.querySelectorAll('button')).map(b => b.textContent.trim()) };
});
const counts = (page) => page.evaluate(async () => {
  const db = await new Promise((res, rej) => { const q = indexedDB.open('vp-offline-media432.v1', 1); q.onsuccess = () => res(q.result); q.onerror = () => rej(q.error); });
  const blobs = await new Promise((res, rej) => { const tx = db.transaction('files', 'readonly'), c = tx.objectStore('files').count(); c.onsuccess = () => res(c.result); c.onerror = () => rej(c.error); });
  db.close();
  return { rows: document.querySelectorAll('#offlineRows432 article').length, blobs };
});
const sizeOf = (question) => {
  const m = question.match(/\(([\d.]+)\s*(KB|MB)\)/);
  return m ? { value: Number(m[1]), unit: m[2] } : null;
};
(async () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'vp-10506-'));
  const key = path.join(tmp, 'k.pem'), cert = path.join(tmp, 'c.pem');
  execFileSync('openssl', ['req','-x509','-newkey','rsa:2048','-nodes','-keyout',key,'-out',cert,'-days','2','-subj','/CN=localhost','-addext','subjectAltName=DNS:localhost'], { stdio: 'ignore' });
  const server = https.createServer({ key: fs.readFileSync(key), cert: fs.readFileSync(cert) }, serve);
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const origin = 'https://localhost:' + server.address().port;
  const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox','--disable-gpu','--disable-dev-shm-usage','--ignore-certificate-errors','--allow-insecure-localhost'] });
  const open = async (lang, files) => {
    const ctx = await browser.newContext({ ignoreHTTPSErrors: true });
    await ctx.addInitScript((l) => { try { localStorage.setItem('vp-tour.v1','1'); localStorage.setItem('vp-prefs.v1', JSON.stringify({lang:l,langPick360:true,lowFxHinted:true})); localStorage.setItem('vp-library.v1', JSON.stringify({queue:[],favs:[],later:[],hist:[]})); } catch(e){} }, lang);
    const page = await ctx.newPage();
    await page.goto(origin + '/', { waitUntil: 'domcontentloaded', timeout: 60000 });
    await page.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 120000 });
    await page.evaluate(() => { document.getElementById('offlineShelf432').open = true; });
    await page.setInputFiles('#offlineFiles432', files);
    await page.waitForTimeout(2000);
    return { ctx, page };
  };
  const seen = {};
  try {
    // Tiny copies, in all three languages: the case that read "0.0 MB" before the fix.
    for (const lang of ['en', 'hi', 'gu']) {
      const { ctx, page } = await open(lang, TINY);
      const before = await counts(page);
      assert.equal(before.rows, 3, 'three copies must be on the shelf in ' + lang + ': ' + JSON.stringify(before));
      await page.evaluate(() => document.getElementById('offlineClearAll8129').click());
      await page.waitForTimeout(500);
      const card = await ask(page);
      assert.notEqual(card, null, 'the clear-all must ask before removing in ' + lang);
      const size = sizeOf(card.question);
      assert.notEqual(size, null, 'the question must carry a size and its unit in ' + lang + ': ' + JSON.stringify(card.question));
      assert.equal(size.unit, 'KB', 'three copies of a few KB must be named in KB, not rounded away in ' + lang + ': ' + JSON.stringify(card.question));
      assert.equal(size.value > 0, true, 'a non-empty shelf must not be described as zero in ' + lang + ': ' + JSON.stringify(card.question));
      const during = await counts(page);
      assert.equal(during.rows, 3, 'nothing may be removed before the answer in ' + lang + ': ' + JSON.stringify(during));
      assert.equal(during.blobs, 3, 'no bytes may be dropped before the answer in ' + lang + ': ' + JSON.stringify(during));
      await page.keyboard.press('Escape');
      await page.waitForTimeout(500);
      const cancelled = await counts(page);
      assert.equal(cancelled.rows, 3, 'cancel must leave all three rows in ' + lang + ': ' + JSON.stringify(cancelled));
      assert.equal(cancelled.blobs, 3, 'cancel must leave all three copies in ' + lang + ': ' + JSON.stringify(cancelled));
      await page.evaluate(() => document.getElementById('offlineClearAll8129').click());
      await page.waitForTimeout(600);
      await page.keyboard.press('Enter');
      await page.waitForTimeout(1200);
      const cleared = await counts(page);
      assert.equal(cleared.rows, 0, 'confirming must remove every row in ' + lang + ': ' + JSON.stringify(cleared));
      assert.equal(cleared.blobs, 0, 'confirming must remove every copy in ' + lang + ': ' + JSON.stringify(cleared));
      seen[lang] = { question: card.question, size };
      await ctx.close();
    }
    // One large copy: the megabytes case must still read as megabytes.
    const { ctx, page } = await open('en', [BIG, TINY[0], TINY[1]]);
    await page.evaluate(() => document.getElementById('offlineClearAll8129').click());
    await page.waitForTimeout(500);
    const bigCard = await ask(page);
    const bigSize = sizeOf(bigCard.question);
    assert.equal(bigSize.unit, 'MB', 'a three megabyte shelf must be named in MB: ' + JSON.stringify(bigCard.question));
    assert.equal(bigSize.value >= 3, true, 'the megabytes must be the real total: ' + JSON.stringify(bigCard.question));
    seen.big = { question: bigCard.question, size: bigSize };
    await ctx.close();
    console.log('the clear-all sentence names a real size: ' + JSON.stringify({ tiny: { en: seen.en.question, hi: seen.hi.question, gu: seen.gu.question }, big: seen.big.question }));
  } finally {
    await browser.close();
    await new Promise(r => server.close(r));
    fs.rmSync(tmp, { recursive: true, force: true });
  }
})().catch(e => { console.error(String(e && e.message || e).slice(0, 400)); process.exitCode = 1; });

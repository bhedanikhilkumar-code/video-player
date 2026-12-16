// Round 8761 (w6): "Split into parts" answered with the wrong sentence.
//
// The split chips live in the Saved moments card and cut the playing video into 2, 3 or 4 even parts. With no YouTube
// video loaded - which includes the case of a device file playing, a video the person can see on screen - the guard
// answered "Load a video first, then save a moment." That sentence belongs to a different feature, and it tells a person
// holding a playing file that no video is loaded. The row's own words are right ("Split into even parts"); the sentence
// the guard says is what has to change, and it has to name splitting.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const { chromium } = require('playwright');

const ROOT = process.env.VP_ROOT || path.resolve(__dirname, '..');
const FILE = process.env.VP_VIDEO || path.join(ROOT, 'tests', 'round9377-three-second-silence.mp4');

function serve() {
  return new Promise((res, rej) => {
    const s = http.createServer((q, r) => {
      try {
        const rel = new URL(q.url, 'http://l').pathname.replace(/^\//, '') || 'index.html';
        const f = path.join(ROOT, rel);
        if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.statusCode = 404; r.end('nope'); return; }
        const ext = path.extname(f);
        r.setHeader('content-type', ext === '.html' ? 'text/html; charset=utf-8' : ext === '.js' ? 'text/javascript; charset=utf-8' : 'application/octet-stream');
        r.end(fs.readFileSync(f));
      } catch (e) { r.statusCode = 500; r.end('err'); }
    });
    s.on('error', rej); s.listen(0, '127.0.0.1', () => res(s));
  });
}

(async () => {
  const srv = await serve();
  const origin = 'http://127.0.0.1:' + srv.address().port;
  const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required'] });
  const ctx = await browser.newContext({ serviceWorkers: 'block', viewport: { width: 1280, height: 900 } });
  await ctx.addInitScript(() => { try { localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en' })); localStorage.setItem('vp-tour.v1', '1'); } catch (e) {} });
  const p = await ctx.newPage();
  await p.goto(origin + '/', { waitUntil: 'commit' });
  await p.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 60000 });
  await p.waitForTimeout(900);

  // A device file is playing - the state where the wrong sentence was said.
  await p.setInputFiles('#lpFile', [FILE]);
  await p.waitForTimeout(1600);
  const dur = await p.evaluate(() => { const v = document.getElementById('lpVideo'); return v ? v.duration : 0; });
  assert.ok(dur > 0, 'the device file must load before the split chips are read');

  await p.evaluate(() => { document.querySelectorAll('details').forEach((d) => { d.open = true; }); });
  await p.waitForTimeout(400);
  const chips = await p.evaluate(() => {
    const row = document.getElementById('splitRow281');
    return row ? Array.from(row.querySelectorAll('button')).map((b) => (b.textContent || '').trim()) : null;
  });
  assert.ok(chips && chips.includes('4'), 'the split row offers 2, 3 and 4');

  // Click through the page, the way a person would - not a synthetic dispatch.
  await p.evaluate(() => {
    const row = document.getElementById('splitRow281');
    const b = Array.from(row.querySelectorAll('button')).find((x) => (x.textContent || '').trim() === '4');
    b.scrollIntoView({ block: 'center' });
    b.click();
  });

  // Read the toast the click produced. A fixed wait, then the text, so a wrong sentence fails the assertion below
  // with the sentence in the message instead of failing as a timeout that says nothing.
  await p.waitForTimeout(1400);
  const said = await p.evaluate(() => {
    const t = document.getElementById('vpToast');
    return t ? (t.textContent || '').replace(/\s+/g, ' ').trim() : '';
  });

  assert.doesNotMatch(said, /save a moment/i, 'the split chips must not answer with the moments sentence: ' + said);
  assert.match(said, /split/i, 'the answer names splitting: ' + said);

  await browser.close(); srv.close();
  console.log('round8761: "Split into parts" answers about splitting, with a device file playing -', JSON.stringify(said));
})().catch((e) => { console.error(e && e.stack || e); process.exit(1); });

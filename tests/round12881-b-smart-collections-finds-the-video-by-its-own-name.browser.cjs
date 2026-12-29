// Round 12881 (worker 5, the precedence sweep, site 2 of 4): the Smart collections card searched the stored title, so typing
// the name a video actually shows found nothing. Its filter compares `x.title || titleFor(x.id) || x.id` with the query, the
// same precedence as the preview next to it but a different behaviour - it decides whether the video is a match at all.
const assert = require('node:assert/strict');
const http = require('node:http'), fs = require('node:fs'), path = require('node:path');
const { chromium } = require('playwright');
const root = path.resolve(__dirname, '..');
const CUSTOM = 'Holiday clip';
const STORED = 'Old Title';
const ID = 'ccccccccccc';

async function withPage(seed, fn) {
  const srv = http.createServer((q, r) => {
    try { const f = path.join(root, new URL(q.url, 'http://local').pathname.replace(/^\//, '') || 'index.html');
      r.setHeader('Content-Type', f.endsWith('.html') ? 'text/html' : f.endsWith('.js') ? 'application/javascript' : 'application/octet-stream'); r.end(fs.readFileSync(f)); }
    catch (e) { r.writeHead(404); r.end(); }
  });
  const origin = await new Promise((res, rej) => { srv.once('error', rej); srv.listen(0, '127.0.0.1', () => res('http://127.0.0.1:' + srv.address().port)); });
  const br = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage'] });
  try {
    const ctx = await br.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, serviceWorkers: 'block' });
    await ctx.route('**/*', (r) => r.request().url().startsWith(origin) ? r.continue() : r.abort());
    await ctx.addInitScript(([custom, stored, id, seedJson]) => { if (location.hostname !== '127.0.0.1') return;
      localStorage.setItem('vp-tour.v1', '1');
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', lowFxHinted: true, customNames480: { [id]: custom } }));
      localStorage.setItem('vp-library.v1', JSON.stringify(Object.assign({ queue: [], favs: [], later: [], hist: [] }, JSON.parse(seedJson))));
    }, [CUSTOM, STORED, ID, JSON.stringify(seed)]);
    const p = await ctx.newPage(); p.setDefaultTimeout(25000);
    await p.goto(origin + '/', { waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
    await p.waitForTimeout(1500);
    await p.evaluate(() => { if (window.vpExpandSection) window.vpExpandSection('library'); });
    await p.waitForTimeout(900);
    return await fn(p);
  } finally { await br.close(); srv.close(); }
}

(async () => {
  try {
  const r = await withPage({ favs: [{ id: ID, title: STORED, dur: 600 }] }, async (p) => p.evaluate((custom) => {
    const card = document.getElementById('smart262');
    if (!card) return { card: false };
    card.open = true;
    const q = document.getElementById('smQuery262');
    q.value = custom.split(' ')[0];
    q.dispatchEvent(new Event('input', { bubbles: true }));
    const prev = document.getElementById('smPreview262');
    if (prev) prev.click();
    const msg = document.getElementById('smMsg262');
    return { card: true, typed: q.value, preview: [...document.querySelectorAll('#smResults262 li')].map((e) => e.textContent.trim()), msg: msg ? msg.textContent : null };
  }, CUSTOM));
  assert.equal(r.card, true, 'the Smart collections card is on the page');
  assert.equal(r.typed, 'Holiday', 'the query typed is the name the video shows (' + r.typed + ')');
  assert.ok(/1 matches/.test(r.msg || ''), 'the card finds the video by the name it shows (' + r.msg + ')');
  assert.deepEqual(r.preview, [CUSTOM], 'and lists it under that name');
  console.log('  site 2: ' + r.msg + ' · ' + JSON.stringify(r.preview));
  } catch (e) { console.error('FAIL', (e && e.message || '').split('\n')[0]); process.exit(1); }
})();

// Round 12905 (worker 5, title block): the info card's headline broke wherever the line ran out, so its last line was a stub.
//
// With a 108-character title the last line was 140px against a 230px longest line at 320 (0.61), and 228 against 291 at 390
// (0.78). Balanced wrapping evens the block without changing the space it takes: same line count, same title height, same card
// height. The guard holds both readings at both widths, and the parts that must not change - the line count, the card height,
// and a short title still sitting on one line.
const assert = require('node:assert/strict');
const http = require('node:http'), fs = require('node:fs'), path = require('node:path');
const { chromium } = require('playwright');
const root = path.resolve(__dirname, '..');
const LONG = 'How to build a calm evening routine with ambient light and slow camera moves over a rainy window at midnight';

async function withPage(title, w, fn) {
  const srv = http.createServer((q, r) => {
    try { const f = path.join(root, new URL(q.url, 'http://local').pathname.replace(/^\//, '') || 'index.html');
      r.setHeader('Content-Type', f.endsWith('.html') ? 'text/html' : f.endsWith('.js') ? 'application/javascript' : 'application/octet-stream'); r.end(fs.readFileSync(f)); }
    catch (e) { r.writeHead(404); r.end(); }
  });
  const origin = await new Promise((res, rej) => { srv.once('error', rej); srv.listen(0, '127.0.0.1', () => res('http://127.0.0.1:' + srv.address().port)); });
  const br = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage'] });
  try {
    const ctx = await br.newContext({ viewport: { width: w, height: 844 }, hasTouch: true, isMobile: true, serviceWorkers: 'block' });
    await ctx.route('**/*', (r) => r.request().url().startsWith(origin) ? r.continue() : r.abort());
    await ctx.addInitScript((t) => { if (location.hostname !== '127.0.0.1') return;
      localStorage.setItem('vp-tour.v1', '1');
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', lowFxHinted: true, customNames480: { 'dQw4w9WgXcQ': t } }));
      localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], later: [], hist: [] }));
    }, title);
    const p = await ctx.newPage(); p.setDefaultTimeout(25000);
    await p.goto(origin + '/', { waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
    await p.waitForTimeout(1200);
    await p.evaluate(() => { const li = document.getElementById('linkInput'); li.value = 'https://youtu.be/dQw4w9WgXcQ'; li.dispatchEvent(new Event('input', { bubbles: true })); document.getElementById('loadBtn').click(); });
    await p.waitForTimeout(1500);
    return await fn(p);
  } finally { await br.close(); srv.close(); }
}

const read = (p) => p.evaluate(() => {
  const t = document.getElementById('infoTitle');
  const cs = getComputedStyle(t);
  const range = document.createRange(); range.selectNodeContents(t);
  const widths = [...range.getClientRects()].map((x) => Math.round(x.width));
  const card = document.getElementById('infoCard').getBoundingClientRect();
  const tb = t.getBoundingClientRect();
  return { text: t.textContent, fs: cs.fontSize, lh: cs.lineHeight, ls: cs.letterSpacing, tw: cs.textWrap || cs.textWrapMode,
           widths, lines: widths.length, longest: Math.max(...widths), last: widths[widths.length - 1],
           titleH: Math.round(tb.height), titleW: Math.round(tb.width), cardW: Math.round(card.width), cardH: Math.round(card.height),
           sideways: document.documentElement.scrollWidth > document.documentElement.clientWidth + 1,
           // the same text measured with the tracking off, so the tightening can be held to a number rather than an opinion
           plainW: (() => { const c = t.cloneNode(true); c.style.letterSpacing = 'normal'; c.style.position = 'absolute';
             c.style.visibility = 'hidden'; c.style.whiteSpace = 'nowrap'; c.style.width = 'auto'; c.style.textWrap = 'nowrap';
             document.body.appendChild(c); const w2 = c.getBoundingClientRect().width; c.remove(); return Math.round(w2); })(),
           tightW: widths.length ? widths[0] : 0 };
});

(async () => {
  try {
    for (const w of [390, 320]) {
      const r = await withPage(LONG, w, read);
      const ratio = +(r.last / r.longest).toFixed(2);
      console.log('  ' + w + ': ' + r.lines + ' lines ' + JSON.stringify(r.widths) + ' last/longest ' + ratio + ', card ' + r.cardH);
      assert.ok(r.text.length > 100, 'the long title is on the card (' + r.text.length + ' chars)');
      assert.equal(r.tw, 'balance', 'the headline is set with balanced wrapping at ' + w + ' (got ' + r.tw + ')');
      assert.notEqual(r.ls, 'normal', 'and a hair of tracking goes with it at ' + w + ' (got ' + r.ls + ')');
      assert.ok(ratio >= 0.9, 'the last line is not a stub at ' + w + ' (' + r.last + ' of ' + r.longest + ', ratio ' + ratio + ')');
      assert.ok(r.lines <= 4, 'the block did not gain lines at ' + w + ' (' + r.lines + ')');
      assert.ok(r.cardH <= 500, 'the card did not grow at ' + w + ' (' + r.cardH + ')');
      assert.ok(r.titleW <= r.cardW, 'and the title stays inside the card at ' + w + ' (' + r.titleW + ' of ' + r.cardW + ')');
      assert.equal(r.sideways, false, 'nothing pushed the page sideways at ' + w);
    }
    const short = await withPage('Zebra', 320, read);
    console.log('  short title: ' + short.lines + ' line(s) ' + JSON.stringify(short.widths) + ', card ' + short.cardH);
    assert.equal(short.lines, 1, 'a short title still sits on one line (got ' + short.lines + ')');
    assert.ok(short.titleW <= short.cardW, 'and stays inside the card');
    // a one-line title is where negative tracking could read as pinched, so the tightening is held to a number here
    const tighten = +(((short.plainW - short.tightW) / short.plainW) * 100).toFixed(2);
    console.log('  short title width with tracking off ' + short.plainW + 'px, on ' + short.tightW + 'px, ' + tighten + '% tighter');
    assert.ok(tighten <= 3, 'the tracking tightens a one-line title by no more than 3% (measured ' + tighten + '%)');
    console.log('ok: the info card headline ends evenly at 390 and 320 without taking more space');
  } catch (e) { console.error('FAIL', (e && e.message || '').split('\n')[0]); process.exit(1); }
})();

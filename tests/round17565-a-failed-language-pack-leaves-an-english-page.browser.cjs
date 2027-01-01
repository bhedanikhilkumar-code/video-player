// GUARD-BUDGET: 120 s - one split tree built in a temp dir, then three page loads; measured 40 to 55 s on this box at
// 2027-01-02 01:35.
// Round 17565 (w14): a language pack that does not arrive leaves a whole English page and a line that retries.
//
// The deploy build splits most translation rows out of the bundles into lang-hi.<hash>.js, named by meta tags it injects;
// T() reads a missing row as English. The build splits only app-*.js (package-static.mjs), so the rows that live inline in
// index.html stay Hindi whatever the pack does. A copy that already remembers Hindi, whose pack then fails, used to paint
// those inline rows in Hindi and every split row in English: measured on a split tree of this repo on 2027-01-02 with the
// pack answering 404 - document lang "hi" and 720 elements in Hindi on a page whose split rows are all English, and not
// one word telling the person why.
//
// This guard builds the split tree the way the deploy does, serves it, and pins three cases, counting per element rather
// than per innerText line (innerText joins sibling labels into one line, which reads as a mixed sentence that is not one):
//   1. the pack 404s: the document says English, the page is English, and a line says the pack did not load, with a retry;
//   2. the retry brings the pack: the page is Hindi and the line is gone;
//   3. the pack arrives three seconds late: English first, then the whole screen repaints into Hindi.
const assert = require('node:assert/strict');
const http = require('node:http');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { chromium } = require('playwright');

const root = path.resolve(__dirname, '..');
const LINE = 'langPackFail17565';
const RETRY = 'langPackRetry17565';

async function splitTree() {
  const { splitLanguages, packSource, packName } = await import(path.join(root, 'scripts/split-languages.mjs'));
  const out = fs.mkdtempSync(path.join(os.tmpdir(), 'vp17565-'));
  let html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  const packs = { hi: {}, gu: {} };
  for (const b of fs.readdirSync(root).filter((f) => /^app-\d+\.[0-9a-f]+\.js$/.test(f))) {
    const r = splitLanguages(fs.readFileSync(path.join(root, b), 'utf8'), b);
    fs.writeFileSync(path.join(out, b), r.code);
    Object.assign(packs.hi, r.packs.hi);
    Object.assign(packs.gu, r.packs.gu);
  }
  const names = {};
  for (const lang of ['hi', 'gu']) {
    const src = packSource(lang, packs[lang]);
    names[lang] = packName(lang, src);
    fs.writeFileSync(path.join(out, names[lang]), src);
  }
  const tags = '<meta name="vp-lang-split" content="1">\n<meta name="vp-lang-hi" content="' + names.hi +
    '">\n<meta name="vp-lang-gu" content="' + names.gu + '">\n';
  fs.writeFileSync(path.join(out, 'index.html'), html.replace('</head>', tags + '</head>'));
  for (const f of ['sw.js', 'manifest.webmanifest']) {
    try { fs.copyFileSync(path.join(root, f), path.join(out, f)); } catch (e) {}
  }
  return { dir: out, hi: names.hi };
}

const TYPES = { '.html': 'text/html', '.js': 'application/javascript', '.json': 'application/json', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json', '.png': 'image/png' };

(async () => {
  const { dir, hi } = await splitTree();
  const srv = http.createServer((q, r) => {
    try {
      const p = new URL(q.url, 'http://l').pathname;
      const f = path.join(dir, p === '/' ? 'index.html' : decodeURIComponent(p).replace(/^\//, ''));
      r.setHeader('Content-Type', TYPES[path.extname(f)] || 'application/octet-stream');
      r.end(fs.readFileSync(f));
    } catch (e) { r.writeHead(404); r.end('no'); }
  });
  await new Promise((res, rej) => { srv.once('error', rej); srv.listen(0, '127.0.0.1', res); });
  const origin = 'http://127.0.0.1:' + srv.address().port;
  const launch = () => chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage'] });

  let held = null;   // a pack request kept pending on purpose, so the English state can be asserted without a race
  const open = async (mode) => {
    // A fresh browser per case: contexts inside one browser share its HTTP cache, and a pack cached by an earlier case
    // made the late-pack case pass without ever being late (measured 2027-01-02).
    const br = await launch();
    const ctx = await br.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
    let packHits = 0;
    await ctx.route('**/*', async (route) => {
      if (route.request().url().indexOf(hi) >= 0) {
        packHits += 1;
        if (mode === 'fail') return route.fulfill({ status: 404, body: 'no pack' });
        if (mode === 'slow') { await new Promise((resolve) => { held = { route, resolve }; }); return route.continue(); }
        // the boot ask, then the automatic retry, both fail; the press on the line is the third and it succeeds
        if (mode === 'retry' && packHits <= 2) return route.fulfill({ status: 404, body: 'no pack' });
        return route.continue();
      }
      return route.continue();
    });
    const p = await ctx.newPage();
    await p.addInitScript(() => {
      try {
        const s = JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}');
        s.lang = 'hi';
        localStorage.setItem('vp-prefs.v1', JSON.stringify(s));
        localStorage.setItem('vp-tour.v1', '1');
      } catch (e) {}
    });
    await p.goto(origin + '/', { waitUntil: 'domcontentloaded', timeout: 60000 });
    await p.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 60000 });
    const read = () => p.evaluate((LINEID) => {
      const DEV = /[\u0900-\u097F]/, LAT = /[A-Za-z]{3,}/;
      let hindi = 0, mixed = 0;
      const samples = [];
      for (const el of document.querySelectorAll('body *')) {
        if (el.children.length) continue;                       // an element's own text, not its subtree's
        const t = (el.textContent || '').replace(/\s+/g, ' ').trim();
        if (t.length < 4) continue;
        if (el.closest('#' + LINEID)) continue;                 // the line this round adds
        if (el.closest('pre, code, script, style')) continue;    // code samples are mixed by nature
        const dev = DEV.test(t), lat = LAT.test(t);
        if (dev && lat) { mixed += 1; if (samples.length < 3) samples.push(t.slice(0, 70)); }
        else if (dev) hindi += 1;
      }
      const box = document.getElementById(LINEID);
      const btn = document.getElementById('langPackRetry17565');
      return {
        lang: document.documentElement.lang || '', hindi, mixed, samples,
        line: !!box, lineText: box ? String(box.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 80) : null,
        retry: !!btn,
      };
    }, LINE);
    return { p, read, hits: () => packHits, close: () => br.close() };
  };

  // 1. the pack 404s
  const a = await open('fail');
  await a.p.waitForTimeout(2500);
  const one = await a.read();
  console.log('1 pack 404   ' + JSON.stringify(one) + ' packRequests=' + a.hits());
  assert.equal(one.lang, 'en', 'the document says English when the pack did not load: ' + one.lang);
  assert.ok(one.hindi <= 6, 'and the page is English, not partly Hindi: ' + one.hindi + ' elements in Hindi');
  assert.ok(one.mixed <= 1, 'and no element carries a half Hindi, half English sentence: ' + JSON.stringify(one.samples));
  assert.ok(one.line, 'and a line says the pack did not load');
  assert.ok(/दोबारा कोशिश करें/.test(String(one.lineText)), 'and the line offers the retry in the person\'s own words: ' + JSON.stringify(one.lineText));
  assert.ok(one.retry, 'and the retry is a control on that line');
  await a.close();

  // 2. the retry brings the pack
  const b = await open('retry');
  await b.p.waitForTimeout(2500);
  const before = await b.read();
  assert.ok(before.line, 'the line is up before the retry: ' + JSON.stringify(before.lineText));
  await b.p.locator('#' + RETRY).click({ force: true, timeout: 15000 });
  await b.p.waitForTimeout(2500);
  const two = await b.read();
  console.log('2 retry      ' + JSON.stringify(two) + ' packRequests=' + b.hits());
  assert.ok(two.hindi > 300, 'the retry brings the pack and the page is Hindi: ' + two.hindi + ' elements in Hindi');
  assert.equal(two.line, false, 'and the line goes when the pack arrives');
  await b.close();

  // 3. the pack arrives three seconds late
  const c = await open('slow');
  // the pack is held pending, so this is the state a person sits in while it loads - not a race with a timer
  await c.p.waitForTimeout(1500);
  const early = await c.read();
  assert.ok(held, 'the pack request is pending, so the page is in the slow-load state');
  assert.equal(early.line, false, 'the retry line is for a pack that failed, not one that is still loading: ' + JSON.stringify(early.lineText));
  held.resolve();
  // every frame from here to the end is either the English page or the Hindi one - never a half-painted one, and never
  // two flips (the language is restored once, and one repaint follows it)
  const frames = [];
  for (let i = 0; i < 14; i++) { await c.p.waitForTimeout(120); frames.push(await c.read()); }
  const between = frames.filter((f) => f.hindi > 10 && f.hindi < 300);
  assert.equal(between.length, 0, 'the flip is one paint, English to Hindi, with no half-painted frame in between: ' + JSON.stringify(between.slice(0, 2).map((f) => f.hindi)));
  const late = frames[frames.length - 1];
  console.log('3 late       early ' + JSON.stringify({ lang: early.lang, hindi: early.hindi }) + ' late ' + JSON.stringify({ lang: late.lang, hindi: late.hindi }));
  assert.equal(early.lang, 'en', 'while the pack is still on its way the page is English: ' + early.lang + ', ' + early.hindi + ' in Hindi');
  assert.ok(late.hindi > 300, 'a pack that arrives late repaints the whole screen into Hindi: ' + late.hindi + ' elements in Hindi');
  assert.equal(late.line, false, 'and nothing is left saying it failed');
  await c.close();
  srv.close();
  console.log('PASS round 17565');
})().catch((e) => { console.error('FAIL round 17565: ' + ((e && e.message) || e)); process.exit(1); });

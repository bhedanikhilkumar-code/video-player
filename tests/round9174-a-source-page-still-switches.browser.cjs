// Run with: node tests/round9174-a-source-page-still-switches.browser.cjs
//
// Round 9173 moved the Hindi and Gujarati rows into packs named by the built page, and its loader refused to switch when
// the page named no pack. Every source page names none - the split runs in the build - so on the repo's own index.html
// the language button did nothing at all: documentElement.lang stayed 'en', aria-busy never went true, no page errors.
// That is the page every static test and every lane's probe runs against, and it broke a whole lane's probes before
// anyone suspected the right commit.
//
// So this test proves both sides, on the two pages that exist:
//   - a source page (the repo files, no marker, no packs) switches language with zero lang-* requests;
//   - a built page carries the split marker, and a switch there fetches exactly one pack and repaints.
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path'), assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const root = path.resolve(__dirname, '..');
const DIST = path.join(root, 'dist', 'video-player');
execFileSync('node', [path.join(root, 'scripts', 'package-static.mjs')], { cwd: root, stdio: 'pipe' });

const sourcePage = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const builtPage = fs.readFileSync(path.join(DIST, 'index.html'), 'utf8');
assert.equal((sourcePage.match(/<meta\s+name="vp-lang-split"/g) || []).length, 0, 'the repo page is not marked as split');
assert.equal((sourcePage.match(/<meta\s+name="vp-lang-[a-z]{2}"/g) || []).length, 0, 'the repo page names no pack');
assert.equal((builtPage.match(/<meta\s+name="vp-lang-split"/g) || []).length, 1, 'the built page is marked as split');

const serve = (dir) => http.createServer((req, res) => {
  const url = new URL(req.url, 'http://localhost');
  const file = path.join(dir, url.pathname === '/' ? 'index.html' : decodeURIComponent(url.pathname));
  try {
    const body = fs.readFileSync(file);
    const type = file.endsWith('.html') ? 'text/html; charset=utf-8' : file.endsWith('.js') ? 'application/javascript' : 'application/octet-stream';
    res.writeHead(200, { 'content-type': type, 'content-length': String(body.length) });
    res.end(body);
  } catch { res.writeHead(404); res.end(); }
});

// The switch is done when the document says so and the button is no longer busy, whatever the page's starting language.
const switchedTo = async (p, lang) => {
  await p.waitForFunction((want) => document.documentElement.lang === want && document.getElementById('langBtn').getAttribute('aria-busy') !== 'true', lang, { timeout: 30000 });
  return p.evaluate(() => ({ lang: document.documentElement.lang, stats: document.getElementById('statsBtn').textContent.trim() }));
};

(async () => {
  const source = serve(root), built = serve(DIST);
  await new Promise((r) => source.listen(8494, '127.0.0.1', r));
  await new Promise((r) => built.listen(8495, '127.0.0.1', r));
  const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox', '--disable-gpu'] });
  const steps = [];
  const open = async (port) => {
    const context = await browser.newContext({ viewport: { width: 900, height: 700 } });
    const base = 'http://localhost:' + port;
    await context.route('**/*', (r) => r.request().url().startsWith(base) ? r.continue() : r.abort());
    await context.addInitScript(() => {
      if (location.hostname !== 'localhost') return;
      localStorage.setItem('vp-tour.v1', '1');
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en' }));
    });
    const p = await context.newPage();
    const asked = [], errors = [];
    p.on('request', (r) => { if (/\/lang-[a-z]{2}\./.test(r.url())) asked.push(r.url()); });
    p.on('pageerror', (e) => errors.push(e.message.slice(0, 140)));
    await p.goto(base + '/');
    await p.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 60000 });
    return { context, p, asked, errors };
  };
  try {
    // The source page: no marker, no packs, and the switch still works.
    {
      const { context, p, asked, errors } = await open(8494);
      assert.equal(await p.evaluate(() => document.documentElement.lang), 'en', 'the source page boots in English');
      await p.evaluate(() => document.getElementById('langBtn').click());
      const hindi = await switchedTo(p, 'hi');
      assert.match(hindi.stats, /[\u0900-\u097F]/, 'the source page repaints in Devanagari: ' + hindi.stats);
      await p.evaluate(() => document.getElementById('langBtn').click());
      const gujarati = await switchedTo(p, 'gu');
      assert.match(gujarati.stats, /[\u0A80-\u0AFF]/, 'and on to Gujarati: ' + gujarati.stats);
      assert.equal(asked.length, 0, 'the source page never asks for a pack (asked: ' + asked.join(', ') + ')');
      assert.deepEqual(errors, [], 'no page errors');
      steps.push('source page: en -> hi ("' + hindi.stats + '") -> gu ("' + gujarati.stats + '"), zero pack requests');
      await context.close();
    }

    // The built page: marked as split, one pack per language, repaint after it arrives.
    {
      const { context, p, asked, errors } = await open(8495);
      assert.equal(await p.evaluate(() => document.documentElement.lang), 'en', 'the built page boots in English');
      await p.evaluate(() => document.getElementById('langBtn').click());
      const hindi = await switchedTo(p, 'hi');
      assert.match(hindi.stats, /[\u0900-\u097F]/, 'the built page repaints in Devanagari: ' + hindi.stats);
      assert.equal(asked.length, 1, 'the built page asks for exactly one pack (asked: ' + asked.length + ')');
      assert.deepEqual(errors, [], 'no page errors');
      steps.push('built page: marked as split, one pack for Hindi, repaint to "' + hindi.stats + '"');
      await context.close();
    }

    console.log('PASS a source page still switches, and a built page still fetches:\n  ' + steps.join('\n  '));
  } finally {
    await browser.close();
    source.close();
    built.close();
  }
})().catch((e) => { console.error(e); process.exitCode = 1; });

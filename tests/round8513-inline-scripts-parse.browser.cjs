// Run: node tests/round8513-inline-scripts-parse.browser.cjs   (first, before any browser test)
// Round 8513: on 12 Dec a commit added two rows to the Gujarati shortcut-sheet table and left one of
// them without its trailing comma, with a doubled comma on the next. That one block could not parse, so
// T was never defined and every later block threw: the page never initialised. The failure did not look
// like one mistake - about fifty unrelated tests across six lanes failed at boot, the live page loaded
// nothing, and three lanes spent minutes bisecting before anyone saw the comma.
//
// This is the guard that would have said it in one line, and it needs no browser: every inline script
// block in index.html is parsed on its own, so it reports the block even when the page is too broken to
// load. A content guard inside the page cannot report this, because it never runs.
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');

const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
const re = /<script\b([^>]*)>([\s\S]*?)<\/script>/gi;
let m, blocks = 0;
const bad = [];
while ((m = re.exec(html))) {
  if (/\bsrc\s*=/.test(m[1] || '')) continue; // an external script is not an inline block
  blocks++;
  const startsAt = html.slice(0, m.index).split('\n').length;
  try {
    new vm.Script(m[2], { filename: 'index.html:inline' + blocks });
  } catch (e) {
    // Name the block by the line it starts on, and the line inside the block the parser stopped at, so
    // the message points at the edit rather than at the page.
    const first = String(e.message).split('\n')[0];
    const where = /index\.html:inline\d+:(\d+)/.exec(String(e.stack));
    bad.push({ block: blocks, startsAtLine: startsAt, atBlockLine: where ? Number(where[1]) : null, error: first });
  }
}
assert.ok(blocks >= 50, 'index.html still carries its inline script blocks, got ' + blocks);
assert.deepEqual(bad, [], 'every inline script block parses; unparseable: ' + JSON.stringify(bad));
console.log('PASS all ' + blocks + ' inline script blocks in index.html parse');

// Phase two: the page the browser actually gets. Parsing is necessary, not sufficient - a block can
// parse and still throw before the ready flag - so a real load has to set it with no page errors.
(async () => {
  const http = require('node:http');
  const { chromium } = require('playwright');
  const root = path.join(__dirname, '..');
  const server = http.createServer((q, r) => {
    try {
      const f = path.join(root, new URL(q.url, 'http://local').pathname.replace(/^\//, '') || 'index.html');
      r.setHeader('Content-Type', f.endsWith('.html') ? 'text/html' : 'application/octet-stream');
      r.end(fs.readFileSync(f));
    } catch (e) { r.writeHead(404); r.end(); }
  });
  await new Promise((res) => server.listen(0, res));
  const origin = 'http://localhost:' + server.address().port;
  const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage'] });
  const errors = [];
  try {
    const ctx = await browser.newContext({ serviceWorkers: 'block' });
    const page = await ctx.newPage();
    page.on('pageerror', (e) => errors.push(String(e.message).slice(0, 200)));
    // Round 8432: this page needs 8 to 16 seconds to reach its ready flag on a loaded box, and the wait gave it 8, so a
    // healthy page could fail here. A page that really does not boot used to surface as a Playwright timeout with no
    // words about the page; it now says so, with the page errors that explain it.
    await page.goto(origin + '/', { waitUntil: 'domcontentloaded', timeout: 60000 });
    try {
      await page.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
    } catch (e) {
      assert.fail('the page did not boot: the ready flag was not set within 60 seconds; page errors: ' + JSON.stringify(errors));
    }
    const flags = await page.evaluate(() => ({ main: !!window.__vpMainOk325, queue: !!window.__vpLocalQueue443 }));
    assert.equal(flags.main, true, 'a real load sets the page ready flag');
    assert.equal(flags.queue, true, 'and the library queue is up beside it');
    // Round 8434: boot is half the page. Open a source the way a person does and the page has to take it without errors.
    await page.locator('#lpFile').setInputFiles(require('./round799-sqrt-fixture.cjs')());
    await page.waitForFunction(() => window.lpVideo && lpVideo.readyState >= 2, null, { timeout: 60000 });
    assert.deepEqual(errors, [], 'a real load raises no page errors, got ' + JSON.stringify(errors));
  } finally {
    await browser.close();
    server.close();
  }
  console.log('PASS a real load sets the page ready flags with no page errors');
})().catch((e) => { console.error(e && e.stack || e); process.exit(1); });

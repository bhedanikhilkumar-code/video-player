// Run with: node tests/round9182-a-copy-says-what-it-wrote.browser.cjs
//
// The lane's first question about a copy button is whether its success message is backed by bytes. It is easy to answer
// wrongly in both directions: a page with clipboard permission granted can pass while the app's fallback is broken, and
// a page with no permission can look like a failure when the fallback worked. So this test refuses the clipboard API
// deliberately (no permission, so navigator.clipboard.writeText throws), clicks the card's own Copy list chip, and reads
// the clipboard from a SECOND context that does have read permission.
//
// The reader writes a unique marker before the click and checks it is gone afterwards. Without that, a clipboard left
// over from an earlier run satisfies every assertion and the guard would pass for a copy that never happened.
//
// Shown red two ways. With every clipboard write in the app disabled (all 18 document.execCommand("copy") calls
// replaced by false) it fails on the wait for "copied", because the app correctly stops claiming it. And with the queue
// chip's OWN fallback mutated to report success without writing - `ta.remove(); done(true)` in place of the execCommand
// call and its result - it fails on the marker: "the copy replaced the marker, so the bytes are this click's:
// PRE-...-marker". That second mutation is the one that matters, because it is the exact defect the test exists for.
// Mutating vpCopySafe instead proves nothing here: the queue chip reaches the clipboard through its own handler, not
// through that helper, which is why the first attempt at this proof came back green.
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path'), assert = require('node:assert/strict');
const root = path.resolve(__dirname, '..');
const PORT = 8512;
const server = http.createServer((req, res) => {
  const url = new URL(req.url, 'http://localhost');
  const file = path.join(root, url.pathname === '/' ? 'index.html' : decodeURIComponent(url.pathname));
  try {
    const body = fs.readFileSync(file);
    res.writeHead(200, { 'content-type': file.endsWith('.html') ? 'text/html; charset=utf-8' : file.endsWith('.js') ? 'application/javascript' : 'application/octet-stream' });
    res.end(body);
  } catch { res.writeHead(404); res.end(); }
});
const item = (id, title) => ({ id, title, url: 'https://example.com/' + id, dur: 120, added: 1700000000000 });
const seed = { queue: [item('eeeeeeeeee1', 'Sentinel one'), item('eeeeeeeeee2', 'Sentinel two')], favs: [], hist: [], later: [] };
const boot = async (browser, origin, permissions) => {
  const context = await browser.newContext({ permissions, viewport: { width: 900, height: 900 } });
  await context.route('**/*', (r) => r.request().url().startsWith(origin) ? r.continue() : r.abort());
  await context.addInitScript((seed) => {
    if (location.hostname !== 'localhost') return;
    localStorage.setItem('vp-tour.v1', '1');
    if (!localStorage.getItem('vp-prefs.v1')) localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en' }));
    // Seed once per tab: an init script runs on every navigation.
    if (!sessionStorage.getItem('__seeded')) { localStorage.setItem('vp-library.v1', JSON.stringify(seed)); sessionStorage.setItem('__seeded', '1'); }
  }, seed);
  const page = await context.newPage();
  await page.goto(origin + '/');
  await page.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 60000 });
  return { context, page };
};
(async () => {
  await new Promise((r) => server.listen(PORT, '127.0.0.1', r));
  const origin = 'http://localhost:' + PORT;
  const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox', '--disable-gpu'] });
  try {
    const writer = await boot(browser, origin, []);
    const reader = await boot(browser, origin, ['clipboard-read', 'clipboard-write']);

    // The premise: the writer's context refuses the clipboard API, so the app has to use its own fallback.
    const refused = await writer.page.evaluate(async () => { try { await navigator.clipboard.writeText('probe'); return false; } catch (e) { return true; } });
    assert.equal(refused, true, 'the premise: this context refuses the clipboard API, so the app must use its fallback');

    // The marker the copy has to replace.
    const marker = 'PRE-' + Date.now() + '-marker';
    const before = await reader.page.evaluate(async (m) => { try { await navigator.clipboard.writeText(m); return await navigator.clipboard.readText(); } catch (e) { return 'ERR ' + e.message; } }, marker);
    assert.equal(before, marker, 'the premise: the clipboard holds only the marker this test wrote');

    // The click, then the same clipboard read again.
    await writer.page.evaluate(() => { const c = document.getElementById('vpToastClose'); if (c) c.click(); });
    await writer.page.waitForTimeout(600);
    await writer.page.evaluate(() => document.getElementById('copyQueueBtn').click());
    await writer.page.waitForFunction(() => { const n = [...document.querySelectorAll('#vpToast')].pop(); return !!n && /copied/i.test(n.textContent); }, null, { timeout: 20000 });
    const said = await writer.page.evaluate(() => { const n = [...document.querySelectorAll('#vpToast')].pop(); return n.textContent.trim().slice(0, 60); });

    const clip = await reader.page.evaluate(async () => { try { return await navigator.clipboard.readText(); } catch (e) { return 'ERR ' + e.message; } });
    assert.ok(!clip.startsWith('ERR'), 'the clipboard could be read for the check: ' + clip.slice(0, 60));
    assert.ok(!clip.includes(marker), "the copy replaced the marker, so the bytes are this click's: " + JSON.stringify(clip.slice(0, 60)));
    for (const row of seed.queue) {
      assert.ok(clip.includes(row.title), 'the copied list carries the row title ' + JSON.stringify(row.title));
      assert.ok(clip.includes(row.id), 'and its link ' + JSON.stringify(row.id));
    }
    assert.ok(/^1\./.test(clip), 'the list is numbered from one: ' + JSON.stringify(clip.slice(0, 20)));
    await writer.context.close();
    await reader.context.close();
    console.log('PASS a copy says what it wrote: with the clipboard API refused, "' + said + '" and the clipboard holds both rows:\n  ' + JSON.stringify(clip.slice(0, 100)));
  } finally {
    await browser.close();
    server.close();
  }
})().catch((e) => { console.error(e); process.exitCode = 1; });

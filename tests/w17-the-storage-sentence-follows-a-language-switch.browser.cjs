// GUARD-BUDGET: 60 s - one boot plus two language switches with a storage check; measured 18 s on this box 2026-12-27
// Round w17: the storage card's sentence follows a language switch.
//
// Measured on main: a page booted in Hindi says the storage summary in Hindi. Switch the language to English and the
// live region beside the chip kept the Hindi sentence ("इस ऐप ने इस्तेमाल किया: 4.5 KB (0%) लगभग 5 MB में से") while the
// rest of the page moved to English - a screen reader user changes language and the app keeps speaking the previous one
// in the very place it announces what it found. The card now keeps the facts its sentence was built from and says the
// same thing again in the language now chosen, in both directions.
const assert = require('node:assert/strict');
const http = require('node:http'), fs = require('node:fs'), path = require('node:path');
const { chromium } = require('playwright');
const root = path.resolve(__dirname, '..');
(async () => {
  const srv = http.createServer((q, r) => {
    try { const f = path.join(root, new URL(q.url, 'http://local').pathname.replace(/^\//, '') || 'index.html');
      r.setHeader('Content-Type', f.endsWith('.html') ? 'text/html' : 'application/octet-stream'); r.end(fs.readFileSync(f)); }
    catch (e) { r.writeHead(404); r.end(); }
  });
  const origin = await new Promise((res) => srv.listen(0, '127.0.0.1', () => res('http://127.0.0.1:' + srv.address().port)));
  const br = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox', '--disable-gpu'] });
  try {
    const ctx = await br.newContext({ viewport: { width: 1000, height: 1000 }, serviceWorkers: 'block' });
    await ctx.addInitScript(() => { if (location.hostname !== '127.0.0.1') return;
      localStorage.setItem('vp-tour.v1', '1'); localStorage.setItem('vp-lang-done441', '1');
      localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [{ id: 'aaaaaaaaaaa', title: 'First clip' }], later: [], favs: [], hist: [] })); });
    const p = await ctx.newPage();
    p.setDefaultTimeout(30000);
    const boot = async () => { await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 }); await p.waitForTimeout(900); };
    const lang = () => p.evaluate(() => document.documentElement.lang);
    const said = () => p.evaluate(() => {
      const el = document.getElementById('storChkSay');
      return { text: el ? (el.textContent || '') : null, live: el ? (el.getAttribute('aria-live') || '') : '' };
    });
    const to = async (want) => { for (let i = 0; i < 4; i++) { if (await lang() === want) break; await p.locator('#langBtn').click(); await p.waitForTimeout(400); } await p.waitForTimeout(600); };
    const check = async () => { await p.locator('#storChkBtn').focus(); await p.keyboard.press('Enter'); await p.waitForTimeout(900);
      await p.locator('#storChkBtn').focus(); await p.keyboard.press('Enter'); await p.waitForTimeout(400); };
    const dev = /[\u0900-\u097F\u0A80-\u0AFF]/;

    await p.goto(origin + '/', { waitUntil: 'domcontentloaded' });
    await boot();
    // boot in Hindi, then say the storage sentence
    await to('hi');
    await p.reload({ waitUntil: 'domcontentloaded' });
    await boot();
    assert.equal(await lang(), 'hi', 'the page did not boot in Hindi');
    await check();
    const hiBoot = await said();
    console.log('booted in Hindi: ' + JSON.stringify(hiBoot));
    assert.ok(hiBoot.live === 'polite', 'the storage sentence is not in a polite live region: ' + JSON.stringify(hiBoot.live));
    assert.ok(dev.test(hiBoot.text || ''), 'the sentence is not in Hindi after a Hindi boot: ' + JSON.stringify(hiBoot.text));

    // switch to English: the sentence must follow
    await to('en');
    const en = await said();
    console.log('after switching to English: ' + JSON.stringify(en));
    assert.ok(/Used by this app/.test(en.text || ''), 'the sentence stayed in the previous language after switching to English: ' + JSON.stringify(en.text));

    // and back to Hindi
    await to('hi');
    const hi = await said();
    console.log('after switching back to Hindi: ' + JSON.stringify(hi));
    assert.ok(dev.test(hi.text || ''), 'the sentence did not follow back to Hindi: ' + JSON.stringify(hi.text));
    assert.ok(!/Used by this app/.test(hi.text || ''), 'the English sentence is still on screen after switching to Hindi: ' + JSON.stringify(hi.text));
    console.log('PASS the storage card\'s sentence follows a language switch');
  } finally { await br.close(); srv.close(); }
})().catch((e) => { console.error(e && e.message || e); process.exit(1); });

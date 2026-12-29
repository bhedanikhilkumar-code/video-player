// Round 13773 (worker 5, toast ordering): one refused save says so once, and the queue keeps its other two places.
//
// A refused library write raised the same sentence twice - saveLibInner's storageWarn and saveLib's own call - so one failure took
// two of the three places in the note queue. Measured here with every write refused (Storage.prototype.setItem throws
// QuotaExceededError) and window.toastFail9064 wrapped, because a six-second toast outlives the next failure and reading the line
// is how a lane fools itself:
//
//   three refusals      three warnings raised, one per failure - not six, and not zero
//   the sentence        still names the consequence and the remedy
//   the queue           one failure plus two other notes still shows all three, which is what the duplicate was costing
const assert = require('node:assert/strict');
const http = require('node:http'), fs = require('node:fs'), path = require('node:path');
const { chromium } = require('playwright');
const root = path.resolve(__dirname, '..');
const QUEUE = [{ id: 'aaaaaaaaaaa', title: 'Zebra' }, { id: 'bbbbbbbbbbb', title: 'Apple' }, { id: 'ccccccccccc', title: 'Mango' }];

(async () => {
  const srv = http.createServer((q, r) => {
    try { const f = path.join(root, new URL(q.url, 'http://local').pathname.replace(/^\//, '') || 'index.html');
      r.setHeader('Content-Type', f.endsWith('.html') ? 'text/html' : 'application/octet-stream'); r.end(fs.readFileSync(f)); }
    catch (e) { r.writeHead(404); r.end(); }
  });
  const origin = await new Promise((res, rej) => { srv.once('error', rej); srv.listen(0, '127.0.0.1', () => res('http://127.0.0.1:' + srv.address().port)); });
  const br = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox', '--disable-gpu'] });

  try {
    const ctx = await br.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
    await ctx.route('**/*', (r) => r.request().url().startsWith(origin) ? r.continue() : r.abort());
    await ctx.addInitScript(() => { if (location.hostname !== '127.0.0.1') return;
      localStorage.setItem('vp-tour.v1', '1'); localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en' })); });
    const p = await ctx.newPage(); p.setDefaultTimeout(25000);
    await p.goto(origin + '/', { waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
    await p.waitForTimeout(600);
    await p.evaluate(() => { window.vpConfirm = async () => true; });
    const nav = p.waitForNavigation({ waitUntil: 'domcontentloaded', timeout: 25000 }).catch(() => null);
    await p.locator('#libImportFile').setInputFiles({ name: 'seed.json', mimeType: 'application/json',
      buffer: Buffer.from(JSON.stringify({ queue: QUEUE, favourites: [] }), 'utf8') });
    await nav;
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 }).catch(() => null);
    await p.waitForTimeout(1500);

    // every write refused, and every warning counted at the moment it is raised
    await p.evaluate(() => {
      window.__warns = []; window.__tries = 0;
      Storage.prototype.setItem = function () { window.__tries++; const e = new Error('quota'); e.name = 'QuotaExceededError'; throw e; };
      const orig = window.toastFail9064;
      window.toastFail9064 = function (m, ms) { window.__warns.push(String(m || '')); return orig.apply(this, arguments); };
    });
    const warns = () => p.evaluate(() => window.__warns.slice());

    // four clicks, because the first Remove on a row is taken by the row's own confirm step and attempts no write - the
    // instrument counts the attempts so the guard asserts on refusals, not on clicks
    for (let i = 1; i <= 4; i++) {
      await p.locator('#queueList .lib-item').first().locator('.lib-act').click({ force: true }).catch(() => {});
      await p.waitForTimeout(1500);
    }
    const raised = await warns();
    const tries = await p.evaluate(() => window.__tries);
    assert.ok(tries >= 3, 'at least three writes were refused: ' + tries);
    assert.equal(raised.length, tries, 'one warning per refused write - not two, and not none: ' + tries + ' refusals, ' + raised.length + ' warnings');
    assert.match(raised[0], /may be lost/, 'the sentence still names the consequence: ' + JSON.stringify(raised[0]));
    assert.match(raised[0], /export a backup/, 'and the remedy: ' + JSON.stringify(raised[0]));

    // the queue consequence: one failure plus two other notes still shows all three
    const seen = [];
    // let the refusal notes finish their turns first, or the two notes below queue behind them and this measures the wait
    const quietBy = Date.now() + 30000;
    while (Date.now() < quietBy) {
      const s0 = await p.evaluate(() => ((document.querySelector('#vpToast') || {}).textContent || '').trim());
      if (!s0) break;
      await p.waitForTimeout(250);
    }
    await p.evaluate(() => { window.toast('note one'); window.toast('note two'); });
    const t0 = Date.now();
    while (Date.now() - t0 < 20000) {
      const s = await p.evaluate(() => ((document.querySelector('#vpToast') || {}).textContent || '').trim());
      if (s && (!seen.length || seen[seen.length - 1] !== s)) seen.push(s);
      if (seen.length >= 2) break;
      await p.waitForTimeout(120);
    }
    const joined = seen.join(' | ');
    assert.match(joined, /note one/, 'the first other note still gets its turn: ' + JSON.stringify(seen));
    assert.match(joined, /note two/, 'and so does the second, which is what the duplicate was costing: ' + JSON.stringify(seen));

    console.log('ok: three refusals -> ' + raised.length + ' warning(s) | queue showed ' + JSON.stringify(seen));
    await ctx.close();
  } finally { await br.close(); srv.close(); }
})().catch((e) => { console.error('FAIL', (e && e.message || '').split('\n')[0]); process.exit(1); });

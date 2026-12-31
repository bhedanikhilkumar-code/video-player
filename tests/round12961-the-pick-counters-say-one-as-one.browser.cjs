// Round 12961 (w2): the pick counters said one as many.
//
// Measured on the tree before this round, 390x844, a queue of three seeded, one row picked and the language switched
// with the real #langBtn: English "1 picked", Hindi "1 \u091a\u0941\u0928\u0947" - the plural - and Gujarati "1 \u0aaa\u0ab8\u0a82\u0aa6".
// The count was right in every state; the word was wrong at one, which is the same lie 12786 fixed for the download
// sentences ("1 \u092a\u0942\u0930\u093e \u0939\u0941\u0906", never "1 \u092a\u0942\u0930\u0947 \u0939\u0941\u090f").
//
// This guard reads the counter the person reads, in three languages, and it reads the transition a person actually makes:
// two picked and then one unpicked, not only a fresh single pick. Gujarati is asserted at exactly "1 \u0aaa\u0ab8\u0a82\u0aa6", so a
// later change that gives it a singular row it does not need fails here by name.
//
// The last two checks are the other six counters: the queue's is driven here, and the file says whether the rest still
// ask the same helper instead of gluing a number to the word themselves.
const assert = require('node:assert/strict');
const http = require('node:http'), fs = require('node:fs'), path = require('node:path');
const { chromium } = require('playwright');
const root = path.resolve(__dirname, '..');
const QUEUE = [{ id: 'aaaaaaaaaaa', title: 'Zebra' }, { id: 'bbbbbbbbbbb', title: 'Apple' }, { id: 'ccccccccccc', title: 'Mango' }];
const ONE_HI = '1 \u091a\u0941\u0928\u093e';
const TWO_HI = '2 \u091a\u0941\u0928\u0947';
const ONE_GU = '1 \u0aaa\u0ab8\u0a82\u0aa6';
const TWO_GU = '2 \u0aaa\u0ab8\u0a82\u0aa6';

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

    const count = () => p.evaluate(() => (document.querySelector('#qPickCount').textContent || '').trim());
    const openBar = async () => { if (await p.locator('#qPickBar').isHidden()) { await p.locator('#qPickBtn').click(); await p.waitForTimeout(600); } };
    const chip = (i) => p.locator('#queueList .lib-item').nth(i).locator('button.q-pick-box');
    const clickChip = async (i) => { const l = chip(i); await l.scrollIntoViewIfNeeded(); await p.waitForTimeout(200); await l.click(); await p.waitForTimeout(500); };
    const lang = async (want) => {
      for (let i = 0; i < 4; i++) {
        if ((await p.evaluate(() => document.documentElement.lang)) === want) return;
        await p.locator('#langBtn').click();
        await p.waitForFunction(() => document.getElementById('langBtn').getAttribute('aria-busy') === 'false', null, { timeout: 30000 }).catch(() => null);
        await p.waitForTimeout(800);
      }
      assert.equal(await p.evaluate(() => document.documentElement.lang), want, 'the page reached ' + want);
    };

    await openBar();
    await clickChip(0);
    assert.equal(await count(), '1 picked', 'one picked reads as one in English');
    await clickChip(1);
    assert.equal(await count(), '2 picked', 'two picked reads as two in English');
    await clickChip(1);
    assert.equal(await count(), '1 picked', 'unpicking back to one reads as one in English');

    await lang('hi');
    await openBar();
    assert.equal(await count(), ONE_HI, 'one picked reads as ONE in Hindi, not the plural: got ' + JSON.stringify(await count()));
    await clickChip(1);
    assert.equal(await count(), TWO_HI, 'two picked keeps the plural in Hindi: got ' + JSON.stringify(await count()));
    await clickChip(1);
    assert.equal(await count(), ONE_HI, 'unpicking back to one in Hindi reads as ONE again: got ' + JSON.stringify(await count()));

    await lang('gu');
    await openBar();
    assert.equal(await count(), ONE_GU, 'Gujarati one picked keeps its invariant word: got ' + JSON.stringify(await count()));
    await clickChip(1);
    assert.equal(await count(), TWO_GU, 'Gujarati two picked reads as two: got ' + JSON.stringify(await count()));
    await clickChip(1);
    assert.equal(await count(), ONE_GU, 'Gujarati unpicking back to one keeps the same word: got ' + JSON.stringify(await count()));

    // the other six counters: the queue's is driven above, and the file says whether the rest ask the same helper.
    const page = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
    const named = page.match(/src="(app-1\.[0-9a-f]{10}\.js)"/);
    assert.ok(named, 'index.html names the app-1 bundle');
    const bundle = fs.readFileSync(path.join(root, named[1]), 'utf8');
    const calls = (bundle.match(/pickCountN\(/g) || []).length;
    assert.equal(calls, 8, 'the seven pick counters ask one helper (one definition, seven calls), found ' + calls);
    /* Round 12961 (lane w27): this counted every place the plural word is glued after a space, and a button's own
       label is not a counter - "None picked" on the pick bar's None chip (round 16434's aria-labels) read as a second
       glue and turned the whole guard red on a tip where every counter was right. Only a glue that is not a label
       counts now, so a real counter that bypasses pickCountN still fails here by name. */
    const glues = [];
    for (let at = bundle.indexOf('+ " " + T("picked")'); at >= 0; at = bundle.indexOf('+ " " + T("picked")', at + 1)) {
      const before = bundle.slice(Math.max(0, at - 140), at);
      if (/T\("None"\)\s*$/.test(before) || /T\("All"\)\s*$/.test(before)) continue; // a chip's label, not a count
      glues.push(before.slice(-70));
    }
    const glue = glues.length;
    assert.equal(glue, 1, 'no counter glues a number to the plural word outside the helper, found ' + glue
      + (glues.length ? ' - ' + JSON.stringify(glues) : ''));

    console.log('ok: en one/two/one, hi ' + JSON.stringify(ONE_HI) + ' / ' + JSON.stringify(TWO_HI) + ' / back, gu ' + JSON.stringify(ONE_GU)
      + ' / ' + JSON.stringify(TWO_GU) + ' / back | pickCountN calls ' + calls + ' | glue lines ' + glue);
    await ctx.close();
  } finally { await br.close(); srv.close(); }
})().catch((e) => { console.error('FAIL', (e && e.message || '').split('\n')[0]); process.exit(1); });

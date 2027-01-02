// Round 10262 (worker 5, bulk-pick component): the first pick lands, the count is announced, and the chip is a target.
//
// Three measured defects in the bulk-pick panel, all on the tree before this round:
//
//   1. the first pick after the panel opens was lost. Measured with capture listeners: the click reached the right chip,
//      the chip did not move, and the count stayed "Tap videos to pick them." - on the pick chip AND on the row's open
//      chip, whichever was pressed first, while every later pick worked. The picked list matched rows by object identity
//      and a render replaces those objects, so the first pick was pruned away by the very next repaint.
//   2. `#qPickCount` had no role and no aria-live, so the count - the one piece of feedback the panel exists to give -
//      changed silently for anyone not looking at it.
//   3. the pick chip measured 30x30 while every other control in the queue holds the app's 44px.
//
// How to click it, because it cost a wrong finding once: the chip sits low in a long list, and at 390x844 its centre can
// be at cy=1246 on an 844px viewport, where elementFromPoint returns null and a coordinate click lands nowhere. This test
// always scrolls the chip into view and clicks it the way a person would after scrolling.
//
// Measured here (390x844, English then Hindi), three titled rows:
//   first click     "1 picked", and the row it names is the row that shows the tick
//   second click    "2 picked"
//   the count       role=status, aria-live=polite, aria-atomic=true, and it survives the language repaint
//   the chip        44x44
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
    await p.locator('#libImportFile').setInputFiles({ name: 'seed.json', mimeType: 'application/json',
      buffer: Buffer.from(JSON.stringify({ queue: QUEUE, favourites: [] }), 'utf8') });
    // Round 13501 (w4): the import applies in place - measured by counting documents across a real import, the app
    // no longer reloads - so this waited 25 s for an event that never came and swallowed the timeout. It goes straight
    // to the state it already waits for below.
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 }).catch(() => null);
    await p.waitForTimeout(1500);

    const state = () => p.evaluate(() => {
      const c = document.querySelector('#qPickCount');
      return {
        text: (c.textContent || '').trim(), role: c.getAttribute('role'), live: c.getAttribute('aria-live'), atomic: c.getAttribute('aria-atomic'),
        rows: Array.from(document.querySelectorAll('#queueList .lib-item')).map((li) => ({
          title: (li.querySelector('.lib-open') ? li.querySelector('.lib-open').textContent : '').trim().slice(0, 12),
          picked: li.classList.contains('q-picked'),
          pressed: li.querySelector('.q-pick-box') ? li.querySelector('.q-pick-box').getAttribute('aria-pressed') : null,
          w: li.querySelector('.q-pick-box') ? Math.round(li.querySelector('.q-pick-box').getBoundingClientRect().width) : 0,
          h: li.querySelector('.q-pick-box') ? Math.round(li.querySelector('.q-pick-box').getBoundingClientRect().height) : 0,
        })),
      };
    });
    const clickChip = async (n) => {
      const l = p.locator('#queueList .lib-item').nth(n).locator('button.q-pick-box');
      await l.scrollIntoViewIfNeeded();
      await p.waitForTimeout(200);
      await l.click();
      await p.waitForTimeout(500);
    };

    await p.locator('#qPickBtn').click();
    await p.waitForTimeout(600);
    const opened = await state();
    assert.equal(opened.role, 'status', 'the count is a status region: ' + JSON.stringify(opened.role));
    assert.equal(opened.live, 'polite', 'the count is announced politely: ' + JSON.stringify(opened.live));
    assert.equal(opened.atomic, 'true', 'the whole sentence is announced: ' + JSON.stringify(opened.atomic));
    assert.match(opened.text, /Tap videos to pick them\./, 'the empty panel still says how to start: ' + JSON.stringify(opened.text));
    const chip = opened.rows[0];
    assert.ok(chip.w >= 44 && chip.h >= 44, 'the pick chip is at least 44x44 like the rest of the queue: ' + JSON.stringify({ w: chip.w, h: chip.h }));

    // the first click on a freshly opened panel must land - this is the defect the round is named for
    await clickChip(0);
    const first = await state();
    assert.match(first.text, /^1 picked$/, 'the first pick after the panel opens lands: ' + JSON.stringify(first.text));
    assert.equal(first.rows[0].picked, true, 'the row that was clicked is the row that is picked: ' + JSON.stringify(first.rows.map((r) => [r.title, r.picked])));
    assert.equal(first.rows[1].picked, false, 'and no other row was picked for it');

    await clickChip(1);
    const second = await state();
    assert.match(second.text, /^2 picked$/, 'the second pick lands too: ' + JSON.stringify(second.text));
    assert.deepEqual(second.rows.map((r) => r.picked), [true, true, false], 'exactly the two clicked rows are picked');

    // the sentence follows the app's language like the rest of the panel
    await p.locator('#langBtn').click();
    await p.waitForFunction(() => document.getElementById('langBtn').getAttribute('aria-busy') === 'false', null, { timeout: 30000 }).catch(() => null);
    await p.waitForTimeout(600);
    const hi = await state();
    assert.equal(await p.evaluate(() => document.documentElement.lang), 'hi', 'the page is in Hindi');
    // Round 12980 (w2): this check was the script range /[\u0900-\u097F]/, so any Devanagari passed. Measured: with the
    // plural row replaced by a different Devanagari word the whole test still passed and printed hi "2 गलत".
    // The sentence is asserted word for word now, against the words a person should read - not the range the script
    // is written in, and not a string read back out of the dictionary the code under test also reads.
    assert.equal(hi.text, '2 चुने', 'the count sentence is the app\'s own Hindi words: ' + JSON.stringify(hi.text));
    assert.equal(hi.role, 'status', 'the region survives the language repaint: ' + JSON.stringify(hi.role));

    console.log('ok: chip ' + chip.w + 'x' + chip.h + ' | first ' + JSON.stringify(first.text) + ' | second ' + JSON.stringify(second.text)
      + ' | picked ' + JSON.stringify(second.rows.map((r) => r.picked)) + ' | role=' + opened.role + ' live=' + opened.live
      + ' | hi ' + JSON.stringify(hi.text));
    await ctx.close();
  } finally { await br.close(); srv.close(); }
})().catch((e) => { console.error('FAIL', (e && e.message || '').split('\n')[0]); process.exit(1); });

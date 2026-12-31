// Round 10272 (worker 5, pointer rest): every queue chip that a pointer can reach answers it.
//
// The queue's chips lift on hover: translateY(-2px) and a deeper shadow. That is the only feedback a mouse gets before it
// commits to a press, and it is the state this lane calls pointer rest. Measured on 390x844 with the library open and three
// rows seeded, and - the part that matters - each reading is taken only where `elementFromPoint` at the control's centre
// returns the control itself. Three earlier probes in this lane measured empty space and reported it as a missing hover
// state; the precondition is what stops that.
//
// Measured: the length sort chip, the pick-many chip and a row's Remove chip all lift on hover (transform and box-shadow
// both change), and each of them is at least 44x44.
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

    // the library section is collapsed at boot: open it the way a person does, or every reading below is of a clipped box
    const head = p.locator('#library .sec-head, #library button').first();
    await head.evaluate((e) => e.scrollIntoView({ block: 'center' }));
    await p.waitForTimeout(500);
    const hb = await head.boundingBox();
    assert.ok(hb, 'the library header is reachable');
    await p.mouse.click(hb.x + hb.width / 2, hb.y + hb.height / 2);
    await p.waitForTimeout(900);
    const opened = await p.evaluate(() => {
      const lib = document.getElementById('library');
      return { client: lib.clientHeight, scroll: lib.scrollHeight };
    });
    assert.ok(opened.client >= opened.scroll - 2, 'the library is open: ' + JSON.stringify(opened));

    const style = (e) => { const s = getComputedStyle(e); return { tf: s.transform, sh: s.boxShadow }; };
    const measured = [];
    for (const sel of ['#sortLenQueueBtn', '#qPickBtn', '#queueList .lib-item button[aria-label^="Remove"]']) {
      const el = p.locator(sel).first();
      /* Round 16150 (w2): the control was read while the queue was still painting - measured on the base, #sortLenQueueBtn
         read 0x0 with the point over it landing on the page wrapper, while the same control measured 112x44 a moment later.
         The wait is on the control now: it is scrolled into the clear band and its own geometry is what the assertions read. */
      await el.waitFor({ state: 'visible', timeout: 15000 }).catch(() => {});
      for (let i = 0; i < 20; i++) {
        const y = await el.evaluate((e) => Math.round(e.getBoundingClientRect().top));
        if (y > 220 && y < 640) break;
        await p.evaluate((d) => { window.scrollBy({ top: d, behavior: 'instant' }); }, y - 430);
        await p.waitForTimeout(150);
      }
      let geo = null;
      for (let i = 0; i < 20; i++) {
        geo = await el.evaluate((e) => {
          const r = e.getBoundingClientRect();
          const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
          const top = document.elementFromPoint(cx, cy);
          return { cx, cy, self: top === e, w: Math.round(r.width), h: Math.round(r.height), top: top ? (top.id || String(top.className).slice(0, 16)) : null };
        });
        if (geo.self && geo.w >= 44 && geo.h >= 44) break;
        await p.evaluate((d) => { window.scrollBy({ top: d, behavior: 'instant' }); }, (geo.cy || 0) - 430);
        await p.waitForTimeout(150);
      }
      assert.ok(geo.self, 'the reading is of the control itself, not what covers it: ' + sel + ' ' + JSON.stringify(geo));
      assert.ok(geo.w >= 44 && geo.h >= 44, sel + ' is at least 44x44: ' + JSON.stringify([geo.w, geo.h]));
      const rest = await el.evaluate(style);
      await p.mouse.move(geo.cx, geo.cy);
      await p.waitForTimeout(450);
      const hov = await el.evaluate(style);
      const hovered = await el.evaluate((e) => e.matches(':hover'));
      assert.equal(hovered, true, sel + ' is under the pointer');
      assert.notEqual(JSON.stringify(rest), JSON.stringify(hov), sel + ' lifts on hover: ' + JSON.stringify({ rest, hov }));
      measured.push({ sel, w: geo.w, h: geo.h, tf: hov.tf });
      await p.mouse.move(5, 5);
      await p.waitForTimeout(200);
    }

    console.log('ok: ' + measured.map((m) => m.sel + ' ' + m.w + 'x' + m.h + ' ' + m.tf).join(' | '));
    await ctx.close();
  } finally { await br.close(); srv.close(); }
})().catch((e) => { console.error('FAIL', (e && e.message || '').split('\n')[0]); process.exit(1); });

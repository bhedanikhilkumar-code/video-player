// GUARD-BUDGET: 150 s - measured 70.7 s through scripts/guard-budget.py on 2026-12-25 on an idle box; two later runs of the
// same file on the same tree took about 85 s and one hit a 115 s cap while another browser run was on the same CPU. It
// declares 150 rather than the 75 the tool writes, because a landing runs it beside five other sampled guards and its waits
// are windows a loaded box stretches; a guard cut at its own measurement is a guard that fails for the box.
/* Round 14119 (w12): a due reminder rings once - in one tab, and not again after a reload.

   Measured on the base bundle before the round, with the app's own reminder store and the due alert read off the tab title
   (round 519 leads it with an alarm marker; the setup card is always on the page, so it is not a signal):
     - seeded five seconds out, it fired 548 ms after the page was ready, and fired AGAIN after a plain reload (970 ms);
     - with two tabs open it fired in both, 4 ms and 10 ms apart.
   The reason is `firedSess517`, a per-tab map that is lost on reload and never shared. What must not change: a reminder whose
   time passed while the tab was closed still rings once on the next open - the marker is written when the card is shown, so
   "already past" is not "already fired".

   Four states, each its own context so the store starts clean. */
const assert = require('node:assert/strict');
const http = require('node:http'), fs = require('node:fs'), path = require('node:path');
const { chromium } = require('playwright');
const root = path.resolve(__dirname, '..');

(async () => {
  const srv = http.createServer((q, r) => {
    try {
      const f = path.join(root, new URL(q.url, 'http://local').pathname.replace(/^\//, '') || 'index.html');
      r.setHeader('Content-Type', f.endsWith('.html') ? 'text/html' : 'application/octet-stream');
      r.end(fs.readFileSync(f));
    } catch (e) { r.writeHead(404); r.end(); }
  });
  const origin = await new Promise((res, rej) => { srv.once('error', rej); srv.listen(0, '127.0.0.1', () => res('http://127.0.0.1:' + srv.address().port)); });
  const br = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox', '--disable-gpu'] });
  const errors = [];
  const fired = async (p, ms) => {
    const started = Date.now();
    while (Date.now() - started < ms) {
      const t = await p.evaluate(() => document.title || '');
      if (t.indexOf('\u23f0') === 0) return { fired: true, afterMs: Date.now() - started };
      await p.waitForTimeout(200);
    }
    return { fired: false };
  };
  const open = async (ctx, origin) => {
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errors.push(String(e).slice(0, 160)));
    p.setDefaultTimeout(20000);
    await p.goto(origin + '/', { waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
    return p;
  };
  const mk = async (at) => {
    const ctx = await br.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
    await ctx.route('**/*', (r) => r.request().url().startsWith(origin) ? r.continue() : r.abort());
    await ctx.addInitScript((a) => {
      if (location.hostname !== '127.0.0.1') return;
      localStorage.setItem('vp-tour.v1', '1');
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en' }));
      localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [{ id: 'aaaaaaaaaaa', title: 'Alpha' }] }));
      if (a) localStorage.setItem('vp-remind517.v1', JSON.stringify([{ id: 'aaaaaaaaaaa', title: 'Alpha', at: a }]));
    }, at);
    return ctx;
  };
  try {
    // 1 and 2: one reminder fires once, and a reload does not ring it again
    {
      const ctx = await mk(Date.now() + 5000);
      const p = await open(ctx, origin);
      const first = await fired(p, 20000);
      assert.equal(first.fired, true, 'a reminder that comes due while the page is open rings: ' + JSON.stringify(first));
      await p.reload({ waitUntil: 'domcontentloaded' });
      await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
      const again = await fired(p, 12000);
      assert.equal(again.fired, false, 'a reload does not ring the same reminder again: ' + JSON.stringify(again));
      await ctx.close();
    }
    // 3: two tabs, one reminder - exactly one of them rings
    {
      const ctx = await mk(Date.now() + 5000);
      const p1 = await open(ctx, origin), p2 = await open(ctx, origin);
      const [r1, r2] = await Promise.all([fired(p1, 15000), fired(p2, 15000)]);
      const count = (r1.fired ? 1 : 0) + (r2.fired ? 1 : 0);
      assert.equal(count, 1, 'one reminder rings in exactly one of two open tabs: tab1 ' + JSON.stringify(r1) + ' tab2 ' + JSON.stringify(r2));
      await ctx.close();
    }
    // 4: the behaviour that must survive - a reminder whose time passed while the tab was closed rings once on the next open
    {
      const ctx = await mk(Date.now() - 60000);
      const p = await open(ctx, origin);
      const missed = await fired(p, 20000);
      assert.equal(missed.fired, true, 'a reminder that came due while the tab was closed still rings once: ' + JSON.stringify(missed));
      await p.reload({ waitUntil: 'domcontentloaded' });
      await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
      const afterReload = await fired(p, 12000);
      assert.equal(afterReload.fired, false, 'and it is not rung a second time on the next load: ' + JSON.stringify(afterReload));
      await ctx.close();
    }
    assert.deepEqual(errors, [], 'no page threw');
    console.log('PASS a due reminder rings once, not again after a reload, in exactly one of two tabs, and a reminder missed while the tab was closed still rings once');
  } finally { await br.close().catch(() => {}); srv.close(); }
})();

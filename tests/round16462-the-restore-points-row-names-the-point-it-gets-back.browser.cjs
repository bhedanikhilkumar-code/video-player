// Round 16462 (w3-storage): the storage card's restore-points row says the automatic point comes back, so nobody clears
// it expecting the space to stay free.
//
// Measured on 3c8404af3 before this round: the row's hint read "Clearing this removes every restore point - the copies
// that make a restore undoable." A single tab saved a point, cleared the row through its own two taps ("Cleared -
// reloading…"), and the reload wrote a new automatic point straight back (the card still showed "Restore points 0.4 KB");
// a plain reload without the clear kept the point it had, so the clear is what brings a fresh one. The row is offered
// as a way to free that space and the space returns before the person can look.
//
// Shown able to fail, by name: put the old hint sentence back in app-1 and the "names the automatic point" assertion
// fails; make the app stop writing a point on load and the "a point is back after the reload" assertion fails, which is
// the sentence becoming false the other way.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const { chromium } = require('playwright');

const ROOT = process.env.VP_ROOT || path.resolve(__dirname, '..');
const ms = Date.now();
const SEED = {
  hist: [{ id: 'H1AAAAAAAA1', title: 'Hist one', dur: 600, ts: ms - 90000, watched: true }],
  later: [{ id: 'L1AAAAAAAA1', title: 'Later one', dur: 600, ts: ms - 80000 }],
  queue: [{ id: 'Q1AAAAAAAA1', title: 'Q one', dur: 600 }],
  favs: [{ id: 'F1AAAAAAAA1', title: 'Fav one', dur: 600, ts: ms - 70000 }],
};

function serve() {
  return new Promise((res, rej) => {
    const s = http.createServer((q, r) => {
      try {
        const rel = new URL(q.url, 'http://l').pathname.replace(/^\//, '') || 'index.html';
        const f = path.join(ROOT, rel);
        if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.statusCode = 404; r.end('nope'); return; }
        const ext = path.extname(f);
        r.setHeader('content-type', ext === '.html' ? 'text/html; charset=utf-8' : ext === '.js' ? 'text/javascript; charset=utf-8' : 'application/octet-stream');
        r.end(fs.readFileSync(f));
      } catch (e) { r.statusCode = 500; r.end('err'); }
    });
    s.on('error', rej); s.listen(0, '127.0.0.1', () => res(s));
  });
}

const points = (p) => p.evaluate(() => {
  let rp = null; try { rp = JSON.parse(localStorage.getItem('vp-restorepoints.v1') || 'null'); } catch (e) {}
  const t = document.querySelector('[class*=toast-text]');
  return {
    count: rp ? (Array.isArray(rp) ? rp.length : Object.keys(rp).length) : 0,
    toast: t ? (t.textContent || '').replace(/\s+/g, ' ').trim() : null,
  };
});

(async () => {
  const srv = await serve();
  const origin = 'http://127.0.0.1:' + srv.address().port;
  const br = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox', '--disable-gpu'] });
  const ctx = await br.newContext({ serviceWorkers: 'block', viewport: { width: 1280, height: 1600 } });
  await ctx.addInitScript(({ seed }) => {
    try {
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', lowFxHinted: true }));
      localStorage.setItem('vp-tour.v1', '1');
      localStorage.setItem('vp-tips-off.v1', '1');
      if (!sessionStorage.getItem('w3seeded')) {
        sessionStorage.setItem('w3seeded', '1');
        if (!localStorage.getItem('vp-library.v1')) localStorage.setItem('vp-library.v1', JSON.stringify(seed));
      }
    } catch (e) {}
  }, { seed: SEED });
  await ctx.route('**youtube.com/**', (r) => r.abort('failed'));

  const p = await ctx.newPage();
  p.setDefaultTimeout(30000);
  p.on('dialog', (d) => d.accept().catch(() => {}));
  await p.goto(origin + '/', { waitUntil: 'commit' });
  await p.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 60000 });
  await p.waitForTimeout(1800);

  const opened = await p.evaluate(() => {
    const rows = document.getElementById('rpRows');
    if (!rows) return 'no rpRows';
    const d = rows.closest('details');
    if (d) { d.open = true; return 'opened'; }
    return 'no details';
  });
  assert.equal(opened, 'opened', 'the restore-points card opens');
  await p.waitForTimeout(900);
  await p.evaluate(() => { const b = document.getElementById('rpSave'); if (b) b.click(); });
  await p.waitForTimeout(1200);
  const saved = await points(p);
  assert.ok(saved.count >= 1, 'a restore point is saved before the card is touched: ' + JSON.stringify(saved));

  const openCard = await p.evaluate(() => { const d = document.getElementById('storageCard298'); if (d) d.open = true; return 'opened'; });
  assert.equal(openCard, 'opened', 'the storage card opens');
  await p.waitForTimeout(900);

  const tap1 = await p.evaluate(() => {
    const b = [...document.querySelectorAll('#storageCard298 button')].find((x) => /Clear Restore points/i.test(x.getAttribute('aria-label') || '') && !/Tap again/i.test(x.getAttribute('aria-label') || ''));
    if (!b) return 'no chip';
    b.click();
    return 'tapped once';
  });
  assert.equal(tap1, 'tapped once', 'the restore-points row has a Clear chip');
  await p.waitForTimeout(700);
  const hint = await p.evaluate(() => { const h = document.getElementById('storageHint298'); return h ? (h.textContent || '').replace(/\s+/g, ' ').trim() : null; });
  assert.match(hint || '', /automatic point/i, 'the row names the automatic point that comes back: ' + JSON.stringify(hint));
  assert.match(hint || '', /next load|next time it loads|when it next loads/i, 'and says when it comes back: ' + JSON.stringify(hint));

  const tap2 = await p.evaluate(() => {
    const b = [...document.querySelectorAll('#storageCard298 button')].find((x) => /Tap again/i.test(x.getAttribute('aria-label') || '') && /Restore points/i.test(x.getAttribute('aria-label') || ''));
    if (!b) return 'no armed chip';
    b.click();
    return 'tapped twice';
  });
  assert.equal(tap2, 'tapped twice', 'the second tap clears the row');
  await p.waitForTimeout(600);
  const cleared = await points(p);
  assert.match(cleared.toast || '', /Cleared - reloading/i, 'the clear says it is clearing: ' + JSON.stringify(cleared.toast));

  await p.waitForLoadState('load', { timeout: 15000 }).catch(() => {});
  await p.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 60000 });
  await p.waitForTimeout(1800);
  // the automatic point lands a moment after the load, so this waits for it rather than assuming one tick
  let back = await points(p);
  for (let i = 0; i < 16 && back.count < 1; i++) { await p.waitForTimeout(500); back = await points(p); }
  assert.ok(back.count >= 1, 'and a new automatic point is back after the reload, which is what the row now says: ' + JSON.stringify(back));

  await br.close();
  srv.close();
  console.log('round 16462: the restore-points row names the automatic point the reload writes back - PASS');
})().catch((e) => { console.error('round 16462: FAIL - ' + (e && e.message)); process.exit(1); });

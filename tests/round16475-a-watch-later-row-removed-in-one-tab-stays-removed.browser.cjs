// Round 16475 (w3-storage): a Watch later row removed in one tab is not put back by another tab's save.
//
// Measured on 913e886e, with no timing involved: Watch later holding "Later one" and "Later two", one tab removes "Later two", and a
// tab whose copy still holds both removes "Later one" afterwards. The store ended as ["Later two"] - the first tab's removal was
// undone and the second tab's own row came back too - because saveLibInner's three-way merge reads a row that is in the base
// and in this tab's copy but missing from the store as "this tab kept it". The queue's remove has written a dropped7472 mark
// before its save since rounds w30/16061 so the merge hears it; the Watch later remove never has.
//
// Shown able to fail, by name: delete the libDropMark7472 call this round adds in front of the Watch later save and the
// "the store keeps the other tab's removal" assertion fails with ["Fav two"]; take the mark out of the stored copy the stale
// tab reads and the same assertion fails.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const { chromium } = require('playwright');

const ROOT = process.env.VP_ROOT || path.resolve(__dirname, '..');
const ms = Date.now();
const SEED = () => ({
  hist: [], later: [], queue: [],
  favs: [],
  later: [
    { id: 'L1AAAAAAAA1', title: 'Later one', dur: 600, ts: ms - 70000 },
    { id: 'L2AAAAAAAA1', title: 'Later two', dur: 600, ts: ms - 60000 },
  ],
});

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

const read = (p) => p.evaluate(() => {
  let lib = null; try { lib = JSON.parse(localStorage.getItem('vp-library.v1') || 'null'); } catch (e) {}
  const shown = [...document.querySelectorAll('#laterList > li')].map((li) => (li.textContent || '').replace(/\s+/g, ' ').replace(/Remove|Pin/g, '').trim()).filter((x) => /Later /.test(x));
  return {
    later: lib ? (lib.later || []).map((x) => x.title) : null,
    marks: lib && lib.dropped7472 ? Object.keys(lib.dropped7472) : [],
    shown,
  };
});

const removeRow = async (p, title) => {
  let out = await p.evaluate((t) => {
    const li = [...document.querySelectorAll('#laterList > li')].find((x) => (x.textContent || '').includes(t));
    if (!li) return 'no row ' + t;
    const chip = [...li.querySelectorAll('button')].find((b) => /^Remove/i.test(b.getAttribute('aria-label') || ''));
    if (!chip) return 'no chip ' + t;
    chip.click();
    return 'removed ' + t;
  }, title);
  if (out.startsWith('no row')) {
    // the card draws its rows when it is opened; open it once and try again
    await p.evaluate(() => { const b = document.getElementById('lhLater'); if (b) b.click(); });
    await p.waitForTimeout(900);
    out = await p.evaluate((t) => {
      const li = [...document.querySelectorAll('#laterList > li')].find((x) => (x.textContent || '').includes(t));
      if (!li) return 'no row ' + t;
      const chip = [...li.querySelectorAll('button')].find((b) => /^Remove/i.test(b.getAttribute('aria-label') || ''));
      if (!chip) return 'no chip ' + t;
      chip.click();
      return 'removed ' + t;
    }, title);
  }
  return out;
};
const removeRowOld = (p, title) => p.evaluate((t) => {
  const li = [...document.querySelectorAll('#laterList > li')].find((x) => (x.textContent || '').includes(t));
  if (!li) return 'no row ' + t;
  const chip = [...li.querySelectorAll('button')].find((b) => /^Remove/i.test(b.getAttribute('aria-label') || ''));
  if (!chip) return 'no chip ' + t;
  chip.click();
  return 'removed ' + t;
}, title);

async function openPage(ctx, origin) {
  const p = await ctx.newPage();
  p.setDefaultTimeout(30000);
  p.on('dialog', (d) => d.accept().catch(() => {}));
  await p.goto(origin + '/', { waitUntil: 'commit' });
  await p.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 60000 });
  await p.waitForTimeout(1700);
  return p;
}

const seed = (ctx, lib) => ctx.addInitScript((l) => {
  try {
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', lowFxHinted: true }));
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-tips-off.v1', '1');
    if (!sessionStorage.getItem('w3seeded')) {
      sessionStorage.setItem('w3seeded', '1');
      if (!localStorage.getItem('vp-library.v1')) localStorage.setItem('vp-library.v1', JSON.stringify(l));
    }
  } catch (e) {}
}, lib);

(async () => {
  const srv = await serve();
  const origin = 'http://127.0.0.1:' + srv.address().port;
  const br = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox', '--disable-gpu'] });

  {
    const ctx = await br.newContext({ serviceWorkers: 'block', viewport: { width: 1280, height: 1600 } });
    await seed(ctx, SEED());
    await ctx.route('**youtube.com/**', (r) => r.abort('failed'));
    const A = await openPage(ctx, origin);
    const B = await openPage(ctx, origin);
    assert.deepEqual((await read(A)).later, ['Later one', 'Later two'], 'the seed is in the store');

    // 1. a real removal in tab A says which row went, in the store
    const ra = await removeRow(A, 'Later two');
    assert.equal(ra, 'removed Later two', 'tab A removes Later two (got: ' + ra + ')');
    await A.waitForTimeout(900);
    const afterA = await read(A);
    assert.deepEqual(afterA.later, ['Later one'], 'tab A\'s removal is in the store: ' + JSON.stringify(afterA.favs));
    assert.ok(afterA.marks.includes('L2AAAAAAAA1'), 'and the store records which row went, the way the queue\'s remove does: ' + JSON.stringify(afterA.marks));

    // 2. a tab holding an older copy saves afterwards and must not bring that row back (no timing: the store is handed to it)
    const handed = await B.evaluate((store) => {
      localStorage.setItem('vp-library.v1', JSON.stringify(store));
      return JSON.parse(localStorage.getItem('vp-library.v1')).later.map((x) => x.title);
    }, { hist: [], queue: [], favs: [], later: [{ id: 'L1AAAAAAAA1', title: 'Later one', dur: 600, ts: ms - 70000 }], dropped7472: { L2AAAAAAAA1: Date.now() } });
    assert.deepEqual(handed, ['Later one'], 'the stale tab is handed the store as tab A left it');
    const rb = await removeRow(B, 'Later one');
    assert.equal(rb, 'removed Later one', 'the stale tab removes its own row (got: ' + rb + ')');
    await B.waitForTimeout(1200);
    const afterB = await read(B);
    assert.deepEqual(afterB.later, [], 'the store keeps the other tab\'s removal and applies this one: ' + JSON.stringify(afterB.favs));
    assert.ok(!afterB.shown.includes('Later two'), 'and the removed row is not drawn again: ' + JSON.stringify(afterB.shown));
    await ctx.close();
  }

  {
    const ctx = await br.newContext({ serviceWorkers: 'block', viewport: { width: 1280, height: 1600 } });
    await seed(ctx, SEED());
    await ctx.route('**youtube.com/**', (r) => r.abort('failed'));
    const A = await openPage(ctx, origin);
    const ra = await removeRow(A, 'Later two');
    assert.equal(ra, 'removed Later two', 'the control removes Fav two');
    await A.waitForTimeout(900);
    const a = await read(A);
    assert.deepEqual(a.later, ['Later one'], 'a single-tab remove still removes just that row: ' + JSON.stringify(a.favs));
    await ctx.close();
  }

  await br.close();
  srv.close();
  console.log('round 16475: a favourite removed in one tab is not put back by another tab\'s save - PASS');
})().catch((e) => { console.error('round 16475: FAIL - ' + (e && e.message)); process.exit(1); });

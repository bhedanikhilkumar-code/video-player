// Round 16428 (w3-storage): the select panel drops ticks whose rows are gone, and its Add to queue never claims a
// queue that does not hold them.
//
// Measured on e51a30864 before the guard existed: two tabs on Watch later holding "later-one" and "later-two", tab A's
// "Select videos" panel set to Watch later with "Select all" said "2 selected", tab B cleared Watch later ("Watch later
// list cleared - 2 videos"), tab A's panel still said "2 selected", and its "Add to queue" added nothing, left Watch
// later empty and said "Already in the queue" over an empty queue. The same click with the rows still there says
// "Added to the queue: 2 videos". No test named that line from the select panel before this one.
//
// Shown able to fail, by name: delete the pruneChosen() call at the top of decorate() in app-1 and the "0 selected"
// assertion fails; drop the goneQ branch in the add handler and the "Already in the queue" assertion fails.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const { chromium } = require('playwright');

const ROOT = process.env.VP_ROOT || path.resolve(__dirname, '..');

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

const ms = Date.now();
const LIB = {
  hist: [], favs: [], queue: [],
  later: [
    { id: 'late0000001', title: 'later-one', ts: ms - 9000 },
    { id: 'late0000002', title: 'later-two', ts: ms - 8000 },
  ],
};

const seed = (ctx) => ctx.addInitScript((lib) => {
  try {
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', lowFxHinted: true }));
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-tips-off.v1', '1');
    if (!sessionStorage.getItem('w3seeded')) {
      sessionStorage.setItem('w3seeded', '1');
      if (!localStorage.getItem('vp-library.v1')) localStorage.setItem('vp-library.v1', JSON.stringify(lib));
    }
  } catch (e) {}
}, LIB);

const store = (p) => p.evaluate(() => {
  let l = null; try { l = JSON.parse(localStorage.getItem('vp-library.v1') || 'null'); } catch (e) {}
  const t = document.querySelector('[class*=toast-text]');
  const info = document.getElementById('selInfo');
  return {
    queue: l ? (l.queue || []).map((x) => x.title) : null,
    later: l ? (l.later || []).map((x) => x.title) : null,
    note: t ? (t.textContent || '').replace(/\s+/g, ' ').trim() : null,
    info: info ? (info.textContent || '').replace(/\s+/g, ' ').trim() : null,
  };
});

async function openPage(ctx, origin) {
  const p = await ctx.newPage();
  p.setDefaultTimeout(30000);
  p.on('dialog', (d) => d.accept().catch(() => {}));
  await p.goto(origin + '/', { waitUntil: 'commit' });
  await p.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 60000 });
  await p.waitForTimeout(1700);
  return p;
}

async function pickWatchLater(p) {
  await p.evaluate(() => { const b = document.getElementById('selBtn'); if (b) b.click(); });
  await p.waitForTimeout(600);
  await p.evaluate(() => { const s = document.getElementById('selSrc'); if (s) { s.value = 'later'; s.dispatchEvent(new Event('change', { bubbles: true })); } });
  await p.waitForTimeout(700);
  await p.evaluate(() => { const b = document.getElementById('selAll'); if (b) b.click(); });
  await p.waitForTimeout(500);
}

(async () => {
  const srv = await serve();
  const origin = 'http://127.0.0.1:' + srv.address().port;
  const br = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox', '--disable-gpu'] });

  // ---- the positive control: with the rows still there the same click adds both and says so.
  {
    const ctx = await br.newContext({ serviceWorkers: 'block', viewport: { width: 1280, height: 1600 } });
    await seed(ctx);
    await ctx.route('**youtube.com/**', (r) => r.abort('failed'));
    await ctx.route('**youtube-nocookie.com/**', (r) => r.abort('failed'));
    const p = await openPage(ctx, origin);
    await pickWatchLater(p);
    const picked = await store(p);
    assert.equal(picked.info, '2 selected', 'the panel ticks both Watch later rows');
    await p.evaluate(() => { const b = document.getElementById('selQueue'); if (b) b.click(); });
    await p.waitForTimeout(900);
    const after = await store(p);
    assert.deepEqual(after.queue, ['later-one', 'later-two'], 'with the rows still there, Add to queue queues both');
    assert.match(after.note || '', /Added to the queue: 2 videos/, 'and says what it did: ' + JSON.stringify(after.note));
    await ctx.close();
  }

  // ---- the defect: the other tab clears the list under the ticks.
  {
    const ctx = await br.newContext({ serviceWorkers: 'block', viewport: { width: 1280, height: 1600 } });
    await seed(ctx);
    await ctx.route('**youtube.com/**', (r) => r.abort('failed'));
    await ctx.route('**youtube-nocookie.com/**', (r) => r.abort('failed'));
    const A = await openPage(ctx, origin);
    const B = await openPage(ctx, origin);
    await pickWatchLater(A);
    const picked = await store(A);
    assert.equal(picked.info, '2 selected', 'tab A ticks both Watch later rows');

    await B.evaluate(() => { const b = document.getElementById('laterClearBtn'); if (b) b.click(); });
    await B.waitForTimeout(600);
    const answered = await B.evaluate(() => {
      const c = document.querySelector('.vp-ask-card');
      if (!c) return 'no ask';
      const btn = [...c.querySelectorAll('button')].find((x) => !/^cancel$/i.test((x.textContent || '').trim()));
      if (!btn) return 'no button';
      btn.click();
      return 'answered';
    });
    assert.equal(answered, 'answered', 'the clear goes through its ask card');
    await B.waitForTimeout(900);
    const bSees = await store(B);
    assert.deepEqual(bSees.later, [], 'tab B cleared Watch later: ' + JSON.stringify(bSees.later));

    const aAfter = await store(A);
    assert.ok(!/2 selected/.test(aAfter.info || ''), 'the panel stops claiming a selection whose rows are gone, it says: ' + JSON.stringify(aAfter.info));
    assert.match(aAfter.info || '', /no longer in that list/, 'and it names the loss: ' + JSON.stringify(aAfter.info));

    await A.evaluate(() => { const b = document.getElementById('selQueue'); if (b) b.click(); });
    await A.waitForTimeout(900);
    const aGo = await store(A);
    assert.deepEqual(aGo.queue, [], 'nothing was added to the queue: ' + JSON.stringify(aGo.queue));
    assert.ok(!/Already in the queue/i.test(aGo.note || ''), 'and it does not claim they are already queued over an empty queue: ' + JSON.stringify(aGo.note));
    await ctx.close();
  }

  await br.close();
  srv.close();
  console.log('round 16428: the select panel drops ticks whose rows are gone, and its add never claims a queue that does not hold them - PASS');
})().catch((e) => { console.error('round 16428: FAIL - ' + (e && e.message)); process.exit(1); });

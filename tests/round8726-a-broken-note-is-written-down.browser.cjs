// Round 8726: a warning that cannot paint must leave a trace, and a warning that does paint must stay long enough to
// read.
//
// Two measurements on the merged tree before this round, both from the click and both timed until the text stopped
// being readable rather than until it was painted:
//   - the storage warning raised with an explicit 6000 ms (the one the save paths go through): readable 5.7 s on a
//     quiet line, and 5.4 s in the case where a second warning follows close behind and cuts it;
//   - the warning the refusal paths raise with no duration at all ("Could not save. Device storage may be full."):
//     still readable past 12 s in a fourteen-second window, so it is not the two-second flash its `ms || 2200`
//     default suggests - something holds it - and no duration change is owed.
// What is owed is the trace: the try/catch around toast() turned a thrown error into silence with nothing recorded
// anywhere, so a note that throws and a note that was never raised look identical. This asserts the catch records it,
// and pins the readability the numbers already show so a later change cannot quietly shorten it.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const { chromium } = require('playwright');

const ROOT = process.env.VP_ROOT || path.resolve(__dirname, '..');
const WARNING = /could not save|storage is full|blocked/i;

function serve() {
  return new Promise((res, rej) => {
    const s = http.createServer((q, r) => {
      try {
        const rel = new URL(q.url, 'http://l').pathname.replace(/^\//, '') || 'index.html';
        const f = path.join(ROOT, rel);
        if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.statusCode = 404; r.end('nope'); return; }
        const ext = path.extname(f);
        const type = ext === '.html' ? 'text/html' : ext === '.js' ? 'text/javascript' : ext === '.css' ? 'text/css' : 'application/octet-stream';
        r.setHeader('content-type', type); r.end(fs.readFileSync(f));
      } catch (e) { r.statusCode = 500; r.end('err'); }
    });
    s.on('error', rej); s.listen(0, '127.0.0.1', () => res(s));
  });
}

const fillQuota = () => {
  const put = (k, v) => { try { localStorage.setItem(k, v); return true; } catch (e) { return false; } };
  const big = 'x'.repeat(262144);
  for (let i = 0; i < 40; i++) if (!put('zz-f-' + i, big)) break;
  let sz = 131072, cur = '';
  for (let g = 0; g < 60 && sz >= 1; g++) { const add = 'y'.repeat(sz); if (put('zz-tail', cur + add)) cur += add; else sz = Math.floor(sz / 2); }
  try { localStorage.setItem('zz-check', 'z'); return false; } catch (e) { return true; }
};
// the note line is the last one in the document (the docked player's copy comes first), and "readable" is the box that
// carries the note being shown, not the text node - the text stays in the DOM after the note goes away.
const note = (page) => page.evaluate(() => {
  const all = document.querySelectorAll('.vp-toast-text3391');
  const e = all[all.length - 1];
  if (!e) return { text: '', readable: false };
  const box = e.parentElement;
  const cs = box ? getComputedStyle(box) : null;
  const shown = !!(box && box.classList.contains('show'));
  const opaque = cs ? Number(cs.opacity) > 0.5 : false;
  return { text: (e.textContent || '').trim(), readable: shown && opaque };
});

(async () => {
  const srv = await serve();
  const origin = 'http://127.0.0.1:' + srv.address().port;
  const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox'] });
  let failed = 0;
  const check = (name, fn) => { try { fn(); console.log('PASS ' + name); } catch (e) { failed++; console.log('FAIL ' + name + ' :: ' + e.message); } };

  const ctx = await browser.newContext({ serviceWorkers: 'block' });
  await ctx.addInitScript(() => { try { localStorage.setItem('vp-library.v1', JSON.stringify({ hist: [], favs: [], queue: [{ id: 'v0000000002', title: 'Two' }], later: [] })); localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en' })); } catch (e) {} });
  const p = await ctx.newPage();
  const errors = [];
  p.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  p.on('pageerror', (e) => errors.push('pageerror: ' + e.message));

  await p.goto(origin + '/', { waitUntil: 'commit' });
  await p.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 60000 });
  await p.waitForTimeout(900);

  // 1. the trace: make the paint throw and prove the catch writes it down instead of swallowing it
  const thrown = await p.evaluate(() => {
    const orig = Element.prototype.replaceChildren;
    let threw = false;
    Element.prototype.replaceChildren = function () { throw new Error('probe: paint cannot run'); };
    try { window.toastFail9064('PROBE NOTE'); } catch (e) { threw = true; } finally { Element.prototype.replaceChildren = orig; }
    return threw;
  });
  await p.waitForTimeout(200);
  const trace = errors.filter((t) => /toastFail9064/i.test(t));
  check('the paint really threw (so the catch was reached)', () => assert.equal(thrown, false, 'toastFail9064 leaked the throw instead of catching it'));
  check('the catch writes the failure down where a developer will find it', () => assert.ok(trace.length > 0, 'console errors seen: ' + JSON.stringify(errors.slice(0, 3))));
  check('the trace names the note that could not be raised', () => assert.ok(trace.some((t) => /PROBE NOTE/.test(t)), 'trace: ' + JSON.stringify(trace)));

  // 2. readability: a refusal over a full origin is still on screen four seconds after the click
  const full = await p.evaluate(fillQuota);
  check('the harness really filled the origin', () => assert.equal(full, true, 'a one-byte write still succeeded'));
  // a boot tip (the Low-end offer) can still be on the line at this point, and it would be the note read at four
  // seconds instead of the warning; wait for the line to go quiet so the reading is about the refusal
  let quietFor = 0;
  for (let i = 0; i < 120; i++) {
    const n = await note(p);
    quietFor = n.readable ? 0 : quietFor + 250;
    if (quietFor >= 1500) break;
    await p.waitForTimeout(250);
  }
  const clicked = await p.evaluate(() => {
    const l = document.getElementById('queueList'); const row = l && l.children[0];
    if (!row) return 'no row';
    const bt = [...row.querySelectorAll('button')].find(x => /favourite/i.test(x.getAttribute('aria-label') || ''));
    if (!bt) return 'no favourite chip';
    bt.click(); return 'clicked';
  });
  check('the favourite chip was reachable', () => assert.equal(clicked, 'clicked'));
  await p.waitForTimeout(4000);
  const at4 = await note(p);
  check('the warning is still readable four seconds after the click', () => {
    assert.match(at4.text, WARNING, 'note reads ' + JSON.stringify(at4.text));
    assert.equal(at4.readable, true, 'the note line is not shown at four seconds');
  });

  await browser.close();
  srv.close();
  if (failed) { console.log('round 8726: ' + failed + ' failed'); process.exit(1); }
  console.log('round 8726: PASS');
})().catch(e => { console.log('round 8726: harness error ' + e.message); process.exit(2); });

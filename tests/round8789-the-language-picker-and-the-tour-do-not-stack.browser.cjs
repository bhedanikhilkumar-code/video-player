// Round 8789 (w6): a brand-new person met two modals at once, and the second one swallowed the first one's clicks.
//
// The welcome tour (#tourOverlay, z-index 9999) and the language picker (#lp360, z-index 10010) both open on a first
// visit, and they open in that order. About a second after the tour appears the picker paints over it, and a real mouse
// click on the tour's Next lands on the picker and does nothing: the step does not change and nothing says why. The first
// interaction a new person has with the app is a button that ignores them.
//
// The language choice now comes first, which is what the picker is for ("Choose your language"), and the tour opens after
// it closes, in the language just chosen. The two never overlap. This test drives it with a real mouse click, not
// element.click(), because that is the difference that hid the bug.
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

(async () => {
  const srv = await serve();
  const origin = 'http://127.0.0.1:' + srv.address().port;
  const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox'] });
  const ctx = await browser.newContext({ serviceWorkers: 'block', viewport: { width: 1280, height: 900 } });
  const p = await ctx.newPage();
  await p.goto(origin + '/', { waitUntil: 'commit' });

  // The picker is the first screen; the tour waits for it.
  await p.waitForFunction(() => { const o = document.getElementById('lp360'); return !!(o && o.getClientRects().length); }, null, { timeout: 30000 });
  const first = await p.evaluate(() => ({
    picker: !!document.getElementById('lp360'),
    tour: !!(document.getElementById('tourOverlay') && document.getElementById('tourOverlay').getClientRects().length)
  }));
  assert.ok(first.picker, 'the language picker is the first screen: ' + JSON.stringify(first));
  assert.equal(first.tour, false, 'and the welcome tour is not underneath it: ' + JSON.stringify(first));

  // Choose a language the way a person does, with a real mouse click on the picker's own button.
  const pick = await p.evaluate(() => {
    const b = document.querySelector('#lp360 .lp360-pick');
    if (!b) return null;
    const r = b.getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2, label: (b.textContent || '').trim() };
  });
  assert.ok(pick, 'the picker offers a language button');
  await p.mouse.click(pick.x, pick.y);
  await p.waitForFunction(() => !document.getElementById('lp360'), null, { timeout: 15000 });

  // Now the tour, and its Next is what a click lands on.
  await p.waitForFunction(() => { const t = document.getElementById('tourOverlay'); return !!(t && t.getClientRects().length); }, null, { timeout: 30000 });
  await p.waitForTimeout(1500);
  const before = await p.evaluate(() => {
    const n = document.getElementById('tourNext');
    const r = n.getBoundingClientRect();
    const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
    return { title: (document.getElementById('tourTitle') || {}).textContent, next: (n || {}).textContent, hitIsNext: !!(hit && hit.id === 'tourNext'), hitId: hit ? (hit.id || hit.tagName) : null, pickerUp: !!document.getElementById('lp360') };
  });
  assert.equal(before.pickerUp, false, 'the picker is gone before the tour is read: ' + JSON.stringify(before));
  assert.ok(before.hitIsNext, 'a click on the tour lands on the tour, not on something painted over it: ' + JSON.stringify(before));

  const box = await p.evaluate(() => { const n = document.getElementById('tourNext'); const r = n.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; });
  await p.mouse.click(box.x, box.y);
  await p.waitForTimeout(500);
  const after = await p.evaluate(() => (document.getElementById('tourTitle') || {}).textContent);
  assert.notEqual(after, before.title, 'pressing Next moves the tour to its next step (' + before.title + ' -> ' + after + ')');

  await browser.close(); srv.close();
  console.log('round8789: the language picker and the tour do not stack -', JSON.stringify({ first, pick: pick.label, before, after }));
})().catch((e) => { console.error(e && e.stack || e); process.exit(1); });

// Round 13395: a closed card under the transport changes height the first time a person scrolls to it, and
// everything below it moves with it.
//
// The cards under the transport carry `content-visibility: auto`. Off-screen, such a box is laid out at the size
// Chrome remembers from the last time it was rendered - not at the size its CSS fallback names. A closed
// details.r239-card was laid out once at 100 px during startup and is 66 px when it is really laid out, so the first
// scroll down to it moves every block below by 34 px. On a fresh load of the page as it stands, fifteen blocks do it.
//
// What is asserted here is what a person sees, not which CSS produced it: on a fresh load, scroll the page once from
// top to bottom the way a finger would, and no watched block's box may change. The blocks are watched whether or not
// they carry content-visibility, so dropping the property from a card does not quietly remove it from the watch - the
// property may only be dropped if the box stops moving.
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
        r.setHeader('content-type', ext === '.html' ? 'text/html; charset=utf-8' : ext === '.js' ? 'text/javascript; charset=utf-8' : ext === '.css' ? 'text/css; charset=utf-8' : 'application/octet-stream');
        r.end(fs.readFileSync(f));
      } catch (e) { r.statusCode = 500; r.end('err'); }
    });
    s.on('error', rej); s.listen(0, '127.0.0.1', () => res(s));
  });
}

// Every block that has ever been the subject of this family, plus the big section blocks that keep the property.
const WATCH = 'details.r239-card, #dl, #help, #about, .lib-list>li';

const SNAP = (sel) => {
  const out = [];
  document.querySelectorAll(sel).forEach((e, i) => {
    const r = e.getBoundingClientRect();
    if (r.width === 0 && r.height === 0) return; // not laid out at all: nothing a person can see
    out.push({
      key: (e.id || (typeof e.className === 'string' ? e.className : '') || e.tagName) + '#' + i,
      top: Math.round(r.top + window.scrollY),
      h: Math.round(r.height),
      cv: getComputedStyle(e).contentVisibility,
    });
  });
  return out;
};

(async () => {
  const srv = await serve();
  const url = 'http://127.0.0.1:' + srv.address().port + '/index.html';
  const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required'] });
  try {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
    const page = await ctx.newPage();
    await page.goto(url, { waitUntil: 'load' });

    // The transport panel renders its cards after load; the cards report a box before they report text. Wait for the
    // panel to have rendered, or this guard measures a page that has not finished arriving (round 3353's lesson).
    await page.waitForFunction(() => {
      const c = document.getElementById('picture266');
      return !!(c && c.innerText && c.innerText.trim().length);
    }, null, { timeout: 15000 }).catch((e) => { throw new Error('round13395-nothing-jumps-the-first-time-the-page-is-scrolled: the picture card never rendered its text within its timeout - the jump this guard measures is measured from a page that has rendered, so a timeout here is the finding, not a slow box: ' + e.message); });
    // The page also fills its library and history in after load. Wait until the document has stopped growing, so a
    // late render is not read as a jump: a block that moves because content above it appeared is a different thing.
    const stable = await page.evaluate(async () => {
      let last = -1, same = 0, i = 0;
      while (i++ < 200) {
        await new Promise((r) => setTimeout(r, 100));
        const h = document.documentElement.scrollHeight;
        if (h === last) { if (++same >= 6) return h; } else { same = 0; last = h; }
      }
      return last;
    });

    const before = await page.evaluate(SNAP, WATCH);
    const docBefore = await page.evaluate(() => document.documentElement.scrollHeight);
    assert.ok(before.length >= 5, 'the guard watched ' + before.length + ' blocks - a page that does not render the cards cannot pass this');

    // One pass down the page, the way a person scrolls: wheel over the document, not scrollTo.
    const total = await page.evaluate(() => document.documentElement.scrollHeight);
    await page.mouse.move(640, 450);
    let guard = 0;
    for (let y = 0; y < total + 900 && guard < 400; guard++) {
      await page.mouse.wheel(0, 700);
      await page.waitForTimeout(40);
      const at = await page.evaluate(() => Math.round(window.scrollY + window.innerHeight) >= document.documentElement.scrollHeight - 2);
      if (at) break;
    }
    await page.waitForTimeout(500);

    const after = await page.evaluate(SNAP, WATCH);
    const docAfter = await page.evaluate(() => document.documentElement.scrollHeight);
    const byKey = new Map(after.map((b) => [b.key, b]));
    const resized = [];
    for (const b of before) {
      const a = byKey.get(b.key);
      if (!a) continue;
      const dH = a.h - b.h;
      if (Math.abs(dH) >= 1) resized.push(b.key + ' ' + b.h + ' -> ' + a.h + ' px (' + (dH > 0 ? '+' : '') + dH + ', content-visibility: ' + b.cv + ')');
    }

    // Only the block's own height is asserted. Its document position is not a sound measure here: parts of this page
    // sit in floating containers, so a card's rect moves with the scroll even when nothing about it changed. A block
    // that changes height in normal flow is what moves everything under it, and that is what a person sees.
    assert.equal(
      resized.length,
      0,
      'the first scroll down the page resizes ' + resized.length + ' block(s) - a person scrolling to these sees the page jump'
        + ' (the page is ' + docBefore + ' px tall before the pass and ' + docAfter + ' px after):\n  ' + resized.join('\n  '),
    );
    console.log('ok: ' + before.length + ' blocks watched, none moved on the first scroll down the page');
  } finally {
    await browser.close();
    srv.close();
  }
})().catch((e) => { console.error(e && e.message ? e.message : e); process.exit(1); });

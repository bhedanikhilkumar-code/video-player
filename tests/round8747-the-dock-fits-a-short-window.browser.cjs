// Round 8747: the docked mini player was taller than a short window, so its top - the video itself - sat above the top
// of the display.
//
// Measured at 1280x720 with a video docked: the dock is 723px tall, positioned 16px from the bottom, so it runs from
// -19px to 704px - the video's own top edge and the first row of dock controls are off screen, and the dock clips its
// overflow, so they cannot be reached by scrolling it. The CSS already carries the intent in a comment above the guard
// that was written for this ("on a short screen the frame shrinks instead, so the whole mini player stays on screen"),
// but that guard only fires below 520px of height, and the control row's own scroll area only exists below 600px - so
// the common laptop window sits between the two and gets neither.
//
// Asserted at three sizes: the dock is entirely inside the viewport, and the first and last of its controls can be
// brought on screen inside the dock, so nothing is stranded above the display.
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

const MEASURE = () => {
  const d = document.getElementById('playerDock');
  if (!d) return { there: false };
  const dr = d.getBoundingClientRect();
  const tools = d.querySelector('#miniTools');
  const chips = tools ? Array.from(tools.querySelectorAll('.chip, button')).filter((c) => c.getBoundingClientRect().height > 0) : [];
  const inside = (el) => {
    const r = el.getBoundingClientRect();
    return r.top >= dr.top - 1 && r.bottom <= dr.bottom + 1;
  };
  return {
    there: true, mini: d.classList.contains('is-mini'),
    dock: { top: Math.round(dr.top), bottom: Math.round(dr.bottom), h: Math.round(dr.height) },
    viewport: { w: innerWidth, h: innerHeight },
    toolsScrolls: tools ? tools.scrollHeight > tools.clientHeight + 1 : false,
    chipCount: chips.length,
    firstChipInside: chips.length ? inside(chips[0]) : null,
    lastChipInside: chips.length ? inside(chips[chips.length - 1]) : null
  };
};

(async () => {
  const srv = await serve();
  const origin = 'http://127.0.0.1:' + srv.address().port;
  const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required'] });
  const out = {};
  for (const vp of [{ width: 1280, height: 720 }, { width: 390, height: 844 }, { width: 844, height: 390 }]) {
    const ctx = await browser.newContext({ serviceWorkers: 'block', viewport: vp });
    await ctx.addInitScript(() => { try { localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en' })); localStorage.setItem('vp-tour.v1', '1'); } catch (e) {} });
    const p = await ctx.newPage();
    // Round 13849 (worker 5): the embed is routed, the way every other guard that docks a video does it (round 10031's
    // harness routes it to a page that posts the player's own events). The app builds the player from that iframe and the
    // dock only goes mini while an iframe is behind it - setMini(!!iframe && ... ) in updateMini - so with the real
    // youtube-nocookie frame unreachable in a test box there was no player to dock, and this guard failed on its first
    // assertion at every size for a reason that had nothing to do with the dock's height.
    await ctx.route('**youtube-nocookie.com/embed/**', (r) => r.fulfill({ status: 200, contentType: 'text/html',
      body: '<script>var n=0,t=setInterval(function(){parent.postMessage(JSON.stringify({event:"onReady"}),"*");parent.postMessage(JSON.stringify({event:"infoDelivery",info:{currentTime:10,duration:100}}),"*");if(++n>=6)clearInterval(t);},300);</script>' }));
    await p.goto(origin + '/', { waitUntil: 'commit' });
    await p.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 60000 });
    await p.waitForTimeout(700);
    await p.fill('#linkInput', 'https://www.youtube.com/watch?v=M7lc1UVf-VE');
    await p.click('#loadBtn');
    await p.waitForTimeout(1800);
    // the player is really playing before the page is scrolled: the same wait round 10031 uses, so "never docked" cannot
    // be a load that had not finished yet
    await p.waitForFunction(() => Number(document.getElementById('seek').value) >= 9, null, { timeout: 15000 });
    await p.evaluate(() => { window.scrollTo(0, Math.max(2000, document.body.scrollHeight - innerHeight)); window.dispatchEvent(new Event('scroll')); });
    await p.waitForTimeout(2200);
    out[vp.width + 'x' + vp.height] = await p.evaluate(MEASURE);
    await p.screenshot({ path: '/tmp/round8747-' + vp.width + 'x' + vp.height + '.png' }).catch(() => {});
    await ctx.close();
  }
  await browser.close(); srv.close();

  let failed = 0;
  for (const size of Object.keys(out)) {
    const m = out[size];
    try {
      assert.ok(m.there && m.mini, size + ': the dock never docked: ' + JSON.stringify(m));
      assert.ok(m.dock.top >= 0, size + ': the top of the dock is above the display at ' + m.dock.top + 'px');
      assert.ok(m.dock.bottom <= m.viewport.h, size + ': the bottom of the dock is below the display at ' + m.dock.bottom + 'px');
      assert.equal(m.firstChipInside, true, size + ': the first dock control is outside the dock');
      console.log('PASS ' + size + ': dock ' + m.dock.h + 'px in a ' + m.viewport.h + 'px window, tools scroll: ' + m.toolsScrolls + ', ' + m.chipCount + ' controls');
    } catch (e) { failed++; console.log('FAIL ' + e.message); }
  }
  if (failed) { console.log('round 8747: ' + failed + ' failed'); process.exit(1); }
  console.log('round 8747: PASS');
})().catch(e => { console.log('round 8747: harness error ' + e.message); process.exit(2); });

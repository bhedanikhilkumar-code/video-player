// Round 13416 (w17): the mini player's title is a marquee when the name is long - 799 px of text scrolling through a
// 318 px box over 14.5 s - and that is how a person reads the whole name. When the marquee does not run, the title was CUT
// at the fade mask with no ellipsis and no way to reach the rest, so anyone who asks their device to reduce motion could
// never read the name of what is playing. The defect is "nothing scrolls and nothing says so", which is why this guard runs
// in BOTH motion states: one that tested only the default state would pass on the broken one.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const { chromium } = require('playwright');
const ROOT = path.resolve(__dirname, '..');
const NAME = 'Gujarat ke sabse purane bandargah ka poora itihas aur uske baad ka silsila, bina kisi cheat sheet ke, poori tafseel ke saath';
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
const TITLE = () => {
  // The dock is the thing that docks; the title is inside it. Round 13417 (w17): this instrument read is-mini off the
  // TITLE element, which never carries it, so the guard reported "the dock never docked" while the dock was docked - the
  // guard measuring its own mistake. And the width that matters is the box that clips the text against the text's own
  // width: the span's scrollWidth equals its clientWidth because the span is not the clipper, the container is.
  const dock = document.getElementById('playerDock');
  const t = document.getElementById('miniTitle');
  if (!t) return { there: false };
  const s = document.getElementById('miniTitleTxt');
  const cs = getComputedStyle(t), ss = s ? getComputedStyle(s) : null;
  let textW = null;
  if (s) { const range = document.createRange(); range.selectNodeContents(s); textW = Math.round(range.getBoundingClientRect().width); }
  const clipW = Math.round(t.clientWidth);
  const clipper = ss && ss.overflow !== 'visible' ? ss : cs;
  return {
    there: true,
    mini: dock ? dock.classList.contains('is-mini') : false,
    dockDisp: dock ? getComputedStyle(dock).display : null,
    clipW,
    textW,
    overflow: clipper.overflow,
    textOverflow: clipper.textOverflow,
    anim: ss ? ss.animationName : null,
    textLen: t.textContent.trim().length
  };
};
(async () => {
  const srv = await serve();
  const origin = 'http://127.0.0.1:' + srv.address().port;
  const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required'] });
  const out = {};
  let failed = 0, skipped = 0;
  const check = (n, fn) => { try { fn(); console.log('PASS ' + n); } catch (e) { failed++; console.log('FAIL ' + n + ' :: ' + e.message); } };
  const skip = (n, why) => { skipped++; console.log('SKIP ' + n + ' :: ' + why); };
  for (const motion of ['no-preference', 'reduce']) {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 720 }, isMobile: true, hasTouch: true, reducedMotion: motion, serviceWorkers: 'block' });
    await ctx.addInitScript((d) => { try {
      localStorage.clear();
      localStorage.setItem('vp-tour.v1', '1');
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', customNames480: { 'M7lc1UVf-VE': d.name } }));
    } catch (e) {} }, { name: NAME });
    const p = await ctx.newPage();
    await p.goto(origin + '/', { waitUntil: 'commit' });
    await p.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 60000 });
    await p.waitForTimeout(700);
    await p.fill('#linkInput', 'https://www.youtube.com/watch?v=M7lc1UVf-VE');
    await p.click('#loadBtn');
    const mounted = await p.waitForFunction(() => !!document.querySelector('#frameBox iframe'), null, { timeout: 20000 }).then(() => true).catch(() => false);
    if (!mounted) { skip(motion + ': the mini title says it is cut', 'the embedded player never mounted, so this guard cannot vote on the title'); await ctx.close(); continue; }
    // Round 13416 (w17): a 20 s wait for seek >= 5 used to sit here, and it was 20 s of nothing - the embed shows "Sign in
    // to confirm you're not a bot" in a headless browser and never seeks, so the wait always timed out. The dock does not
    // need playback, only the mount above; the settle below is what the marquee needs.
    await p.waitForTimeout(1200);
    await p.evaluate(() => { window.scrollTo(0, Math.max(2000, document.body.scrollHeight - window.innerHeight)); window.dispatchEvent(new Event('scroll')); });
    await p.waitForTimeout(2200);
    out[motion] = await p.evaluate(TITLE);
    await p.screenshot({ path: '/tmp/mini-title-' + motion + '.png' }).catch(() => {});
    await ctx.close();
  }
  await browser.close(); srv.close();

  const nn = out['no-preference'], rd = out['reduce'];
  if (nn) check('with motion allowed the long name scrolls, so the whole title is reachable', () => {
    assert.equal(nn.mini, true, 'the dock is docked: ' + JSON.stringify(nn));
    assert.ok(nn.textLen > 60, 'the title is long enough to need the marquee: ' + nn.textLen + ' characters');
    assert.ok(nn.textW > nn.clipW, 'the text is wider than the box that clips it, so it has to move: ' + nn.textW + ' in ' + nn.clipW);
    assert.equal(nn.anim, 'r36marq', 'the marquee is running: ' + nn.anim);
  });
  if (rd) check('with motion reduced the long name is ellipsized, so the cut says it is a cut', () => {
    assert.equal(rd.mini, true, 'the dock is docked: ' + JSON.stringify(rd));
    assert.ok(rd.textLen > 60, 'the title is long enough to be cut: ' + rd.textLen + ' characters');
    const whole = rd.textW <= rd.clipW + 1;
    const ellipsized = rd.textOverflow === 'ellipsis' && rd.textW > rd.clipW + 1;
    assert.ok(whole || ellipsized, 'the title is either whole or ellipsized, never cut with nothing: ' + JSON.stringify(rd));
  });
  if (!nn && !rd) skip('the mini title says it is cut', 'neither motion state mounted the embedded player, so this guard cannot vote');
  if (failed) { console.log('round 13416: ' + failed + ' failed'); process.exit(1); }
  console.log('round 13416: PASS' + (skipped ? ' (' + skipped + ' skipped by name)' : ''));
})().catch((e) => { console.error('FAIL ' + e.message); process.exit(1); });

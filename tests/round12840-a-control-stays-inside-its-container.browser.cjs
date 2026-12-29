// Round 12840 (worker 5, large text): with the browser's default font size at 32px, four controls grew past the right edge of
// the screen and were cut off.
//
// The mechanism matters, and it is the trap this round exists to avoid: this app writes its large-text rules in em inside
// media queries, and em in a media query resolves against the browser's default font size, not against the root element's
// computed size. So setting html{font-size:32px} doubles the text while leaving the app's own 19em query reading 304px - a
// measurement of a state no person can be in. The honest test is the browser's own default font size, which CDP's
// Page.setFontSizes sets; the guard proves it took by asserting the em query now matches.
//
// Measured that way on the base at 390 and 320: #alarmSrcSel292 ends 34 and 81px past the viewport, #tnoteFindIn383 and
// #findAllIn388 by 88 and 151, #xkAct280 by 48 and 95, and document.scrollWidth never grows, so the right part of each is
// simply unreachable. The gesture pad is NOT in this round: its own 19em query already wraps its labels (121 wide ending at
// 321 of 390, 93 ending at 258 of 320) and a fix there would be a fix for a measurement error.
//
// The rule is one line for every control: max-width 100% with border-box. The guard holds two things at once, because the
// rule is global and the risk is that it flattens a deliberately wide control: the four controls come back inside at 32px,
// and at the default 16px every sampled control keeps exactly the width it had on the base.
const assert = require('node:assert/strict');
const http = require('node:http'), fs = require('node:fs'), path = require('node:path');
const { chromium } = require('playwright');
const root = path.resolve(__dirname, '..');

// the widths measured on the base at the browser's default 16px, so a global rule cannot quietly change the normal case
// Round 16178 (w19): the select's box is 210x50 now, not 210x44, and the six pixels are round 15520's tap target
// (lane w17): that round forces `select { box-sizing: content-box !important; padding: 2px 0 !important }`, so the
// min-height:40px it pairs with measures the content box - 40 content plus 4 padding plus 2 border is a 50 border box,
// and 44 was the border-box reading before that rule existed. Measured on the base tree with the guard's own state
// (390x844, default 16px, #controls shown, library expanded): rect 210x50, padding 2px/2px, border 1px/1px,
// content-box, min-height 44px on the content box. Both selects in this list read 50 (alarmSrcSel292 and xkAct280);
// the inputs are untouched by 15520 (border-box, min-height 44px on the border box) and still read 44.
const BASE_16 = {
  alarmSrcSel292: [210, 50], tnoteFindIn383: [215, 44], findAllIn388: [215, 44], xkAct280: [218, 50],
  gpRight: [60, 62], playBtn: [290, 52], sortLenQueueBtn: [112, 44], scCopyBtn: [111, 48],
};
// Round 16178 (w19): the fourth and sixth chips are 110 and 63 wide now, not 107 and 58 - the same round 15520 gave
// every chip a tap-target box, and these two grew by 3 and 5 pixels of padding. Measured on the base tree with this
// guard's own state; the other four chips are unchanged.
const BASE_CHIPS = [60, 44, 112, 110, 44, 63];
const FOUR = ['alarmSrcSel292', 'tnoteFindIn383', 'findAllIn388', 'xkAct280'];

(async () => {
  const srv = http.createServer((q, r) => {
    try { const f = path.join(root, new URL(q.url, 'http://local').pathname.replace(/^\//, '') || 'index.html');
      r.setHeader('Content-Type', f.endsWith('.html') ? 'text/html' : f.endsWith('.js') ? 'application/javascript' : 'application/octet-stream'); r.end(fs.readFileSync(f)); }
    catch (e) { r.writeHead(404); r.end(); }
  });
  const origin = await new Promise((res, rej) => { srv.once('error', rej); srv.listen(0, '127.0.0.1', () => res('http://127.0.0.1:' + srv.address().port)); });
  const br = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage'] });

  const open = async (w, h, bigText) => {
    const ctx = await br.newContext({ viewport: { width: w, height: h }, hasTouch: true, isMobile: true, serviceWorkers: 'block' });
    await ctx.route('**/*', (r) => r.request().url().startsWith(origin) ? r.continue() : r.abort());
    await ctx.addInitScript(() => { if (location.hostname !== '127.0.0.1') return;
      localStorage.setItem('vp-tour.v1', '1');
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', lowFxHinted: true }));
      localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [{ id: 'aaaaaaaaaaa', title: 'Zebra', dur: 30 }], favs: [], later: [], hist: [] })); });
    const p = await ctx.newPage(); p.setDefaultTimeout(25000);
    if (bigText) { const cdp = await ctx.newCDPSession(p); await cdp.send('Page.setFontSizes', { fontSizes: { standard: 32, fixed: 26 } }); }
    await p.goto(origin + '/', { waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
    await p.waitForTimeout(1500);
    await p.evaluate(() => { const c = document.getElementById('controls'); if (c) c.hidden = false;
      if (window.vpExpandSection) window.vpExpandSection('library'); });
    await p.waitForTimeout(500);
    return { ctx, p };
  };

  try {
    // 1. the normal case: every sampled control keeps exactly the width and height it had on the base
    const a = await open(390, 844, false);
    const normal = await a.p.evaluate((ids) => {
      const out = {};
      for (const id of ids) { const e = document.getElementById(id); out[id] = e ? [Math.round(e.getBoundingClientRect().width), Math.round(e.getBoundingClientRect().height)] : null; }
      out.__chips = [...document.querySelectorAll('.chip')].slice(0, 6).map((c) => Math.round(c.getBoundingClientRect().width));
      out.__body = getComputedStyle(document.body).fontSize;
      return out;
    }, Object.keys(BASE_16));
    for (const [id, wh] of Object.entries(BASE_16)) {
      assert.deepEqual(normal[id], wh, 'at the default text size ' + id + ' is still ' + wh.join('x') + ' (got ' + JSON.stringify(normal[id]) + ')');
    }
    assert.deepEqual(normal.__chips, BASE_CHIPS, 'and the chips are unchanged: ' + JSON.stringify(normal.__chips));
    assert.equal(normal.__body, '15px', 'the default text size really is the default one');
    await a.ctx.close();

    // 2. large text: the four controls come back inside, and the instrument is proved before it is believed
    for (const [w, h] of [[390, 844], [320, 568]]) {
      const b = await open(w, h, true);
      const state = await b.p.evaluate(() => ({
        em: matchMedia('(max-width:19em)').matches,
        body: getComputedStyle(document.body).fontSize,
        root: getComputedStyle(document.documentElement).fontSize,
      }));
      assert.equal(state.body, '30px', 'the text really doubled at ' + w + ' (body is ' + state.body + ')');
      assert.equal(state.root, '32px', 'and the root is 32px');
      assert.equal(state.em, true, 'and the app\'s own 19em query sees the large default, which is what the wrong mechanism misses');

      const r = await b.p.evaluate((ids) => {
        const vw = document.documentElement.clientWidth; const out = {};
        for (const id of ids) { const e = document.getElementById(id); if (!e) { out[id] = 'missing'; continue; }
          const q = e.getBoundingClientRect(); out[id] = { w: Math.round(q.width), right: Math.round(q.right), over: Math.round(Math.max(0, q.right - vw)) }; }
        return { vw, out, sideways: document.documentElement.scrollWidth > vw + 1 };
      }, FOUR);
      for (const id of FOUR) {
        assert.notEqual(r.out[id], 'missing', id + ' is on the page at ' + w);
        assert.equal(r.out[id].over, 0, id + ' stays inside the screen at ' + w + ' with large text: ' + JSON.stringify(r.out[id]));
        assert.ok(r.out[id].w > 100, id + ' did not collapse to nothing: ' + JSON.stringify(r.out[id]));
      }
      assert.equal(r.sideways, false, 'and nothing pushed the page sideways at ' + w);
      await b.ctx.close();
    }

    console.log('ok: with the browser default at 32px the four controls stay inside at 390 and 320, and at 16px every sampled control keeps the exact width it had on the base');
  } finally { await br.close(); srv.close(); }
})().catch((e) => { console.error('FAIL', (e && e.message || '').split('\n')[0]); process.exit(1); });

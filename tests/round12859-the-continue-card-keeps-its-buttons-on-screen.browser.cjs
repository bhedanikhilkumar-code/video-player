// Round 12859 (worker 5, layout): the Continue card's buttons ran off the right edge of the screen.
//
// The card is a flex row of three things: the text, a span.row holding the Continue / Start / Queue / x chips, and the
// "Always" checkbox. That span carried an inline flex:none, so it sized itself to its content - a 356px line of four chips -
// inside a card that is 268px wide on a 320 phone and 324px on a 390. Nothing could shrink, so the chips ran past the card
// and past the screen: measured with a resume point seeded the way the app writes one, the Queue chip ended 23px past the
// viewport and the x 75px past it at 320 with the default text, and at a 32px browser default the Start chip ended 60px past,
// Queue 210 and x 266. No sideways scroll, so the right part of each was simply unreachable - the dismiss button included.
//
// The fix is in the markup, not a stylesheet: flex:none becomes flex:0 1 auto with min-width:0 on those two rows, so the row
// can shrink and its own flex-wrap puts the chips on a second line when they do not fit. The cost is honest and it is
// measured here: the card gets taller at every width, because it is showing buttons that used to be off the screen.
const assert = require('node:assert/strict');
const http = require('node:http'), fs = require('node:fs'), path = require('node:path');
const { chromium } = require('playwright');
const root = path.resolve(__dirname, '..');

(async () => {
  const srv = http.createServer((q, r) => {
    try { const f = path.join(root, new URL(q.url, 'http://local').pathname.replace(/^\//, '') || 'index.html');
      r.setHeader('Content-Type', f.endsWith('.html') ? 'text/html' : f.endsWith('.js') ? 'application/javascript' : 'application/octet-stream'); r.end(fs.readFileSync(f)); }
    catch (e) { r.writeHead(404); r.end(); }
  });
  const origin = await new Promise((res, rej) => { srv.once('error', rej); srv.listen(0, '127.0.0.1', () => res('http://127.0.0.1:' + srv.address().port)); });
  const br = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage'] });

  const open = async (w, h, big) => {
    const ctx = await br.newContext({ viewport: { width: w, height: h }, hasTouch: true, isMobile: true, serviceWorkers: 'block' });
    await ctx.route('**/*', (r) => r.request().url().startsWith(origin) ? r.continue() : r.abort());
    // the resume point exactly as the app writes it: vp-resume.v1 plus a history row for the same video
    await ctx.addInitScript(() => { if (location.hostname !== '127.0.0.1') return;
      const now = Date.now();
      localStorage.setItem('vp-tour.v1', '1');
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', lowFxHinted: true }));
      localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [{ id: 'aaaaaaaaaaa', title: 'Zebra', dur: 120 }], favs: [], later: [],
        hist: [{ id: 'aaaaaaaaaaa', title: 'Zebra', ts: now, t: 30, dur: 120, done: false }] }));
      localStorage.setItem('vp-resume.v1', JSON.stringify({ id: 'aaaaaaaaaaa', title: 'Zebra', t: 30, dur: 120, ts: now })); });
    const p = await ctx.newPage(); p.setDefaultTimeout(25000);
    if (big) { const cdp = await ctx.newCDPSession(p); await cdp.send('Page.setFontSizes', { fontSizes: { standard: 32, fixed: 26 } }); }
    await p.goto(origin + '/', { waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
    await p.waitForTimeout(1800);
    return { ctx, p };
  };

  const read = (p) => p.evaluate(() => {
    const vw = document.documentElement.clientWidth;
    const box = document.getElementById('resumeBox');
    const b = box.getBoundingClientRect();
    const buttons = [...box.querySelectorAll('button')].map((e) => { const q = e.getBoundingClientRect();
      return { id: e.id, right: Math.round(q.right), overView: Math.round(Math.max(0, q.right - vw)), overCard: Math.round(Math.max(0, q.right - b.right)) }; });
    return { vw, visible: getComputedStyle(box).display !== 'none' && b.width > 0, cardH: Math.round(b.height), cardRight: Math.round(b.right),
             buttons, sideways: document.documentElement.scrollWidth > vw + 1,
             body: getComputedStyle(document.body).fontSize, em: matchMedia('(max-width:19em)').matches };
  });

  try {
    for (const [w, h, big] of [[390, 844, false], [390, 844, true], [320, 568, false], [320, 568, true]]) {
      const a = await open(w, h, big);
      const r = await read(a.p);
      const tag = w + (big ? ' at 32px' : ' at 16px');
      assert.equal(r.visible, true, 'the Continue card is up, which is what makes this a state a person reaches (' + tag + ')');
      if (big) {
        assert.equal(r.body, '30px', 'the text really doubled (' + tag + ', body ' + r.body + ')');
        assert.equal(r.em, true, 'and the app\'s own 19em query sees the large default (' + tag + ')');
      } else {
        assert.equal(r.body, '15px', 'the default text size really is the default one (' + tag + ')');
      }
      assert.ok(r.buttons.length >= 3, 'the card has its buttons (' + tag + ', ' + r.buttons.length + ')');
      for (const b of r.buttons) {
        assert.equal(b.overView, 0, b.id + ' stays inside the screen at ' + tag + ' (right ' + b.right + ' of ' + r.vw + ')');
        assert.equal(b.overCard, 0, b.id + ' stays inside the card at ' + tag + ' (right ' + b.right + ' of card ' + r.cardRight + ')');
      }
      assert.equal(r.sideways, false, 'and nothing pushed the page sideways at ' + tag);
      console.log('  ' + tag + ': every button inside the card, card ' + r.cardH + ' tall');
      await a.ctx.close();
    }
    console.log('ok: the Continue card keeps its buttons on screen at 390 and 320, with the default text and with a 32px default');
  } finally { await br.close(); srv.close(); }
})().catch((e) => { console.error('FAIL', (e && e.message || '').split('\n')[0]); process.exit(1); });

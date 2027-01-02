// Round 17756 (w13): the position the lock screen shows is written in the page's language.
//
// Two places build "N of M" for the media card's album - app-1 for a link in the queue, app-3 for a local file - and both
// glued the English word "of" between the two numbers. Measured on the base with two local files playing, the album read
// "1 of 2" in Hindi and in Gujarati too, while every other word on the card (the artist, "Local file") followed the page.
//
// This guard plays the same two files in each language and holds the album to the language's own words: English keeps
// "1 of 2", Hindi reads "2 में से 1", Gujarati reads "2 માંથી 1", and no language's album carries the English "of".
const http = require('node:http'), fs = require('node:fs'), path = require('node:path');
const { chromium } = require('playwright');
const root = path.resolve(__dirname, '..');

(async () => {
  const fails = [];
  const ok = (cond, msg) => { if (!cond) fails.push(msg); else console.log('  ok  ' + msg); };
  const srv = http.createServer((q, r) => {
    try {
      const f = path.join(root, new URL(q.url, 'http://local').pathname.replace(/^\//, '') || 'index.html');
      r.setHeader('Content-Type', f.endsWith('.html') ? 'text/html' : f.endsWith('.js') ? 'application/javascript' : 'application/octet-stream');
      r.end(fs.readFileSync(f));
    } catch (e) { r.writeHead(404); r.end(); }
  });
  const origin = await new Promise((res) => srv.listen(0, '127.0.0.1', () => res('http://127.0.0.1:' + srv.address().port)));
  const br = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage', '--autoplay-policy=no-user-gesture-required'] });

  const album = async (lang) => {
    const ctx = await br.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, serviceWorkers: 'block' });
    await ctx.route('**/*', (r) => r.request().url().startsWith(origin) ? r.continue() : r.abort());
    await ctx.addInitScript((L) => {
      localStorage.setItem('vp-tour.v1', '1');
      localStorage.setItem('vp-lang-offer.v1', '1');
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: L, langPick360: true, lowFxHinted: true }));
    }, lang);
    const p = await ctx.newPage();
    p.setDefaultTimeout(60000);
    await p.goto(origin + '/', { waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
    await p.waitForTimeout(800);
    await p.setInputFiles('#lpFile', [path.join(root, 'tests/round9218-thirty-seconds.mp4'), path.join(root, 'tests/round9377-one-second-silence.mp4')]);
    await p.waitForTimeout(700);
    await p.evaluate(() => { const b = document.getElementById('playBtn'); if (b) b.click(); });
    await p.evaluate(async () => { const v = document.getElementById('lpVideo'); v.muted = true; try { await v.play(); } catch (e) {} });
    await p.waitForTimeout(1200);
    const got = await p.evaluate(() => {
      const m = navigator.mediaSession && navigator.mediaSession.metadata;
      return { album: m ? m.album : null, title: m ? m.title : null, artist: m ? m.artist : null };
    });
    await ctx.close();
    return got;
  };

  const en = await album('en');
  const hi = await album('hi');
  const gu = await album('gu');
  console.log('  albums: en=' + JSON.stringify(en.album) + ' hi=' + JSON.stringify(hi.album) + ' gu=' + JSON.stringify(gu.album));
  ok(en.album === '1 of 2', 'en: the album says "1 of 2" (got ' + JSON.stringify(en.album) + ')');
  ok(hi.album === '2 में से 1', 'hi: the album says "2 में से 1" (got ' + JSON.stringify(hi.album) + ')');
  ok(gu.album === '2 માંથી 1', 'gu: the album says "2 માંથી 1" (got ' + JSON.stringify(gu.album) + ')');
  ok(!/ of /.test(String(hi.album)) && !/ of /.test(String(gu.album)), 'hi and gu: the album carries no English "of"');
  await br.close(); srv.close();
  if (fails.length) { console.log('HARNESS-FAIL ' + fails.join(' | ')); process.exit(1); }
  console.log('PASS ' + path.basename(__filename) + ' - every assertion passed');
})().catch((e) => { console.log('HARNESS-FAIL ' + e.message); process.exit(1); });

// Round 17771 (w13): every control in the floating window is named in the page's language.
//
// The floating window's markup named four of its five buttons in English words typed straight into the HTML - "Previous",
// "Back 10 seconds", "Forward 10 seconds", "Next" - and only the play button asked T(). Measured on the base: on the Hindi
// page the five names read Previous / Back 10 seconds / चलाएं या रोकें / Forward 10 seconds / Next, and the Gujarati page
// read the same four English ones.
//
// This guard opens the window on en, hi and gu and holds all five names: English on the English page, the page's own
// words on the two translated pages.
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

  const labels = async (lang) => {
    const ctx = await br.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, serviceWorkers: 'block' });
    await ctx.route('**/*', (r) => r.request().url().startsWith(origin) ? r.continue() : r.abort());
    await ctx.addInitScript((L) => {
      localStorage.setItem('vp-tour.v1', '1');
      localStorage.setItem('vp-lang-offer.v1', '1');
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: L, langPick360: true, lowFxHinted: true }));
      window.__pipWin = null;
      if ('documentPictureInPicture' in window) {
        const orig = documentPictureInPicture.requestWindow.bind(documentPictureInPicture);
        documentPictureInPicture.requestWindow = function (o) { return orig(o).then((w) => { window.__pipWin = w; return w; }); };
      }
    }, lang);
    const p = await ctx.newPage();
    p.setDefaultTimeout(60000);
    await p.goto(origin + '/', { waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 120000 });
    await p.waitForTimeout(900);
    await p.setInputFiles('#lpFile', [path.join(root, 'tests/round9218-thirty-seconds.mp4')]);
    await p.waitForTimeout(600);
    await p.evaluate(() => { const b = document.getElementById('playBtn'); if (b) b.click(); });
    await p.evaluate(async () => { const v = document.getElementById('lpVideo'); v.muted = true; try { await v.play(); } catch (e) {} });
    await p.waitForTimeout(1000);
    await p.evaluate(() => { const b = document.getElementById('pipFloatBtn286'); if (b) b.click(); });
    await p.waitForTimeout(1300);
    const got = await p.evaluate(() => {
      const w = window.__pipWin; if (!w) return null;
      return {
        pageLang: document.documentElement.lang,
        names: Array.from(w.document.querySelectorAll('.r button')).map((b) => b.getAttribute('aria-label'))
      };
    });
    await ctx.close();
    return got;
  };

  const en = await labels('en');
  const hi = await labels('hi');
  const gu = await labels('gu');
  console.log('  en: ' + JSON.stringify(en && en.names));
  console.log('  hi: ' + JSON.stringify(hi && hi.names));
  console.log('  gu: ' + JSON.stringify(gu && gu.names));
  const english = ['Previous', 'Back 10 seconds', 'Play or pause', 'Forward 10 seconds', 'Next'];
  ok(!!en && JSON.stringify(en.names) === JSON.stringify(english), 'en: the five names stay English (' + JSON.stringify(en && en.names) + ')');
  for (const [lang, got] of [['hi', hi], ['gu', gu]]) {
    ok(!!got && Array.isArray(got.names) && got.names.length === 5, lang + ': the window still has five controls');
    const translated = (got && got.names || []).filter((n) => /[\u0900-\u097F\u0A80-\u0AFF]/.test(String(n)));
    ok(translated.length === 5, lang + ': all five names are in the page\'s language (' + translated.length + '/5: ' + JSON.stringify(got && got.names) + ')');
    const left = (got && got.names || []).filter((n) => english.indexOf(String(n)) >= 0);
    ok(left.length === 0, lang + ': no control keeps its English name (' + JSON.stringify(left) + ')');
  }
  await br.close(); srv.close();
  if (fails.length) { console.log('HARNESS-FAIL ' + fails.join(' | ')); process.exit(1); }
  console.log('PASS ' + path.basename(__filename) + ' - every assertion passed');
})().catch((e) => { console.log('HARNESS-FAIL ' + (e && e.message)); process.exit(1); });

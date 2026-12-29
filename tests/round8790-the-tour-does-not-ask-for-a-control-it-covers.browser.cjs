// Round 8790 (w6): the tour's third step told a new person to press a button the tour was covering.
//
// Measured with hit-testing while each step was on screen: every control the tour names is under the tour's own overlay -
// the link box and Load video for step one, the queue button for step two, the language button for step three. The tour is
// modal, so an instruction can only be acted on after it closes, and the third step was the worst of them: it named the
// language button a second after the person had chosen their language in the picker that now comes first.
//
// That step now says when the button works rather than asking for it now: "Switch language any time with the button at the
// top. Settings has themes, shortcuts and more." The other two steps are left alone - they describe what the app is for
// and the person acts on them after closing the tour - and that choice is recorded in the lane note.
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

  async function openTour(langSwitch) {
    const ctx = await browser.newContext({ serviceWorkers: 'block', viewport: { width: 1280, height: 900 } });
    const p = await ctx.newPage();
    await p.goto(origin + '/', { waitUntil: 'commit' });
    await p.waitForFunction(() => { const o = document.getElementById('lp360'); return !!(o && o.getClientRects().length); }, null, { timeout: 30000 });
    if (langSwitch) {
      // the way a person switches: the picker's own button for that language
      await p.evaluate((want) => {
        const b = Array.from(document.querySelectorAll('#lp360 .lp360-pick')).find((x) => (x.getAttribute('data-lg') || '') === want);
        if (b) b.click();
      }, langSwitch);
    } else {
      await p.evaluate(() => { const b = document.querySelector('#lp360 .lp360-pick'); if (b) b.click(); });
    }
    await p.waitForFunction(() => { const t = document.getElementById('tourOverlay'); return !!(t && t.getClientRects().length); }, null, { timeout: 30000 });
    await p.waitForTimeout(600);
    const steps = [];
    for (let i = 0; i < 5; i++) {
      const s = await p.evaluate(() => {
        const o = document.getElementById('tourOverlay');
        if (!o) return { open: false };
        return { open: true, title: ((document.getElementById('tourTitle') || {}).textContent || '').trim(), body: ((document.getElementById('tourBody') || {}).textContent || '').replace(/\s+/g, ' ').trim() };
      });
      if (!s.open) break;
      steps.push(s);
      await p.evaluate(() => { const n = document.getElementById('tourNext'); if (n) n.click(); });
      await p.waitForTimeout(300);
    }
    await ctx.close();
    return steps;
  }

  const en = await openTour(null);
  assert.equal(en.length, 3, 'the tour still has three steps: ' + JSON.stringify(en));
  const third = en[2].body;
  assert.match(third, /Switch language any time/i, 'the third step says when the language button works: ' + third);
  assert.doesNotMatch(third, /^Use the language button/i, 'it no longer asks for the button while the tour covers it: ' + third);

  const hi = await openTour('hi');
  assert.equal(hi.length, 3, 'the Hindi tour has three steps: ' + JSON.stringify(hi));
  assert.match(hi[2].body, /भाषा/, 'the third step is translated and still about the language: ' + hi[2].body);
  assert.doesNotMatch(hi[2].body, /[A-Za-z]{5}/, 'and it is not left in English: ' + hi[2].body);

  const gu = await openTour('gu');
  assert.equal(gu.length, 3, 'the Gujarati tour has three steps: ' + JSON.stringify(gu));
  assert.match(gu[2].body, /ભાષા/, 'the third step is translated into Gujarati: ' + gu[2].body);
  assert.doesNotMatch(gu[2].body, /[A-Za-z]{5}/, 'and it is not left in English: ' + gu[2].body);

  await browser.close(); srv.close();
  console.log('round8790: the tour does not ask for a control it covers -', JSON.stringify({ en, hi: hi[2], gu: gu[2] }));
})().catch((e) => { console.error(e && e.stack || e); process.exit(1); });

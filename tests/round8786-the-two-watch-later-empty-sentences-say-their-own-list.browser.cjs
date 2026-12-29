// Round 8786 (w6): two cards said the same empty state in different words.
//
// The Watch later list says "Nothing saved for later yet. Load a video and tap Watch later." The "Watch by dates" card
// inside the same library - a card about dates, not about the list - said "Nothing parked in Watch later yet." for the
// same empty store. A person reading both is looking at one empty list described two ways and cannot tell whether the
// two cards are about different things. Each card now says what is true of itself: the list says it is empty, the dates
// card says it has no dates because Watch later is empty.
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

  async function read(lang) {
    const ctx = await browser.newContext({ serviceWorkers: 'block', viewport: { width: 1280, height: 900 } });
    await ctx.addInitScript((l) => { try {
      if (!localStorage.getItem('vp-prefs.v1')) localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: l, lowFxHinted: true }));
      if (!localStorage.getItem('vp-tour.v1')) localStorage.setItem('vp-tour.v1', '1');
    } catch (e) {} }, lang);
    const p = await ctx.newPage();
    await p.goto(origin + '/', { waitUntil: 'commit' });
    await p.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 60000 });
    await p.waitForTimeout(900);
    await p.evaluate(() => { document.querySelectorAll('details').forEach((d) => { d.open = true; }); });
    await p.waitForTimeout(400);
    const out = await p.evaluate(() => {
      const line = (sel) => {
        const host = document.querySelector(sel);
        if (!host) return null;
        const p = host.querySelector('p.hint, p, li');
        const el = p || host;
        const r = el.getBoundingClientRect();
        return { text: (el.textContent || '').replace(/\s+/g, ' ').trim(), onPage: !!(el.offsetParent || el.getClientRects().length) };
      };
      return { list: line('#laterList'), due: line('#dueList'), dueCardTitle: (document.querySelector('#dueCard summary') || {}).textContent || '' };
    });
    await ctx.close();
    return out;
  }

  const en = await read('en');
  assert.ok(en.list && en.list.text, 'the Watch later list shows an empty line: ' + JSON.stringify(en));
  assert.match(en.list.text, /nothing saved for later yet/i, 'the list says what is true of the list: ' + JSON.stringify(en.list));
  assert.ok(en.due && en.due.text, 'the dates card shows an empty line: ' + JSON.stringify(en));
  assert.ok(en.due.onPage, 'and that line is on the page, not a hidden element: ' + JSON.stringify(en.due));
  assert.doesNotMatch(en.due.text, /nothing parked in watch later/i, 'the dates card no longer describes the list in its own words: ' + JSON.stringify(en.due));
  assert.notEqual(en.due.text, en.list.text, 'the two cards say different things, because they are about different things: ' + JSON.stringify(en));
  assert.match(en.due.text, /date/i, 'the dates card speaks about dates, which is what it holds: ' + JSON.stringify(en.due));

  const hi = await read('hi');
  assert.ok(hi.due && hi.due.text, 'the dates card has an empty line in Hindi: ' + JSON.stringify(hi));
  assert.notEqual(hi.due.text, hi.list.text, 'and it is not the list sentence again in Hindi: ' + JSON.stringify(hi));
  assert.doesNotMatch(hi.due.text, /[A-Za-z]{4}/, 'and it is written in Hindi, not left in English: ' + JSON.stringify(hi.due));

  const gu = await read('gu');
  assert.ok(gu.due && gu.due.text, 'the dates card has an empty line in Gujarati: ' + JSON.stringify(gu));
  assert.notEqual(gu.due.text, gu.list.text, 'and it is not the list sentence again in Gujarati: ' + JSON.stringify(gu));

  await browser.close(); srv.close();
  console.log('round8786: the two Watch later empty sentences say their own list -', JSON.stringify({ en, hi, gu }));
})().catch((e) => { console.error(e && e.stack || e); process.exit(1); });

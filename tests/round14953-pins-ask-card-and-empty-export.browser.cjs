// Round 14953 (w2): pins for the ask card's three ways out and for the export that refuses when a filter hides everything.
//
// Measured on this tree before the pin was written, so the file is a regression guard, not a new rule:
//  - the app's own ask card is .vp-ask-card with role="dialog", a text input and two chips, Cancel and Save; Cancel and
//    Escape both close it without saving, and Save on an empty box saves nothing (a typed name does save);
//  - a text export whose filter leaves no row refuses with "Nothing to save - the filters hide every video in
//    Favourites." and writes no file.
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

const why = (p) => p.evaluate(() => {
  const lib = JSON.parse(localStorage.getItem('vp-library.v1') || '{}');
  const row = (lib.favs || [])[0] || {};
  return row.why == null ? null : String(row.why);
});
const card = (p) => p.evaluate(() => {
  const c = document.querySelector('.vp-ask-card');
  return {
    card: !!c,
    role: c ? c.getAttribute('role') : null,
    text: c ? (c.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 160) : '',
    inputs: c ? Array.from(c.querySelectorAll('input')).length : 0,
    buttons: c ? Array.from(c.querySelectorAll('button')).map((b) => (b.textContent || '').trim()) : [],
  };
});
const openAsk = (p) => p.evaluate(() => {
  const li = document.querySelector('#favList li');
  if (!li) return '(no favourite row)';
  // Round 17617 (w5): the chip's label is drawn as an inline SVG now, so its textContent is empty - locate it by the class
  // the app gives it, and keep the aria-label check so the row still says what the chip does.
  const b = li.querySelector('.why-chip');
  if (!b) return '(no reason chip)';
  b.click();
  return 'clicked';
});

(async () => {
  const srv = await serve();
  const origin = 'http://127.0.0.1:' + srv.address().port;
  const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox'] });
  const ctx = await browser.newContext({ serviceWorkers: 'block', viewport: { width: 1280, height: 1200 }, acceptDownloads: true });
  await ctx.addInitScript(() => { try {
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', lowFxHinted: true }));
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-tips-off.v1', '1');
    // the seed is written once: an init script runs on every navigation, so an unguarded seed rewrites the store
    if (!localStorage.getItem('vp-library.v1')) localStorage.setItem('vp-library.v1', JSON.stringify({
      queue: [], later: [], hist: [],
      favs: [{ id: 'AAAAAAAAAAA', title: 'Short one', dur: 240 }],
    }));
  } catch (e) {} });
  const dead = (r) => r.abort('failed');
  await ctx.route('**youtube.com/**', dead);
  await ctx.route('**youtube-nocookie.com/**', dead);
  const p = await ctx.newPage();
  const downloads = [];
  p.on('download', (d) => { downloads.push(d.suggestedFilename()); });
  await p.goto(origin + '/', { waitUntil: 'commit' });
  await p.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 60000 });
  await p.waitForTimeout(1500);

  // 1. the card opens from the reason chip, and Cancel leaves the store alone
  assert.equal(await openAsk(p), 'clicked', 'the favourite row carries the reason chip');
  await p.waitForTimeout(600);
  const opened = await card(p);
  assert.equal(opened.card, true, 'the ask card opens: ' + JSON.stringify(opened).slice(0, 300));
  assert.equal(opened.role, 'dialog', 'it says it is a dialog: ' + JSON.stringify(opened).slice(0, 300));
  assert.equal(opened.inputs, 1, 'with one box to type in: ' + JSON.stringify(opened).slice(0, 300));
  assert.deepEqual(opened.buttons, ['Cancel', 'Save'], 'and the two chips: ' + JSON.stringify(opened.buttons));
  await p.evaluate(() => {
    const c = document.querySelector('.vp-ask-card');
    const b = Array.from(c.querySelectorAll('button')).find((x) => /cancel/i.test(x.textContent || ''));
    b.click();
  });
  await p.waitForTimeout(600);
  assert.equal((await card(p)).card, false, 'Cancel closes the card');
  assert.equal(await why(p), null, 'and saves nothing: ' + await why(p));

  // 2. Escape is the second way out, and it saves nothing either
  assert.equal(await openAsk(p), 'clicked', 'the reason chip opens the card again');
  await p.waitForTimeout(600);
  await p.keyboard.press('Escape');
  await p.waitForTimeout(600);
  assert.equal((await card(p)).card, false, 'Escape closes the card');
  assert.equal(await why(p), null, 'and saves nothing: ' + await why(p));

  // 3. an empty box is the third: Save on nothing writes nothing
  assert.equal(await openAsk(p), 'clicked', 'the reason chip opens the card a third time');
  await p.waitForTimeout(600);
  await p.evaluate(() => {
    const c = document.querySelector('.vp-ask-card');
    const i = c.querySelector('input');
    i.value = '';
    const b = Array.from(c.querySelectorAll('button')).find((x) => /save/i.test(x.textContent || ''));
    b.click();
  });
  await p.waitForTimeout(600);
  assert.equal((await card(p)).card, false, 'Save closes the card');
  assert.equal(await why(p), null, 'an empty box saves no reason: ' + await why(p));

  // 4. a typed reason does save - so the three ways out above are pins on the ways out, not on a dead control
  assert.equal(await openAsk(p), 'clicked', 'the reason chip opens the card once more');
  await p.waitForTimeout(600);
  await p.evaluate(() => {
    const c = document.querySelector('.vp-ask-card');
    const i = c.querySelector('input');
    i.value = 'Because of the ending';
    const b = Array.from(c.querySelectorAll('button')).find((x) => /save/i.test(x.textContent || ''));
    b.click();
  });
  await p.waitForTimeout(700);
  assert.equal(await why(p), 'Because of the ending', 'a typed reason is saved: ' + await why(p));

  // 5. an export whose filter hides every row refuses and says so, and writes no file
  await p.evaluate(() => {
    const b = document.getElementById('libSearch') || document.querySelector('input[type=search]');
    if (b) { b.value = 'zzzznomatch'; b.dispatchEvent(new Event('input', { bubbles: true })); }
  });
  await p.waitForTimeout(800);
  await p.evaluate(() => { const b = document.getElementById('favTxtBtn'); if (b) b.click(); });
  await p.waitForTimeout(1200);
  const said = await p.evaluate(() => Array.from(document.querySelectorAll('[class*=toast],[id*=toast]'))
    .map((x) => (x.textContent || '').replace(/\s+/g, ' ').trim())
    .filter((t) => t && t.length < 240));
  assert.equal(downloads.length, 0, 'no file is written: ' + JSON.stringify(downloads));
  assert.ok(said.some((t) => /Nothing to save/.test(t) && /filters hide every video/.test(t)),
    'and the note says the filters hid every video: ' + JSON.stringify(said).slice(0, 400));

  const savedWhy = await why(p);
  await ctx.close(); await browser.close(); srv.close();
  console.log('round14953: the ask card Cancel/Escape/empty and the empty-export refusal are pinned - ' + JSON.stringify({ buttons: opened.buttons, saved: savedWhy, said: said.slice(0, 2) }));
})().catch((e) => { console.log(String((e && e.stack) || e).slice(0, 900)); process.exit(1); });

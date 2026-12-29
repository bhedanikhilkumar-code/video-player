// Round 9803 (worker 5): the crash bar's only action was not tappable.
//
// #boot-check-325 raises #vpBootWarn325 when a chunk does not arrive, and its Reload is the one thing it offers. Measured
// at 390x780 on an iPhone UA with app-2 blocked and ?a2hs=1: document.elementsFromPoint at the centre of the Reload
// returned BUTTON.lp360-x, DIV.lp360-card, DIV#lp360, and only then the bar - the local player card (#lp360, fixed,
// z-index 10010) painted above the bar's 99999 in that state, so a tap on Reload closed a card instead. Winning the top
// layer is not a fix: whoever shows last wins, and a card shown after the bar takes it back. So while the bar is up the
// local player card is out of the way (body:has(#vpBootWarn325) #lp360{display:none}). The card is the surface a person
// can reopen; the bar is the one that recovers a broken start, and in that moment it is the more urgent of the two.
//
// The test drives the state that produced the mis-hit and asserts the hit-test itself, not a z-index number: a bar whose
// action answers to another control is not a recovery control.
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path'), assert = require('node:assert/strict');
const root = path.resolve(__dirname, '..');
const PORT = 9031;
const IOS_UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1';
const server = http.createServer((req, res) => {
  const url = new URL(req.url, 'http://localhost');
  const file = path.join(root, url.pathname === '/' ? 'index.html' : decodeURIComponent(url.pathname));
  try {
    const body = fs.readFileSync(file);
    res.writeHead(200, { 'content-type': file.endsWith('.html') ? 'text/html; charset=utf-8' : 'application/javascript' });
    res.end(body);
  } catch { res.writeHead(404); res.end(); }
});
(async () => {
  await new Promise((r) => server.listen(PORT, '127.0.0.1', r));
  const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox', '--disable-gpu'] });
  try {
    const context = await browser.newContext({ viewport: { width: 390, height: 780 }, userAgent: IOS_UA, isMobile: true, hasTouch: true });
    // The welcome tour is a layer above everything and the add-to-home sheet waits for it; this round is not about
    // either, so it starts from a profile that has seen the tour.
    await context.addInitScript(() => { try { localStorage.setItem('vp-tour.v1', '1'); } catch (e) {} });
    await context.route('**/*', (r) => {
      const u = r.request().url();
      if (!u.startsWith('http://localhost:' + PORT)) return r.abort();
      // One chunk never arrives - the state the bar exists for, with the core still running.
      if (/\/app-2\.[0-9a-f]+\.js$/.test(u)) return r.abort();
      return r.continue();
    });
    const p = await context.newPage();
    await p.goto('http://localhost:' + PORT + '/?a2hs=1', { waitUntil: 'load' });
    await p.waitForFunction(() => !!document.getElementById('vpBootWarn325'), null, { timeout: 20000 });
    // Long enough for every card on the page to have finished arriving: the mis-hit only appeared after 3s.
    await p.waitForTimeout(4000);

    const state = await p.evaluate(() => {
      const bar = document.getElementById('vpBootWarn325');
      const btn = bar ? bar.querySelector('button') : null;
      const card = document.getElementById('lp360');
      const r = btn ? btn.getBoundingClientRect() : null;
      const stack = r ? document.elementsFromPoint(r.left + r.width / 2, r.top + r.height / 2).slice(0, 6).map((e) => e.tagName + (e.id ? '#' + e.id : (typeof e.className === 'string' && e.className ? '.' + e.className.trim().split(/\s+/)[0] : ''))) : [];
      return {
        bar: !!bar,
        button: btn ? btn.textContent.trim().slice(0, 20) : null,
        cardShown: !!(card && card.getClientRects().length),
        stack,
        hitInBar: !!(bar && r && bar.contains(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)))
      };
    });

    assert.ok(state.bar, 'premise: a missing chunk raises the crash bar');
    assert.ok(state.button, 'premise: the bar offers its Reload (' + JSON.stringify(state.button) + ')');
    assert.equal(state.cardShown, false, 'while the bar is up the local player card is out of the way (it is the surface a person can reopen, the bar is not)');
    assert.equal(state.hitInBar, true, 'a tap on the bar\'s Reload reaches the bar itself, not a card under it (the stack at its centre was ' + JSON.stringify(state.stack) + ')');

    console.log('ok: bar up with app-2 missing, card stood down, and the Reload hit-tests to the bar (' + JSON.stringify(state.stack.slice(0, 3)) + ')');
  } finally { await browser.close(); server.close(); }
})().catch((e) => { console.error('FAIL: ' + (e && e.message || e)); process.exitCode = 1; });

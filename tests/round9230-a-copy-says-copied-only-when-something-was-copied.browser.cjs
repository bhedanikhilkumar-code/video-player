// Run with: node tests/round9230-a-copy-says-copied-only-when-something-was-copied.browser.cjs
//
// The lane's trigger list has "a copy action reports success when it did not write". Round 8419 rewrote thirty copy
// chips to go through one helper that waits for the write and falls back to document.execCommand; this test is the
// reading that says the helper is honest, and the guard that keeps it honest.
//
// Two states, both driven through the real chips:
//   - nothing can write: navigator.clipboard.writeText rejects AND document.execCommand returns false. The chip must say
//     "Could not copy. Try again." and the clipboard must be untouched.
//   - the browser can write: the real clipboard API. The chip must claim success and the clipboard must really hold the
//     list.
// The fallback matters and is not a lie: when writeText rejects but execCommand works, the app says "copied" and the
// clipboard really does hold the text - measured, not assumed, which is why both states read the clipboard back instead
// of trusting the toast.
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path'), assert = require('node:assert/strict');
const root = path.resolve(__dirname, '..');
const PORT = 8665;
const SEED = { favs: [{ id: 'aaaaaaaaaaa', title: 'Alpha' }, { id: 'bbbbbbbbbbb', title: 'Beta' }], queue: [{ id: 'aaaaaaaaaaa', title: 'Alpha' }], hist: [] };
const server = http.createServer((req, res) => {
  const url = new URL(req.url, 'http://localhost');
  const file = path.join(root, url.pathname === '/' ? 'index.html' : decodeURIComponent(url.pathname));
  try {
    const body = fs.readFileSync(file);
    const type = file.endsWith('.html') ? 'text/html; charset=utf-8' : file.endsWith('.js') ? 'application/javascript' : file.endsWith('.png') ? 'image/png' : file.endsWith('.svg') ? 'image/svg+xml' : 'application/octet-stream';
    res.writeHead(200, { 'content-type': type });
    res.end(body);
  } catch { res.writeHead(404); res.end(); }
});
async function drive(browser, { breakBoth }) {
  const context = await browser.newContext({ viewport: { width: 1200, height: 900 } });
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await context.route('**/*', (r) => r.request().url().startsWith('http://localhost:' + PORT) ? r.continue() : r.abort());
  await context.addInitScript(({ seed, breakBoth }) => {
    if (location.hostname !== 'localhost') return;
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', lowFxHinted: true }));
    if (!sessionStorage.getItem('seeded')) { sessionStorage.setItem('seeded', '1'); localStorage.setItem('vp-library.v1', JSON.stringify(seed)); }
    try { window.__realClip = navigator.clipboard; } catch (e) {}
    if (breakBoth) {
      try {
        Object.defineProperty(navigator, 'clipboard', { value: { writeText: function () { return Promise.reject(new Error('denied')); }, readText: function () { return window.__realClip.readText(); } }, configurable: true });
      } catch (e) {}
      document.execCommand = function () { return false; };
    }
  }, { seed: SEED, breakBoth });
  const p = await context.newPage();
  const errors = [];
  p.on('pageerror', (e) => errors.push(String(e).split('\n')[0].slice(0, 140)));
  await p.goto('http://localhost:' + PORT + '/', { waitUntil: 'load' });
  await p.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 60000 });
  await p.waitForTimeout(1500);

  // The premise: the clipboard is readable, so "did it write" is a fact and not a guess.
  const canRead = await p.evaluate(async () => { try { await window.__realClip.writeText('EMPTY'); return (await window.__realClip.readText()) === 'EMPTY'; } catch (e) { return false; } });
  assert.equal(canRead, true, 'the premise holds: the clipboard can be written and read back');

  await p.evaluate(() => { const t = document.getElementById('vpToast'); if (t) { t.textContent = ''; t.classList.remove('show'); } });
  // Lane w2, guard triage: this read the toast after a fixed 2200 ms sleep, and the app clears the note's words once it
  // has been up for a moment - so a loaded box read an empty toast and blamed the chip (it went red once in a landing
  // gate and green on retry). The note is recorded as it is written now, and the assertion asks whether it was ever said;
  // a note that is never said is still a red, which is the thing this guard exists for.
  await p.evaluate(() => {
    const t = document.getElementById('vpToast');
    window.__notes9230 = [];
    if (!t) return;
    const take = () => { const s = (t.textContent || '').replace(/\s+/g, ' ').trim(); if (s && window.__notes9230.indexOf(s) < 0) window.__notes9230.push(s); };
    new MutationObserver(take).observe(t, { childList: true, characterData: true, subtree: true });
    take();
  });
  await p.evaluate(() => { const b = document.getElementById('favCopyBtn'); if (b) { b.hidden = false; b.click(); } });
  await p.waitForFunction(() => (window.__notes9230 || []).some((s) => /Could not copy|Copied|copied/.test(s)), null, { timeout: 12000, polling: 100 });
  const result = await p.evaluate(async () => {
    let clip = '';
    try { clip = await window.__realClip.readText(); } catch (e) { clip = '<unreadable>'; }
    const said = (window.__notes9230 || []).filter((s) => /Could not copy|Copied|copied/.test(s));
    return { toast: said.length ? said[said.length - 1] : null, clip };
  });
  await context.close();
  return { ...result, errors: [...new Set(errors)].slice(0, 2) };
}
(async () => {
  await new Promise((r) => server.listen(PORT, '127.0.0.1', r));
  const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox', '--disable-gpu'] });
  try {
    const broken = await drive(browser, { breakBoth: true });
    assert.match(broken.toast || '', /Could not copy/, 'with both routes broken the chip says it could not copy (' + JSON.stringify(broken) + ')');
    assert.equal(broken.clip, 'EMPTY', 'and the clipboard really is untouched (' + JSON.stringify(broken.clip) + ')');

    const working = await drive(browser, { breakBoth: false });
    assert.match(working.toast || '', /copied/i, 'with a working clipboard the chip says it copied (' + JSON.stringify(working.toast) + ')');
    assert.match(working.clip, /Alpha/, 'and the clipboard really holds the list (' + JSON.stringify(working.clip.slice(0, 40)) + ')');
    assert.deepEqual(working.errors, [], 'no page error (' + JSON.stringify(working.errors) + ')');

    console.log('ok: broken routes -> "' + broken.toast + '" with the clipboard untouched; working clipboard -> "' + working.toast + '" with the list in it');
  } finally { await browser.close(); server.close(); }
})().catch((e) => { console.error('FAIL: ' + (e && e.message || e)); process.exitCode = 1; });

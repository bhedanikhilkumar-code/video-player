// Run with: node tests/round9199-a-tap-answer-takes-the-line.browser.cjs
//
// Round 9197 measured three What's new rows that did nothing; 9198 found the cause: the row's answer is raised into
// #vpToast but queues behind the Low-end offer, which holds the line for its own six to twelve seconds. This drives the
// fix - a tap answer takes the line at once - and the two things that must stay true beside it: the offer it displaced
// comes back afterwards, and a passive note raised while another passive note is showing still waits its turn.
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path'), assert = require('node:assert/strict');
const root = path.resolve(__dirname, '..');
const PORT = 8549;
const server = http.createServer((req, res) => {
  const url = new URL(req.url, 'http://localhost');
  const file = path.join(root, url.pathname === '/' ? 'index.html' : decodeURIComponent(url.pathname));
  try {
    const body = fs.readFileSync(file);
    const type = file.endsWith('.html') ? 'text/html; charset=utf-8' : file.endsWith('.js') ? 'application/javascript' : file.endsWith('.png') ? 'image/png' : file.endsWith('.svg') ? 'image/svg+xml' : file.endsWith('.webmanifest') ? 'application/manifest+json' : 'application/octet-stream';
    res.writeHead(200, { 'content-type': type });
    res.end(body);
  } catch { res.writeHead(404); res.end(); }
});
(async () => {
  await new Promise((r) => server.listen(PORT, '127.0.0.1', r));
  const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox', '--disable-gpu', '--autoplay-policy=no-user-gesture-required'] });
  try {
    const context = await browser.newContext({ viewport: { width: 900, height: 900 } });
    await context.route('**/*', (r) => r.request().url().startsWith('http://localhost:' + PORT) ? r.continue() : r.abort());
    await context.addInitScript(() => {
      if (location.hostname !== 'localhost') return;
      localStorage.setItem('vp-tour.v1', '1');
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en' }));
    });
    const p = await context.newPage();
    await p.goto('http://localhost:' + PORT + '/');
    await p.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 60000 });

    const note = () => p.evaluate(() => { const t = document.getElementById('vpToast'); return { text: t ? t.textContent.replace(/\s+/g, ' ').trim() : '', shown: t ? t.classList.contains('show') : false }; });
    // Premise: the passive offer is on the line before anything is tapped. Without it this test proves nothing.
    await p.waitForFunction(() => { const t = document.getElementById('vpToast'); return t && /Low-end mode/i.test(t.textContent) && t.classList.contains('show'); }, null, { timeout: 15000 });
    const held = await note();
    assert.ok(/Low-end mode/i.test(held.text), 'the passive offer is on the line before the tap ("' + held.text.slice(0, 60) + '")');

    // The tap: the row whose answer is a sentence.
    const clicked = await p.evaluate(() => {
      const row = [...document.querySelectorAll('.wnew-list .wnew-item')].find((b) => /Auto-save moments/.test(b.getAttribute('aria-label') || ''));
      if (!row) return false;
      row.click();
      return true;
    });
    assert.equal(clicked, true, 'the Auto-save moments row is in the What\'s new card');
    await p.waitForFunction(() => /Load a video first/i.test(document.getElementById('vpToast').textContent), null, { timeout: 2000 });
    const answered = await note();
    assert.ok(/Load a video first/i.test(answered.text), 'the answer takes the line at once ("' + answered.text.slice(0, 70) + '")');

    // The displaced offer comes back, not lost.
    await p.waitForFunction(() => /Low-end mode/i.test(document.getElementById('vpToast').textContent), null, { timeout: 8000 });
    assert.ok(/Low-end mode/i.test((await note()).text), 'the offer the answer displaced comes back afterwards');

    // The control: a passive note raised while a passive note is showing still waits its turn.
    await p.evaluate(() => { window.toast('A passive note one'); window.toast('A passive note two'); });
    await p.waitForTimeout(400);
    const control = await note();
    assert.ok(!/A passive note two/.test(control.text), 'a passive note does not preempt the passive note on the line ("' + control.text.slice(0, 70) + '")');

    await context.close();
    console.log('PASS a tap answer takes the line: the offer was holding it ("' + held.text.slice(0, 40) + '"), the Auto-save moments answer ' +
      'showed at once ("' + answered.text.slice(0, 60) + '"), the offer came back, and a second passive note still waited its turn.');
  } finally {
    await browser.close();
    server.close();
  }
})().catch((e) => { console.error(e); process.exitCode = 1; });

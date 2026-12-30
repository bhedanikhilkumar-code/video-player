// Round 9281: a run of help keys answers each press, not the previous one.
//
// Round 9263 made notes queue, which fixed two notes colliding in the same task. It also made a sequence read one
// press late: pressing H, E and I on a local file showed H's answer after E, E's after I - measured with a log on
// toast(), each note landed one press after the key that asked for it. Round 9280 caught that in the 3289 pin.
//
// A note of the same kind as the one on screen now replaces it in place and restarts its time. The exceptions are
// untouched: a note carrying a live Undo is never cut, and a note of another kind still waits its turn.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const { chromium } = require('playwright');
const { waitForNote } = require('./toast-reading.cjs');

const root = path.resolve(__dirname, '..');
const server = http.createServer((q, r) => {
  const file = path.join(root, new URL(q.url, 'http://local').pathname.replace(/^\//, '') || 'index.html');
  try {
    r.setHeader('Content-Type', file.endsWith('.html') ? 'text/html' : 'application/octet-stream');
    r.end(fs.readFileSync(file));
  } catch { r.statusCode = 404; r.end(); }
});

(async () => {
  await new Promise((r) => server.listen(8474, r));
  const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox'] });
  try {
    const page = await browser.newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.addInitScript(() => {
      localStorage.setItem('vp-tour.v1', '1');
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'hi', lowFxHinted: true, battHinted: true, dsHinted: true }));
    });
    await page.goto('http://localhost:8474');
    await page.waitForFunction(() => window.__vpMainOk325 === true);
    await page.locator('#lpFile').setInputFiles(require('./round799-sqrt-fixture.cjs')());
    await page.waitForFunction(() => lpVideo.readyState >= 2);

    // Four different help keys in a row, 80ms apart: each answer must be on screen within 900ms of its own press.
    const seq = [
      ['h', /कीज़:/],
      ['e', /बाक़ी: \d/],
      ['t', /\d+:\d+ \/ \d+:\d+/],
      ['i', /, \d+(\.\d+)?x$/],
    ];
    for (const [key, pattern] of seq) {
      const t0 = Date.now();
      await page.keyboard.press(key);
      const text = await waitForNote(page, pattern, 3000);
      const ms = Date.now() - t0;
      assert.match(text, pattern, 'the ' + key + ' press shows its own answer');
      assert.ok(ms < 900, 'the ' + key + ' answer is on screen within 900ms of its press (it took ' + ms + 'ms, note ' + JSON.stringify(text) + ')');
    }

    // A note of another kind still waits its turn: two plain notes are not the same question asked twice.
    // Wait for the last help note to clear first, so this case measures the queue and not the note already up.
    await page.waitForFunction(() => !document.getElementById('vpToast').classList.contains('show'), null, { timeout: 8000 });
    await page.evaluate(() => { window.toast('First plain note', 3000); window.toast('Second plain note', 3000); });
    await page.waitForTimeout(250);
    const queued = await page.evaluate(() => (document.getElementById('vpToast').textContent || '').trim());
    assert.match(queued, /First plain note/, 'a note of another kind still waits its turn (note ' + JSON.stringify(queued) + ')');

    assert.deepEqual(errors, []);
    console.log('PASS four help keys in a row each answer their own press, and a note of another kind still waits its turn');
  } finally {
    await browser.close();
    server.close();
  }
})().catch((e) => { console.error(e); process.exit(1); });

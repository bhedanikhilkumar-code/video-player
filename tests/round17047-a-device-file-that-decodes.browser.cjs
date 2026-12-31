// GUARD-BUDGET: 60 s
// Round 17047 (w30): a device file the app can actually play, so a guard can measure what needs a real duration.
// Why this file exists: the box's Chrome decodes VP8+opus webm and not the h264/mp4 fixtures already in tests/fixtures -
// measured on 2026-12-31: tests/fixtures/w17-two-seconds.mp4 loads into #lpVideo but reports duration NaN with readyState 0,
// so every guard that needs a duration (marks, clips, the up-next timer) could only be measured as "not measurable". The
// fixture beside this guard, tests/fixtures/w30-two-seconds.webm (320x180, 20 s, VP8 + opus, 16 KB), decodes: duration
// 20.008, readyState 4, and a seek to 10 s lands. This guard pins that, so a box that stops decoding the file fails here
// rather than quietly turning every duration-based guard into a skip.
const { chromium } = require('playwright');
const fs = require('fs'), http = require('http'), assert = require('node:assert/strict'), path = require('path');
const root = path.resolve(__dirname, '..');
const CLIP = path.join(root, 'tests/fixtures/w30-two-seconds.webm');
const server = http.createServer((q, r) => {
  const file = path.join(root, new URL(q.url, 'http://local').pathname.replace(/^\//, '') || 'index.html');
  try {
    r.setHeader('Content-Type', file.endsWith('.html') ? 'text/html' : file.endsWith('.js') ? 'application/javascript' : file.endsWith('.webm') ? 'video/webm' : 'application/octet-stream');
    r.end(fs.readFileSync(file));
  } catch { r.statusCode = 404; r.end(); }
});
(async () => {
  assert.ok(fs.existsSync(CLIP), 'the fixture is committed beside this guard: ' + CLIP);
  await new Promise(r => server.listen(8507, r));
  const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required'] });
  try {
    const page = await browser.newPage(); const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.route('**/*', route => route.request().url().startsWith('http://localhost:8507') ? route.continue() : route.abort());
    await page.addInitScript(() => { if (location.hostname !== 'localhost') return; localStorage.setItem('vp-tour.v1', '1'); localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true })); });
    await page.goto('http://localhost:8507'); await page.waitForFunction(() => window.__vpMainOk325 === true);
    // The app's own picker, not a bare input: the button opens the file chooser and the app then plays the file itself.
    const [chooser] = await Promise.all([page.waitForEvent('filechooser', { timeout: 20000 }), page.locator('#lpPickBtn').click()]);
    await chooser.setFiles(CLIP);
    await page.waitForFunction(() => { const v = document.getElementById('lpVideo'); return !!v && isFinite(v.duration) && v.duration > 0; }, null, { timeout: 30000 });
    const loaded = await page.evaluate(() => { const v = document.getElementById('lpVideo'); return { duration: v.duration, readyState: v.readyState }; });
    assert.ok(loaded.duration > 19 && loaded.duration < 21, 'the file decodes with its real length: ' + loaded.duration);
    assert.ok(loaded.readyState >= 2, 'the browser has enough of the file to play it: readyState ' + loaded.readyState);
    await page.evaluate(() => { document.getElementById('lpVideo').currentTime = 10; });
    await page.waitForFunction(() => { const v = document.getElementById('lpVideo'); return v.currentTime >= 9.5 && v.readyState >= 2; }, null, { timeout: 15000 });
    const seeked = await page.evaluate(() => { const v = document.getElementById('lpVideo'); return { t: v.currentTime, readyState: v.readyState }; });
    assert.ok(seeked.t >= 9.5, 'a seek inside the file lands: ' + seeked.t);
    // The app's own line for the file it is playing, which is what a screen reader hears.
    assert.match(await page.locator('#lpNowName5512').textContent(), /w30-two-seconds\.webm/);
    assert.deepEqual(errors, []);
    console.log('Device file: the committed webm decodes (duration ' + Math.round(loaded.duration * 100) / 100 + ' s, readyState ' + loaded.readyState + '), a seek lands, and the app announces the file by name.');
  } finally { await browser.close(); server.close(); }
})().catch(e => { console.error(e); server.close(); process.exitCode = 1; });

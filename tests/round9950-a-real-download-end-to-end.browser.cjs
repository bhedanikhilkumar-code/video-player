// Run with: node tests/round9950-a-real-download-end-to-end.browser.cjs
//
// Round 9950 (worker 14): a real download, end to end, against a fake backend that speaks the contract the real
// one does - rather than seeding the queue, which is how round 9923 could only reach the finished state. Every
// request the card makes is answered from here, so the file that arrives really came through the card's own path:
//
//   POST /tasks {type:"info", url}            -> {id}, then GET /tasks/<id> -> {status:"done", result:{...}}
//   POST /tasks {type:"download", url, kind}  -> {id}, then GET /tasks/<id> -> {status:"working", progress} then
//                                                {status:"done", name, file}
//   GET  /files/<name>                        -> the bytes; the card addresses them as API + s.file
//
// Pinned from the source, not guessed: the helper is `api(path, opts)` -> fetch(API + path).then(r => r.json()) with
// a 90 s abort and its own cold-start retry; the info result is `s.result` (title, site, duration, thumbnail,
// formats[{id, height, ext, kind, size, tbr}], subtitles); the finished file is `s.file` appended to the API host
// and `s.name` is what the card names in "Done! Your download will start: <name>".
//
// What it reads, in English, Hindi and Gujarati: the ready line, the progress line and the finished line, plus the
// history row the finished download leaves behind. The translation table for all 55 T() sentences and all 15 ERR
// sentences in this bundle was checked separately (every one has Hindi and Gujarati); this test proves the three
// lines a person actually watches are reached and translated at runtime.
//
// Mutation: answer the download task with status "error" instead of "done" and the finished-line assertions fail
// naming the error sentence that replaced it.
const { chromium } = require('playwright');
const https = require('node:https');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const assert = require('node:assert/strict');

const root = path.resolve(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'application/javascript', '.webmanifest': 'application/manifest+json', '.svg': 'image/svg+xml', '.png': 'image/png', '.json': 'application/json' };
const FILE_BYTES = Buffer.concat([Buffer.from('RIFF0000WAVEfmt '), Buffer.alloc(4096, 7)]);
const FILE_NAME = 'probe-download.wav';

function serve(req, res) {
  const url = new URL(req.url, 'http://localhost');
  const file = path.join(root, url.pathname === '/' ? 'index.html' : decodeURIComponent(url.pathname));
  try {
    const body = fs.readFileSync(file);
    res.setHeader('content-type', TYPES[path.extname(file)] || 'application/octet-stream');
    res.setHeader('cache-control', 'no-cache');
    res.end(body);
  } catch (e) { res.statusCode = 404; res.end(); }
}

// The three lines under test, in the app's own words for each language.
// Read out of the app's own table rather than typed from memory: the progress line is T("Downloading... ") + p + "%",
// and the three translations are "डाउनलोड हो रहा... ", "ડાઉનલોડ થઈ રહ્યું... " and "Downloading... " - not the "…है…" and
// "…છે…" a person would guess. The done line is "हो गया! आपका डाउनलोड शुरू होगा: " / "થઈ ગયું! તમારું ડાઉનલોડ શરૂ થશે: ".
const EXPECT = {
  en: { ready: /^Ready\. Pick a format and download\.$/, progress: /^Downloading\.\.\. \d+%$/, done: /^Done! Your download will start: / },
  hi: { ready: /^तैयार\. फॉर्मेट चुनें और डाउनलोड करें\.$/, progress: /^डाउनलोड हो रहा\.\.\. \d+%$/, done: /^हो गया! आपका डाउनलोड शुरू होगा: / },
  gu: { ready: /^તૈયાર\. ફોર્મેટ પસંદ કરો અને ડાઉનલોડ કરો\.$/, progress: /^ડાઉનલોડ થઈ રહ્યું\.\.\. \d+%$/, done: /^થઈ ગયું! તમારું ડાઉનલોડ શરૂ થશે: / },
};

(async () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'vp9950-'));
  const key = path.join(tmp, 'key.pem'), cert = path.join(tmp, 'cert.pem');
  try {
    execFileSync('openssl', ['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-keyout', key, '-out', cert, '-days', '2',
      '-subj', '/CN=localhost', '-addext', 'subjectAltName=DNS:localhost'], { stdio: 'ignore' });
  } catch (e) {
    throw new Error('this test needs openssl to make a throwaway localhost certificate: ' + String(e.message).split('\n')[0]);
  }
  const server = https.createServer({ key: fs.readFileSync(key), cert: fs.readFileSync(cert) }, serve);
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const origin = 'https://localhost:' + server.address().port;
  const browser = await chromium.launch({
    executablePath: '/usr/bin/google-chrome',
    headless: true,
    args: ['--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage', '--ignore-certificate-errors', '--allow-insecure-localhost'],
  });
  const results = {};
  try {
    for (const lang of ['en', 'hi', 'gu']) {
      const context = await browser.newContext({ ignoreHTTPSErrors: true, acceptDownloads: true });
      const page = await context.newPage();
      const errors = [];
      page.on('pageerror', e => errors.push(e.message));
      let downloadPolls = 0;
      const calls = [];
      await context.route('**/*', async (route) => {
        const url = route.request().url();
        if (url.startsWith(origin)) return route.continue();
        if (url.startsWith('https://vp-downloader.onrender.com')) {
          const method = route.request().method();
          const p = new URL(url).pathname;
          calls.push(method + ' ' + p);
          if (method === 'POST' && p === '/tasks') {
            const body = JSON.parse(route.request().postData() || '{}');
            return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ id: body.type === 'info' ? 'i1' : 'd1' }) });
          }
          if (p === '/tasks/i1') return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ status: 'done', result: { title: 'Real download probe', site: 'localhost', duration: 2, formats: [{ id: 'f1', height: 360, ext: 'wav', kind: 'video+audio', size: FILE_BYTES.length, tbr: 500 }], subtitles: {} } }) });
          if (p === '/tasks/d1') {
            downloadPolls++;
            return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(downloadPolls === 1 ? { status: 'working', progress: 40 } : { status: 'done', name: FILE_NAME, file: '/files/' + FILE_NAME }) });
          }
          // Served the way a file endpoint serves a file: as an attachment. The card starts the save with
          // <a download>, and a browser ignores that attribute on a cross-origin address (the card is on the app's
          // origin, the file on the API's), so without this header Chrome renders the audio and navigates the tab
          // away mid-flight - which is how the first run of this test lost the finished line it was watching for.
          if (p === '/files/' + FILE_NAME) return route.fulfill({ status: 200, contentType: 'application/octet-stream', headers: { 'content-disposition': 'attachment; filename="' + FILE_NAME + '"' }, body: FILE_BYTES });
          return route.fulfill({ status: 404, body: '' });
        }
        return route.abort();
      });
      await context.addInitScript((l) => {
        try {
          localStorage.setItem('vp-tour.v1', '1');
          localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: l, langPick360: true, lowFxHinted: true }));
        } catch (e) {}
      }, lang);
      await page.goto(origin + '/', { waitUntil: 'domcontentloaded', timeout: 60000 });
      await page.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 120000 });
      await page.evaluate(() => {
        const sec = document.getElementById('dl');
        if (sec && sec.classList.contains('sec-collapsed')) window.vpExpandSection('dl');
      });
      await page.waitForTimeout(300);

      // Look the link up, exactly as a person does.
      await page.locator('#dlUrl').fill('https://example.test/watch?v=abc12345678');
      await page.evaluate(() => document.getElementById('dlInfoBtn').click());
      // Wait for the card to settle, not for "a sentence that ends in a full stop": the in-flight line
      // ("Looking up formats...") also ends in one, and waiting on that read the wrong line and reported it as the
      // app's ready sentence. The card has settled when the format list is drawn and the line stops changing.
      let ready = null, last = null;
      for (let i = 0; i < 250 && !ready; i++) {
        const st = await page.evaluate(() => {
          const el = document.getElementById('dlStatus');
          const fmt = document.getElementById('dlFmt');
          return { text: (el && el.textContent || '').trim(), opts: fmt ? fmt.options.length : 0 };
        });
        if (st.opts > 0 && st.text && st.text === last) ready = st.text;
        last = st.text;
        if (!ready) await page.waitForTimeout(120);
      }
      assert.ok(ready, lang + ': the card never settled on a ready line after the format lookup (last line it showed: ' + JSON.stringify(last) + ')');
      assert.match(ready, EXPECT[lang].ready, lang + ': the ready line must be this language\'s sentence: ' + ready);

      // Then download it, watching the line as it changes and catching the file the browser is handed.
      const saved = page.waitForEvent('download', { timeout: 45000 }).catch(() => null);
      await page.evaluate(() => document.getElementById('dlVideoBtn').click());
      const seen = [];
      for (let i = 0; i < 90; i++) {
        await page.waitForTimeout(200);
        let t = '';
        try { t = (await page.evaluate(() => (document.getElementById('dlStatus') || {}).textContent || '')).trim(); } catch (e) { break; }
        if (t && seen.indexOf(t) < 0) seen.push(t);
        if (EXPECT[lang].done.test(t)) break;
      }
      const dl = await saved;
      const progress = seen.filter(t => EXPECT[lang].progress.test(t));
      assert.ok(progress.length > 0, lang + ': the card must show its own progress line while the task runs (saw: ' + JSON.stringify(seen) + ')');
      const done = seen[seen.length - 1];
      assert.match(done, EXPECT[lang].done, lang + ': the finished line must be this language\'s sentence: ' + done);
      assert.ok(done.indexOf(FILE_NAME) >= 0, lang + ': the finished line must name the file the server sent: ' + done);

      // And the file the server sent really arrived, byte for byte.
      assert.ok(dl, lang + ': clicking download must hand the browser a file to save');
      assert.equal(dl.suggestedFilename(), FILE_NAME, lang + ': the saved file must carry the name the task gave it');
      const savedBytes = fs.readFileSync(await dl.path());
      assert.equal(savedBytes.length, FILE_BYTES.length, lang + ': the saved file must be the length the server sent');
      assert.ok(savedBytes.equals(FILE_BYTES), lang + ': the saved file must be the bytes the server sent, not a placeholder');

      // And the download left a row in the app's own history.
      const hist = await page.evaluate(() => { try { return JSON.parse(localStorage.getItem('vp-dl-hist') || '[]'); } catch (e) { return []; } });
      assert.ok(Array.isArray(hist) && hist.length > 0, lang + ': a finished download must leave a row in the download history');
      assert.ok(calls.indexOf('GET /files/' + FILE_NAME) >= 0, lang + ': the file must have been fetched from the address the task named');
      assert.deepEqual(errors, []);
      results[lang] = { ready, progress: progress[0], done, saved: savedBytes.length, rows: hist.length, calls: [...new Set(calls)] };
      await context.close();
    }
    console.log('PASS a real download end to end, in three languages: ' + JSON.stringify(results));
  } finally {
    await browser.close();
    await new Promise(r => server.close(r));
    fs.rmSync(tmp, { recursive: true, force: true });
  }
})().catch(e => { console.error(e); process.exitCode = 1; });

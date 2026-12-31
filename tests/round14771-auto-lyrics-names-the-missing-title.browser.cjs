// Round 14771 (w9-notes): Auto lyrics tells the truth about a video whose name it does not know.
//
// Measured on the base: a video loaded from a link whose title never arrives (the oEmbed call fails or is blocked) leaves
// curId set and titleFor(id) empty, so lyrAutoFetch's own !g.track guard said "Load a video first, then tap Auto lyrics."
// - a sentence about a state the user is not in. The search really cannot run, but not because no video is loaded.
//
// The fix names the real reason and keeps the retry: the oEmbed answer that brings the name runs the search again, and
// tapping the same chip works once the name is known. Three checks:
//   B  video, name unknown  -> the line is not "Load a video first" and names the name as the reason   (the base fails here)
//   C  video, name known    -> the same chip still searches and lands the lines with their times
//   A  no video at all      -> PIN, NOT A USER PATH: the chip is disabled in that state, so no tap reaches the handler;
//                              the guard lifts the disabled gate and calls the app's own function directly, only to pin the
//                              sentence that state answers with. It must never be read as "a user sees this".
const assert = require('node:assert/strict');
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
// A rebuilt box carries no /tmp/vbr-fast and no VP_PLAYWRIGHT, and a guard that hardcodes another lane's path dies on
// require there - the landing then stops on "guard could not run", which is not a red about the app at all. So the guard
// asks for its own playwright by name first, then the one this lane points at, and a box that has neither is a SKIP
// (exit 2), not a failure.
const playwright = (() => {
  for (const t of ['playwright', process.env.VP_PLAYWRIGHT].filter(Boolean)) {
    try { return require(t); } catch (e) {}
  }
  console.error('SKIP: playwright is not resolvable here - require("playwright") failed and VP_PLAYWRIGHT is unset or broken. Not a red.');
  process.exit(2);
})();
const { chromium } = playwright;
const root = process.env.VP_ROOT || (fs.existsSync(path.resolve(process.cwd(), 'index.html')) ? process.cwd() : path.resolve(__dirname, '..'));
const ID = 'dQw4w9WgXcQ';
const SYNCED = '[00:00.00]LINE ONE\n[00:03.00]LINE TWO\n[00:09.00]LINE THREE';
const OLD = 'Load a video first, then tap Auto lyrics.';

(async () => {
  const srv = http.createServer((q, r) => {
    try {
      const f = path.join(root, new URL(q.url, 'http://local').pathname.replace(/^\//, '') || 'index.html');
      r.setHeader('Content-Type', f.endsWith('.html') ? 'text/html' : f.endsWith('.js') ? 'application/javascript' : 'application/octet-stream');
      r.end(fs.readFileSync(f));
    } catch (e) { r.writeHead(404); r.end(); }
  });
  const origin = await new Promise((res, rej) => { srv.once('error', rej); srv.listen(0, '127.0.0.1', () => res('http://127.0.0.1:' + srv.address().port)); });
  const br = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage'] });
  const ctx = await br.newContext({ viewport: { width: 1280, height: 1000 }, serviceWorkers: 'block' });
  await ctx.route('**/*', (r) => {
    const u = r.request().url();
    if (u.startsWith(origin)) return r.continue();
    if (u.indexOf('lrclib.net') >= 0) return r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify([{ trackName: 'Never Gonna Give You Up', artistName: 'Rick Astley', syncedLyrics: SYNCED, plainLyrics: SYNCED }]) });
    return r.abort();
  });
  const p = await ctx.newPage(); p.setDefaultTimeout(30000);
  const errors = []; p.on('pageerror', (e) => errors.push(String(e)));
  const status = () => p.evaluate(() => (document.getElementById('lyricsStatus') || {}).textContent || '');
  const box = () => p.evaluate(() => (document.getElementById('lyricsBox') || {}).value || '');
  const seed = (titled) => p.evaluate((t) => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: t ? [{ id: 'dQw4w9WgXcQ', title: 'Never Gonna Give You Up' }] : [], favs: [], later: [], hist: [] }));
  }, titled);
  const boot = async (tag) => {
    await p.goto(origin + '/?cb=w9alw14771' + tag + Date.now(), { waitUntil: 'domcontentloaded', timeout: 60000 });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
    await p.waitForTimeout(1200);
  };
  const loadVideo = async () => {
    await p.fill('#linkInput', 'https://www.youtube.com/watch?v=' + ID);
    await p.click('#loadBtn');
    await p.waitForFunction(() => { const l = document.getElementById('lyricsBox'); return l && !l.disabled; }, null, { timeout: 20000 });
    await p.waitForTimeout(1200);
  };

  // B: video open, its name never arrives - the line must name that, not "Load a video first".
  await p.goto(origin + '/', { waitUntil: 'domcontentloaded' });
  await seed(false);
  await boot('b');
  await loadVideo();
  const bDisabled = await p.evaluate(() => document.getElementById('lyricsAutoBtn').disabled);
  assert.equal(bDisabled, false, 'B: with a video open the Auto chip is usable');
  await p.click('#lyricsAutoBtn');
  await p.waitForTimeout(1500);
  const bStatus = await status();
  assert.ok(bStatus.indexOf(OLD) < 0, 'B: a video IS open, so the line must not tell the user to load one, got: ' + bStatus);
  assert.ok(/name/i.test(bStatus), 'B: the line names the video name as the reason, got: ' + bStatus);
  assert.equal(await box(), '', 'B: nothing is written when the search cannot run');

  // C: the name is known - the same chip still searches, and the times are kept.
  await seed(true);
  await boot('c');
  await loadVideo();
  await p.click('#lyricsAutoBtn');
  await p.waitForTimeout(2500);
  const cStatus = await status();
  assert.ok(cStatus.indexOf('Lyrics found') >= 0, 'C: with a name the search runs, got: ' + cStatus);
  assert.equal(await box(), 'LINE ONE\nLINE TWO\nLINE THREE', 'C: the lines land in the box');
  const sync = await p.evaluate(() => { try { return localStorage.getItem('vp-lyr-sync.v1') || ''; } catch (e) { return ''; } });
  assert.deepEqual(JSON.parse(sync || '{}')[ID], [0, 3, 9], 'C: the times the file gave are kept, got: ' + sync);

  // A: PIN, NOT A USER PATH - the chip is disabled with no video, so this lifts the gate and calls the handler to pin its sentence.
  await seed(false);
  await boot('a');
  const aDisabled = await p.evaluate(() => document.getElementById('lyricsAutoBtn').disabled);
  assert.equal(aDisabled, true, 'A: with no video the Auto chip is disabled, so no tap can say the wrong thing');
  await p.evaluate(() => { const b = document.getElementById('lyricsAutoBtn'); b.disabled = false; b.click(); });
  await p.waitForTimeout(600);
  const aStatus = await status();
  assert.equal(aStatus, OLD, 'A: with no video loaded the old sentence is the one said, got: ' + aStatus);

  assert.deepEqual(errors, [], 'no page errors');
  console.log('round 14771 ok: B names the missing name, C still searches, A keeps the old sentence');
  await br.close(); srv.close();
})().catch((e) => { console.error(String(e && e.message || e)); process.exit(1); });

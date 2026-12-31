// Round 8761 (w6): "Split into parts" answered with the wrong sentence.
//
// The split chips live in the Saved moments card and cut the playing video into 2, 3 or 4 even parts. With no YouTube
// video loaded - which includes the case of a device file playing, a video the person can see on screen - the guard
// answered "Load a video first, then save a moment." That sentence belongs to a different feature, and it tells a person
// holding a playing file that no video is loaded. The row's own words are right ("Split into even parts"); the sentence
// the guard says is what has to change, and it has to name splitting.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const { chromium } = require('playwright');
const fake = require('./fake-player-iframe.cjs');

const ROOT = process.env.VP_ROOT || path.resolve(__dirname, '..');
const FILE = process.env.VP_VIDEO || path.join(ROOT, 'tests', 'round9377-three-second-silence.mp4');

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
  const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required'] });
  const ctx = await browser.newContext({ serviceWorkers: 'block', viewport: { width: 1280, height: 900 } });
  await ctx.addInitScript(() => { try { localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en' })); localStorage.setItem('vp-tour.v1', '1'); } catch (e) {} });
  const p = await ctx.newPage();
  await fake.install(p);
  await p.goto(origin + '/', { waitUntil: 'commit' });
  await p.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 60000 });
  await p.waitForTimeout(900);

  // A device file is playing - the state where the wrong sentence was said.
  await p.setInputFiles('#lpFile', [FILE]);
  /* Round 16082 (w2): the load was waited out with a fixed 1600 ms, so on a busy box the file was still decoding and the
     guard failed on its own setup - measured on the base: "the device file must load before the split chips are read".
     The wait is on the player now (up to 10 s for a real duration), and the chips are read only after it. */
  let dur = 0;
  for (let i = 0; i < 40 && !(dur > 0); i++) {
    dur = await p.evaluate(() => { const v = document.getElementById('lpVideo'); return v ? (v.duration || 0) : 0; });
    if (!(dur > 0)) await p.waitForTimeout(250);
  }
  assert.ok(dur > 0, 'the device file must load before the split chips are read');

  await p.evaluate(() => { document.querySelectorAll('details').forEach((d) => { d.open = true; }); });
  await p.waitForTimeout(400);
  const chips = await p.evaluate(() => {
    const row = document.getElementById('splitRow281');
    return row ? Array.from(row.querySelectorAll('button')).map((b) => (b.textContent || '').trim()) : null;
  });
  assert.ok(chips && chips.includes('4'), 'the split row offers 2, 3 and 4');

  // Click through the page, the way a person would - not a synthetic dispatch.
  await p.evaluate(() => {
    const row = document.getElementById('splitRow281');
    const b = Array.from(row.querySelectorAll('button')).find((x) => (x.textContent || '').trim() === '4');
    b.scrollIntoView({ block: 'center' });
    b.click();
  });

  // Read the toast the click produced. A fixed wait, then the text, so a wrong sentence fails the assertion below
  // with the sentence in the message instead of failing as a timeout that says nothing.
  await p.waitForTimeout(1400);
  const said = await p.evaluate(() => {
    const t = document.getElementById('vpToast');
    return t ? (t.textContent || '').replace(/\s+/g, ' ').trim() : '';
  });

  assert.doesNotMatch(said, /save a moment/i, 'the split chips must not answer with the moments sentence: ' + said);
  assert.match(said, /split/i, 'the answer names splitting: ' + said);

  // The refusal above is one half of the chip's answer. This half is the split itself: with a video open and a length
  // from the player, the chip must add the markers and say so by its own words. A guard that only reads the refusal
  // would pass on any sentence containing the word "split", including one that says the split never happened.
  await p.evaluate(() => {
    const i = document.getElementById('linkInput');
    i.value = 'https://www.youtube.com/watch?v=M7lc1UVf-VE';
    i.dispatchEvent(new Event('input', { bubbles: true }));
    const b = Array.from(document.querySelectorAll('button')).find((x) => /Add to queue/i.test(x.textContent || ''));
    if (b) b.click();
  });
  await p.waitForTimeout(900);
  await p.evaluate(() => { const r = document.querySelector('#queueList li .lib-open'); if (r) r.click(); });
  await p.waitForTimeout(2500);
  const playerFrame = p.frames().find((f) => f !== p.mainFrame() && /youtube|fake/i.test(f.url()));
  assert.ok(playerFrame, 'the fake player frame is up, so the app has a video open');
  await playerFrame.evaluate(() => { try { window.parent.postMessage(JSON.stringify({ event: 'infoDelivery', info: { duration: 300, currentTime: 0 } }), '*'); } catch (e) {} });
  /* Round 16082 (w2): the length the player reported was waited out with a fixed 700 ms, so on a busy box the app had not
     taken it yet and the guard read the device file's 60 - measured on the base: "the app took the length the player
     reported: 60", and with a wait on the control itself the same run read 300 at once. The wait is on the seek control
     now; the claim is unchanged. */
  let seekMax = null;
  for (let i = 0; i < 40 && seekMax !== 300; i++) {
    seekMax = await p.evaluate(() => { const s = document.getElementById('seek'); return s ? Number(s.max) : null; });
    if (seekMax !== 300) await p.waitForTimeout(250);
  }
  assert.equal(seekMax, 300, 'the app took the length the player reported: ' + seekMax);

  await p.evaluate(() => {
    const row = document.getElementById('splitRow281');
    const b = row ? Array.from(row.querySelectorAll('button')).find((x) => (x.textContent || '').trim() === '4') : null;
    if (b) b.click();
  });
  const splitSaid = await p.evaluate(() => new Promise((res) => setTimeout(() => {
    const t = document.getElementById('vpToast');
    res(t ? (t.textContent || '').replace(/\s+/g, ' ').trim() : '');
  }, 150)));
  assert.match(splitSaid, /added 3 part markers/i, 'the split says what it did, in its own words: ' + splitSaid);
  const marked = await p.evaluate(() => {
    let m = null; try { m = JSON.parse(localStorage.getItem('vp-marks.v1') || 'null'); } catch (e) {}
    const list = m && m["M7lc1UVf-VE"];
    return Array.isArray(list) ? list.length : 0;
  });
  assert.equal(marked, 3, 'and the moment list really grew by three, rather than the sentence alone saying so: ' + marked);

  await browser.close(); srv.close();
  console.log('round8761: "Split into parts" answers about splitting, with a device file playing -', JSON.stringify(said));
})().catch((e) => { console.error(e && e.stack || e); process.exit(1); });

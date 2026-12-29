// Run with: node tests/round9226-six-capabilities-the-app-must-do-without.browser.cjs
//
// The boot sweep (30 capabilities deleted before the page ran) found one boot-blocker: the MediaRecorder line fixed in
// 9219. This is the other class - a capability the page survives without, but whose FEATURE must not throw in front of
// the person. Six features a phone actually uses: share, copy, keep screen awake, picture-in-picture, recording and full
// screen. Each one is driven with its capability deleted and must either say a sentence or not be there at all.
//
// Measured today, all six pass:
//   - picture-in-picture: #lpPip stays hidden when the video has no requestPictureInPicture (the source hides it and
//     only calls the API behind a readyState check);
//   - full screen: #lpFullBtn stays hidden when the video has none of requestFullscreen / webkitRequestFullscreen /
//     webkitEnterFullscreen - the button is created hidden and only revealed after that check;
//   - share, copy, keep-awake and recording: their handlers test the API before using it (navigator.share,
//     navigator.clipboard && ClipboardItem, "wakeLock" in navigator, typeof MediaRecorder).
//
// So this is a guard, not a fix: it records that the six degrade and fails if one of them starts throwing.
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path'), assert = require('node:assert/strict');
const root = path.resolve(__dirname, '..');
const PORT = 8637;
// A one-second 320x240 webm, carried in the file so this test does not depend on anything on the machine: the local
// player needs real media before the full-screen, PiP, wake-lock and recording paths will do anything.
const WEBM_B64 =
  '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' +
  'gQC3iveBAfGCAafwgQM=';
const VIDEO = require('node:os').tmpdir() + '/round9226-probe.webm';
if (!fs.existsSync(VIDEO)) fs.writeFileSync(VIDEO, Buffer.from(WEBM_B64, 'base64'));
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
const CASES = [
  { name: 'full screen', video: true,
    kill: 'try{delete Element.prototype.requestFullscreen;}catch(e){} try{delete Element.prototype.webkitRequestFullscreen;}catch(e){} try{delete HTMLVideoElement.prototype.webkitEnterFullscreen;}catch(e){}',
    drive: "0",   // the chip is hidden in this state, so there is nothing a person could press: assert the hiding
    check: "(()=>{const b=document.getElementById('lpFullBtn'); return b.hidden===true;})()",
    why: 'the Full screen chip is hidden when the video has no fullscreen entry point' },
  { name: 'picture-in-picture', video: true,
    // A browser without picture-in-picture presents both facts together: the flag the app checks for visibility and
    // the method the handler calls. Deleting only the method is a state no browser ships, and it made this case look
    // like a visible chip that throws.
    kill: 'try{delete HTMLVideoElement.prototype.requestPictureInPicture;}catch(e){} try{Object.defineProperty(document,"pictureInPictureEnabled",{get:()=>false,configurable:true});}catch(e){}',
    drive: "0",   // same: hidden is the answer, and forcing a click on a hidden chip tests a state nobody is in
    check: "(()=>{const b=document.getElementById('lpPip'); return b.hidden===true;})()",
    why: 'the PiP chip is hidden when the video has no requestPictureInPicture' },
  { name: 'share', video: false,
    kill: "try{Object.defineProperty(navigator,'share',{value:undefined,configurable:true});}catch(e){} try{Object.defineProperty(navigator,'canShare',{value:undefined,configurable:true});}catch(e){}",
    drive: "(()=>{const b=document.getElementById('shareBtn'); if(b) b.click();})()",
    check: "true", why: 'the share chip does not throw without navigator.share' },
  { name: 'copy', video: false,
    kill: "try{Object.defineProperty(navigator,'clipboard',{value:undefined,configurable:true});}catch(e){}",
    drive: "(()=>{const b=document.getElementById('cleanLinkBtn')||document.getElementById('libCopyBackup')||document.getElementById('infoCopyBtn'); if(b){b.hidden=false;b.click();}})()",
    check: "true", why: 'the copy path does not throw without navigator.clipboard' },
  { name: 'keep screen awake', video: true,
    kill: "try{Object.defineProperty(navigator,'wakeLock',{value:undefined,configurable:true});}catch(e){}",
    drive: "(()=>{const v=document.getElementById('lpVideo'); if(v){ v.muted=true; v.play().catch(()=>{}); }})()",
    check: "true", why: 'playing does not throw without the Screen Wake Lock API' },
  { name: 'recording', video: true,
    kill: 'try{delete window.MediaRecorder;}catch(e){} try{delete HTMLMediaElement.prototype.captureStream;}catch(e){} try{delete HTMLMediaElement.prototype.mozCaptureStream;}catch(e){}',
    drive: "(()=>{const b=[...document.querySelectorAll('button')].find(x=>x.getClientRects().length&&/record/i.test(x.getAttribute('data-i')||x.textContent)); if(b){b.click();}})()",
    check: "true", why: 'the record control does not throw without MediaRecorder or captureStream' }
];
(async () => {
  await new Promise((r) => server.listen(PORT, '127.0.0.1', r));
  const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox', '--disable-gpu'] });
  const results = [];
  try {
    for (const c of CASES) {
      const context = await browser.newContext({ viewport: { width: 1200, height: 900 } });
      await context.route('**/*', (r) => r.request().url().startsWith('http://localhost:' + PORT) ? r.continue() : r.abort());
      await context.addInitScript(({ kill }) => {
        if (location.hostname !== 'localhost') return;
        localStorage.setItem('vp-tour.v1', '1');
        localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', lowFxHinted: true }));
        eval(kill);
      }, { kill: c.kill });
      const p = await context.newPage();
      const errors = [];
      p.on('pageerror', (e) => errors.push(String(e).split('\n')[0].slice(0, 140)));
      await p.goto('http://localhost:' + PORT + '/', { waitUntil: 'load' });
      await p.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 60000 });
      if (c.video) { await p.setInputFiles('#lpFile', VIDEO); await p.waitForTimeout(2500); }
      await p.evaluate(c.drive);
      await p.waitForTimeout(1200);
      const ok = await p.evaluate(c.check);
      assert.deepEqual(errors, [], c.name + ': no page error with the capability gone (' + JSON.stringify(errors) + ')');
      assert.equal(ok, true, c.name + ': ' + c.why);
      results.push(c.name);
      await context.close();
    }
    console.log('ok: ' + results.join(', ') + ' - each one either hides its control or answers without throwing');
  } finally { await browser.close(); server.close(); }
})().catch((e) => { console.error('FAIL: ' + (e && e.message || e)); process.exitCode = 1; });

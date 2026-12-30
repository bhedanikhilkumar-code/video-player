/* Lane w27: a share link with an A-B loop on it opens with the loop armed.
 *
 * Measured on the tip: with 0:03-0:07 repeating, the share chip said
 * "Copied. The link opens this video at 0:03. It loops 0:03 to 0:07." and handed out
 * .../?v=ID&from=3&to=7 - the QR code carries the same link. Opening that link put the
 * A-B row at "Off", read to= as a clip end and stopped the video at 0:07 with nothing on
 * screen saying why. The friend got a video that quits early and a promise it never kept.
 *
 * This guard is the person's own route: arm a loop, press share, open exactly the link the
 * chip copied, and read the two sentences and the A-B row on that second screen.
 */
const http = require('node:http'), fs = require('node:fs'), path = require('node:path');
const { chromium } = require(process.env.VP_PLAYWRIGHT || 'playwright');
const ROOT = process.env.VP_ROOT || process.cwd();
const SHOT = process.env.VP_SHOT || '';
const ID = 'dQw4w9WgXcQ';

function serve(root) {
  return http.createServer((q, r) => {
    try {
      const rel = new URL(q.url, 'http://local').pathname.replace(/^\//, '') || 'index.html';
      const f = path.join(root, rel);
      r.setHeader('Content-Type', f.endsWith('.html') ? 'text/html' : f.endsWith('.js') ? 'application/javascript' : 'application/octet-stream');
      r.end(fs.readFileSync(f));
    } catch (e) { r.writeHead(404); r.end(); }
  });
}

(async () => {
  const srv = serve(ROOT);
  const origin = await new Promise((res, rej) => { srv.once('error', rej); srv.listen(0, '127.0.0.1', () => res('http://127.0.0.1:' + srv.address().port)); });
  const br = await chromium.launch({ executablePath: process.env.VP_CHROME || '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage'] });
  const ctx = await br.newContext({ viewport: { width: 1280, height: 1400 }, serviceWorkers: 'block', permissions: ['clipboard-read', 'clipboard-write'] });
  await ctx.route('**/*', (r) => (r.request().url().startsWith(origin) ? r.continue() : r.abort()));

  const pass = [], fail = [];
  const check = (name, ok, detail) => { (ok ? pass : fail).push(name + (ok ? '' : ' :: ' + String(detail).slice(0, 300))); };
  const quiet = async (p) => {
    await p.waitForTimeout(1300);
    const pick = await p.$('#lp360 .lp360-pick, #lp360 button');
    if (pick) { await pick.click(); await p.waitForTimeout(250); }
  };
  const openPage = async (url) => { const p = await ctx.newPage(); await p.goto(url, { waitUntil: 'load' }); await quiet(p); return p; };
  const shareNow = async (p) => p.evaluate(async () => {
    try { await navigator.clipboard.writeText(''); } catch (e) {}
    const b = document.getElementById('shareBtn');
    if (!b) return 'ERR no share button';
    b.click();
    await new Promise((r) => setTimeout(r, 700));
    try { return await navigator.clipboard.readText(); } catch (e) { return 'ERR ' + e.message; }
  });
  const abRow = async (p) => (await p.evaluate(() => (document.getElementById('abLabel') || {}).textContent || '')).replace(/\s+/g, ' ').trim();
  const caption = async (p) => p.evaluate(() => {
    const b = document.getElementById('qrBtn');
    if (b) b.click();
    return ((document.getElementById('shareMsg') || {}).textContent || '').replace(/\s+/g, ' ').trim();
  });

  const seed = await ctx.newPage();
  await seed.goto(origin, { waitUntil: 'load' });
  await seed.evaluate(() => { localStorage.setItem('vp-tour.v1', '1'); localStorage.setItem('vp-lang-offer.v1', '1'); });
  await seed.close();

  // 1. Sender: a loop is repeating 0:03-0:07, then share is pressed.
  const sender = await openPage(origin + '/?v=' + ID + '&loop=3-7');
  const senderRow = await abRow(sender);
  check('the sender screen really has a loop repeating 0:03 to 0:07', senderRow === 'Repeating 0:03 to 0:07', senderRow);
  const loopLink = await shareNow(sender);
  check('a loop share carries the loop in the link', /[?&]loop=3-7(&|$)/.test(loopLink), loopLink);
  check('a loop share does not carry a clip end that stops the video', !/[?&]to=/.test(loopLink), loopLink);

  // 2. The friend opens exactly the link the chip copied.
  const friend = await openPage(loopLink);
  const friendRow = await abRow(friend);
  check('the page the loop link opens has the loop armed', friendRow === 'Repeating 0:03 to 0:07', friendRow);
  const clipEnd = await friend.evaluate(() => (window.__vpClipEnd14655 === undefined ? null : window.__vpClipEnd14655));
  check('the page the loop link opens does not stop at the loop end', clipEnd === null, 'clip end ' + String(clipEnd));
  const friendCap = await caption(friend);
  check('the page the loop link opens says it loops 0:03 to 0:07', friendCap === 'QR code for this video at 0:03. It loops 0:03 to 0:07.', friendCap);
  if (SHOT) {
    // Two shots, both on the friend's screen: the A-B row that now repeats the range, and the
    // share card whose caption repeats the same sentence. Sections start collapsed, so each is
    // opened the way a person opens it - by its own chip in the top bar.
    const openSection = async (label) => {
      await friend.evaluate((want) => {
        const b = Array.from(document.querySelectorAll('button, a')).find((x) => (x.textContent || '').trim().toLowerCase().startsWith(want.toLowerCase()));
        if (b) b.click();
      }, label);
      await friend.waitForTimeout(500);
    };
    try {
      await openSection('Loop A-B');
      const abEl = await friend.$('#abLabel');
      if (abEl) { await abEl.evaluate((e) => e.scrollIntoView({ block: 'center' })); await friend.waitForTimeout(350); }
      await friend.screenshot({ path: SHOT.replace(/\.png$/, '-loop.png') });
      await openSection('Share');
      const qrEl = await friend.$('#qrBox');
      if (qrEl) { await qrEl.evaluate((e) => e.scrollIntoView({ block: 'center' })); await friend.waitForTimeout(350); }
      await friend.screenshot({ path: SHOT });
    } catch (e) { console.log('  shot skipped: ' + (e && e.message)); }
  }

  // 3. Control: a share with no loop stays a plain start-at-this-time link.
  const plain = await openPage(origin + '/?v=' + ID + '&from=3');
  const plainRow = await abRow(plain);
  check('the plain screen has no loop', plainRow === 'Off', plainRow);
  const plainLink = await shareNow(plain);
  check('a plain share has no loop in the link', !/[?&]loop=/.test(plainLink), plainLink);
  check('a plain share has no clip end in the link', !/[?&]to=/.test(plainLink), plainLink);
  const plainFriend = await openPage(plainLink);
  const plainFriendRow = await abRow(plainFriend);
  check('a plain link opens with no loop', plainFriendRow === 'Off', plainFriendRow);
  const plainCap = await caption(plainFriend);
  check('a plain link says only the start time', plainCap === 'QR code for this video at 0:03.', plainCap);

  console.log('PASS ' + pass.length);
  pass.forEach((p) => console.log('  ok   ' + p));
  console.log('FAIL ' + fail.length);
  fail.forEach((f) => console.log('  BAD  ' + f));
  await br.close(); srv.close();
  process.exit(fail.length ? 1 : 0);
})().catch((e) => { console.error('GUARD ERROR ' + (e && e.message)); process.exit(2); });

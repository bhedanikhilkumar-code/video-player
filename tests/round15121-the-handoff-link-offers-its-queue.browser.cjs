/* Lane w27: a handoff link that carries a queue offers it, and adds only when the person presses.
 *
 * Measured on the tip: the "Continue on another device" chip said "The link opens this video at this
 * second and offers your upcoming queue on the other device." and copied ?v=ID&from=5&q=<block> with
 * three videos inside. The other device opened the video with the queue card still reading "Queue is
 * empty. Add links with Add to queue." - the block was never read, so the promise went nowhere.
 *
 * The guard is that trip: copy on one device, open on a device with nothing saved, and read the queue
 * card. Nothing may join the queue on its own; one chip adds what the link carries.
 */
const http = require('node:http'), fs = require('node:fs'), path = require('node:path');
const { chromium } = require(process.env.VP_PLAYWRIGHT || 'playwright');
const ROOT = process.env.VP_ROOT || process.cwd();
const SHOT = process.env.VP_SHOT || '';
const ID = 'dQw4w9WgXcQ';
const QUEUE = [['qqqqqqqqq01', 'Queue one'], ['qqqqqqqqq02', 'Queue two'], ['qqqqqqqqq03', 'Queue three']];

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
  const device = async () => {
    const c = await br.newContext({ viewport: { width: 1280, height: 1500 }, serviceWorkers: 'block', permissions: ['clipboard-read', 'clipboard-write'] });
    await c.route('**/*', (r) => (r.request().url().startsWith(origin) ? r.continue() : r.abort()));
    return c;
  };
  const pass = [], fail = [];
  const check = (name, ok, detail) => { (ok ? pass : fail).push(name + (ok ? '' : ' :: ' + String(detail).slice(0, 300))); };
  const quiet = async (p) => {
    await p.waitForTimeout(1400);
    const pick = await p.$('#lp360 .lp360-pick, #lp360 button');
    if (pick) { await pick.click(); await p.waitForTimeout(250); }
  };
  const txt = (p, sel) => p.evaluate((s) => { const e = document.querySelector(s); return e ? e.textContent.replace(/\s+/g, ' ').trim() : null; }, sel);
  const queueText = (p) => p.evaluate(() => { const q = document.getElementById('queueList'); return q ? (q.textContent || '').replace(/\s+/g, ' ') : ''; });
  const TITLES = ['Queue one', 'Queue two', 'Queue three'];

  // Sender device: three videos queued, a video open, the handoff chip pressed.
  const A = await device();
  const p = await A.newPage();
  await p.goto(origin, { waitUntil: 'load' });
  await p.evaluate((queue) => {
    localStorage.setItem('vp-tour.v1', '1'); localStorage.setItem('vp-lang-offer.v1', '1');
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: queue.map((r) => ({ id: r[0], title: r[1] })), favs: [], later: [], hist: [], pls: [] }));
  }, QUEUE);
  await p.goto(origin + '/?v=' + ID + '&from=5', { waitUntil: 'load' });
  await quiet(p);
  const sent = await p.evaluate(async () => {
    const b = document.getElementById('handoffBtn');
    if (!b) return { err: 'no handoff chip' };
    try { await navigator.clipboard.writeText(''); } catch (e) {}
    b.click();
    await new Promise((r) => setTimeout(r, 900));
    let clip = null; try { clip = await navigator.clipboard.readText(); } catch (e) { clip = 'ERR ' + e.message; }
    return { clip, msg: (document.getElementById('shareMsg') || {}).textContent };
  });
  check('the sender chip says the link offers the queue', /offers your upcoming queue/i.test(String(sent.msg)), sent.msg);
  check('the copied link carries the queue block', /[?&]q=[A-Za-z0-9_-]{10,}/.test(String(sent.clip)), sent.clip);

  // Another device, nothing saved there.
  const B = await device();
  const q = await B.newPage();
  await q.goto(origin, { waitUntil: 'load' });
  await q.evaluate(() => { localStorage.setItem('vp-tour.v1', '1'); localStorage.setItem('vp-lang-offer.v1', '1'); });
  await q.goto(sent.clip, { waitUntil: 'load' });
  await quiet(q);
  await q.waitForTimeout(1200);
  const offerSay = await txt(q, '#queueLinkSay15044');
  check('the other device offers what the link carries', offerSay === 'This link carries 3 videos. Add them to the queue?', offerSay);
  const before = await queueText(q);
  check('nothing joins the queue on its own', TITLES.every((t) => before.indexOf(t) < 0), before.slice(0, 200));
  if (SHOT) { const el = await q.$('#queueLinkOffer15044'); if (el) { await el.scrollIntoViewIfNeeded(); await q.waitForTimeout(300); await q.screenshot({ path: SHOT }); } }
  const addChip = await q.$('#queueLinkAdd15044');
  check('the offer carries a chip to add the videos', !!addChip, 'no add chip on the queue card');
  if (addChip) { await addChip.click(); await q.waitForTimeout(900); }
  const after = await queueText(q);
  check('the chip adds every video the link carried', TITLES.every((t) => after.indexOf(t) >= 0), after.slice(0, 300));
  const addedSay = await txt(q, '#queueLinkSay15044');
  check('the sentence says what was added', addedSay === 'Added 3 videos to the queue.', addedSay);
  if (SHOT) await q.screenshot({ path: SHOT.replace(/\.png$/, '-added.png') });

  // A link with no queue block offers nothing.
  const C = await device();
  const r = await C.newPage();
  await r.goto(origin, { waitUntil: 'load' });
  await r.evaluate(() => { localStorage.setItem('vp-tour.v1', '1'); localStorage.setItem('vp-lang-offer.v1', '1'); });
  await r.goto(origin + '/?v=' + ID + '&from=5', { waitUntil: 'load' });
  await quiet(r);
  await r.waitForTimeout(1200);
  const none = await txt(r, '#queueLinkOffer15044');
  check('a link with no queue block offers nothing', none === null, none);

  console.log('PASS ' + pass.length);
  pass.forEach((x) => console.log('  ok   ' + x));
  console.log('FAIL ' + fail.length);
  fail.forEach((x) => console.log('  BAD  ' + x));
  await br.close(); srv.close();
  process.exit(fail.length ? 1 : 0);
})().catch((e) => { console.error('GUARD ERROR ' + (e && e.message)); process.exit(2); });

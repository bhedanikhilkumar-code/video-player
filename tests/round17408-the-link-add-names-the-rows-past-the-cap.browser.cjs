/* Lane w27, round 17408: the handoff link's add chip said "Added N videos to the queue." for every row the link
 * carried, and pushed them all - past the 50-video cap the rest of the app keeps. Measured on the tip: a queue at 49
 * took all three and read 52, while every other add path says "{n} not added: the queue is full at 50 videos."
 * The guard is that trip: a queue at 49, a link carrying three, one chip press. The queue stops at 50 and the
 * sentence names the two that did not fit.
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
  const queueLen = (p) => p.evaluate(() => {
    try { return (JSON.parse(localStorage.getItem('vp-library.v1') || '{}').queue || []).length; } catch (e) { return -1; }
  });
  const errors = [];
  const watch = (p) => { p.on('pageerror', (e) => errors.push(String(e && e.message || e))); };

  // Sender: three videos queued, a video open, the handoff chip pressed.
  const A = await device();
  const p = await A.newPage();
  watch(p);
  await p.goto(origin, { waitUntil: 'load' });
  await p.evaluate((queue) => {
    localStorage.setItem('vp-tour.v1', '1'); localStorage.setItem('vp-lang-offer.v1', '1');
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: queue.map((r) => ({ id: r[0], title: r[1] })), favs: [], later: [], hist: [], pls: [] }));
  }, QUEUE);
  await p.goto(origin + '/?v=' + ID + '&from=5', { waitUntil: 'load' });
  await quiet(p);
  const clip = await p.evaluate(async () => {
    const b = document.getElementById('handoffBtn');
    if (!b) return null;
    try { await navigator.clipboard.writeText(''); } catch (e) {}
    b.click();
    await new Promise((r) => setTimeout(r, 900));
    try { return await navigator.clipboard.readText(); } catch (e) { return null; }
  });
  check('the copied link carries the queue block', /[?&]q=[A-Za-z0-9_-]{10,}/.test(String(clip)), clip);

  // Receiver: a queue already at 49, nothing else saved.
  const B = await device();
  const q = await B.newPage();
  watch(q);
  await q.goto(origin, { waitUntil: 'load' });
  await q.evaluate(() => {
    localStorage.setItem('vp-tour.v1', '1'); localStorage.setItem('vp-lang-offer.v1', '1');
    const queue = [];
    for (let i = 1; i <= 49; i++) queue.push({ id: 'sqq' + String(i).padStart(8, '0'), title: 'Queued ' + i });
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue, favs: [], later: [], hist: [], pls: [] }));
  });
  await q.goto(clip, { waitUntil: 'load' });
  await quiet(q);
  await q.waitForTimeout(1200);
  const sayBefore = await txt(q, '#queueLinkSay15044');
  check('the offer counts what the link carries', /carries 3 videos/.test(String(sayBefore)), sayBefore);
  check('the queue starts where it was left', (await queueLen(q)) === 49, await queueLen(q));
  const addChip = await q.$('#queueLinkAdd15044');
  check('the offer carries a chip to add the videos', !!addChip, 'no add chip on the queue card');
  if (addChip) { await addChip.click(); await q.waitForTimeout(900); }
  const len = await queueLen(q);
  const say = await txt(q, '#queueLinkSay15044');
  if (SHOT) await q.screenshot({ path: SHOT });
  check('the queue stops at its 50-video cap', len === 50, 'queue length after the chip: ' + len);
  check('the sentence says what was added', /Added 1 video to the queue\./.test(String(say)), say);
  check('the sentence names the rows past the cap', /2 not added/.test(String(say)), say);
  check('and says why', /full at 50/.test(String(say)), say);
  check('the page threw nothing', errors.length === 0, errors.join(' | '));

  await br.close(); srv.close();
  console.log('PASS ' + pass.length);
  pass.forEach((x) => console.log('  ok   ' + x));
  if (fail.length) { fail.forEach((x) => console.log('  FAIL ' + x)); process.exitCode = 1; }
})().catch((e) => { console.error(e); process.exitCode = 1; });

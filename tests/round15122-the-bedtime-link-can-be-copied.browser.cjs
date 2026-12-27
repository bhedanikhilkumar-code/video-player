/* Lane w27: the sleep card can copy the bedtime link the app already reads.
 *
 * Measured on the tip: the app reads ?sleep=45 and starts a 45 minute timer (its own note: "for a bedtime
 * bookmark or a home-screen shortcut"), but no chip anywhere carried ?sleep= - the reader was reachable only
 * by typing the address by hand. This guard is the person's route: pick minutes on the card, copy the link,
 * open it on a device with no timer, and read the card.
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
  // Every case is a device of its own: the timer is saved in storage, so a shared context would inherit one.
  const device = async () => {
    const c = await br.newContext({ viewport: { width: 1280, height: 1400 }, serviceWorkers: 'block', permissions: ['clipboard-read', 'clipboard-write'] });
    await c.route('**/*', (r) => (r.request().url().startsWith(origin) ? r.continue() : r.abort()));
    const p = await c.newPage();
    await p.goto(origin, { waitUntil: 'load' });
    await p.evaluate(() => { localStorage.setItem('vp-tour.v1', '1'); localStorage.setItem('vp-lang-offer.v1', '1'); });
    return p;
  };
  const pass = [], fail = [];
  const check = (name, ok, detail) => { (ok ? pass : fail).push(name + (ok ? '' : ' :: ' + String(detail).slice(0, 300))); };
  const quiet = async (p) => {
    await p.waitForTimeout(1400);
    const pick = await p.$('#lp360 .lp360-pick, #lp360 button');
    if (pick) { await pick.click(); await p.waitForTimeout(250); }
  };
  const label = (p) => p.evaluate(() => { const e = document.getElementById('sleepLabel'); return e ? e.textContent.replace(/\s+/g, ' ').trim() : null; });
  const pickChip = async (p, mins) => p.evaluate((m) => {
    const c = Array.from(document.querySelectorAll('#sleepChips .chip')).find((x) => x.dataset.value === String(m));
    if (!c) return false;
    c.click(); return true;
  }, mins);
  const copyLink = (p) => p.evaluate(async () => {
    const b = document.getElementById('sleepLinkBtn16044');
    if (!b) return { err: 'no bedtime link chip' };
    try { await navigator.clipboard.writeText(''); } catch (e) {}
    b.click();
    await new Promise((r) => setTimeout(r, 700));
    let clip = null; try { clip = await navigator.clipboard.readText(); } catch (e) { clip = 'ERR ' + e.message; }
    return { clip, label: (document.getElementById('sleepLabel') || {}).textContent };
  });

  // 1. The card can make the link, and it carries the minutes the card is showing.
  const sender = await device();
  const hasChip = await sender.$('#sleepLinkBtn16044');
  check('the sleep card carries a chip for the bedtime link', !!hasChip, 'no #sleepLinkBtn16044 on the card');
  await pickChip(sender, 45);
  await sender.waitForTimeout(400);
  const at45 = await copyLink(sender);
  check('the copied link carries the 45 minutes the card shows', /[?&]sleep=45(&|$)/.test(String(at45.clip)), at45.clip);
  await pickChip(sender, 30);
  await sender.waitForTimeout(400);
  const at30 = await copyLink(sender);
  check('the copied link follows the card to 30 minutes', /[?&]sleep=30(&|$)/.test(String(at30.clip)), at30.clip);

  // 2. The other device starts that timer and says how much is left.
  const link45 = (typeof at45.clip === 'string' && /^https?:/.test(at45.clip)) ? at45.clip : origin + '/?v=' + ID;
  const friend = await device();
  await friend.goto(link45, { waitUntil: 'load' });
  await quiet(friend);
  await friend.waitForTimeout(800);
  const friendLabel = await label(friend);
  check('the link starts a timer of about 45 minutes on the other device', /^Pauses in (4[45]|45):\d\d/.test(String(friendLabel)), friendLabel);
  const pressed = await friend.evaluate(() => Array.from(document.querySelectorAll('#sleepChips .chip')).filter((c) => c.getAttribute('aria-pressed') === 'true').map((c) => c.dataset.value));
  check('the 45 min chip is the one shown as on', pressed.length === 1 && pressed[0] === '45', JSON.stringify(pressed));
  if (SHOT) {
    try {
      // the sleep card starts collapsed: open it the way a person does, by its chip in the top bar
      await friend.evaluate(() => { const b = Array.from(document.querySelectorAll('button, a')).find((x) => (x.textContent || '').trim().toLowerCase().startsWith('sleep timer')); if (b) b.click(); });
      await friend.waitForTimeout(600);
      await friend.screenshot({ path: SHOT });
    } catch (e) { console.log('  shot skipped: ' + (e && e.message)); }
  }

  // 3. A link without sleep= starts no timer at all.
  const plain = await device();
  await plain.goto(origin + '/?v=' + ID + '&from=5', { waitUntil: 'load' });
  await quiet(plain);
  await plain.waitForTimeout(800);
  const plainLabel = await label(plain);
  check('a link with no sleep= starts no timer', !/^Pauses in/.test(String(plainLabel)) && !/^Stops? in/.test(String(plainLabel)), plainLabel);

  console.log('PASS ' + pass.length);
  pass.forEach((x) => console.log('  ok   ' + x));
  console.log('FAIL ' + fail.length);
  fail.forEach((x) => console.log('  BAD  ' + x));
  await br.close(); srv.close();
  process.exit(fail.length ? 1 : 0);
})().catch((e) => { console.error('GUARD ERROR ' + (e && e.message)); process.exit(2); });

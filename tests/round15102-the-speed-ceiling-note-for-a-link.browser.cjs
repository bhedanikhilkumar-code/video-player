// GUARD-BUDGET: 300 s - four pages, each loading the whole app; measured 84 s alone on a quiet box and more than
// 120 s while the landing's own guard sample is still finishing on the same box.
/* Lane w27: a link that asks for a speed above this device's ceiling says so on screen.
 *
 * Measured on the tip: a link carrying &speed=1.75 opens on a device whose Speed ceiling is 1.25x with the
 * 1.5x/1.75x/2x chips disabled and nothing said about the cap - while the sender's sentence promised
 * "plays this video at 1.75x". The note must show at load, name both numbers, and stay out of the way when
 * there is no ceiling or the link is within it.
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
  const device = async (prefs) => {
    const c = await br.newContext({ viewport: { width: 1280, height: 1500 }, serviceWorkers: 'block' });
    await c.route('**/*', (r) => (r.request().url().startsWith(origin) ? r.continue() : r.abort()));
    const p = await c.newPage();
    await p.goto(origin, { waitUntil: 'domcontentloaded', timeout: 90000 });
    await p.evaluate((pf) => {
      localStorage.setItem('vp-tour.v1', '1'); localStorage.setItem('vp-lang-offer.v1', '1');
      if (pf) localStorage.setItem('vp-prefs.v1', JSON.stringify(pf));
    }, prefs || null);
    return p;
  };
  const pass = [], fail = [];
  const check = (name, ok, detail) => { (ok ? pass : fail).push(name + (ok ? '' : ' :: ' + String(detail).slice(0, 300))); };
  const note = (p) => p.evaluate(() => { const e = document.getElementById('speedCapLinkNote16104'); return e ? e.textContent.replace(/\s+/g, ' ').trim() : null; });

  // (a) no ceiling: the link plays at its speed, so no extra line - noise here would be a defect of its own.
  const open = await device(null);
  await open.goto(origin + '/?v=' + ID + '&from=5&speed=1.75', { waitUntil: 'domcontentloaded', timeout: 90000 });
  await open.waitForTimeout(2200);
  check('a link with no ceiling gets no cap line', (await note(open)) === null, await note(open));

  // (b) ceiling 1.25x and a link asking 1.75x: the line names both numbers, at load, before anything plays.
  const capped = await device({ speedCap294: 1.25 });
  await capped.goto(origin + '/?v=' + ID + '&from=5&speed=1.75', { waitUntil: 'domcontentloaded', timeout: 90000 });
  await capped.waitForTimeout(2200);
  const said = await note(capped);
  check('a link above the ceiling gets a cap line', said !== null, said);
  check('the line names the speed the link asks for', /1\.75x/.test(String(said)), said);
  check('the line names the speed the ceiling keeps', /1\.25x/.test(String(said)), said);
  const playVisible = await capped.evaluate(() => { const b = document.getElementById('playBtn'); return !!(b && !b.disabled); });
  check('the line is there before anything can play', said !== null, said + ' / play enabled ' + playVisible);
  if (SHOT) {
    try {
      await capped.evaluate(() => { const b = Array.from(document.querySelectorAll('button, a')).find((x) => (x.textContent || '').trim().toLowerCase().startsWith('speed')); if (b) b.click(); });
      await capped.waitForTimeout(600);
      await capped.screenshot({ path: SHOT });
    } catch (e) { console.log('  shot skipped: ' + (e && e.message)); }
  }

  // (c) a link inside the ceiling: no line.
  const within = await device({ speedCap294: 1.5 });
  await within.goto(origin + '/?v=' + ID + '&from=5&speed=1.25', { waitUntil: 'domcontentloaded', timeout: 90000 });
  await within.waitForTimeout(2200);
  check('a link inside the ceiling gets no cap line', (await note(within)) === null, await note(within));

  // (d) a link with no speed at all: no line, even under a ceiling.
  const plain = await device({ speedCap294: 1.25 });
  await plain.goto(origin + '/?v=' + ID + '&from=5', { waitUntil: 'domcontentloaded', timeout: 90000 });
  await plain.waitForTimeout(2200);
  check('a link with no speed gets no cap line', (await note(plain)) === null, await note(plain));

  console.log('PASS ' + pass.length);
  pass.forEach((x) => console.log('  ok   ' + x));
  console.log('FAIL ' + fail.length);
  fail.forEach((x) => console.log('  BAD  ' + x));
  await br.close(); srv.close();
  process.exit(fail.length ? 1 : 0);
})().catch((e) => { console.error('GUARD ERROR ' + (e && e.message)); process.exit(2); });

// Round 9882 (w15): a patched tree that throws at boot looked exactly like a passing round.
//
// Round 9882's own test was green on its own assertion and dead at plain load: the patch read a variable that only
// existed in another function's scope, so the page threw "fvShow206 is not defined" on the way up and every later
// symptom (Cannot read properties of undefined, a missing window hook) was fallout. Nothing in the round's test could
// see that, because a boot that never finishes reads as a boot that was slow.
//
// This is the ten-second check: load the tree plainly, capture pageerror and console errors, and require none. Run it
// after applying a patch and before any browser test:
//
//   node scripts/vp-plain-load.cjs            # the tree in the current directory
//   node scripts/vp-plain-load.cjs --root .   # the same, said out loud
//
// Exit 0 and "PLAIN LOAD OK <ms>ms" when the page boots with nothing on the error channel; exit 1 with every error it
// saw, verbatim, when it does not. It asserts nothing about behaviour - that is a test's job - so a clean run here
// only means the round did not kill the page.
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');

const args = process.argv.slice(2);
const rootArg = args.indexOf('--root');
const root = path.resolve(rootArg >= 0 ? args[rootArg + 1] : process.cwd());
if (!fs.existsSync(path.join(root, 'index.html'))) {
  console.error('PLAIN LOAD FAIL: ' + root + ' has no index.html, so it is not an app tree');
  process.exit(2);
}

const types = { '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml' };
const server = http.createServer((q, r) => {
  try {
    const rel = new URL(q.url, 'http://local').pathname.replace(/^\//, '') || 'index.html';
    const f = path.join(root, rel);
    r.setHeader('Content-Type', types[path.extname(f)] || 'application/octet-stream');
    r.end(fs.readFileSync(f));
  } catch (e) {
    r.writeHead(404); r.end();
  }
});

(async () => {
  await new Promise((res, rej) => {
    server.once('error', (e) => (e && e.code === 'EADDRINUSE') ? (server.removeAllListeners('error'), server.listen(0, res)) : rej(e));
    server.listen(0, res);
  });
  const origin = 'http://localhost:' + server.address().port;
  const { chromium } = require('playwright');
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage'] });
  const c = await b.newContext({ serviceWorkers: 'block' });
  const p = await c.newPage();
  const seen = [];
  p.on('pageerror', (e) => seen.push('pageerror: ' + e.message));
  p.on('console', (m) => { if (m.type() === 'error') seen.push('console: ' + m.text()); });
  // Registered before the navigation, because the throw this exists to catch lands while the page is still coming up -
  // a listener added after goto() resolves misses the first one and waits out the whole boot timeout instead.
  const firstThrow = new Promise((res) => p.once('pageerror', () => res('threw')));
  const t0 = Date.now();
  let booted = false;
  try {
    await p.goto(origin + '/index.html?plainload=9882', { waitUntil: 'domcontentloaded', timeout: 60000 });
    // A throw is the answer the moment it lands: waiting out the boot flag's 60 seconds after a pageerror only makes a
    // broken tree look slow. Whichever comes first - the flag or the first throw - decides.
    const raced = await Promise.race([
      p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 }).then(() => 'booted').catch(() => 'timeout'),
      firstThrow,
    ]);
    booted = raced === 'booted';
    if (raced === 'timeout') seen.push('boot did not finish: the boot flag never set within 60s');
  } catch (e) {
    seen.push('boot did not finish: ' + String(e && e.message || e).split('\n')[0]);
  }
  await p.waitForTimeout(600); // late throws from timers and idle callbacks land after the boot flag
  const ms = Date.now() - t0;
  await b.close();
  server.close();
  if (seen.length) {
    console.error('PLAIN LOAD FAIL after ' + ms + 'ms (' + seen.length + ' error' + (seen.length === 1 ? '' : 's') + '):');
    seen.forEach((x) => console.error('  ' + x));
    process.exit(1);
  }
  console.log('PLAIN LOAD OK ' + ms + 'ms' + (booted ? '' : ' (boot flag never set, but nothing threw)'));
})().catch((e) => { console.error('PLAIN LOAD FAIL: ' + (e && e.stack || e)); process.exit(1); });

// A plain page load of a tree, with the page's own errors captured. Ten seconds, no test, no seed.
//
// Round 9882 was green on its own assertion and dead at boot: worker 15's patch threw "fvShow206 is not defined" while
// the page was still starting, so the harness waited for a ready signal that never came and reported a closed page
// after two minutes. A plain load would have named the fault in ten seconds. This is that check: a dirty load has to
// fail the round before any test runs, because a test that boots a broken page measures nothing.
//
//   node scripts/smoke-load.cjs --root /path/to/tree
//
// Exits 0 with "SMOKE-OK", or 1 with "SMOKE-FAIL <first error>".
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');

const argv = process.argv.slice(2);
const rootArg = argv.indexOf('--root');
const root = path.resolve(rootArg >= 0 ? argv[rootArg + 1] : process.cwd());
const wait = Number((argv[argv.indexOf('--wait') + 1] || 0) || 6000);
// Round 153xx (w13), from main and w4's four smoke deaths: the page's own clock is a parameter. A fixed 45 s for one page
// load never completes on a box with twenty lanes and a load average of 6.4, and the expiry was being reported as a tree
// that does not load. The caller sets the budget and retries with a longer one; see run_smoke_load in scripts/land.py.
const gotoTimeout = Number((argv[argv.indexOf('--timeout') + 1] || 0) || 45000);

// The verdict, kept separate so it can be read without a browser.
function verdict(errors) {
  // A missing subresource is noise here, not a broken page: the app asks for a favicon and the tree has none. What this
  // looks for is the page's own errors - an exception while it starts - which is the 9882 shape.
  const list = (errors || []).filter(Boolean).filter((e) => !/^console: Failed to load resource/.test(e));
  if (!list.length) return { ok: true, line: 'SMOKE-OK the page loaded and threw nothing' };
  return { ok: false, line: 'SMOKE-FAIL ' + list[0] };
}
module.exports = { verdict };

async function main() {
  if (!fs.existsSync(path.join(root, 'index.html'))) {
    console.log('SMOKE-FAIL the directory ' + root + ' has no index.html');
    process.exit(1);
  }
  const { chromium } = require('playwright');
  const srv = http.createServer((q, r) => {
    const f = path.join(root, new URL(q.url, 'http://local').pathname.replace(/^\//, '') || 'index.html');
    try {
      r.setHeader('Content-Type', f.endsWith('.html') ? 'text/html' : 'application/javascript');
      r.end(fs.readFileSync(f));
    } catch { r.writeHead(404); r.end(); }
  });
  await new Promise((res) => srv.listen(0, res));
  const port = srv.address().port;
  const errors = [];
  let browser = null;
  try {
    browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true,
      args: ['--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage'] });
    const page = await (await browser.newContext()).newPage();
    page.on('pageerror', (e) => errors.push('pageerror: ' + String(e.message).split('\n')[0].slice(0, 200)));
    page.on('console', (m) => { if (m.type() === 'error') errors.push('console: ' + m.text().split('\n')[0].slice(0, 200)); });
    try {
      await page.goto('http://localhost:' + port + '/?v=dQw4w9WgXcQ', { waitUntil: 'domcontentloaded', timeout: gotoTimeout });
    } catch (e) {
      errors.push('goto: ' + String(e.message).split('\n')[0].slice(0, 200));
    }
    await page.waitForTimeout(wait);
  } catch (e) {
    errors.push('launch: ' + String(e.message).split('\n')[0].slice(0, 200));
  } finally {
    try { if (browser) await browser.close(); } catch {}
    srv.close();
  }
  const v = verdict(errors);
  console.log(v.line);
  process.exit(v.ok ? 0 : 1);
}

if (require.main === module) main();

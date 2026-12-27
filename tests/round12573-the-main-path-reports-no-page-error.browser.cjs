// Round 12573 (worker 4), from main and w13's find: pressing Load video with a link threw "favRowById12486 is not defined" -
// a call site kept the old name after 12510 renamed the map - and the throw killed the rest of the handler, so the button
// accepted a press and nothing happened. Every check we had was blind to it: a missing name is syntactically fine, and the
// bundle is one file, so nothing parses it apart. This presses the main path and fails on any error the page itself reports.
//
// Run: node tests/round<N>-the-main-path-reports-no-page-error.browser.cjs
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  const errors = [];
  p.on('pageerror', (e) => errors.push('pageerror: ' + (e && e.message ? e.message : String(e))));
  p.on('console', (m) => {
    // A resource that fails to fetch is the network, not the page: this box has no route to the video host, and a guard
    // that failed on it would fail on every run and teach everyone to ignore it. Script errors only.
    if (m.type() === 'error' && !/^Failed to load resource/.test(m.text())) errors.push('console: ' + m.text());
  });
  // the page's own reporters, so a throw inside an event handler is caught even when the runner does not surface it
  await p.addInitScript(() => {
    window.__vpPageErrors = [];
    window.addEventListener('error', (e) => {
      if (e && e.target && e.target !== window) return; // a failed <img>/<script> load is the network, not a throw
      window.__vpPageErrors.push('error: ' + ((e && e.message) || 'unknown'));
    });
    window.addEventListener('unhandledrejection', (e) => {
      const r = e && e.reason;
      window.__vpPageErrors.push('rejection: ' + ((r && r.message) || String(r)));
    });
  });
  await boot();
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });

  await p.fill('#linkInput', 'https://www.youtube.com/watch?v=dQw4w9WgXcQ');
  await p.click('#loadBtn');
  // the handler runs on the click; a moment is enough for a throw, and the page is not left waiting on a network answer
  await p.waitForTimeout(1500);
  const own = await p.evaluate(() => window.__vpPageErrors || []);

  const all = errors.concat(own);
  assert.deepEqual(all, [], 'pressing Load video with a link reported no error on the page. The page said: '
    + (all.join(' | ') || '(nothing)'));
  console.log('PASS pressing Load video with a link reports no page error');
});

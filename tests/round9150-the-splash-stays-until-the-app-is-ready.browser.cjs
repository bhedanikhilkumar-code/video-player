// Round 9150: the launch splash is a brand flash, not a loading state. Measured on a throttled 4G run: the splash
// covered the viewport for 3.7 s and was removed at 4.0 s, while the app only became usable at 15.1 s - so for eleven
// seconds a person saw a complete-looking page (34 visible controls) in which every control did nothing, and a screen
// reader heard nothing at all for the whole wait because the splash is aria-hidden with no role.
//
// The shape the fix has to take: the splash stays up until the app's own usable flag rather than until a timer, so
// there is no gap between the splash leaving and the app answering; past a threshold it gains one line saying it is
// still starting, in the saved language; and it carries a name a reader can hear. On a fast load the line never
// appears, because the flag arrives before the threshold.
//
// This test drives a real slow load: it streams the page from a local server at a fixed byte rate, so the wait is a
// real transfer rather than a stall invented in the page.
const assert = require('node:assert/strict');
const http = require('node:http'), fs = require('node:fs');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  const root = require('node:path').resolve(__dirname, '..');
  // Every file the page asks for is streamed at the same rate, because since the script moved into app-*.js the page
  // is a small document plus twelve megabytes of script - throttling only the document would make this test fast
  // enough to prove nothing.
  const server = http.createServer((req, res) => {
    const rel = new URL(req.url, 'http://x').pathname.replace(/^\//, '') || 'index.html';
    let file;
    try { file = fs.readFileSync(require('node:path').join(root, rel)); } catch (e) { res.writeHead(404); return res.end(); }
    const type = rel.endsWith('.html') ? 'text/html; charset=utf-8' : rel.endsWith('.js') ? 'application/javascript' : 'application/octet-stream';
    res.writeHead(200, { 'content-type': type, 'content-length': String(file.length), 'cache-control': 'no-store' });
    let sent = 0;
    const timer = setInterval(() => {
      if (sent >= file.length) { clearInterval(timer); return res.end(); }
      res.write(file.subarray(sent, sent + 60000)); sent += 60000;
    }, 50);   // 1.2 MB/s, so the page and its script together take about eleven seconds to arrive
    req.on('close', () => clearInterval(timer));
  });
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const slowOrigin = 'http://127.0.0.1:' + server.address().port;
  await p.route(slowOrigin + '/**', r => r.continue());
  try {
    const state = () => p.evaluate(() => {
      const sp = document.getElementById('vpSplash');
      const cs = sp ? getComputedStyle(sp) : null;
      const covering = !!sp && Number(cs.opacity) > 0.05 && cs.visibility !== 'hidden' && sp.getBoundingClientRect().width > 0;
      return { flag: !!window.__vpMainOk325, splash: !!sp, covering,
        words: sp ? (sp.textContent || '').replace(/\s+/g, ' ').trim() : '',
        role: sp ? sp.getAttribute('role') : null, ariaHidden: sp ? sp.getAttribute('aria-hidden') : null };
    });
    await p.goto(slowOrigin + '/', { waitUntil: 'commit', timeout: 60000 });
    const t0 = Date.now();
    await p.waitForTimeout(Math.max(0, 8000 - (Date.now() - t0)));
    const at8 = await state();
    assert.equal(at8.flag, false, 'the slow load is still starting at eight seconds, so this is the window under test: ' + JSON.stringify(at8));
    assert.equal(at8.splash, true, 'the splash is still the surface the person is looking at: ' + JSON.stringify(at8));
    assert.equal(at8.covering, true, 'and it still covers the page behind it, so nothing dead is reachable: ' + JSON.stringify(at8));
    assert.notEqual(at8.ariaHidden, 'true', 'the surface a person is looking at is not hidden from a reader: ' + JSON.stringify(at8));
    assert.ok(at8.role, 'it has a role a reader can announce: ' + JSON.stringify(at8));
    const named = await p.locator('#vpSplash').ariaSnapshot().catch(() => '');
    assert.ok(String(named).trim().length > 0, 'and it is in the accessibility tree with words: ' + JSON.stringify(named));
    assert.match(at8.words, /starting/i, 'past the threshold it says it is still starting, not just the brand: ' + JSON.stringify(at8.words));

    // Skipping the brand must not skip the honesty: the same surface slims to a bar at the top and keeps saying it.
    await p.evaluate(() => document.getElementById('vpSplash').click());
    await p.waitForTimeout(300);
    const skipped = await p.evaluate(() => {
      const sp = document.getElementById('vpSplash');
      const cs = getComputedStyle(sp), r = sp.getBoundingClientRect();
      return { present: !!sp, cls: sp.className, h: Math.round(r.height), w: Math.round(r.width), top: Math.round(r.top),
        pe: cs.pointerEvents, words: (sp.textContent || '').replace(/\s+/g, ' ').trim(), flag: !!window.__vpMainOk325 };
    });
    assert.equal(skipped.present, true, 'a skip keeps the surface rather than dropping it: ' + JSON.stringify(skipped));
    assert.match(skipped.cls, /skipped/, 'in its skipped shape: ' + JSON.stringify(skipped));
    assert.ok(skipped.h > 0 && skipped.h < 60, 'a bar at the top, not the whole screen: ' + JSON.stringify(skipped));
    assert.equal(skipped.top, 0, 'at the top edge: ' + JSON.stringify(skipped));
    assert.equal(skipped.pe, 'none', 'and never in the way of the page it is telling the truth about: ' + JSON.stringify(skipped));
    assert.match(skipped.words, /starting/i, 'still saying the app is starting: ' + JSON.stringify(skipped.words));

    await p.waitForFunction(() => !!window.__vpMainOk325, null, { timeout: 30000, polling: 100 });
    await p.waitForTimeout(1200);
    const after = await state();
    assert.equal(after.splash, false, 'and it goes when the app answers, so the wait ends with the app rather than with a timer: ' + JSON.stringify(after));
  } finally {
    await new Promise(r => server.close(r));
  }

  // A fast load must never show the line: the flag arrives before the threshold.
  await boot();
  const fast = await p.evaluate(() => {
    const sp = document.getElementById('vpSplash');
    return { splash: !!sp, words: sp ? (sp.textContent || '').trim() : '', flag: !!window.__vpMainOk325 };
  });
  assert.equal(fast.flag, true, 'the fast load is ready: ' + JSON.stringify(fast));
  assert.equal(fast.splash, false, 'and its splash is gone: ' + JSON.stringify(fast));
  console.log('PASS the splash stays until the app is ready: at 8 s it covered the page and said it was starting; it went when the flag arrived');
}).catch(error => { console.error(error); process.exitCode = 1; });

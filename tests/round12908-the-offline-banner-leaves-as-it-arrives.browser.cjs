// Run with: node tests/round-pending-the-offline-banner-leaves-as-it-arrives.browser.cjs
//
// Worker 14, round 12908. Measured before this round with the probe kept outside the tree, /downloads/probe-offline-banner.cjs:
// the offline banner enters with 400ms of motion (mp-pop) and leaves between frames. Sampling its height every frame while the
// connection came back gave distinct heights [68, 0] over 34 frames on a 1000px page and [110, 0] over 46 on a 390px phone, and
// the link box under it jumped 502->416 (86px) and 559->433 (126px) in that same frame. An enter with motion and an exit with
// none is a state change a person feels and cannot name, and the page under it snaps.
//
// The repair: the leave is driven by the transition itself - height, padding, margin and opacity - so a backgrounded tab that
// stops painting still ends where the transition says it ends, and a timer from one published constant ends it regardless. Going
// offline inside the leave window cancels the leave and restores the banner: a flap on a train must end fully shown, never
// mid-collapse. A browser that asks for reduced motion gets the plain hide, with no motion to sit through.
const { chromium } = require('playwright');
const https = require('node:https');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const assert = require('node:assert/strict');

const root = path.resolve(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'application/javascript', '.png': 'image/png', '.json': 'application/json', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json', '.webp': 'image/webp', '.css': 'text/css' };

function serve(req, res) {
  const url = new URL(req.url, 'http://localhost');
  const p = url.pathname === '/' ? '/index.html' : decodeURIComponent(url.pathname);
  try {
    const b = fs.readFileSync(path.join(root, p));
    res.setHeader('content-type', TYPES[path.extname(p)] || 'application/octet-stream');
    res.setHeader('cache-control', 'no-cache');
    res.end(b);
  } catch (e) { res.statusCode = 404; res.end(); }
}

// What a person meets: the banner's own box, the content directly under it, and the motion the browser says it will run.
const bannerState = () => {
  const b = document.getElementById('offlineBanner');
  const below = document.getElementById('linkInput');
  if (!b) return null;
  const cs = getComputedStyle(b);
  const r = b.getBoundingClientRect();
  return {
    hidden: b.hidden,
    h: Math.round(r.height),
    opacity: cs.opacity,
    leaving: /vp-offline-leave12528/.test(b.className),
    animation: cs.animationName + ' ' + cs.animationDuration,
    transition: cs.transitionDuration,
    below: below ? Math.round(below.getBoundingClientRect().top) : null,
    calm: window.__vpOfflineLeaveMs12528,
  };
};

// Sample every frame for `ms`, so the leave is measured as motion rather than read once after it.
const sampler = (ms) => {
  const b = document.getElementById('offlineBanner');
  const below = document.getElementById('linkInput');
  const out = [];
  const t0 = performance.now();
  return new Promise(res => {
    const step = () => {
      const cs = getComputedStyle(b);
      const r = b.getBoundingClientRect();
      out.push({
        t: Math.round(performance.now() - t0),
        hidden: b.hidden,
        h: Math.round(r.height),
        leaving: /vp-offline-leave12528/.test(b.className),
        dur: /vp-offline-leave12528/.test(b.className) ? cs.transitionDuration : null,
        below: below ? Math.round(below.getBoundingClientRect().top) : null,
      });
      if (performance.now() - t0 < ms) requestAnimationFrame(step); else res(out);
    };
    requestAnimationFrame(step);
  });
};

(async () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'vp-offline-leave-'));
  const key = path.join(tmp, 'k.pem'), cert = path.join(tmp, 'c.pem');
  execFileSync('openssl', ['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-keyout', key, '-out', cert, '-days', '2',
    '-subj', '/CN=localhost', '-addext', 'subjectAltName=DNS:localhost'], { stdio: 'ignore' });
  const server = https.createServer({ key: fs.readFileSync(key), cert: fs.readFileSync(cert) }, serve);
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const origin = 'https://localhost:' + server.address().port;
  const browser = await chromium.launch({
    executablePath: '/usr/bin/google-chrome', headless: true,
    args: ['--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage', '--ignore-certificate-errors', '--allow-insecure-localhost'],
  });

  const boot = async (opts) => {
    const context = await browser.newContext(Object.assign({ ignoreHTTPSErrors: true, viewport: { width: 1000, height: 700 } }, opts || {}));
    await context.addInitScript(() => {
      try {
        localStorage.setItem('vp-tour.v1', '1');
        localStorage.setItem('vp-offline-told.v1', '1');
        localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
        localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], later: [], hist: [] }));
      } catch (e) {}
    });
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', e => errors.push(String(e)));
    await page.goto(origin + '/', { waitUntil: 'domcontentloaded', timeout: 60000 });
    await page.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 120000 });
    await page.waitForTimeout(500);
    return { context, page, errors };
  };

  try {
    const a = await boot();
    const { context, page, errors } = a;

    // The state a person meets: the banner is on screen with the connection gone, and the enter still pops.
    await context.setOffline(true);
    await page.waitForTimeout(700);
    const shown = await page.evaluate(bannerState);
    assert.equal(shown.hidden, false, 'the banner must be on screen while the connection is gone: ' + JSON.stringify(shown));
    const H = shown.h;
    assert.ok(H > 40, 'and it must have a real height to collapse from: ' + H);
    assert.ok(/mp-pop/.test(shown.animation), 'the enter keeps its own motion: ' + shown.animation);

    // The leave: sampled every frame while the connection comes back for real.
    const leaving = page.evaluate(sampler, 900);
    await page.waitForTimeout(70);
    await context.setOffline(false);
    const samples = await leaving;
    const heights = samples.map(s => s.h);
    const between = Array.from(new Set(heights.filter(v => v > 0 && v < H)));
    assert.ok(between.length >= 3, 'the leave must be motion, not a cut: heights seen were ' + JSON.stringify(Array.from(new Set(heights))));
    assert.equal(samples[samples.length - 1].hidden, true, 'and it must end hidden, whatever the frames did: ' + JSON.stringify(samples[samples.length - 1]));

    // The page under it moves with the banner instead of snapping.
    const belowSteps = Array.from(new Set(samples.map(s => s.below)));
    assert.ok(belowSteps.length >= 4, 'the content under the banner must travel with it, in steps: ' + JSON.stringify(belowSteps));

    // One number: the transition the browser runs is the constant the bundle publishes, so the timer cannot cut the collapse short
    // and the collapse cannot outlive the timer.
    const durs = Array.from(new Set(samples.map(s => s.dur).filter(Boolean)));
    assert.equal(durs.length, 1, 'one transition duration while leaving: ' + JSON.stringify(durs));
    const constant = await page.evaluate(() => window.__vpOfflineLeaveMs12528);
    assert.ok(constant > 0, 'the bundle must publish the leave duration: ' + constant);
    assert.equal(Math.round(parseFloat(durs[0]) * 1000), constant, 'the CSS duration and the timer must be one number: ' + durs[0] + ' vs ' + constant);

    // A flap on a train: offline, online, offline inside the leave window must end with the banner fully shown.
    await context.setOffline(true);
    await page.waitForTimeout(600);
    const before = await page.evaluate(bannerState);
    assert.equal(before.h, H, 'the banner comes back at its full height: ' + before.h);
    const flapping = page.evaluate(sampler, 900);
    await page.waitForTimeout(60);
    await context.setOffline(false);
    await page.waitForTimeout(90);
    await context.setOffline(true);
    const flap = await flapping;
    const end = flap[flap.length - 1];
    assert.equal(end.hidden, false, 'a flap must end with the banner shown, not hidden: ' + JSON.stringify(end));
    assert.ok(Math.abs(end.h - H) <= 2, 'and at its full height, never mid-collapse: ' + end.h + ' vs ' + H);
    assert.equal(end.leaving, false, 'and with no leave left running: ' + JSON.stringify(end));
    assert.deepEqual(errors, [], 'the page must run without errors: ' + errors.join(' | '));
    console.log('leave: ' + JSON.stringify({ H, between: between.length, belowSteps: belowSteps.length, constant, dur: durs[0] }) + ' flapEnd=' + JSON.stringify(end));

    // The one picture the round is decided by: the banner mid-collapse, with the page under it part-way up. The collapse is
    // caught by holding the frame the transition itself produced - the height and the opacity it had reached - so the camera
    // photographs a state the app really rendered. The numbers above come from the per-frame sampler, not from this frame.
    await page.screenshot({ path: '/downloads/banner-leave-run-before.png' });
    await page.evaluate(() => {
      const b = document.getElementById('offlineBanner');
      window.__leaveH = b.getBoundingClientRect().height;
      window.__holdMid = function () {
        const h = b.getBoundingClientRect().height;
        if (!(h > 0 && h <= window.__leaveH * 0.55)) return null;
        b.style.transition = 'none';
        b.style.height = h + 'px';
        b.style.opacity = String(Math.max(0, h / window.__leaveH));
        try { Object.defineProperty(b, 'hidden', { configurable: true, get: function () { return false; }, set: function () {} }); } catch (e) {}
        return Math.round(h);
      };
    });
    await context.setOffline(false);
    let midH = null;
    for (let i = 0; i < 40 && midH === null; i++) {
      midH = await page.evaluate(() => window.__holdMid());
      if (midH === null) await page.waitForTimeout(8);
    }
    await page.screenshot({ path: '/downloads/banner-leave-run-mid.png' });
    console.log('mid-collapse height ' + midH + ' of ' + H);
    assert.ok(midH !== null && midH > 0 && midH <= H * 0.55, 'the picture must catch the banner mid-collapse: ' + midH + ' of ' + H);
    await context.close();

    // A browser that asks for reduced motion gets the plain hide, with no collapse to sit through.
    const b = await boot({ reducedMotion: 'reduce' });
    await b.context.setOffline(true);
    await b.page.waitForTimeout(600);
    const rmShown = await b.page.evaluate(bannerState);
    assert.equal(rmShown.hidden, false, 'reduced motion still shows the banner: ' + JSON.stringify(rmShown));
    const rmSeries = b.page.evaluate(sampler, 500);
    await b.page.waitForTimeout(50);
    await b.context.setOffline(false);
    const rm = await rmSeries;
    const rmBetween = Array.from(new Set(rm.map(s => s.h).filter(v => v > 0 && v < rmShown.h)));
    assert.equal(rm[rm.length - 1].hidden, true, 'reduced motion hides it at once: ' + JSON.stringify(rm[rm.length - 1]));
    assert.equal(rmBetween.length, 0, 'with no collapse to sit through: ' + JSON.stringify(rmBetween));
    assert.deepEqual(b.errors, [], 'the page must run without errors under reduced motion: ' + b.errors.join(' | '));
    await b.context.close();

    console.log('ok');
  } finally {
    await browser.close().catch(() => {});
    try { server.close(); } catch (e) {}
  }
})().catch((e) => { console.error(e && e.stack || e); process.exit(1); });

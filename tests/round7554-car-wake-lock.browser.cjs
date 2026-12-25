// Round 7554: car mode keeps the screen awake while it is on, and only while it is on.
// A phone that dims and locks mid-drive takes the controls away - the failure car mode exists to prevent.
// Car mode asks for a screen wake lock, drops it when it closes, and takes it again when the tab returns.
// This harness cannot hold a real lock, so the test proves the request, the release and the re-acquire
// through a stub, and proves the quiet paths: no API at all, and a refused request, with nothing shown.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({p,c}) => {
  const counts = () => p.evaluate(() => ({ req: window.__wl.req, rel: window.__wl.rel, held: window.__wl.held, args: window.__wl.args }));
  const stub = (mode) => p.evaluate((mode) => {
    window.__wl = { req: 0, rel: 0, held: 0, args: [] };
    const fake = () => ({
      release: () => { window.__wl.rel++; window.__wl.held = Math.max(0, window.__wl.held - 1); return Promise.resolve(); },
      addEventListener: (name, fn) => { if (name === 'release') window.__wl.onRelease = fn; },
      released: false
    });
    if (mode === 'none') { try { delete navigator.wakeLock; } catch (e) {} Object.defineProperty(navigator, 'wakeLock', { configurable: true, get: () => undefined }); return; }
    Object.defineProperty(navigator, 'wakeLock', { configurable: true, get: () => ({
      request: (kind) => {
        window.__wl.req++; window.__wl.args.push(kind);
        if (mode === 'refuse') return Promise.reject(new Error('denied'));
        window.__wl.held++;
        return Promise.resolve(fake());
      }
    }) });
  }, mode);
  const toastShown = () => p.evaluate(() => { const t = document.getElementById('vpToast'); return !!(t && t.classList.contains('show')); });

  await p.setViewportSize({ width: 390, height: 844 });
  await p.reload();
  await p.waitForFunction(() => window.__vpMainOk325);
  await p.waitForTimeout(400);

  // 1. Nothing is requested until car mode is opened.
  await stub('ok');
  await p.waitForTimeout(300);
  assert.equal((await counts()).req, 0, 'no wake lock is requested before car mode is opened');
  await p.evaluate(() => document.getElementById('carBtn287').click());
  await p.waitForTimeout(600);
  const opened = await counts();
  assert.equal(opened.req, 1, `opening car mode asks for a screen wake lock (${opened.req})`);
  assert.deepEqual(opened.args, ['screen'], `and asks for the screen (${JSON.stringify(opened.args)})`);
  assert.equal(opened.held, 1, 'the lock is held while car mode is on');

  // 2. Leaving the tab and coming back takes it again.
  await p.evaluate(() => {
    Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'hidden' });
    document.dispatchEvent(new Event('visibilitychange'));
    // A real browser drops a screen wake lock when the page hides and fires 'release'.
    window.__wl.rel++; window.__wl.held = Math.max(0, window.__wl.held - 1);
    if (window.__wl.onRelease) window.__wl.onRelease();
  });
  await p.waitForTimeout(200);
  await p.evaluate(() => {
    Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'visible' });
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await p.waitForTimeout(400);
  const returned = await counts();
  assert.ok(returned.req >= 2, `coming back to the tab takes the lock again (${returned.req} requests)`);

  // 3. Closing car mode releases it.
  const beforeClose = (await counts()).rel;
  await p.evaluate(() => document.querySelector('#vpCar287 .car-exit').click());
  await p.waitForTimeout(600);
  const closed = await counts();
  assert.ok(closed.rel > beforeClose, `closing car mode releases the lock (${beforeClose} -> ${closed.rel})`);
  assert.equal(closed.held, 0, 'nothing is held after car mode closes');

  // 4. Never outside car mode: a tab return after closing asks for nothing.
  const afterClose = (await counts()).req;
  await p.evaluate(() => {
    Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'hidden' });
    document.dispatchEvent(new Event('visibilitychange'));
    Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'visible' });
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await p.waitForTimeout(400);
  assert.equal((await counts()).req, afterClose, 'a tab return outside car mode asks for no wake lock');

  // 5. A browser without the API: car mode opens and closes silently.
  await stub('none');
  await p.evaluate(() => document.getElementById('carBtn287').click());
  await p.waitForTimeout(500);
  assert.equal(await p.evaluate(() => !!document.getElementById('vpCar287')), true, 'car mode opens without the API');
  assert.equal(await toastShown(), false, 'and says nothing about it');
  await p.evaluate(() => document.querySelector('#vpCar287 .car-exit').click());
  await p.waitForTimeout(400);
  assert.equal(await p.evaluate(() => !!document.getElementById('vpCar287')), false, 'and closes without the API');

  // 6. A refused request: the same silence.
  await stub('refuse');
  await p.evaluate(() => document.getElementById('carBtn287').click());
  await p.waitForTimeout(600);
  assert.equal(await p.evaluate(() => !!document.getElementById('vpCar287')), true, 'car mode stays open when the request is refused');
  assert.equal(await toastShown(), false, 'a refused wake lock shows no message');
  const refused = await counts();
  assert.equal(refused.req, 1, `the request really was made and refused (${refused.req})`);
  await p.evaluate(() => document.querySelector('#vpCar287 .car-exit').click());
  await p.waitForTimeout(400);
  console.log('PASS car mode takes a screen wake lock while it is on, releases it on exit, re-takes it on return, and stays silent when it cannot');
});

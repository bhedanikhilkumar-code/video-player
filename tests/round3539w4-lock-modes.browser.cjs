/* Round 3539: the app lock screen ignores both accessibility modes - its field and Unlock
   button stay 46px in bigger-tap mode (every other input is 52) and the Unlock label stays
   15px in big-text mode (chips are 17). */
const fx = require('./vp-fixtures.cjs');
require('./round538-harness.cjs')(async ({ p }) => {
  await p.setViewportSize({ width: 390, height: 844 });
  const run = async (modes) => {
    await p.evaluate((modes) => { localStorage.clear(); localStorage.setItem('vp-tour.v1', '1'); localStorage.setItem('vp-prefs.v1', JSON.stringify(Object.assign({ lang: 'en', langPick360: true, lowFxHinted: true }, modes))); }, modes);
    await p.goto('http://localhost:8538/?cb=lock' + Object.keys(modes).join(''), { waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325);
    await p.waitForTimeout(700);
    await p.setInputFiles('#lpFile', fx.clip('sample.mp4', 5));
    await p.waitForTimeout(1600);
    // set a PIN the way a keyboard user does: open the Help section, focus Set a PIN, press Enter.
    // Focus and Enter are used instead of coordinate clicks because opening that section grows the
    // document by thousands of pixels, and a click computed before that growth lands on other things.
    const helpToggle = p.locator('#help .sec-toggle');
    if (await helpToggle.getAttribute('aria-expanded') !== 'true') {
      await helpToggle.scrollIntoViewIfNeeded();
      await helpToggle.click();
      await p.waitForFunction(() => {
        const b = document.querySelector('#help .sec-body-in');
        return !!b && b.getBoundingClientRect().height > 0;
      });
    }
    await p.waitForFunction(() => {
      const h = document.documentElement.scrollHeight;
      const now = performance.now();
      if (!window.__stableFrom || window.__stableH !== h) { window.__stableH = h; window.__stableFrom = now; return false; }
      return now - window.__stableFrom > 250;
    });
    await p.locator('#lockSetBtn288').focus();
    await p.keyboard.press('Enter');
    await p.locator('#lockIn1').waitFor({ state: 'visible' });
    await p.locator('#lockIn1').fill('1234');
    await p.locator('#lockIn2').fill('1234');
    await p.locator('#lockOkBtn288').focus();
    await p.keyboard.press('Enter');
    await p.waitForTimeout(400);
    await p.locator('#lockNowBtn288').focus();
    await p.keyboard.press('Enter');
    await p.waitForTimeout(800);
    return p.evaluate(() => {
      const d = document.getElementById('vpLock288');
      const box = (id) => { const e = document.getElementById(id); if (!e) return null; const r = e.getBoundingClientRect(); return { w: Math.round(r.width), h: Math.round(r.height), fs: parseFloat(getComputedStyle(e).fontSize) }; };
      return { open: !!(d && d.open), field: box('vpLockIn288'), go: box('vpLockGo288') };
    });
  };
  const both = await run({ bigTap: true, bigText: true });
  const normal = await run({});
  console.log('MEASURED ' + JSON.stringify({ both, normal }));
  const problems = [];
  if (!both.open || !normal.open) problems.push('the lock screen did not open after setting a PIN');
  if (both.field && both.field.h < 52) problems.push('the lock field is ' + both.field.h + 'px in big-tap mode while other inputs are 52');
  if (both.go && both.go.h < 52) problems.push('the unlock button is ' + both.go.h + 'px tall in big-tap mode');
  if (both.go && both.go.fs < 17) problems.push('the unlock label is ' + both.go.fs + 'px in big-text mode while chips are 17');
  if (normal.field && normal.field.h !== 46) problems.push('the default lock field changed to ' + normal.field.h + 'px');
  if (normal.go && normal.go.fs !== 14) problems.push('the default unlock label changed to ' + normal.go.fs + 'px');
  if (problems.length) { problems.forEach((x) => console.log('FAIL ' + x)); process.exitCode = 1; return; }
  console.log('PASS 3539: the lock screen follows bigger tap targets and big text, and its default sizes are unchanged');
});

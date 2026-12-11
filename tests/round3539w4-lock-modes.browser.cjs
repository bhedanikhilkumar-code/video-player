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
    // set a PIN through the app's own control
    await p.evaluate(() => {
      const b = document.getElementById('lockSetBtn288');
      const d = b ? b.closest('details') : null;
      if (d && !d.open) d.querySelector('summary').click();
      b.click();
    });
    await p.waitForTimeout(400);
    await p.evaluate(() => {
      const a = document.getElementById('lockIn1'), b = document.getElementById('lockIn2');
      a.value = '1234'; a.dispatchEvent(new Event('input', { bubbles: true }));
      b.value = '1234'; b.dispatchEvent(new Event('input', { bubbles: true }));
      document.getElementById('lockOkBtn288').click();
    });
    await p.waitForTimeout(600);
    await p.evaluate(() => { const b = document.getElementById('lockNowBtn288'); if (b) b.click(); });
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

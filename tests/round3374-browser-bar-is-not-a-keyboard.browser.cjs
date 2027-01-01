// Round 3374: a collapsing browser bar is not an on-screen keyboard.
// On a phone the gap between the layout viewport and the visual viewport is not only the
// keyboard: with the URL bar showing, iOS Safari reports a visual viewport 60-110px shorter
// than innerHeight. The toast and the dialog card measured that gap as a keyboard, so with
// the bar up every note floated a bar's height above the bottom edge and every dialog was
// padded up by the same amount. A software keyboard is at least 216px tall, so a gap under
// 120px is the bar: it must leave both of them alone.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, errors }) => {
  await p.setViewportSize({ width: 390, height: 844 });
  await p.waitForTimeout(200);
  const fake = (inner, visual) => p.evaluate(([ih, vh]) => {
    const set = (name, value) => { try { Object.defineProperty(window, name, { configurable: true, get: () => value }); } catch (e) {} };
    set('innerHeight', ih);
    try {
      Object.defineProperty(window.visualViewport, 'height', { configurable: true, get: () => vh });
      Object.defineProperty(window.visualViewport, 'offsetTop', { configurable: true, get: () => 0 });
    } catch (e) {
      try { Object.defineProperty(window, 'visualViewport', { configurable: true, value: { height: vh, offsetTop: 0, addEventListener() {}, removeEventListener() {} } }); } catch (e2) {}
    }
    return { inner: window.innerHeight, vh: window.visualViewport.height };
  }, [inner, visual]);
  const kbVar = () => p.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--vp-kb').trim());
  const toastBottom = () => p.evaluate(() => Math.round(document.getElementById('vpToast').getBoundingClientRect().bottom));

  // A 390x844 phone with the URL bar showing: the visual viewport is 764 tall.
  const a = await fake(844, 764);
  assert.equal(a.inner, 844, 'the layout viewport was faked (' + JSON.stringify(a) + ')');
  assert.equal(a.vh, 764, 'the visual viewport was faked (' + JSON.stringify(a) + ')');
  await p.evaluate(() => window.toast('Saved to your library'));
  // w8-guardrepair-sleep: the note has to be painted before its bottom edge means anything.
  await p.waitForFunction(()=>{const t=document.getElementById('vpToast');return !!t&&Number(getComputedStyle(t).opacity)>0.9;},null,{polling:100,timeout:8000}).catch(()=>{});
  assert.equal(await kbVar(), '0px', 'a browser bar does not lift the toast (' + (await kbVar()) + ')');
  assert.ok(await toastBottom() >= 820, 'the toast stays on the bottom edge with the bar up (' + (await toastBottom()) + ')');

  // The same phone with the software keyboard open: the visual viewport is 444 tall.
  await fake(844, 444);
  await p.evaluate(() => window.toast('Saved to your library'));
  // w8-guardrepair-sleep: the note's paint is not the thing being measured here - the keyboard inset is. Wait for the
  // app to write --vp-kb, bounded, and let the assertion say what it actually read.
  await p.waitForFunction(()=>getComputedStyle(document.documentElement).getPropertyValue('--vp-kb').trim()!=='0px',null,{polling:100,timeout:8000}).catch(()=>{});
  await p.waitForTimeout(120);
  assert.equal(await kbVar(), '400px', 'a real keyboard still lifts the toast (' + (await kbVar()) + ')');
  const b = await toastBottom();
  assert.ok(b >= 415 && b <= 435, 'the toast sits just above a 400px keyboard (' + b + ')');
  assert.deepEqual(errors, []);
  console.log('PASS a browser bar leaves the toast alone and a real keyboard still lifts it');
});

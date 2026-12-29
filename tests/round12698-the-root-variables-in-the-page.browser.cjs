// Round 12698 (w15): the six root variable writes in index.html go through one door that skips an unchanged value.
//
// A custom property on documentElement inherits, so every write re-styles the whole page. index.html's own inline script had
// six of them - --vp-pill-kb, --vp-pill-h, --vp-look, --vp-fx, --vp-fy, --vp-z - and they write on every visual-viewport
// resize, every pill resize and every repaint of the picture controls, whether or not the value changed.
const assert = require('node:assert');
const harness = require('./round538-harness.cjs');

harness(async ({ p, c, boot }) => {
  await boot();

  const r = await p.evaluate(async () => {
    const st = document.documentElement.style;
    const log = [];
    const sp = CSSStyleDeclaration.prototype.setProperty;
    CSSStyleDeclaration.prototype.setProperty = function (k, v) {
      if (this === st && String(k).indexOf('--vp-') === 0) log.push({ k: String(k), v: String(v), noop: this.getPropertyValue(k) === String(v) });
      return sp.call(this, k, v);
    };
    const kbSet = (h) => {
      Object.defineProperty(window.visualViewport, 'height', { configurable: true, get: () => window.innerHeight - h });
      Object.defineProperty(window.visualViewport, 'offsetTop', { configurable: true, get: () => 0 });
      window.visualViewport.dispatchEvent(new Event('resize'));
    };
    kbSet(300);
    await new Promise((res) => setTimeout(res, 200));
    log.length = 0;
    kbSet(300);
    await new Promise((res) => setTimeout(res, 200));
    const secondPass = log.slice();
    CSSStyleDeclaration.prototype.setProperty = sp;
    // the four writes the pill path never touches are covered by the source half
    const html = await (await fetch('/index.html')).text();
    return {
      writes: secondPass.map((x) => x.k + '=' + x.v),
      noops: secondPass.filter((x) => x.noop).map((x) => x.k + '=' + x.v),
      pillKb: st.getPropertyValue('--vp-pill-kb'),
      rawRootWrites: (html.match(/documentElement\.style\.setProperty\("--vp-/g) || []).length,
      rawFlipWrites: (html.match(/r\.setProperty\("--vp-f/g) || []).length
    };
  });

  assert.equal(r.rawRootWrites, 0, 'index.html still writes a root custom property directly ' + r.rawRootWrites + ' time(s)');
  assert.equal(r.rawFlipWrites, 0, 'index.html still writes --vp-fx/--vp-fy through a direct setProperty ' + r.rawFlipWrites + ' time(s)');
  assert.equal(r.pillKb, '300px', 'a 300px keyboard did not reach --vp-pill-kb: ' + JSON.stringify(r.pillKb));
  assert.deepEqual(r.noops, [], 'a second visual-viewport resize with nothing changed still wrote ' + r.noops.length + ' no-op value(s): ' + r.noops.join(', '));

  console.log('PASS round12698: no direct root variable writes remain in index.html, --vp-pill-kb still reaches the root at ' + r.pillKb + ', and a repeated resize wrote ' + r.writes.length + ' value(s) and none of them a no-op');
}).catch((e) => { console.error('FAIL ' + e.message); process.exit(1); });

// Round 8376 (worker 4): every visible control keeps a hit area of at least 24 by 24.
//
// WCAG 2.5.8 (Target Size, Minimum, AA in 2.2) asks for 24x24 CSS pixels, and unlike the app's own 44px line it is a floor
// rather than a preference: below it a control is not reliably hittable with a thumb. The app's 44px rule is met by width
// on most rows and missed by height (78 buttons and 30 selects measure 40px tall with the setting off), which is a
// judgement call for the design; 24 is not a judgement call.
//
// Measured on the tree this guard was written on: 154 visible controls have a hit area under 44x44, and 0 of them fall
// under 24 in either dimension. The 44px figure is not asserted here - it is a preference the lane has argued about in
// other rounds, and a guard that fails on a deliberate 40px row would be a guard nobody could keep green. What is asserted
// is the floor, with a negative control that injects a 16px button and requires the collector to catch it.
const assert = require('node:assert');

require('./round538-harness.cjs')(async ({ p, origin }) => {
  await p.setViewportSize({ width: 390, height: 844 });
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true, theme: 'light' }));
  });
  await p.goto(origin + '?cb=r8376', { waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__vpMainOk325);
  await p.waitForTimeout(700);
  await p.evaluate(() => {
    document.documentElement.classList.add('low-fx');
    document.documentElement.style.scrollBehavior = 'auto';
    document.querySelectorAll('details').forEach((d) => { d.open = true; });
    document.querySelectorAll('.sec-collapsed').forEach((s) => s.classList.remove('sec-collapsed'));
  });
  await p.waitForTimeout(600);

  await p.evaluate(() => {
    window.__r8376Collect = function () {
      const SEL = 'button,a[href],input:not([type=hidden]),select,textarea,[role="button"],[tabindex="0"]';
      const rendered = (e) => {
        if (e.closest('[hidden]')) return false;
        if (typeof e.checkVisibility === 'function' && !e.checkVisibility()) return false;
        return e.getClientRects().length > 0;
      };
      const visible = (e) => {
        let op = 1, node = e;
        while (node && node !== document.documentElement) { op = Math.min(op, parseFloat(getComputedStyle(node).opacity)); node = node.parentElement; }
        return op >= 0.9;
      };
      const small = [];
      let checked = 0;
      for (const e of document.querySelectorAll(SEL)) {
        if (!rendered(e) || !visible(e)) continue;
        const r = e.getBoundingClientRect();
        if (!r.width || !r.height) continue;
        checked += 1;
        // The hit area a finger gets is the label that wraps the control when there is one, not the 24px box inside it.
        const lab = e.closest('label');
        const hit = lab ? lab.getBoundingClientRect() : r;
        if (hit.width >= 24 && hit.height >= 24) continue;
        let path = e.tagName.toLowerCase();
        if (e.id) path += '#' + e.id;
        else if (e.className && typeof e.className === 'string') path += '.' + e.className.trim().split(/\s+/).slice(0, 2).join('.');
        small.push(path + ' hit ' + Math.round(hit.width) + 'x' + Math.round(hit.height));
      }
      return { checked, small };
    };
  });

  const live = await p.evaluate(() => window.__r8376Collect());
  console.log('  checked ' + live.checked + ' visible controls, ' + live.small.length + ' under 24x24');
  for (const s of live.small.slice(0, 12)) console.log('    SMALL ' + s);
  assert.ok(live.checked > 50, 'the collector found fewer than fifty visible controls, so it is not measuring the page');
  assert.deepStrictEqual(live.small, [],
    'no visible control may have a hit area under 24x24, which is the WCAG 2.5.8 floor and not a preference');

  // Negative control: a 16x16 button must be reported by the same collector, or the pass above proves nothing.
  const armed = await p.evaluate(() => {
    const b = document.createElement('button');
    b.id = 'r8376Probe';
    b.textContent = 'x';
    b.style.cssText = 'position:fixed;left:8px;top:8px;width:16px;height:16px;padding:0;border:0';
    document.body.appendChild(b);
    const out = window.__r8376Collect().small.filter((s) => s.indexOf('r8376Probe') >= 0);
    b.remove();
    return out;
  });
  console.log('  negative control: ' + JSON.stringify(armed));
  assert.deepStrictEqual(armed, ['button#r8376Probe hit 16x16'],
    'the collector must report an injected 16x16 button, otherwise it cannot see a small target');

  console.log('PASS: every visible control keeps a hit area of at least 24x24, and an injected 16px button proves the ' +
    'measurement can see one');
});

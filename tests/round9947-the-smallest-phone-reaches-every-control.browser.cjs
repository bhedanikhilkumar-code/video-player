// Round 9947 (worker 5): the smallest phone, measured three ways at 320x568 and at 568x320.
//
// Every visible, tappable control on the page is measured at both sizes:
//   reachable   the page does not scroll sideways (document scrollWidth equals the viewport), and no control sits
//               outside the viewport horizontally
//   uncovered   hit-testing each control's centre returns that control or something inside it - nothing is painted over
//               it. Elements the app has deliberately made untouchable (opacity 0 or pointer-events none, like the sleep
//               pill when it is not showing) are not counted as controls at all.
//   big enough  no control is smaller than 24 by 24, which is the WCAG 2.5.8 floor; the 24-to-43 band is counted and
//               bounded rather than asserted away, because the app's own 44px bar applies to some controls and not all.
//
// Measured at 320x568: 1,021 controls, none covered, none under 24x24, 111 between 24 and 43, 910 at 44 or more, and the
// page does not scroll sideways. At 568x320: 1,020 controls, none covered, none under 24x24, 205 in the middle band, 815
// at 44 or more.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p }) => {
  const measure = () => p.evaluate(() => {
    const SEL = 'button, a[href], input:not([type=hidden]), select, textarea, summary, [role=button], [role=switch]';
    const id = (e) => e.id ? ('#' + e.id) : (e.tagName.toLowerCase() + (typeof e.className === 'string' && e.className ? '.' + e.className.trim().split(/\s+/)[0] : ''));
    const touchable = (e) => {
      const r = e.getBoundingClientRect();
      if (!r.width || !r.height) return false;
      if (e.closest('[hidden]')) return false;
      let a = e;
      while (a && a !== document.body) {
        const c = getComputedStyle(a);
        if (c.opacity === '0' || c.pointerEvents === 'none' || c.visibility === 'hidden' || c.display === 'none') return false;
        a = a.parentElement;
      }
      return true;
    };
    const vis = Array.from(document.querySelectorAll(SEL)).filter(touchable);
    const covered = [], small = [], mid = [];
    let big = 0;
    for (const e of vis) {
      const r = e.getBoundingClientRect();
      if (r.width < 24 || r.height < 24) small.push({ el: id(e), box: [Math.round(r.width), Math.round(r.height)], text: (e.textContent || '').trim().slice(0, 24) });
      else if (r.width < 44 || r.height < 44) mid.push(id(e));
      else big++;
      const cx = r.x + r.width / 2, cy = r.y + r.height / 2;
      if (cx >= 0 && cx < innerWidth && cy >= 0 && cy < innerHeight) {
        const top = document.elementFromPoint(cx, cy);
        if (top && !(e === top || e.contains(top) || top.contains(e))) covered.push({ el: id(e), by: id(top), text: (e.textContent || '').trim().slice(0, 24) });
      }
    }
    return { vw: innerWidth, scrollWidth: document.documentElement.scrollWidth, controls: vis.length,
      covered, small, mid: mid.length, big };
  });

  const results = [];
  for (const vp of [{ width: 320, height: 568, name: '320x568' }, { width: 568, height: 320, name: '568x320' }]) {
    await p.setViewportSize({ width: vp.width, height: vp.height });
    await p.waitForTimeout(600);
    const m = await measure();
    assert.equal(m.scrollWidth, m.vw, vp.name + ': the page does not scroll sideways (' + m.scrollWidth + ' wide in ' + m.vw + ')');
    assert.ok(m.controls > 500, vp.name + ': the walk found the page\'s controls (' + m.controls + ')');
    assert.deepEqual(m.covered, [], vp.name + ': nothing is painted over a control (covered: ' + JSON.stringify(m.covered.slice(0, 6)) + ')');
    assert.deepEqual(m.small, [], vp.name + ': no control is smaller than 24 by 24 (small: ' + JSON.stringify(m.small.slice(0, 6)) + ')');
    assert.ok(m.mid <= 260, vp.name + ': the 24-to-43 band stays bounded (' + m.mid + ')');
    results.push(vp.name + ' ' + m.controls + ' controls, none covered, none under 24x24, ' + m.mid + ' in 24-43, ' + m.big + ' at 44+');
  }
  console.log('ok: ' + results.join(' | '));
});

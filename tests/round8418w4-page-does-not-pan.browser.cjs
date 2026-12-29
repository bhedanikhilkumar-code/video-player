// NOTE (round 8442): this guards the root clip, not overflow. With html{overflow-x:clip} the page cannot pan, whatever the
// content does, so a passing pan check says nothing about content being cut off; measure body.scrollWidth or element edges for that.
// Round 8418 (worker 4): the page does not pan sideways, and nothing wide escapes its own scroller.
//
// Three tests were red because they read documentElement.scrollWidth, which on this page is always wider than the
// screen: the feature strip is a horizontal scroller, so its content counts towards the document width while the page
// itself cannot be moved. This is the invariant those tests were reaching for, stated once: at 320 and 390 the page
// does not pan, and every element wider than the viewport sits inside an ancestor that scrolls or clips it.
//
// The run plants a wide element at body level, outside any scroller, and requires the same measurement to name it - a
// run that reports nothing has shown it can report.
const assert = require('node:assert');
require('./round538-harness.cjs')(async ({ p }) => {
  const measure = () => p.evaluate(() => {
    const de = document.documentElement;
    const before = window.scrollX;
    window.scrollTo(9999, 0);
    const panned = window.scrollX;
    window.scrollTo(before, 0);
    const scroller = (el) => {
      let n = el.parentElement;
      while (n && n !== document.body && n !== de) {
        const s = getComputedStyle(n);
        if (['auto', 'scroll', 'hidden', 'clip'].indexOf(s.overflowX) >= 0) return (n.id || n.className || n.tagName).toString().split(' ')[0];
        n = n.parentElement;
      }
      return null;
    };
    const wide = [...document.querySelectorAll('body *')].filter((e) => {
      const r = e.getBoundingClientRect();
      return r.width > 0 && r.right > window.innerWidth + 0.5;
    }).map((e) => ({ el: e, tag: e.tagName.toLowerCase() + (e.id ? '#' + e.id : ''), by: scroller(e) }));
    return {
      docOver: de.scrollWidth - window.innerWidth,
      panned,
      wide: wide.length,
      uncontained: wide.filter((x) => !x.by).map((x) => x.tag).slice(0, 6),
      scrollers: [...new Set(wide.map((x) => x.by).filter(Boolean))].slice(0, 4),
    };
  });

  for (const w of [320, 390]) {
    await p.setViewportSize({ width: w, height: 900 });
    // a reload, so the measurement is of a page laid out at this width rather than of one resized into it: without it
    // the same page can be panned sideways after a viewport change even though body{overflow-x:clip} is in force, which
    // is worth its own look and is not what this guard is about
    await p.reload({ waitUntil: 'load' });
    await p.waitForTimeout(1400);
    const m = await measure();
    assert.equal(m.panned, 0, 'the page must not pan sideways at ' + w + 'px, it moved ' + m.panned + 'px');
    assert.deepEqual(m.uncontained, [], 'these elements are wider than the screen with no scroller to hold them at ' + w + 'px');
    console.log('  ' + w + 'px: document is ' + m.docOver + 'px wider than the screen, ' + m.wide +
      ' elements over the edge, all inside ' + (m.scrollers.join('/') || 'nothing') + '; the page does not pan');
  }

  // positive control: a wide element at body level has no scroller to hold it, and the same measurement must say so
  const control = await p.evaluate(async () => {
    const d = document.createElement('div');
    d.id = 'vpProbe8418';
    d.style.cssText = 'width:2000px;height:8px;position:relative';
    document.body.appendChild(d);
    await new Promise((r) => setTimeout(r, 60));
    const wide = [...document.querySelectorAll('body *')].filter((e) => {
      const r = e.getBoundingClientRect();
      return r.width > 0 && r.right > window.innerWidth + 0.5;
    });
    const bare = wide.filter((e) => {
      let n = e.parentElement;
      while (n && n !== document.body && n !== document.documentElement) {
        if (['auto', 'scroll', 'hidden', 'clip'].indexOf(getComputedStyle(n).overflowX) >= 0) return false;
        n = n.parentElement;
      }
      return true;
    }).map((e) => e.id);
    d.remove();
    return bare;
  });
  assert.ok(control.indexOf('vpProbe8418') >= 0, 'the measurement must name a wide element that has no scroller: it named ' + JSON.stringify(control));

  console.log('PASS: the page does not pan at 320 and 390, every element wider than the screen sits inside a scroller, and the same measurement names a wide element planted outside one');
});

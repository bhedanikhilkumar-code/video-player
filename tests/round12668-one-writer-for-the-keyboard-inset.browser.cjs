// Round 12668 (w15): --vp-kb has one writer, and it writes only when the keyboard height changed.
//
// --vp-kb is inherited, so every write re-styles the whole page. It had two writers: the visual-viewport fit, which set the
// property and html.vp-kb-open, and the note's own paint, which recomputed the same number and wrote the property again
// without the class. This guard counts the writes, and proves the one reader that would notice a stale value still works:
// the focusin nudge reads --vp-kb back and bails at 0, so a field under the keyboard must still be scrolled clear of it.
const assert = require('node:assert');
const harness = require('./round538-harness.cjs');

harness(async ({ p, c, boot }) => {
  await boot();
  const r = await p.evaluate(() => {
    const root = document.documentElement;
    const st = root.style;
    const patch = () => {
      const sp = CSSStyleDeclaration.prototype.setProperty;
      const log = [];
      CSSStyleDeclaration.prototype.setProperty = function (k, v) { if (this === st && k === '--vp-kb') log.push(String(v)); return sp.call(this, k, v); };
      return { log, restore: () => { CSSStyleDeclaration.prototype.setProperty = sp; } };
    };
    // A keyboard of a known height, the way the page sees one: the visual viewport shrinks and says so.
    const kbSet = (h) => {
      Object.defineProperty(window.visualViewport, 'height', { configurable: true, get: () => window.innerHeight - h });
      Object.defineProperty(window.visualViewport, 'offsetTop', { configurable: true, get: () => 0 });
      window.visualViewport.dispatchEvent(new Event('resize'));
    };
    const out = {};
    kbSet(300);
    out.kb = st.getPropertyValue('--vp-kb');
    out.cls = root.classList.contains('vp-kb-open');

    // the same keyboard height, asked twice: the second ask must write nothing
    let q = patch();
    if (window.__vpKbFit7541) { window.__vpKbFit7541(); window.__vpKbFit7541(); }
    out.repeatWrites = q.log.slice();
    q.restore();

    // a note: it asks the one writer, so it must not put a second write on the property
    q = patch();
    if (window.vpToastUndo) window.vpToastUndo('Saved', function () {}, 'Undo');
    out.noteWrites = q.log.slice();
    q.restore();

    // the trap: the focusin nudge reads --vp-kb back and must still move a field clear of the keyboard
    const wrap = document.createElement('div');
    wrap.style.cssText = 'position:fixed;top:500px;left:0;right:0;height:120px;overflow:auto';
    const tall = document.createElement('div');
    tall.style.cssText = 'height:400px';
    const field = document.createElement('input');
    field.type = 'text';
    wrap.appendChild(tall); wrap.appendChild(field);
    document.body.appendChild(wrap);
    const before = wrap.scrollTop;
    field.focus();
    out.nudge = wrap.scrollTop - before;
    out.limit = window.innerHeight - 300;
    out.fieldBottom = Math.round(field.getBoundingClientRect().bottom);
    field.blur(); wrap.remove();

    kbSet(0);
    out.kbAfter = st.getPropertyValue('--vp-kb');
    out.clsAfter = root.classList.contains('vp-kb-open');
    return out;
  });

  assert.equal(r.kb, '300px', 'a 300px keyboard did not reach --vp-kb: ' + JSON.stringify(r.kb));
  assert.ok(r.cls, 'a 300px keyboard did not mark html.vp-kb-open');
  assert.equal(r.repeatWrites.length, 0, 'asking for the same keyboard height wrote the property again: ' + JSON.stringify(r.repeatWrites));
  assert.equal(r.noteWrites.length, 0, 'a note wrote --vp-kb a second time: ' + JSON.stringify(r.noteWrites));
  assert.ok(r.nudge > 0, 'the focusin nudge no longer moves a field clear of the keyboard (scroll ' + r.nudge + ', field bottom ' + r.fieldBottom + ' against a ' + r.limit + 'px limit)');
  assert.equal(r.kbAfter, '0px', 'closing the keyboard did not put --vp-kb back to 0: ' + JSON.stringify(r.kbAfter));
  assert.ok(!r.clsAfter, 'closing the keyboard left html.vp-kb-open on');

  console.log('PASS round12668: --vp-kb and html.vp-kb-open move together on one write (' + r.kb + ' with the keyboard up, ' + r.kbAfter + ' with it down), a repeated ask and a note both write nothing, and the focusin nudge still scrolls a field ' + r.nudge + 'px clear of a ' + r.limit + 'px limit');
}).catch((e) => { console.error('FAIL ' + e.message); process.exit(1); });

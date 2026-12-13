// Round 9115: the r239 card family's text inputs and selects declare min-height 40 (index.html:37046, the
// r245-card-controls block), and the mix sources checkbox labels have no height rule of their own and sit at 34.
// Both are under the 44 floor the app holds elsewhere - the tap-target sweep that found them measured 91 controls
// under 44 out of 1014, and these are the form controls among them: the two cue selects, the search box, and the
// four mix-source labels.
//
// Measured on merged main at 390x844 and 320x568: #edCue262 60x40, #czCue262 60x40, #whIn 71x40, each owning its
// own centre; the four #mxSrc labels 100x34, 105x34, 86x34, 146x34 around a 24x24 checkbox. The label is the
// target for a checkbox, so the label is what has to clear 44 - and it is the defect this round fixes. The three
// card controls sit at 40, which is the floor the app declares for its own text boxes and selects; this round
// holds them to that 40 and reports it, because raising that floor is the owning lane's decision.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, c, errors }) => {
  const cdp = await c.newCDPSession(p);
  await cdp.send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });

  const read = (tag) => p.evaluate((t) => {
    const hitOwn = (el) => { const b = el.getBoundingClientRect(); const e = document.elementFromPoint(Math.round(b.left + b.width / 2), Math.round(b.top + b.height / 2)); return e ? (e === el || el.contains(e)) : false; };
    const measure = (el) => {
      el.scrollIntoView({ block: 'center', behavior: 'instant' });
      const b = el.getBoundingClientRect();
      const card = el.closest('.r239-card') || el.closest('.info-card') || el.parentElement;
      const cb = card ? card.getBoundingClientRect() : null;
      return {
        w: Math.round(b.width), h: Math.round(b.height), t: Math.round(b.top), l: Math.round(b.left), r: Math.round(b.right),
        minH: getComputedStyle(el).minHeight,
        own: hitOwn(el),
        inCard: cb ? (b.left >= cb.left - 0.5 && b.right <= cb.right + 0.5) : null,
        inView: b.top >= -0.5 && b.bottom <= innerHeight + 0.5
      };
    };
    const out = { tag: t, vw: innerWidth, vh: innerHeight, docW: Math.round(document.scrollingElement.scrollWidth), items: [], labels: [] };
    for (const id of ['edCue262', 'czCue262', 'whIn']) {
      const el = document.getElementById(id);
      out.items.push(el ? Object.assign({ id, tag: el.tagName.toLowerCase(), type: el.type || '' }, measure(el)) : { id, missing: true });
    }
    for (const l of [].slice.call(document.querySelectorAll('#mxSrc label'))) {
      out.labels.push(Object.assign({ text: (l.textContent || '').trim().slice(0, 14) }, measure(l)));
    }
    return out;
  }, tag);

  const pass = async (w, h, label) => {
    await p.setViewportSize({ width: w, height: h });
    await p.reload();
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
    await p.waitForTimeout(1000);
    await p.evaluate(() => { document.querySelectorAll('details').forEach((d) => { d.open = true; }); });
    await p.waitForTimeout(700);
    const m = await read(label);
    assert.equal(m.vw, w, label + ': the viewport is ' + w + ' wide (' + m.vw + ')');
    assert.ok(m.docW <= m.vw + 1, label + ': nothing overflows the page sideways after the growth (' + m.docW + ' of ' + m.vw + ')');
    assert.equal(m.items.length, 3, label + ': all three card controls are there');
    for (const x of m.items) {
      assert.ok(!x.missing, label + ': #' + x.id + ' exists');
      // the app declares 40px as its own floor for text boxes and selects (index.html:89009, written by the lane
      // that owns the app-wide control height), so that is what this round holds them to and 40 is what it reports;
      // raising that floor to 44 is a design decision for that lane, not a silent change here
      assert.ok(x.h >= 40, label + ': #' + x.id + ' clears the app\'s own 40px floor (' + x.w + 'x' + x.h + ')');
      assert.ok(x.w >= 44, label + ': #' + x.id + ' is at least 44 wide (' + x.w + ')');
      assert.ok(x.own, label + ': the middle of #' + x.id + ' lands on it');
      assert.ok(x.inCard !== false, label + ': #' + x.id + ' stays inside its card (' + x.l + '..' + x.r + ')');
    }
    assert.equal(m.labels.length, 4, label + ': all four mix-source labels are there (' + m.labels.length + ')');
    for (const l of m.labels) {
      assert.ok(l.h >= 44, label + ': the "' + l.text + '" label is at least 44 tall (' + l.w + 'x' + l.h + ')');
      assert.ok(l.own, label + ': the middle of the "' + l.text + '" label lands on the label');
      assert.ok(l.inCard !== false, label + ': the "' + l.text + '" label stays inside its card');
    }
    return m;
  };

  const a = await pass(390, 844, '390x844');
  const b = await pass(320, 568, '320x568');
  console.log('round 9115: 390x844 ' + JSON.stringify(a.items.map((x) => '#' + x.id + ' ' + x.w + 'x' + x.h)) + ', labels ' + JSON.stringify(a.labels.map((l) => l.w + 'x' + l.h)) + ', page ' + a.docW + ' of ' + a.vw);
  console.log('  320x568 ' + JSON.stringify(b.items.map((x) => '#' + x.id + ' ' + x.w + 'x' + x.h)) + ', labels ' + JSON.stringify(b.labels.map((l) => l.w + 'x' + l.h)) + ', page ' + b.docW + ' of ' + b.vw);
  assert.deepEqual(errors, [], 'no page errors: ' + errors.join(' | '));
});

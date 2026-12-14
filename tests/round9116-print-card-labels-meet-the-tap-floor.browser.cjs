// Round 9116: the print card ("My video lists") builds one checkbox label per list, and each label carries an
// inline display:block and no height rule of its own - 34px tall around a 24x24 checkbox, the same shape as the mix
// sources row round 9115 fixed. The inline style is what kept a stylesheet rule off them.
//
// The label is the target for a checkbox, so the property is: each label is at least 44 tall, its middle lands on
// the label, and pressing that middle actually ticks the box inside it.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, c, errors }) => {
  const cdp = await c.newCDPSession(p);
  await cdp.send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });

  // Round 8423: the first-run card is not one card. #lp360 is a fixed, full-viewport language chooser (z-index 10010)
  // that covers everything, and dismissing it reveals a welcome tour card sitting over the same content. Both are meant
  // to be there on a fresh profile; the failures these files were hiding were measurements taken through them.
  const dismissFirstRun = async () => {
    for (let i = 0; i < 5; i++) {
      const clicked = await p.evaluate(() => {
        const card = document.getElementById('lp360');
        if (card && getComputedStyle(card).display !== 'none') {
          const keep = [...card.querySelectorAll('button')].find((b) => /Keep English/.test(b.textContent || ''));
          if (keep) { keep.click(); return 'language'; }
        }
        const tour = [...document.querySelectorAll('.tour-card')].find((t) => {
          const r = t.getBoundingClientRect();
          return getComputedStyle(t).display !== 'none' && r.width > 0 && r.height > 0;
        });
        if (tour) {
          const go = [...tour.querySelectorAll('button')].find((b) => /Skip|Done|Got it|Close/i.test(b.textContent || ''));
          if (go) { go.click(); return 'tour'; }
        }
        return '';
      });
      await p.waitForTimeout(350);
      if (!clicked) break;
    }
    const left = await p.evaluate(() => {
      const cards = [document.getElementById('lp360'), ...document.querySelectorAll('.tour-card')];
      return cards.filter((c) => c && getComputedStyle(c).display !== 'none' && c.getBoundingClientRect().height > 0).length;
    });
    assert.equal(left, 0, 'the first-run cards are dismissed before anything is measured (' + left + ' still showing)');
  };
  const pass = async (w, h, label) => {
    await p.setViewportSize({ width: w, height: h });
    await p.reload();
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
    await p.waitForTimeout(1000);
    await dismissFirstRun();
    await p.evaluate(() => { document.querySelectorAll('details').forEach((d) => { d.open = true; }); });
    await p.waitForTimeout(800);
    const m = await p.evaluate(() => {
      const box = document.getElementById('prtChecks');
      if (!box) return { missing: true };
      box.scrollIntoView({ block: 'center', behavior: 'instant' });
      const labels = [].slice.call(box.querySelectorAll('label'));
      return {
        vw: innerWidth, vh: innerHeight, docW: Math.round(document.scrollingElement.scrollWidth),
        labels: labels.map((l) => {
          const b = l.getBoundingClientRect();
          const inp = l.querySelector('input');
          const hit = document.elementFromPoint(Math.round(b.left + b.width / 2), Math.round(b.top + b.height / 2));
          return {
            text: (l.textContent || '').trim().slice(0, 18), w: Math.round(b.width), h: Math.round(b.height),
            t: Math.round(b.top), display: getComputedStyle(l).display, minH: getComputedStyle(l).minHeight,
            own: hit ? (hit === l || l.contains(hit)) : false,
            inView: b.top >= -0.5 && b.bottom <= innerHeight + 0.5,
            type: inp ? inp.type : null, checked: inp ? inp.checked : null,
            x: Math.round(b.left + b.width / 2), y: Math.round(b.top + b.height / 2)
          };
        })
      };
    });
    assert.ok(!m.missing, label + ': the print card and its list labels are there');
    assert.ok(m.labels.length >= 3, label + ': the card lists its groups (' + m.labels.length + ')');
    const panned = await p.evaluate(() => { window.scrollTo(9999, 0); const x = window.scrollX; window.scrollTo(0, 0); return x; });
    assert.equal(panned, 0, label + ': the page does not pan sideways (moved ' + panned + 'px; the document measures ' + m.docW + ' of ' + m.vw + ' because the feature strip is a scroller)');
    for (const l of m.labels) {
      assert.equal(l.type, 'checkbox', label + ': "' + l.text + '" is a checkbox row (' + l.type + ')');
      assert.ok(l.h >= 44, label + ': the "' + l.text + '" label is at least 44 tall (' + l.w + 'x' + l.h + ')');
      assert.ok(l.own, label + ': the middle of the "' + l.text + '" label lands on the label');
      assert.ok(l.inView, label + ': the "' + l.text + '" label is on screen (' + l.t + ')');
    }
    // pressing the middle of the first label ticks the box inside it, which is what the height is for
    // Round 8423: the box may already be ticked from an earlier pass, and the coordinates from the label sweep are
    // stale after the scrolls that followed it. Untick it first, then re-measure the label's middle at the moment of the
    // press, so the assertion compares something.
    await p.evaluate(() => {
      const i = document.querySelector('#prtChecks label input');
      if (i && i.checked) i.click();
    });
    await p.waitForTimeout(150);
    // Round 8423: measure the press point at the moment of the press, on a page that has stopped moving. The card's
    // layout shrinks as the page settles (43px at 320x568 between the measurement and the touch), so a point taken a
    // moment earlier lands on whatever moved into its place - which reads as a tap target that does not work when the
    // target itself is fine. Re-scroll until the box is in view, owns its centre, and the page has held still.
    const pressPoint = async () => {
      let last = null;
      for (let i = 0; i < 10; i++) {
        const now = await p.evaluate(async () => {
          const l = document.querySelector('#prtChecks label');
          if (!l) return { missing: true };
          l.scrollIntoView({ block: 'center', behavior: 'instant' });
          await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
          const r = l.getBoundingClientRect();
          const x = Math.round(r.left + r.width / 2), y = Math.round(r.top + r.height / 2);
          const top = document.elementFromPoint(x, y);
          return { x, y, own: !!top && (top === l || l.contains(top)), inView: r.top >= 0 && r.bottom <= innerHeight,
            quiet: Math.round(r.top) + '/' + document.body.scrollHeight, checked: l.querySelector('input').checked };
        });
        if (now.missing) return now;
        if (now.inView && now.own && last && last.quiet === now.quiet) return now;
        last = now;
        await p.waitForTimeout(350);
      }
      return Object.assign({}, last, { settled: false });
    };
    const point = await pressPoint();
    assert.ok(!point.missing, label + ': the print card has a checkbox label');
    assert.equal(point.checked, false, label + ': the fixture starts with the box unticked');
    assert.ok(point.inView && point.own, label + ': the middle of the label is the label itself at the moment of the press (' + point.x + ',' + point.y + ')');
    assert.notEqual(point.settled, false, label + ': the page stopped moving before the press');
    const first = Object.assign({}, m.labels[0], { x: point.x, y: point.y, checked: point.checked });
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: first.x, y: first.y }] });
    await p.waitForTimeout(70);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await p.waitForTimeout(500);
    const after = await p.evaluate(() => {
      const l = document.querySelector('#prtChecks label');
      const i = l ? l.querySelector('input') : null;
      return i ? i.checked : null;
    });
    assert.equal(after, !first.checked, label + ': pressing the middle of "' + first.text + '" ticks its box (' + first.checked + ' -> ' + after + ')');
    return m;
  };

  const a = await pass(390, 844, '390x844');
  const b = await pass(320, 568, '320x568');
  console.log('round 9116: 390x844 labels ' + JSON.stringify(a.labels.map((l) => l.w + 'x' + l.h)) + ' display ' + a.labels[0].display + ', page ' + a.docW + ' of ' + a.vw);
  console.log('  320x568 labels ' + JSON.stringify(b.labels.map((l) => l.w + 'x' + l.h)) + ', page ' + b.docW + ' of ' + b.vw);
  assert.deepEqual(errors, [], 'no page errors: ' + errors.join(' | '));
  console.log('PASS round 9116: the four print-card labels clear 44, and pressing the middle of one ticks its box at 390x844 and 320x568, with the press point measured on a page that has stopped moving');
});

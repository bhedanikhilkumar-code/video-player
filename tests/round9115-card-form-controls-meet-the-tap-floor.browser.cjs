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

  // Round 8423: one control per evaluate, with two frames in between. Measuring three controls inside one evaluate
  // hit-tested the second one while the page was still where the first scroll left it, and reported it as covered when
  // it was not. One scroll, one settle, one measurement.
  const measureOne = async (sel, index) => {
    // Round 8423: scroll, settle, and check the scroll held before hit-testing. The card's own layout grows as the
    // page's accordions and images settle, so one scrollIntoView can leave the control above the viewport by the time
    // it is measured - which reads as "covered by something" when nothing covers it. Re-scroll until the box is in.
    const k = index === undefined ? null : index;
    for (let i = 0; i < 6; i++) {
      await p.evaluate(([s2, j]) => {
        const el = j === null ? document.querySelector(s2) : document.querySelectorAll(s2)[j];
        if (el) el.scrollIntoView({ block: 'center', behavior: 'instant' });
      }, [sel, k]);
      await p.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
      const held = await p.evaluate(([s2, j]) => {
        const el = j === null ? document.querySelector(s2) : document.querySelectorAll(s2)[j];
        if (!el) return true;
        const b = el.getBoundingClientRect();
        return b.top >= 0 && b.bottom <= innerHeight;
      }, [sel, k]);
      if (held) break;
    }
    return p.evaluate(([s2, i]) => {
      const el = i === null ? document.querySelector(s2) : document.querySelectorAll(s2)[i];
      if (!el) return { missing: true };
      const b = el.getBoundingClientRect();
      const card = el.closest('.r239-card') || el.closest('.info-card') || el.parentElement;
      const cb = card ? card.getBoundingClientRect() : null;
      const top = document.elementFromPoint(Math.round(b.left + b.width / 2), Math.round(b.top + b.height / 2));
      return {
        w: Math.round(b.width), h: Math.round(b.height), t: Math.round(b.top), l: Math.round(b.left), r: Math.round(b.right),
        minH: getComputedStyle(el).minHeight,
        own: top === el || (!!top && el.contains(top)),
        inCard: cb ? (b.left >= cb.left - 0.5 && b.right <= cb.right + 0.5) : null,
        inView: b.top >= -0.5 && b.bottom <= innerHeight + 0.5
      };
    }, [sel, index === undefined ? null : index]);
  };
  const read = async (tag) => {
    const head = await p.evaluate((t) => ({ tag: t, vw: innerWidth, vh: innerHeight, docW: Math.round(document.scrollingElement.scrollWidth) }), tag);
    const out = Object.assign(head, { items: [], labels: [] });
    for (const id of ['edCue262', 'czCue262', 'whIn']) {
      const info = await p.evaluate((i) => { const e = document.getElementById(i); return e ? { tag: e.tagName.toLowerCase(), type: e.type || '' } : null; }, id);
      const one = await measureOne('#' + id);
      out.items.push(Object.assign({ id }, info || {}, one));
    }
    const n = await p.evaluate(() => document.querySelectorAll('#mxSrc label').length);
    for (let i = 0; i < n; i++) {
      const text = await p.evaluate((k) => { const l = document.querySelectorAll('#mxSrc label')[k]; return l ? (l.textContent || '').trim().slice(0, 14) : ''; }, i);
      const one = await measureOne('#mxSrc label', i);
      out.labels.push(Object.assign({ text }, one));
    }
    return out;
  };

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
    await p.waitForTimeout(700);
    const m = await read(label);
    assert.equal(m.vw, w, label + ': the viewport is ' + w + ' wide (' + m.vw + ')');
    const panned = await p.evaluate(() => { window.scrollTo(9999, 0); const x = window.scrollX; window.scrollTo(0, 0); return x; });
    assert.equal(panned, 0, label + ': the page does not pan sideways after the growth (moved ' + panned + 'px; the document measures ' + m.docW + ' of ' + m.vw + ' because the feature strip is a scroller)');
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
  console.log('PASS round 9115: the three card controls clear the 40px floor the app declares for its own text boxes and selects, the four mix-source labels clear 44, each one owns its centre on a page that has stopped moving, and the page does not pan at 390x844 or 320x568');
});

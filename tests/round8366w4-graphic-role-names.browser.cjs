// Round 8366 (worker 4): every graphic role in the live document carries a name.
//
// The accessible-name sweep in tests/w4-measure.cjs covered focusable elements. role="img", role="progressbar",
// role="slider" and role="meter" are not focusable, so nothing in the suite asked whether they have a name - and an
// unnamed role="img" is announced by a screen reader as "image" with nothing after it, which is the whole of the
// chart's information lost. WCAG 1.1.1 wants a text alternative for anything carrying meaning.
//
// A static scan of the markup is not the measurement here. It flags 23 role="img" elements with no name attribute in
// the file, and all of the ones that matter take their name at paint time (#wkeBar and #wkBars and #wdBars each call
// setAttribute("aria-label", ...) inside their paint function), so the static count is 23 candidates and 0 defects.
// That is the third time a static reading would have shipped a wrong claim; the check below reads the document the
// person gets, with every section open.
//
// The rule it asserts is the property, not a count: every rendered element with a graphic role has an accessible name
// or is explicitly decorative (aria-hidden="true"). The counts are printed by the run, not written down here, because
// a number in a comment is a fact with an expiry date.
const assert = require('node:assert');

require('./round538-harness.cjs')(async ({ p, origin }) => {
  const fx = require('./vp-fixtures.cjs');

  await p.setViewportSize({ width: 390, height: 844 });
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true, theme: 'light' }));
    // Seed watch stats so the chart cards paint. Without data their role="img" containers stay hidden and the guard
    // would only ever look at the four or five graphic roles that happen to render on an empty library - the charts are
    // the elements that carry information, so they are the ones worth checking. Dec 2026: the 1st and 7th are weekdays,
    // the 5th is a Saturday, which is what the weekday and weekend cards need before they draw anything.
    localStorage.setItem('vp-stats.v1', JSON.stringify({ total: 3000, plays: 4, videos: {},
      days: { '2026-12-01': 600, '2026-12-05': 1200, '2026-12-07': 900 }, hours: {} }));
  });
  await p.goto(origin + '?cb=r8366', { waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__vpMainOk325);
  await p.waitForTimeout(600);
  await p.evaluate(() => { document.documentElement.classList.add('low-fx'); document.documentElement.style.scrollBehavior = 'auto'; });
  await p.setInputFiles('#lpFile', fx.clip('sample.mp4', 5));
  await p.waitForTimeout(1500);
  await p.evaluate(() => {
    document.querySelectorAll('details').forEach((d) => { d.open = true; });
    document.querySelectorAll('.sec-collapsed').forEach((s) => s.classList.remove('sec-collapsed'));
  });
  await p.waitForTimeout(700);

  // The collector is injected once and reused for the live pass and for both negative controls, so the control proves
  // the same code the assertion runs, not a second copy that might agree with itself.
  await p.evaluate(() => {
    window.__r8366Collect = function () {
      const SEL = '[role="img"],[role="progressbar"],[role="slider"],[role="meter"]';
      const rendered = (e) => {
        if (e.closest('[hidden]')) return false;
        if (typeof e.checkVisibility === 'function' && !e.checkVisibility()) return false;
        return e.getClientRects().length > 0;
      };
      const nameOf = (e) => {
        const label = (e.getAttribute('aria-label') || '').trim();
        if (label) return label;
        const by = (e.getAttribute('aria-labelledby') || '').trim();
        if (by) {
          const text = by.split(/\s+/).map((id) => { const t = document.getElementById(id); return t ? (t.textContent || '').trim() : ''; }).join(' ').trim();
          if (text) return text;
        }
        const title = (e.getAttribute('title') || '').trim();
        if (title) return title;
        const alt = (e.getAttribute('alt') || '').trim();
        if (alt) return alt;
        return (e.textContent || '').trim();
      };
      const all = [...document.querySelectorAll(SEL)];
      const live = all.filter(rendered);
      const decorative = live.filter((e) => e.getAttribute('aria-hidden') === 'true');
      const unnamed = live
        .filter((e) => e.getAttribute('aria-hidden') !== 'true')
        .filter((e) => !nameOf(e))
        .map((e) => (e.id || e.tagName.toLowerCase()) + ' [' + e.getAttribute('role') + ']');
      return { total: all.length, rendered: live.length, decorative: decorative.length, unnamed };
    };
  });

  const live = await p.evaluate(() => window.__r8366Collect());
  console.log('  live: ' + live.total + ' graphic-role elements, ' + live.rendered + ' rendered, ' +
    live.decorative + ' marked decorative, ' + live.unnamed.length + ' unnamed');
  for (const u of live.unnamed.slice(0, 12)) console.log('    UNNAMED ' + u);
  assert.deepStrictEqual(live.unnamed, [], 'every rendered graphic role needs an accessible name or aria-hidden="true"');
  assert.ok(live.rendered >= 1, 'the collector found no rendered graphic role at all, so this assertion would be vacuous');

  // Negative control, both directions. One probe carries no name and must be reported; one carries an aria-label and
  // must not be. A collector that reports nothing passes the live pass by being blind, and one that reports everything
  // passes it by being useless, so the control has to fail in one direction and stay quiet in the other.
  const armed = await p.evaluate(() => {
    const nameless = document.createElement('div');
    nameless.id = 'r8366ProbeNameless';
    nameless.setAttribute('role', 'img');
    nameless.style.cssText = 'display:block;width:40px;height:10px';
    const named = document.createElement('div');
    named.id = 'r8366ProbeNamed';
    named.setAttribute('role', 'img');
    named.setAttribute('aria-label', 'a named probe');
    named.style.cssText = 'display:block;width:40px;height:10px';
    const hidden = document.createElement('div');
    hidden.id = 'r8366ProbeDecorative';
    hidden.setAttribute('role', 'img');
    hidden.setAttribute('aria-hidden', 'true');
    hidden.style.cssText = 'display:block;width:40px;height:10px';
    document.body.append(nameless, named, hidden);
    const out = window.__r8366Collect();
    nameless.remove(); named.remove(); hidden.remove();
    return { unnamed: out.unnamed.filter((u) => u.indexOf('r8366Probe') === 0), rendered: out.rendered };
  });

  console.log('  negative control: ' + JSON.stringify(armed.unnamed));
  assert.deepStrictEqual(armed.unnamed, ['r8366ProbeNameless [img]'],
    'the collector must report the nameless probe and only the nameless probe: the named one is named, the third is aria-hidden');

  console.log('PASS: every rendered graphic role carries a name or is explicitly decorative, and the collector proves it ' +
    'reports a nameless one and leaves a named and a decorative one alone');
});

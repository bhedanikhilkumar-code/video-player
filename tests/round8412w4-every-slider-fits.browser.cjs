// Round 8412 (worker 4): every range input in the app sits inside the body that draws it.
//
// Round 8411 found the player card's six sliders 2px past their body on each side, because the browser gives a range
// input a 2px margin. This sweeps every slider in the file - found by scanning index.html, not by a hand-kept list - and
// measures each one against its own parent's content box after opening the cards they live in - the same measurement
// that found the player card's six, so the number here is comparable with that one. A planted
// slider with the old margin is measured in the same pass, so a run that reports nothing has shown it can report.
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert');

const src = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
const IDS = [...src.matchAll(/<input[^>]*type="range"[^>]*>/g)]
  .map((m) => (m[0].match(/id="([^"]+)"/) || [])[1])
  .filter(Boolean);

require('./round538-harness.cjs')(async ({ p }) => {
  await p.setViewportSize({ width: 320, height: 900 });
  await p.waitForTimeout(1600);
  const measured = await p.evaluate(() => {
    // every range input on the page, by position, so the three without an id are measured too
    const ids = [...document.querySelectorAll('input[type=range]')].map((el, i) => (el.id || 'range#' + i));
    // open every card the sliders live in: the app does the same when a video loads
    ids.forEach((id) => {
      let n = document.getElementById(id);
      while (n && n !== document.body) { if (n.hidden) n.hidden = false; n = n.parentElement; }
    });
    const box = (el) => {
      const r = el.getBoundingClientRect();
      const a = el.parentElement;
      if (!a) return { id: el.id, noParent: true };
      const ar = a.getBoundingClientRect(), as = getComputedStyle(a);
      const left = ar.left + parseFloat(as.paddingLeft);
      const right = ar.right - parseFloat(as.paddingRight);
      return {
        id: el.id,
        width: Math.round(r.width),
        parent: a.id || a.className || a.tagName.toLowerCase(),
        leftPast: Math.round((left - r.left) * 100) / 100,
        rightPast: Math.round((r.right - right) * 100) / 100,
        clipped: a.scrollWidth - a.clientWidth,
      };
    };
    const rows = ids.map((id, i) => {
      const el = document.getElementById(id) || document.querySelectorAll('input[type=range]')[i];
      if (!el) return { id, missing: true };
      const b = box(el);
      // a slider whose box is zero wide is not laid out at all (its card is display:none at this width), and a
      // measurement of nothing is not a pass - it is counted separately below
      if (!b.noParent && b.width < 1) return { id, notLaidOut: true };
      return b;
    });
    // positive control: a copy of the first slider, put back to the old 2px margin, inside the same parent
    const first = document.querySelector('input[type=range]');
    const host = first.parentElement;
    const probe = first.cloneNode(true);
    probe.id = 'vpProbe8412';
    probe.style.marginInline = '2px';
    host.appendChild(probe);
    const control = box(probe);
    probe.remove();
    return { rows, control };
  });

  // more sliders exist on the page than in the markup: several cards build theirs at runtime
  assert.ok(measured.rows.length >= IDS.length, 'every slider in the file was measured (' + measured.rows.length + ' on the page, ' + IDS.length + ' in the markup)');
  assert.ok(measured.control.rightPast > 0.5 || measured.control.leftPast > 0.5,
    'the measurement must see a slider that carries the old margin - it reported ' + JSON.stringify(measured.control));

  const bad = measured.rows.filter((r) => !r.missing && !r.noParent && !r.notLaidOut && (r.leftPast > 0.5 || r.rightPast > 0.5 || r.clipped > 0));
  const missing = measured.rows.filter((r) => r.missing).map((r) => r.id);
  const unlaid = measured.rows.filter((r) => r.notLaidOut).map((r) => r.id);
  console.log('  ' + measured.rows.length + ' sliders in the file: ' + (measured.rows.length - missing.length - unlaid.length) +
    ' laid out and measured, ' + unlaid.length + ' not laid out at 320px' + (unlaid.length ? ' (' + unlaid.join(', ') + ')' : '') +
    (missing.length ? ', ' + missing.length + ' not on the page (' + missing.join(', ') + ')' : '') +
    '; control with the old margin: ' + measured.control.rightPast + 'px past');
  if (bad.length) {
    bad.forEach((r) => console.error('   ' + r.id + ' in ' + r.parent + ': ' + r.rightPast + 'px past, ' + r.clipped + 'px to clip'));
  }
  assert.equal(bad.length, 0, bad.length + ' sliders sit outside the box that draws them');
  console.log('PASS: all ' + (measured.rows.length - missing.length - unlaid.length) + ' sliders that are laid out at 320px sit inside the body that draws them, and the same measurement catches a slider put back to the old 2px margin');
});

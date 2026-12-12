// Round 9164: every control on the page is reachable through the feature finder, or says why not.
//
// Two rounds found the same gap by hand - the own-subtitles switch (9161) and the local caption size
// row (9163) - so this is the diff that found them, run across the whole page: every control with an
// id must be a finder target itself, sit inside one (so the entry scrolls the reader to its row),
// or be declared in tests/finder-gaps-allow.cjs with a reason.
//
// The finder's selectors are read from index.html at run time, so an entry added there counts without
// touching this file; the allow list is the only place a gap can be declared, and it asks for a reason.
//
// This looks at every control in the document at load, rendered or not. Round 9165 dropped the
// rendered-only filter that used to be here: a control that is hidden until something else runs was
// invisible to the guard, which is most of the caption and gallery tools.
//
// What this still cannot do, measured rather than assumed: #subOff314 sits inside #ctl-subs, which is
// a finder target, so "sits inside one" covers it whether or not an entry names the switch itself -
// this guard passes on de15465^1, the commit before 9161 fixed that gap. Requiring each control to be
// its own target does reproduce it, but most controls on this page sit inside a group row rather than
// being targets themselves, so that rule declares the page rather than guarding it. The gap stays
// covered the way it was found: by the pin that drives the control (9161, 9163), not by this scan.
//
// Mutation check: drop a surface from the allow list and the guard names its controls.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const ALLOW = require('./finder-gaps-allow.cjs');

const src = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
const selectors = Array.from(new Set(
  Array.from(src.matchAll(/\[\s*"[^"]{2,60}"\s*,\s*"[^"]{5,200}"\s*,\s*"(#[A-Za-z0-9_-]+)"\s*\]/g), (m) => m[1])
));
assert.ok(selectors.length > 1000, 'the finder table was read (' + selectors.length + ' selectors)');

require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await boot();
  await p.evaluate(() => { document.querySelectorAll('details').forEach((d) => { d.open = true; }); });
  await p.waitForTimeout(600);
  const out = await p.evaluate((sels) => {
    const targets = sels.map((s) => document.querySelector(s)).filter(Boolean);
    const inside = (el) => targets.some((t) => t === el || t.contains(el));
    const gaps = [];
    const seen = new Set();
    let controls = 0;
    document.querySelectorAll('button, input, select, textarea').forEach((el) => {
      if (!el.id || seen.has(el.id)) return;
      seen.add(el.id);
      controls += 1;
      if (inside(el)) return;
      let surface = '';
      let n = el.parentElement;
      while (n) { if (n.id) { surface = n.id; break; } n = n.parentElement; }
      gaps.push({ id: el.id, tag: el.tagName, surface, rendered: el.getClientRects().length > 0, txt: (el.textContent || el.value || '').replace(/\s+/g, ' ').trim().slice(0, 40) });
    });
    const present = new Set(Array.from(document.querySelectorAll('[id]'), (el) => el.id));
    return { gaps, controls, targets: targets.length, present: Array.from(present) };
  }, selectors);
  assert.ok(out.targets > 1000, 'the finder\'s targets resolve on the page (' + out.targets + ')');

  const CONTROL_ALLOW = ALLOW.controls || {};
  const SURFACE_ALLOW = ALLOW.surfaces || {};
  const undeclared = out.gaps.filter((g) => !(g.id in CONTROL_ALLOW) && !(g.surface in SURFACE_ALLOW));
  assert.deepEqual(undeclared, [], 'controls the finder cannot reach and nothing explains: ' + JSON.stringify(undeclared));

  const staleControls = Object.keys(CONTROL_ALLOW).filter((id) => !out.gaps.some((g) => g.id === id));
  assert.deepEqual(staleControls, [], 'control entries that are no longer gaps (drop them): ' + staleControls.join(', '));

  const present = new Set(out.present);
  const staleSurfaces = Object.keys(SURFACE_ALLOW).filter((s) => !out.gaps.some((g) => g.surface === s));
  assert.deepEqual(staleSurfaces, [], 'surface entries that no longer hold a gap (drop them): ' + staleSurfaces.join(', '));
  const missingSurfaces = Object.keys(SURFACE_ALLOW).filter((s) => !present.has(s));
  assert.deepEqual(missingSurfaces, [], 'surface entries that name an element the page no longer has: ' + missingSurfaces.join(', '));

  const hidden = out.gaps.filter((g) => !g.rendered).length;
  assert.deepEqual(errors, []);
  console.log('PASS every control is a finder target, sits inside one, or is declared with a reason ('
    + out.controls + ' controls, ' + out.gaps.length + ' declared gaps, ' + hidden + ' of them hidden at load)');
}).catch((e) => { console.error(e); process.exitCode = 1; });

// Round 9164: every control on the page is reachable through the feature finder, or says why not.
//
// Two rounds found the same gap by hand - the own-subtitles switch (9161) and the local caption size
// row (9163) - so this is the diff that found them, run across the whole page: every control with an
// id must be a finder target itself, or sit inside one (so the entry scrolls the reader to its row),
// or be listed in tests/finder-gaps-allow.cjs with a reason.
//
// The finder's selectors are read from index.html at run time, so an entry added there counts without
// touching this file; the allow list is the only place a gap can be declared, and it asks for a reason.
//
// Scope, stated because it is narrower than it looks: this sees the controls that are RENDERED when the
// page loads. A control that appears only after an interaction is invisible to it - #subOff314, the
// own-subtitles switch of round 9161, is hidden until a subtitle file is loaded, so this guard passes on
// the commit where that gap existed. Those surfaces are covered by their own pins (9161 and 9163 both
// drive the control they name); this is the standing check for the load-time page, not a replacement.
// Mutation check: remove an allow entry and the guard names that control (run on this tree).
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
    document.querySelectorAll('button, input, select, textarea').forEach((el) => {
      if (!el.id || !el.getClientRects().length || seen.has(el.id)) return;
      if (inside(el)) return;
      seen.add(el.id);
      gaps.push({ id: el.id, tag: el.tagName, txt: (el.textContent || el.value || '').replace(/\s+/g, ' ').trim().slice(0, 40) });
    });
    return { gaps, targets: targets.length };
  }, selectors);
  assert.ok(out.targets > 1000, 'the finder\'s targets resolve on the page (' + out.targets + ')');

  const undeclared = out.gaps.filter((g) => !(g.id in ALLOW));
  assert.deepEqual(undeclared, [], 'controls the finder cannot reach and nothing explains: ' + JSON.stringify(undeclared));

  const stale = Object.keys(ALLOW).filter((id) => !out.gaps.some((g) => g.id === id));
  assert.deepEqual(stale, [], 'allow entries that are no longer gaps (drop them): ' + stale.join(', '));

  assert.deepEqual(errors, []);
  console.log('PASS every control on the page is a finder target, sits inside one, or is declared with a reason');
}).catch((e) => { console.error(e); process.exitCode = 1; });

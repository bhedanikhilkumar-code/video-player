#!/usr/bin/env node
// Round 13840 (worker 8): the car stage must consume the phone's safe-area insets on every edge it uses.
// Car mode is the one screen a person uses while driving, and on a notched phone in landscape it is the screen where the
// transport strip's outer buttons and the exit button can land under the cutout. The app sets viewport-fit=cover and
// consumes env(safe-area-inset-*) in 45 places in index.html - the mini dock does it with inset(), which is how the dock
// gets it right - but no #vpCar287 rule used it at all: the stage's padding was plain px in every variant
// ("#vpCar287{...;padding:12px 16px}", the 430px query "padding:8px 12px", the short-height query "padding:8px 12px").
//
// An element reaches a stage edge in two ways, and a guard that only looks at one of them is a guard a future round walks
// past: padding on the stage that puts its children there, and left/right/top/bottom/inset on an element that places it
// there. Both are checked here, because "right:0" on the exit button would sit in the cutout with no padding involved.
//
// Static on purpose: a browser guard can only measure the one device the harness pretends to be, while a rule that
// consumes the inset holds on every phone. The value shape it asks for is max(), not addition - env() is 0 on a phone
// with no notch, so max(16px, env(safe-area-inset-left)) leaves today's 16px exactly as it is, while calc(16px + env(...))
// would move every phone that has none. The notch probe (probe-car-notch.cjs) is what shows the geometry; this holds the
// rule that fixes it.
const assert = require('node:assert');
const html = require('./page-source.cjs')();

const EDGES = ['left', 'right', 'top', 'bottom'];

// Every rule whose selector reaches into the car stage. The rules live inside JS string literals in the shipped bundle
// ("__vpAddStyle(\"#vpCar287{...}\")"), so the scan walks from each #vpCar287 to the next { and on to the next }: a
// selector-scanning regex over the whole page backtracks quadratically on a minified bundle's long brace-free runs (the
// first version hung the suite for 90 s), and reading only <style> blocks finds nothing at all, because the car stage's
// rules are added at runtime by the bundle.
function stageRules(css) {
  const out = [];
  let i = -1;
  while ((i = css.indexOf('#vpCar287', i + 1)) !== -1) {
    const open = css.indexOf('{', i);
    const close = open === -1 ? -1 : css.indexOf('}', open);
    if (open === -1 || close === -1) continue;
    const sel = css.slice(i, open).trim();
    if (!sel || /[;=]/.test(sel)) continue;
    out.push({ sel, body: css.slice(open + 1, close) });
  }
  return out;
}

// A padding or inset shorthand split into its four edges, honouring the collapsing rules.
function fourEdges(value) {
  const parts = value.trim().split(/\s+(?![^(]*\))/).filter(Boolean);
  if (parts.length === 1) return { top: parts[0], right: parts[0], bottom: parts[0], left: parts[0] };
  if (parts.length === 2) return { top: parts[0], bottom: parts[0], right: parts[1], left: parts[1] };
  if (parts.length === 3) return { top: parts[0], right: parts[1], left: parts[1], bottom: parts[2] };
  return { top: parts[0], right: parts[1], bottom: parts[2], left: parts[3] };
}

// A length that puts the element at that edge: anything but auto and empty. 0 counts - flush with the edge is the case.
function placesAtEdge(value) {
  const v = (value || '').trim();
  if (!v || v === 'auto' || v === 'initial' || v === 'unset') return false;
  return true;
}

function problems(css) {
  const out = [];
  const rules = stageRules(css);
  if (!rules.length) return ['no #vpCar287 rule found at all, so this guard is measuring nothing'];

  for (const r of rules) {
    // The stage element itself, in any of its variants (#vpCar287, #vpCar287.car-with-video432): a rule with no
    // descendant combinator after the id pads the stage's own box. Rules for its children are handled by rule 2.
    const stageItself = /^#vpCar287(?:[.:][^\s>+~]*)?$/.test(r.sel);
    // 1. padding that puts the stage's children at an edge
    if (stageItself) {
      const decl = r.body.match(/(^|;)\s*padding\s*:([^;]*)/);
      const videoVariant = /car-with-video432/.test(r.sel);
      if (decl) {
        const value = decl[2];
        // The video variants pad the TOP by 264px and 228px to clear the video: the content is already below the cutout
        // by construction, and folding the top inset in would push it down another 47px on a notched phone for nothing.
        // An edge padded to clear something else does not also consume an inset for that same edge - so those rules are
        // judged on the two edges that reach the phone's sides.
        for (const edge of videoVariant ? ['left', 'right'] : EDGES) {
          if (!value.includes('env(safe-area-inset-' + edge)) {
            out.push('the car stage pads "' + value.trim() + '" without env(safe-area-inset-' + edge + '), so on a notched phone in landscape the content at that edge sits under the cutout');
          }
        }
        if (videoVariant && fourEdges(value).top.includes('env(safe-area-inset-top)')) {
          out.push('the car stage pads "' + value.trim() + '" with env(safe-area-inset-top) on a car-with-video rule: its top padding clears the video deliberately, so the content is already below the cutout and adding the inset pushes it down by another ' + 'inset on every notched phone for nothing');
        }
        if (/\bcalc\s*\(\s*[0-9.]+px\s*\+\s*env\(\s*safe-area-inset/.test(value)) {
          out.push('the car stage pads "' + value.trim() + '", which adds a fixed number to the inset; max() is the shape this rule asks for so a phone with no notch keeps today\'s padding');
        }
      }
      for (const edge of videoVariant ? ['left', 'right'] : EDGES) {
        const one = r.body.match(new RegExp('(^|;)\\s*padding-' + edge + '\\s*:([^;]*)'));
        if (one && !one[2].includes('env(safe-area-inset-' + edge)) {
          out.push('the car stage sets padding-' + edge + ' "' + one[2].trim() + '" without env(safe-area-inset-' + edge + ')');
        }
      }
    }
    // 2. a position that places an element at an edge, which is how the dock gets it right. Not for the stage itself:
    // the stage is the full-bleed backdrop of car mode and inset:0 is what it should be - the insets are consumed by the
    // padding inside it, which rule 1 covers, not by shrinking the backdrop.
    if (!stageItself) for (const edge of EDGES) {
      const m = r.body.match(new RegExp('(^|;)\\s*' + edge + '\\s*:([^;]*)'));
      if (m && placesAtEdge(m[2]) && !m[2].includes('env(safe-area-inset-' + edge)) {
        out.push('"' + r.sel + '" places itself at the ' + edge + ' edge with ' + edge + ':' + m[2].trim() + ' and does not consume env(safe-area-inset-' + edge + ')');
      }
    }
    const inset = stageItself ? null : r.body.match(/(^|;)\s*inset\s*:([^;]*)/);
    if (inset) {
      // inset: top right bottom left, with the usual shorthand collapsing, and 'auto' on an edge means the element is
      // not placed there at all - the dock's own rule is inset:calc(16px + env(top)) calc(16px + env(right)) auto auto.
      const parts = inset[2].trim().split(/\s+(?![^(]*\))/).filter(Boolean);
      const byEdge = parts.length === 1 ? { top: parts[0], right: parts[0], bottom: parts[0], left: parts[0] }
        : parts.length === 2 ? { top: parts[0], bottom: parts[0], right: parts[1], left: parts[1] }
        : parts.length === 3 ? { top: parts[0], right: parts[1], left: parts[1], bottom: parts[2] }
        : { top: parts[0], right: parts[1], bottom: parts[2], left: parts[3] };
      for (const edge of EDGES) {
        const v = byEdge[edge];
        if (v && v !== 'auto' && !v.includes('env(safe-area-inset-' + edge)) {
          out.push('"' + r.sel + '" uses inset:' + inset[2].trim() + ' and does not consume env(safe-area-inset-' + edge + ') on the ' + edge + ' edge');
        }
      }
    }
  }
  return out;
}

const found = problems(html);
assert.deepEqual(found, [], 'the car stage does not consume the safe-area insets:\n  ' + found.join('\n  '));

// Shown to refuse as well as accept, on both shapes, from literals so this half still refuses after the page is fixed.
const PADDED = '#vpCar287{justify-content:center;gap:10px;padding:12px 16px}';
const PADDED_FIXED = '#vpCar287{justify-content:center;gap:10px;padding:max(12px,env(safe-area-inset-top)) max(16px,env(safe-area-inset-right)) max(12px,env(safe-area-inset-bottom)) max(16px,env(safe-area-inset-left))}';
const PLACED = '#vpCar287 .car-exit{position:absolute;right:0;bottom:0}';
const PLACED_FIXED = '#vpCar287 .car-exit{position:absolute;right:max(16px,env(safe-area-inset-right));bottom:max(16px,env(safe-area-inset-bottom))}';
const INSET_FIXED = '#vpCar287 .car-exit{inset:auto max(16px,env(safe-area-inset-right)) max(16px,env(safe-area-inset-bottom)) auto}';

assert.ok(problems(PADDED).length > 0, 'this guard accepts a stage padded with plain px, so it proves nothing');
assert.deepEqual(problems(PADDED_FIXED), [], 'this guard refuses the padding shape it asks for, so it could never pass');
assert.ok(problems(PLACED).length > 0, 'this guard accepts an element placed at the cutout edge with right:0, which is the case it exists to stop');
assert.deepEqual(problems(PLACED_FIXED), [], 'this guard refuses an element placed with max() and env(), so it could never pass');
assert.deepEqual(problems(INSET_FIXED), [], 'this guard refuses an inset() rule written with max() and env(), which is how the dock does it');
const VIDEO_DOUBLE = '#vpCar287.car-with-video432{padding:max(264px,env(safe-area-inset-top)) 16px 12px}';
assert.ok(problems(VIDEO_DOUBLE).length > 0, 'this guard accepts a car-with-video rule that folds the top inset into the padding that already clears the video, so a later lane can double-count it and the guard says nothing');

console.log('PASS every edge the car stage uses consumes env(safe-area-inset-*) on that edge - ' +
  stageRules(html).filter((r) => /(^|;)\s*(padding|left|right|top|bottom|inset)\s*:/.test(r.body)).length +
  ' stage rule(s) checked for padding at an edge and for a position at one');

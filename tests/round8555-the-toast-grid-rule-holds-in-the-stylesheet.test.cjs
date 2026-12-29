#!/usr/bin/env node
// Round 8555 (worker 4, from main). Round 8554 moved the toast's close to the corner below 520px with the action on its own row,
// and guarded it with a browser test at 390 wide. That browser test is a .browser.cjs, and the nightly sweep does not run browser
// guards - so the geometry was enforced only when a round happened to name that file, which is not enforcement. Main asked for
// the second guard, and this is it: the stylesheet rule itself, in the suite the sweep runs.
//
// It holds the rule, not the pixels: the pixels are the browser guard's job, and a rule that is present but wrong would still be
// caught there on any round that names it. What this catches is the rule disappearing - a refactor that folds the media block
// away, or a later round that re-declares #vpToast's layout after it.
const assert = require('node:assert');
// Round 9351 caught this file reading index.html directly. The rule it checks lives in the page's own <style>, which the
// assembled page carries unchanged, so the helper costs nothing here and keeps the guard measuring the page a browser
// assembles rather than a copy that would lose the script the day it moves out of index.html.
const html = require('./page-source.cjs')();

// The check as a function, so it can be shown to refuse as well as accept.
//
// Round 13900 (w17): this guard used to read only the FIRST `@media (max-width:520px)` block, and the toast's rule no
// longer lives in that one - the page has several blocks at that width and the rule moved into a later one, so the guard
// reported four missing declarations for a rule that was there all along. It reads every block at that width now, and its
// message says which block count it searched, so a reader can tell a moved rule from a deleted one.
function phoneBlocks(css) {
  const blocks = [];
  let at = css.indexOf('@media (max-width:520px)');
  while (at !== -1) {
    let depth = 0, end = at;
    for (let i = css.indexOf('{', at); i < css.length; i += 1) {
      if (css[i] === '{') depth += 1;
      else if (css[i] === '}') { depth -= 1; if (depth === 0) { end = i; break; } }
    }
    blocks.push(css.slice(at, end + 1));
    at = css.indexOf('@media (max-width:520px)', end + 1);
  }
  return blocks;
}

function gridProblems(css) {
  const problems = [];
  const blocks = phoneBlocks(css);
  if (!blocks.length) return ['there is no max-width:520px block at all, so the phone layout has no rule of its own'];
  const where = 'among the ' + blocks.length + ' max-width:520px block(s) the stylesheet has';
  // The four declarations have to sit together in one block: split across two they would not compose into the layout.
  const holds = blocks.some((block) =>
    /#vpToast\s*\{[^}]*display:\s*grid/.test(block) &&
    /#vpToast\s*\{[^}]*grid-template-areas:\s*"t x"\s*"a a"/.test(block) &&
    /#vpToast\s+#vpToastClose\s*\{[^}]*grid-area:\s*x/.test(block) &&
    /#vpToast\s+\.chip[^{]*\{[^}]*grid-area:\s*a/.test(block));
  if (!/#vpToast\s*\{[^}]*display:\s*grid[\s\S]*grid-template-areas:\s*"t x"\s*"a a"/.test(css)) {
    problems.push('no max-width:520px block makes #vpToast a grid with the text and the mark on the first row and the action on the second, ' + where);
  }
  if (!/#vpToast\s+#vpToastClose\s*\{[^}]*grid-area:\s*x/.test(css)) {
    problems.push('the close is not placed in the first row\'s end column in any max-width:520px block, ' + where);
  }
  if (!/#vpToast\s+\.chip[^{]*\{[^}]*grid-area:\s*a/.test(css)) {
    problems.push('the action chips are not placed on the action row in any max-width:520px block, ' + where);
  }
  // And the wide layout is still the single row this overrides, rather than the only layout there is.
  if (!/#vpToast\{display:flex;align-items:center;gap:8px\}/.test(css)) {
    problems.push('the single-row layout above 520px is gone, so the phone rule is not an override');
  }
  return problems;
}

assert.deepEqual(gridProblems(html), [], 'the stylesheet puts the mark at the corner below 520px');
// Removing every block at that width is what "the rule disappeared" looks like now that the guard reads all of them.
const noBlock = gridProblems(html.replace(/@media \(max-width:520px\)\{[\s\S]*?\n\}/g, ''));
assert.ok(noBlock.length > 0, 'it refuses a stylesheet with the phone blocks removed: ' + JSON.stringify(noBlock));
assert.ok(noBlock.some((p) => /max-width:520px block/.test(p)), 'naming the missing layout: ' + noBlock.join(' | '));
const noAreas = gridProblems(html.replace('grid-template-areas:"t x" "a a"', ''));
assert.ok(noAreas.some((p) => /no max-width:520px block makes #vpToast a grid/.test(p)),
  'and one with the areas changed: ' + JSON.stringify(noAreas));

console.log('round8555: the stylesheet holds the toast\'s corner rule below 520px, in a guard the nightly sweep runs');

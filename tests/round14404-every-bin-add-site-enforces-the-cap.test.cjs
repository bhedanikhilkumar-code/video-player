// Round 14404 (w11): forward-looking - every place that adds a row to the bin enforces the bin's 20 cap.
//
// Why this exists: the bin's load path slices a stored list to BIN_CAP without counting what it dropped, and only the
// aged rows and the unreadable rows are counted and spoken (rounds 9431 and 9439). Today that is unreachable from the
// app's own writes - the removal path (binTrack) and the import merge (__vpBinMerge) both cap before they save - so
// there is no defect to fix and no sentence to add. The gap becomes real the day a new path adds rows to the bin and
// saves without capping: the oldest row would then be dropped at the next load with no count and no sentence.
//
// So this guard is green today and goes red on that day, by name: it walks every site in the page that adds a bin row
// and requires the function that owns it to reference BIN_CAP, which is what makes the cap part of the write rather
// than something the next load has to repair in silence.
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const source = require('./page-source.cjs')();

const adds = [];
const re = /binItems\s*\.\s*(push|unshift)\s*\(/g;
let m;
while ((m = re.exec(source))) adds.push({ at: m.index, call: m[1] });

assert.ok(adds.length > 0, 'the page still adds bin rows somewhere - a page with no add site means this guard measured nothing');

// The function whose body contains an index: walk back over every "function name(" and match its braces forward.
function ownerOf(index) {
  const starts = [];
  const fre = /function\s+([A-Za-z0-9_$]+)\s*\(/g;
  let f;
  while ((f = fre.exec(source)) && f.index < index) starts.push({ name: f[1], at: f.index });
  for (let i = starts.length - 1; i >= 0; i--) {
    const open = source.indexOf('{', starts[i].at);
    if (open < 0 || open > index) continue;
    let depth = 0;
    for (let k = open; k < source.length; k++) {
      if (source[k] === '{') depth++;
      else if (source[k] === '}') {
        depth--;
        if (depth === 0) {
          if (index < k) return { name: starts[i].name, body: source.slice(open, k) };
          break;
        }
      }
    }
  }
  return null;
}

const bad = [];
for (const a of adds) {
  const owner = ownerOf(a.at);
  if (!owner) { bad.push('a bin add at offset ' + a.at + ' sits outside every function this guard can name'); continue; }
  if (!/BIN_CAP/.test(owner.body)) bad.push(owner.name + ' adds a bin row (binItems.' + a.call + ') and never reads BIN_CAP');
}
assert.deepEqual(bad, [],
  'a bin row is added where the cap is not enforced, so the next load would drop the oldest row in silence. Cap it at '
  + 'the write, or route the add through __vpBinMerge: ' + bad.join('; '));

// The merge itself must stay the import's way in, so a new import path cannot bypass it by writing the store directly.
assert.ok(/window\.__vpBinMerge\s*=/.test(source), 'the import merge is still the named way a backup puts rows in the bin');

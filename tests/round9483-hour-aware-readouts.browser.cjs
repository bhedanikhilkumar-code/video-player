// Round 9483 (w2): every position readout switches to hours at an hour, not just most of them.
//
// Two formatters in the app printed minutes and seconds with no hour field: the landscape stage's seek hint
// (clock7598) and the resume sheet's "Continue ..." line (fmt2). A film past the hour therefore read
// "123:45 / 130:00" in the landscape stage and "Continue 60:00" in the resume sheet, while the same position read
// "2:03:45" and "1:00:00" in the main player, the loop card, the queue and the stats card. Round 8816 built one
// hour-aware clock (window.__vpClock8816) for the loop card; both now ask it for the shape, keeping the old
// m:ss as a fallback for a first paint before that block has run.
//
// The guard is mechanical: any function in index.html that divides by 60 and takes a remainder of 60 to build a
// clock string, and never divides by 3600, is a position readout that cannot show hours. There are none left.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const file = process.argv[2] || null;
const src = file ? fs.readFileSync(file, 'utf8') : require('./page-source.cjs')();

// Every function body in the file, by balanced braces.
function bodies(text) {
  const out = [];
  const re = /function\s+(\w+)\s*\(([^)]*)\)\s*\{/g;
  let m;
  while ((m = re.exec(text))) {
    let i = text.indexOf('{', m.index), depth = 0, start = i;
    for (; i < text.length; i++) {
      const c = text[i];
      if (c === '{') depth++;
      else if (c === '}') { depth--; if (!depth) break; }
    }
    out.push({ name: m[1], line: text.slice(0, m.index).split('\n').length, body: text.slice(start, i + 1) });
  }
  return out;
}

const flagged = bodies(src).filter((f) => {
  const b = f.body;
  if (!/fmt|clock|time|dur/i.test(f.name)) return false;          // only the formatters
  if (b.length > 700) return false;                                // a painter that happens to print a time
  if (!/\/\s*60\b/.test(b) || !/%\s*60\b/.test(b)) return false;   // not a minutes-and-seconds clock
  if (!/"\s*:|:\s*"/.test(b)) return false;                       // it does not build a clock string
  if (b.indexOf('3600') >= 0) return false;                        // it divides seconds into hours
  if (b.indexOf('__vpClock8816') >= 0) return false;               // it asks the shared hour-aware clock
  if (/h\s*[>?]/.test(b)) return false;                            // it builds an hour field from the minutes
  return true;
}).map((f) => f.name + ' (line ' + f.line + ')');

assert.deepEqual(flagged, [], 'no formatter prints minutes and seconds without an hour field');

require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await boot();
  const got = await p.evaluate(() => {
    const c = window.__vpClock8816;
    if (typeof c !== 'function') return null;
    return [0.4, 59.6, 60, 3599, 3600, 5400, 36000].map((v) => c(v, false));
  });
  assert.ok(got, 'the shared clock is on the page');
  assert.deepEqual(got, ['0:00', '0:59', '1:00', '59:59', '1:00:00', '1:30:00', '10:00:00'],
    'the shared clock keeps the hour field (' + JSON.stringify(got) + ')');
  assert.deepEqual(errors, []);
  console.log('PASS no position readout is stuck at minutes and seconds, and the shared clock shows hours');
}).catch((e) => { console.error(e); process.exitCode = 1; });

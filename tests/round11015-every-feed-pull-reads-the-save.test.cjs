// Round 11015 (worker 11): every branch that pulls a feed video reads what the save said.
//
// The feed's pull has five paths now - channel, playlist, favourites, Watch later and the search wrapper - and each one pushes
// a row, counts the pull, marks the video and saves. Rounds 11003, 11004 and 11009 taught all five to roll that back when the
// device refuses the write; the search wrapper had been added after the other four and never inherited the fix, which is how a
// closed family reopens. This pin makes the next path that forgets a red instead of a quiet regression: every saveLib() call
// inside qFeedPull or its wrapper must be followed by a check of its result in the same statement or the next line.
//
// Mutation check: add a saveLib() call to the search wrapper with no check and this goes red.
const assert = require('node:assert/strict');

const html = require('./page-source.cjs')();

function closeOf(src, from) {
  const open = src.indexOf('{', from);
  assert.ok(open > 0, 'expected a block');
  let depth = 0, q = null;
  for (let i = open; i < src.length; i++) {
    const c = src[i];
    if (q) { if (c === '\\') { i++; continue; } if (c === q) q = null; continue; }
    if (c === '/' && src[i + 1] === '/') { const nl = src.indexOf('\n', i); i = nl < 0 ? src.length : nl; continue; }
    if (c === '"' || c === "'" || c === '`') { q = c; continue; }
    if (c === '{') depth++;
    else if (c === '}') { depth--; if (depth === 0) return i + 1; }
  }
  assert.fail('unclosed block');
}

// The two places a feed pull is written: the function itself and the search wrapper that replaced it.
const regions = [];
const fnAt = html.indexOf('  function qFeedPull() {');
assert.ok(fnAt > 0, 'qFeedPull is where this test expects it');
regions.push(html.slice(fnAt, closeOf(html, fnAt)));
const wrapAt = html.indexOf('    qFeedPull = function () {');
assert.ok(wrapAt > 0, 'the search feed wrapper is where this test expects it');
regions.push(html.slice(wrapAt, closeOf(html, wrapAt)));

let saves = 0;
for (const region of regions) {
  const sites = region.match(/([A-Za-z_$][\w$]*)\s*=\s*saveLib\(\)/g) || [];
  saves += sites.length;
  for (const site of sites) {
    const name = site.split('=')[0].trim();
    const asked = new RegExp('\\b' + name + '\\s*===\\s*false').test(region);
    assert.ok(asked, 'every feed pull reads what the save said, and ' + name + ' is never asked');
  }
  // A bare saveLib() with no variable to ask about is the shape this pin exists to stop.
  const bare = region.split('\n').filter(function (line) { return /(^|[^\w$.])saveLib\(\)/.test(line) && !/[A-Za-z_$][\w$]*\s*=\s*saveLib\(\)/.test(line); });
  assert.equal(bare.length, 0, 'a feed pull saves into a variable it can ask about: ' + JSON.stringify(bare));
}
assert.ok(saves >= 5, 'the five feed paths each save a pulled row, and this found ' + saves);
console.log('PASS every feed pull reads what the save said (' + saves + ' save sites across five paths)');

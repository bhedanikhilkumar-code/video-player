// Round 8845: the thirteen jump chips ask the one answer for how long the file is.
//
// Every one of them read v.duration directly, so a length the app had already worked out and recorded -
// the answer the seek bar, the loop card and the restore path all ask - was invisible to them. That is
// also why the press-time probe has to move the visible playhead past the end: the chips could only see
// a length the element had worked out itself. This pin holds the shape that makes the next step possible:
// none of the thirteen handlers reads v.duration, and all of them ask fileLen8845.
const assert = require('node:assert/strict');
const src = require('fs').readFileSync(require('path').join(__dirname, '..', 'index.html'), 'utf8');
const ids = ["lpMidBtn","lpEndBtn","lpQuarterBtn","lpThreeQBtn","lpHalfBtn","lpJump20Btn","lpJump95Btn","lpTenPctBtn","lpNinetyPctBtn","lpPlayMidBtn","lpPlayLastBtn","lpPauseMidBtn","lpPauseEndBtn"];
const lines = src.split('\n');
const handler = (id) => {
  const hit = lines.filter(l => l.includes('$("' + id + '")') && l.includes('addEventListener("click"'));
  assert.equal(hit.length, 1, 'one click handler for ' + id + ' (' + hit.length + ')');
  return hit[0];
};
for (const id of ids) {
  const line = handler(id);
  assert.ok(line.includes('fileLen8845('), id + ' asks the one answer for the length');
  assert.equal(line.includes('v.duration'), false, id + ' does not read the element duration itself: ' + line.slice(0, 160));
}
assert.equal((src.match(/function fileLen8845\(/g) || []).length, 1, 'one definition of the answer');
console.log('PASS all thirteen jump chips ask fileLen8845 for the length and none reads the element duration');

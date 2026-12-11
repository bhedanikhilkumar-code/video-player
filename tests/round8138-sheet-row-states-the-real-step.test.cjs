/* Round 8138 (w2): this is a correction of my own round 8124. That round found sc2 saying "10 seconds
   back / forward" while I read the keydown handler's fallback literal (5) and concluded the row was
   wrong. It was wrong, but not that way: the handler is e.left/right -> dtStep(), and dtStep() returns
   prefs.seekStep, whose default is 10. So the row said 10, the app moved 10 by default, and my "fix"
   made the sheet wrong for every person who never changed the setting - they read 5, pressed Right,
   and moved 10.
   The lesson is the one this whole line of rounds keeps teaching: a number in the source is not the
   number a person gets. The fallback literal is what runs when dtStep() is missing, not the default.
   The fix is wording that cannot drift: the row names the setting and the values it can take, instead
   of asserting one step that is only true for some people.
   The guard is what stops this coming back a third time: the row must not state a single fixed step,
   it must name every value the setting allows, and the handler must still go through dtStep() rather
   than a literal - so reverting to a fixed number, in either direction, goes red. */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const src = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');

// The values the setting allows, read from the code that validates it rather than typed here twice.
const allowed = src.match(/if \(\[([0-9,\s]+)\]\.indexOf\(prefs\.seekStep\) < 0\) prefs\.seekStep = (\d+)/);
assert.ok(allowed, 'the seek-step setting states the values it accepts');
const values = allowed[1].split(',').map((v) => Number(v.trim()));
const fallback = Number(allowed[2]);
assert.ok(values.length >= 3, 'the setting has a list of steps: ' + values.join(', '));
assert.ok(values.indexOf(fallback) >= 0, 'its default is one of them: ' + fallback);

// The handler has to go through the setting, not through a literal.
assert.match(src, /k === "ArrowLeft"\)[^\n]{0,160}dtStep\(\)/, 'Left goes through the seek step');
assert.match(src, /k === "ArrowRight"\)[^\n]{0,160}dtStep\(\)/, 'Right goes through the seek step');

// The row, in all three languages, must name every allowed value and must not assert one of them alone.
const row = src.match(/<li id="sc2">([\s\S]*?)<\/li>/);
assert.ok(row, 'the sheet has the Left / Right row');
const tri = src.match(/\["#sc2",\s*"((?:\\.|[^"\\])*)",\s*"((?:\\.|[^"\\])*)"\]/);
const gu = src.match(/"#sc2":\s*"((?:\\.|[^"\\])*)"/);
assert.ok(tri && gu, 'the row has its Hindi and Gujarati strings');
const dec = (s) => s.replace(/\\u([0-9a-fA-F]{4})/g, (_, h) => String.fromCharCode(parseInt(h, 16)));
const sides = [
  { lang: 'English (markup)', text: row[1] },
  { lang: 'English (table)', text: dec(tri[1]) },
  { lang: 'Hindi', text: dec(tri[2]) },
  { lang: 'Gujarati', text: dec(gu[1]) },
];
for (const side of sides) {
  for (const v of values) {
    assert.ok(new RegExp('\\b' + v + '\\b').test(side.text), side.lang + ' names the step ' + v + ': ' + side.text);
  }
  // A lone "5 seconds" is the defect: it is true only for people who set 5.
  assert.ok(!/\b\d+\s*(second|seconds|सेकंड|સેકંડ)/.test(side.text.replace(/\([^)]*\)/, '')),
    side.lang + ' does not assert a single step outside the list of values: ' + side.text);
}

console.log('PASS round8138: the Left / Right row names every seek step the setting allows (' + values.join(', ') + ') instead of one fixed number');

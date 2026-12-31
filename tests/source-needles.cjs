// One place for a source-shape guard to find what it is looking for.
//
// A guard that pins the NAME of a helper reads zero the day a round renames that helper, and zero looks exactly like a
// lost guard: two guards in one hour went red this way (round 7433's toast ratchet on a renamed walk shape, round 12414's
// replace pin on vpAddedSince12414 -> vpAddedSincePEND) and neither was a lost write. So a guard names the LINE it wants -
// the save, the replace, the call - and this module reads the helper's name off that line. A guard that cannot be
// expressed that way says so at the top of its file, in a `NEEDLES:` line, rather than quietly counting nothing.
//
// The rule, written once:
//   1. A guard asks for a shape of line (a regex with one capture group around the helper name it does not want to
//      know), and gets back every match with its helper name and the variable the line assigns.
//   2. Nothing here guesses. A shape that matches nothing throws with the shape in the message, so a rename surfaces
//      as "no line matches this shape" instead of as a count of zero.
//   3. A file that keeps its own needles declares them in a `NEEDLES:` comment line at the top, naming the shapes it
//      resolves and the ones it still pins by name and why.
const fs = require('node:fs');
const path = require('node:path');
const root = path.join(__dirname, '..');

// The page as the browser sees it, and the one bundle it loads. Both come from the existing helpers so a guard has a
// single way in.
function page() { return require('./page-source.cjs')(); }
function bundleSource() {
  const names = fs.readdirSync(root).filter(function (f) { return /^app-1\.[0-9a-f]{10}\.js$/.test(f); });
  if (names.length !== 1) throw new Error('exactly one app bundle names itself, saw ' + JSON.stringify(names));
  return fs.readFileSync(path.join(root, names[0]), 'utf8');
}

// Every line that assigns the result of a call to a variable, whatever the call is named: `var x = anything(`.
// This is the rule that survives a rename - the shape of the line does not change when the helper's name does.
function assignments(src) {
  const out = [];
  const re = /(?:var\s+)?([A-Za-z_$][\w$]*)\s*=\s*([A-Za-z_$][\w$.]*)\(/g;
  let m;
  while ((m = re.exec(src))) out.push({ variable: m[1], helper: m[2], at: m.index, line: lineAt(src, m.index) });
  return out;
}
function lineAt(src, at) {
  const start = src.lastIndexOf('\n', at) + 1;
  const end = src.indexOf('\n', at);
  return src.slice(start, end < 0 ? src.length : end);
}

// The helper names a file calls on the lines that match a shape. `shape` is a regex whose first group is the helper
// name, so a guard describes the line it knows and lets the name float.
function helpersMatching(src, shape) {
  const found = [];
  const re = new RegExp(shape.source, shape.flags.indexOf('g') >= 0 ? shape.flags : shape.flags + 'g');
  let m;
  while ((m = re.exec(src))) found.push(m[1]);
  if (!found.length) throw new Error('no line matches this shape: ' + shape + ' - a rename is the usual reason, so read the line rather than lowering the count');
  return found;
}

// The count of lines matching a shape, with the same refusal to report zero silently.
function countMatching(src, shape) {
  return helpersMatching(src, shape).length;
}

// Read the `NEEDLES:` declaration a converted file keeps at its top, so a file that still pins a name says why.
function declaration(file) {
  const head = fs.readFileSync(path.join(root, 'tests', file), 'utf8').split('\n').slice(0, 40).join('\n');
  const m = head.match(/^\/\/ NEEDLES: (.*)$/m);
  return m ? m[1].trim() : null;
}

module.exports = { page: page, bundleSource: bundleSource, assignments: assignments, helpersMatching: helpersMatching, countMatching: countMatching, declaration: declaration };

// Run: node tests/round11232-one-press-one-answer-on-the-playlist-card.cjs
//
// One press, one answer, on the playlist surface: a handler that writes plSay() to the card's status line AND raises a
// toast (toast / toastUndo / toastFail9064) for the same press tells a person the same thing twice, and a screen-reader
// user receives two announcements to learn one thing. Round 10177 fixed four controls by hand, round 11219 the fifth, and
// by hand is the tail that never ends. This is the net under the tail: it counts the sites and refuses a new one.
//
// PROVENANCE OF THE NUMBER, because the next person should trust it without re-deriving it: the bundle is split into
// lines, each plSay site is walked forward through its own brace depth until its handler closes (60 lines at most), and a
// site counts when a toast call appears inside that span. No regex runs over the 11 MB bundle - a pattern over that file
// took a call past its limit once, and a number that costs a hung call is not a number. The span cannot tell one branch
// from another, so every site it finds was read by hand: the ones in `doubles` say it twice in the same branch and are
// work to do; the ones in `branches` say one thing on the refusal path and another on the success path, and only one of
// them ever runs.
//
// HOW THE NUMBER GOES DOWN: fixing a handler makes its entry stale, and a stale entry fails this guard until it is
// deleted. So the fix and the smaller number land in the same commit, and nobody has to remember to update a count.
const assert = require('node:assert/strict');
// Round 11254: the page as a browser assembles it, through tests/page-source.cjs, not index.html on its own - round 9351's
// guard refuses a test that reads the page itself, because once the app lives in its own file index.html is a page with no
// script in it, and a scan of that returns nothing to find. The scan below runs over the same text either way.
const pageSource = require('./page-source.cjs');
const lines = pageSource().split('\n');

// The first quoted sentence a statement carries, so an entry survives the code around it changing. A statement with no
// literal falls back to its own trimmed text, and a sentence that appears more than once is numbered in file order.
function signature(line) {
  const at = line.indexOf('T("');
  if (at < 0) return line.trim().slice(0, 60);
  const start = at + 3;
  let out = '';
  for (let i = start; i < line.length && out.length < 60; i++) {
    const c = line[i];
    if (c === '\\') { i++; continue; }
    if (c === '"') break;
    out += c;
  }
  return out;
}

function handlerSpan(i) {
  const out = [];
  let depth = 0;
  for (let j = i; j < Math.min(lines.length, i + 60); j++) {
    const L = lines[j];
    out.push(L);
    depth += (L.match(/\{/g) || []).length - (L.match(/\}/g) || []).length;
    if (j > i && depth <= 0) break;
  }
  return out;
}

const found = [];
for (let i = 0; i < lines.length; i++) {
  const L = lines[i];
  if (L.indexOf('plSay(') < 0) continue;
  const span = handlerSpan(i);
  const toasts = span.filter(x => x.indexOf('toast(') >= 0 || x.indexOf('toastUndo(') >= 0 || x.indexOf('toastFail9064(') >= 0);
  if (!toasts.length) continue;
  found.push({ line: i + 1, sig: signature(L), toast: signature(toasts[0]) });
}
const seen = {};
for (const f of found) {
  seen[f.sig] = (seen[f.sig] || 0) + 1;
  if (seen[f.sig] > 1) f.key = f.sig + ' #' + seen[f.sig];
  else f.key = f.sig;
}

// The sites that say it twice in the same branch: work to do, one round at a time.
const doubles = [
];
// The sites that answer on one path each: the refusal names itself on the card line, the success path's toast carries
// the other fact and its Undo, and only one of the two runs for a given press.
const branches = [
  'Playing the playlist:',
  // Round 12429 (playlists lane): these three named the refusal by the sentence it used to say, and that sentence
  // changed app-wide tonight - "Could not save. Device storage may be full." is down to three uses while the app now
  // says "Could not save - the browser would not store it. Free some space or allow storage for this site, then try
  // again." in sixty-six places. The three sites did not move; their words did, so the guard saw three sites it had
  // never seen and refused them, and any bundle landing that names this guard would go red on a fault not its own.
  'Could not save - the browser would not store it. Free some s',
  'Could not save - the browser would not store it. Free some s #2',
  'Could not save - the browser would not store it. Free some s #3',
  'Music saved. Tap Play Music any time.'
];

const keys = found.map(f => f.key);
const allowed = new Set(doubles.concat(branches));
const unknown = keys.filter(k => !allowed.has(k));
const stale = Array.from(allowed).filter(k => keys.indexOf(k) < 0);
const countDoubles = keys.filter(k => doubles.indexOf(k) >= 0).length;
const countBranches = keys.filter(k => branches.indexOf(k) >= 0).length;

console.log('one press one answer: ' + keys.length + ' site(s) where a press can say it on both channels - '
  + countDoubles + ' double(s) to fix, ' + countBranches + ' branch pair(s) that are correct by construction');
assert.deepEqual(unknown, [], 'a press answers on both channels at a site this guard has never seen: fix it on one channel, '
  + 'or add it to `branches` with the reason it is not a double. Sites: ' + JSON.stringify(unknown));
assert.deepEqual(stale, [], 'an allowlisted site no longer answers twice, so the fix landed - delete its entry from the '
  + 'list and the number above goes down with it. Entries: ' + JSON.stringify(stale));
assert.equal(countDoubles, doubles.length, 'every entry in `doubles` is still a real double');
console.log('PASS the playlist surface answers one press once, or says why a site is allowed to do otherwise');

// The element's own duration is read in exactly these places, and each one has an argument.
//
// The sweep converted every user-visible caller to the player's length reader. What is left is the reader itself, the
// fallbacks that already ask the reader first, and the two surfaces that describe the element to the operating
// system - Media Session and the OS media keys - where the app's own length would be a lie to the lock screen.
// Adding a line here is an argument, not a formality: say what the caller needs the element's own value for.
//
// Round 8880: this list only ever matched the name "vid.duration", so the local player's other element variables
// (vid310, vid352, vid400, vid505) could read the element all day and the guard said nothing - which is how the stats
// overlay's Buffered and Time rows stayed dead on a file the app can measure. The pattern now matches every one of
// those names, and the entries below say what each remaining read is for. The three marked "not converted yet" are
// real defects with what each does today written down; they are listed rather than hidden so the next round does not
// convert them blind.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const FALLBACK = '((isFinite(vid.duration) && vid.duration > 0) ? vid.duration : null);';
const ALLOWED = [
  ['return (isFinite(vid.duration) && vid.duration > 0) ? vid.duration : null;', 3,
    'the reader fallbacks in fileLen8845, loopLen8813 and loopBarLen8859, for when the published reader is missing'],
  ['var knownR = (typeof knownLen8812 === "function") ? knownLen8812() : ' + FALLBACK, 1,
    'asks the reader first; the element is only the fallback'],
  ['var lenR8812 = (typeof knownLen8812 === "function") ? knownLen8812() : ' + FALLBACK, 1,
    'asks the reader first; the element is only the fallback'],
  ['var len3366 = (typeof knownLen8812 === "function") ? knownLen8812() : ' + FALLBACK, 1,
    'asks the reader first; the element is only the fallback'],
  ['var saveLen8812 = (typeof knownLen8812 === "function") ? knownLen8812() : ' + FALLBACK, 1,
    'asks the reader first; the element is only the fallback'],
  ['if (isFinite(vid.duration) && vid.duration > 0) return vid.duration;', 1,
    'knownLen8812: this is the reader, and the element wins over anything the app recorded'],
  ['function elementKnowsLen8813() { return isFinite(vid.duration) && vid.duration > 0; }', 1,
    'answers whether the element itself knows, which is a different question from how long the file is'],
  ['if (isFinite(vid.duration) && vid.duration > 0) return;          // the element wins over anything recorded', 1,
    'recordLen8812: the element wins over anything the app recorded, so a recorded length never overrides it'],
  ['if (vid.duration !== Infinity) return;', 1,
    'the offscreen learner: it only runs when the element cannot say, and its job is to learn that number'],
  ['if (!(vid.duration > 0) || !isFinite(vid.duration)) return;', 1,
    'Media Session: the lock screen is told the element\'s own position state, and the app length would be a lie there'],
  ['session.setPositionState({ duration: vid.duration, position: Math.min(vid.currentTime, vid.duration), playbackRate: vid.playbackRate || 1 });', 1,
    'Media Session: as above'],
  ['mediaAction("seekforward",function(d){if(isFinite(vid.duration))vid.currentTime=Math.min(vid.duration,vid.currentTime+(d.seekOffset||10));});', 1,
    'the OS media-key seek: it is the operating system\'s own surface and reports the element to it'],
  ['mediaAction("seekto",function(d){if(isFinite(d.seekTime) && isFinite(vid.duration))vid.currentTime=Math.max(0,Math.min(vid.duration,d.seekTime));});', 1,
    'the OS media-key seek: as above'],
  ['if (!vid.getAttribute("src") || !(vid.duration > 0) || !isFinite(time)) return;', 1,
    'the local keyboard seek: Infinity passes "> 0", so this only refuses when there is no media at all; measured on main, ArrowRight moved the playhead 200 -> 210 on such a file'],
  ['if (!(vid.duration > 0)) return;', 1,
    'the seek bar own keydown guard: same shape, Infinity passes it, and the bubble it drives places itself from the bar geometry rather than from a length'],
  ['if (lm7547 && typeof lm7547.a === "number" && typeof lm7547.b === "number" && vid.duration > 0 && lm7547.b <= vid.duration + 0.5) {', 1,
    'a saved practice loop: with Infinity both tests pass, so the loop does come back - converting this would be a change nobody can see'],
  ['var dur = (typeof window.__vpFileLen8849 === "function") ? window.__vpFileLen8849(vid352) : ((isFinite(vid352.duration) && vid352.duration > 0) ? vid352.duration : null), buf = "-";', 1,
    'the stats overlay asks the reader first; the element is only the fallback when the reader is missing'],
  ['return (isFinite(vid310.duration) && vid310.duration > 0) ? vid310.duration : null;', 1,
    'the shift-drag practice loop asks the reader first; the element is only the fallback when the reader is missing'],
  ['var len400 = (typeof window.__vpFileLen8849 === "function") ? window.__vpFileLen8849(vid400) : ((isFinite(vid400.duration) && vid400.duration > 0) ? vid400.duration : null);', 1,
    'the Ends at row asks the reader first; the element is only the fallback when the reader is missing'],
  ['if (n) window.__vpLpHistNote505(n, vid505.duration);', 1,
    'the history note passes the length the element has when the metadata arrives; the note refuses a non-finite length itself, and the row is given the learned length by __vpLpHistLen505 (round 8881), so this read is only the case where the element already knows'],
  // Round 13489 (w3-storage): the seek bar reads the element into a local and argues on the next line, so the read
  // itself names no element in its argument and this list read it as bare. Three sites, one shape, each read at
  // its own call: the bar's fill (refuses a non-finite length and paints 0%), its seekAt (returns before it maps a
  // pointer to a time) and its keydown (returns before it moves the playhead). The argument is on the local because
  // the local is what the arithmetic uses - that is the same guard, written once.
  ['var d = vid.duration;', 3,
    'the seek bar reads the element once per handler and refuses a non-finite length on the very next line: the fill '
    + 'paints 0%, seekAt returns before mapping a pointer to a time, and keydown returns before moving the playhead'],
];

test('every read of the element own duration is one of the argued ones', () => {
  const lines = require('./page-source.cjs')().split('\n');
  const found = new Map();
  lines.forEach((l, i) => {
    const t = l.trim();
    if (t.startsWith('//') || t.startsWith('*')) return;
    if (!/(^|[^A-Za-z0-9_$])vid[0-9]*[.]duration/.test(t)) return;
    found.set(t, (found.get(t) || []).concat(i + 1));
  });
  const allowed = new Map(ALLOWED.map((a) => [a[0], a]));
  const unexpected = [...found.keys()].filter((t) => !allowed.has(t));
  assert.deepEqual(unexpected, [], 'unargued reads of the element duration: ' + JSON.stringify(unexpected.map((t) => [t.slice(0, 100), found.get(t)])));
  for (const [text, count, why] of ALLOWED) {
    assert.equal((found.get(text) || []).length, count, 'expected ' + count + ' of "' + text.slice(0, 60) + '" (' + why + '), found ' + JSON.stringify(found.get(text) || []));
  }
});

// Round 8886: the local player's forty forward chips read the element's duration as a clamp -
// Math.min(v.duration || 0, (v.currentTime || 0) + N). Infinity is the identity of that clamp, so the press moves by N
// and the element clamps at the real end itself; with no media loaded duration is NaN, and "|| 0" then leaves the
// playhead at 0 where it already was. Converting them would change nothing a person can see, so they are argued by
// name instead, and this list fails when a forward chip reads the element without an argument being written for it.
const FORWARD_CLAMP_CHIPS = ['lpFwd10Btn', 'lpFwd5Btn', 'lpFwd15Btn', 'lpFwd20Btn', 'lpFwd60Btn', 'lpFwd3Btn', 'lpFwd2Btn', 'lpFwd25Btn', 'lpFwd45Btn', 'lpFwd90Btn', 'lpFwd120Btn', 'lpFwd40Btn', 'lpFwd35Btn', 'lpFwd50Btn', 'lpFwd75Btn', 'lpFwd150Btn', 'lpFwd180Btn', 'lpFwd240Btn', 'lpFwd300Btn', 'lpFwd600Btn', 'lpFwd360Btn', 'lpFwd420Btn', 'lpFwd480Btn', 'lpFwd540Btn', 'lpFwd660Btn', 'lpFwd720Btn', 'lpFwd780Btn', 'lpFwd840Btn', 'lpFwd900Btn', 'lpFwd960Btn', 'lpFwd1200Btn', 'lpFwd1500Btn', 'lpFwd1800Btn', 'lpFwd2400Btn', 'lpFwd3000Btn', 'lpFwd3600Btn', 'lpFwd4200Btn', 'lpFwd4800Btn', 'lpFwd5400Btn', 'lpFwd6000Btn'];

test('every forward chip that clamps with the element duration is named here', () => {
  const lines = require('./page-source.cjs')().split('\n');
  const found = new Set();
  for (const l of lines) {
    const t = l.trim();
    if (t.startsWith('//') || t.startsWith('*')) continue;
    if (!/v[.]duration/.test(t)) continue;
    const m = /\$\("(lp(?:Fw|Back|Bk)[A-Za-z0-9]*)"\)/.exec(t);
    if (m) found.add(m[1]);
  }
  assert.deepEqual([...found].sort(), FORWARD_CLAMP_CHIPS.slice().sort(), 'forward chips reading the element duration: ' + JSON.stringify([...found].sort()));
});

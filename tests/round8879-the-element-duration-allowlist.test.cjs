// The element's own duration is read in exactly these places, and each one has an argument.
//
// The sweep converted every user-visible caller to the player's length reader. What is left is the reader itself, the
// fallbacks that already ask the reader first, and the two surfaces that describe the element to the operating
// system - Media Session and the OS media keys - where the app's own length would be a lie to the lock screen.
// Adding a line here is an argument, not a formality: say what the caller needs the element's own value for.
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
];

test('every read of the element own duration is one of the argued ones', () => {
  const lines = fs.readFileSync(path.join(__dirname, '../index.html'), 'utf8').split('\n');
  const found = new Map();
  lines.forEach((l, i) => {
    const t = l.trim();
    if (t.startsWith('//') || t.startsWith('*')) return;
    if (!/vid\.duration/.test(t)) return;
    found.set(t, (found.get(t) || []).concat(i + 1));
  });
  const allowed = new Map(ALLOWED.map((a) => [a[0], a]));
  const unexpected = [...found.keys()].filter((t) => !allowed.has(t));
  assert.deepEqual(unexpected, [], 'unargued reads of the element duration: ' + JSON.stringify(unexpected.map((t) => [t.slice(0, 100), found.get(t)])));
  for (const [text, count, why] of ALLOWED) {
    assert.equal((found.get(text) || []).length, count, 'expected ' + count + ' of "' + text.slice(0, 60) + '" (' + why + '), found ' + JSON.stringify(found.get(text) || []));
  }
});

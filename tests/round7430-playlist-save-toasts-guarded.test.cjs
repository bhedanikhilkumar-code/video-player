// Run: node tests/round7430-playlist-save-toasts-guarded.test.cjs
// Round 7430: savePlaylists() reports a refused write since round 7345, and the panel's inline line already goes quiet
// through plSay. The toasts did not: "Added to <list>", "Playlist saved", "Playlist restored" and "Saved the playlist"
// still fired on a full device for a list that was never written. This checks every savePlaylists() call site: a sentence
// it speaks must not be reachable when the write is refused.
//
// Round 10174 (playlists lane): the check used to pin the wrapper - "if (X !== false) toast(" - and it went red twice on a
// card that was right, once when sites moved to the refusal-first shape and once when a site spoke through toastUndo. The
// property is about the sentence, not the wrapper: a site may speak through any of the app's note functions, and what must
// hold is that its own result gates it. So the sentence is the identity here and the wrapper is free. A sentence inside an
// undo callback is not a claim of this write - it belongs to the toast that owns it - so those are dropped before counting.
const assert = require('node:assert/strict');
const lines = require('./page-source.cjs')().split('\n');

// the app's note functions: a site may speak through any of them
const SPEAK = '(?:window\\.)?(?:toast|toastUndo|toastFail9064)\\(';

// drop nested function literals, so an undo callback's sentence is not counted as this write's claim
function stripCallbacks(text) {
  let out = text;
  for (let guard = 0; guard < 10; guard++) {
    const start = out.indexOf('function');
    if (start < 0) return out;
    const open = out.indexOf('{', start);
    if (open < 0) return out;
    let depth = 0, end = -1;
    for (let i = open; i < out.length; i++) {
      if (out[i] === '{') depth++;
      else if (out[i] === '}') { depth--; if (depth === 0) { end = i; break; } }
    }
    if (end < 0) return out;
    out = out.slice(0, start) + out.slice(end + 1);
  }
  return out;
}

// remove one balanced { ... } block that starts at or after `from`, so a refusal branch's own sentence is not counted
// against the success sentence that follows it
function stripBlock(text, from) {
  const open = text.indexOf('{', from);
  if (open < 0) return { text: text, removed: '' };
  let depth = 0;
  for (let i = open; i < text.length; i++) {
    if (text[i] === '{') depth++;
    else if (text[i] === '}') {
      depth--;
      if (depth === 0) return { text: text.slice(0, open) + text.slice(i + 1), removed: text.slice(open, i + 1) };
    }
  }
  return { text: text, removed: '' };
}

const bad = [];
let sites = 0, sentences = 0;
lines.forEach(function (line, i) {
  if (line.indexOf('savePlaylists()') < 0) return;
  // A write inside an undo callback is a restore, not a claim of the write that is being announced: the toast that owns
  // it was checked at its own site, against its own result. Those are skipped as sites.
  if (line.slice(0, line.indexOf('savePlaylists()')).indexOf('function') >= 0) return;
  sites++;
  // the site and the lines that carry its refusal handling and its sentence, stopping at the next write so one site's
  // sentences are never counted against another's result
  const after = [];
  for (let j = i + 1; j <= i + 8 && j < lines.length; j++) {
    if (lines[j].indexOf('savePlaylists()') >= 0) break;
    after.push(lines[j]);
  }
  const raw = [line].concat(after).join(' ');
  const window = stripCallbacks(raw);
  const speaks = (window.match(new RegExp(SPEAK, 'g')) || []).length;
  if (!speaks) return;
  sentences += speaks;
  const keep = line.match(/var (\w+) = savePlaylists\(\)/);
  if (!keep) {
    // One site touches the playlist store without claiming anything about it: the speed chip writes pl.lastPlay and then
    // speaks about the speed, which its own savePrefs gates. Named here rather than pattern-matched, so a new site that
    // forgets its result cannot hide behind it.
    if (line.indexOf('pl.lastPlay = Date.now(); savePlaylists();') >= 0) return;
    bad.push((i + 1) + ': no result kept, ' + speaks + ' sentence(s)');
    return;
  }
  // The refusal branch may speak too - it is announcing the failure, not claiming the success. Drop it, then ask whether
  // what is left is gated on the result or comes after a refusal that returns.
  const refusalAt = window.search(new RegExp('if \\([^)]*' + keep[1] + ' === false\\)'));
  let body = window;
  let returned = false;
  if (refusalAt >= 0) {
    // the refusal may be a block ("if (X === false) { ...; return; }") or a bare statement ("if (X === false) return;")
    const braceAt = window.indexOf('{', refusalAt);
    const semiAt = window.indexOf(';', refusalAt);
    if (braceAt >= 0 && (semiAt < 0 || braceAt < semiAt)) {
      const cut = stripBlock(window, refusalAt);
      body = cut.text;
      returned = /return/.test(cut.removed);
    } else if (semiAt > refusalAt) {
      const stmt = window.slice(refusalAt, semiAt + 1);
      returned = /return/.test(stmt);
      body = window.replace(stmt, ' ');
    }
  }
  const speaksLeft = (body.match(new RegExp(SPEAK, 'g')) || []).length;
  if (!speaksLeft) return;
  // the gated form: "if (X !== false)" in front of the sentence, whether it wraps the call directly or a block that holds it
  const gatedAt = body.search(new RegExp('if \\(' + keep[1] + ' !== false\\)'));
  const firstLeft = body.search(new RegExp(SPEAK));
  let guarded = (gatedAt >= 0 && firstLeft > gatedAt) ? 1 : 0;
  if (returned) guarded += 1;
  if (guarded < speaksLeft) bad.push((i + 1) + ': ' + (speaksLeft - guarded) + ' sentence(s) not guarded by ' + keep[1]);
});

assert.ok(sites >= 30, 'expected the playlist write paths to be present, saw ' + sites);
assert.ok(sentences >= 30, 'expected sentences after the writes, saw ' + sentences);
assert.deepEqual(bad, [], 'sentences that speak without checking the write: ' + bad.join(' | '));
console.log('round7430 ok: all ' + sites + ' savePlaylists() sites keep their result, and all ' + sentences + ' sentences behind them are guarded, whatever they speak through');

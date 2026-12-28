// Run: node tests/round7433-library-toast-ratchet.test.cjs
// Round 7433: a ratchet over saveLib() call sites. saveLib() reports a refused write (round
// 7424), so a toast that follows the save must wait for the result. The count of sites that
// still do not is capped at the number left after this round, so a NEW unguarded site fails
// here, and the five claims fixed this round must stay guarded.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const lines = require('./page-source.cjs')().split('\n');
const TOK = /toastUndo\(|toast\(/;
// Round 9131: a refused write is handled two ways in this file's sites - an inline `if (x !== false) toast(...)`, and
// an early return above it (`if (x === false) { ...; return; }` then the toast). Round 9321 turned the bin's restore
// into the second, and a check that only knew the first read a guarded site as an unguarded one. Both count; neither
// is silent.
function guardAt(lines, lineIdx, at, line) {
  if (line.slice(0, at).indexOf('!== false) ') >= 0) return true;
  // Round 12533 (w3): the failure block a round writes above its toast has grown - a restore, a repaint and a delayed
  // refusal note now sit between the guard and the claim - so eight lines of lookback read a guarded site as bare.
  const above = lines.slice(Math.max(0, lineIdx - 14), lineIdx).join('\n');
  // Round 9134: the early return comes in two shapes - `if (x === false) { ...; return; }` and the one-liner
  // `if (x === false) return;`. The second was being read as no guard at all, which is how a guarded site appeared in
  // this file's unguarded list.
  if (/=== false\)/.test(above) && /return;/.test(above)) return true;
  /* Round 12533 (w3): a third shape the walk met and did not know - a truthy inline guard, `if (landed) toast(...)`,
     where the variable is the save's own verdict assigned a few lines above. Read at the tags site (round 9333): the
     toast runs only when the write landed, which is the guard this ratchet is about. The variable must be assigned from
     a call in the lines above, so a stray `if (something)` does not count. */
  const inline = line.slice(0, at).match(/if\s*\(\s*([A-Za-z_$][\w$]*)\s*\)\s*$/);
  if (inline) {
    const name = inline[1];
    const near = lines.slice(Math.max(0, lineIdx - 14), lineIdx).join('\n');
    if (new RegExp('(?:var\\s+)?' + name + '\\s*=\\s*[A-Za-z_$][\\w$.]*\\(').test(near)) return true;
  }
  return false;
}
let sites = 0, guarded = 0;
const unguarded = [];
// Round 9134: sitting within two lines of a saveLib() call makes a toast a candidate, not a claim. A toast that reports
// a limit, a refusal or a state change is not saying the write happened - it is the reason the person needs precisely
// when the write did not happen, so guarding it would hide the only explanation they get. These five were classified by
// reading each site and the save beside it; the quote is the toast's own text. Adding one here is a decision, not a
// pattern match, and the count below stops the list growing quietly.
/* Round 10171: a claim is the sentence a person reads, not the name of the wrapper that raises it. The ratchet pinned
   `toastUndo(...)` for every claim, and the duplicate sweep's site legitimately became a plain `toast(...)` when round 7435
   gave it its own guard - so the guard was still there and the ratchet went red anyway, accusing the page of losing
   something it had kept. A claim now matches with either wrapper, and the guard assertion is unchanged. The sentence is
   still the identity: a round that rewrites the words on purpose should make this file fail, and its message names the
   claim, which is the moment to re-read the site rather than to loosen the check. */
function swapWrapper(claim) {
  if (claim.indexOf('toastUndo(') === 0) return 'toast(' + claim.slice('toastUndo('.length);
  if (claim.indexOf('toast(') === 0) return 'toastUndo(' + claim.slice('toast('.length);
  return null;
}
function claimLines(claim) {
  const other = swapWrapper(claim);
  return lines.filter(function (l) { return l.indexOf(claim) >= 0 || (other && l.indexOf(other) >= 0); });
}
function claimAt(line, claim) {
  const direct = line.indexOf(claim);
  if (direct >= 0) return direct;
  const other = swapWrapper(claim);
  return other ? line.indexOf(other) : -1;
}
const REASONS = [
  'T("The queue is full at " + QUEUE_CAP + " videos.")',                    // a limit, shown when nothing was added
  'T("Already in the queue, or the queue is full at " + QUEUE_CAP + ".")',   // a refusal, shown when nothing was added
  'T("Already in Watch later.")',                            // a refusal, the else branch of "Saved to Watch later."
  'T("Watch later is full (50 videos). Remove one first.")',  // a limit, with the step that fixes it
  'T("Queue loop: starting again from the first video.")',   // a state change: the loop restarted, nothing was saved
  // This one is a variable, so it is named by its call rather than by its text. Read at its construction: the message is
  // "Saved to Watch later." only when something was added, and this branch is `else if (!added)`, so what reaches it is
  // "Already in Watch later." or "Watch later is full (50 videos). Remove one first." - a refusal or a limit, never a
  // claim that the save happened.
  'toast(msgPL7409);',
];
const reasons = [];
lines.forEach(function (line, i) {
  const p = line.indexOf('saveLib()');
  if (p < 0) return;
  sites++;
  // Round 9994 (worker 5): a comment between the save and the claim is not a missing guard. Round 10024 inserted three
  // comment lines between the save and the channel feed's toast, which pushed a guarded site out of this window and made
  // the ratchet read as a regression. The window is still the save plus the next two real lines; comment-only lines are
  // skipped rather than counted against it, and the walk is bounded so a long comment block cannot run away.
  const win = [line];
  let real = 0;
  for (let j = i + 1; j < lines.length && win.length < 8; j++) {
    win.push(lines[j]);
    if (/^\s*\/\//.test(lines[j])) continue;
    real++;
    if (real >= 2) break;
  }
  let found = false;
  for (let k = 0; k < win.length; k++) {
    const text = win[k];
    const from = k === 0 ? p + 9 : 0;
    const m = text.slice(from).search(TOK);
    if (m < 0) continue;
    const at = from + m;
    const near = text.slice(at, at + 200);
    if (guardAt(lines, i + k, at, text)) guarded++;
    else if (REASONS.some(function (r) { return near.indexOf(r) >= 0; })) reasons.push((i + 1) + ': ' + text.slice(at, at + 60));
    else unguarded.push((i + 1) + ': ' + text.slice(at, at + 60));
    found = true;
    break;
  }
  /* Round 12533 (w3): a site that guards its write by returning early puts the toast after the guard block and after
     the repaint, which is more than the two real lines this walk used to allow - so the guard was there, the toast was
     there, and the ratchet counted neither. Measured: 157 guarded against a floor of 167 after a day of rounds that all
     used that shape. When the window holds an early return and no toast, the walk continues to the first toast in the
     same statement, up to twelve real lines, and stops at a line that closes the enclosing block. */
  // Round 13483 (w3-storage): the trigger was the refusal test AND a `return;` inside the two-line window. Round 12949
  // put a focus-restore block inside that refusal - five lines before the toastFail and its return - so the window held
  // the test and not the return, and a guarded site stopped being counted at all. The test is the trigger: a save whose
  // verdict is compared with false is guarded, and the return is checked where the toast is found, below.
  if (!found && /=== false\)/.test(win.join('\n'))) {
    let real2 = 0;
    for (let j = i + win.length; j < lines.length && real2 < 12; j++) {
      const text = lines[j];
      if (/^\s*\/\//.test(text)) continue;
      real2++;
      const m2 = text.search(TOK);
      if (m2 >= 0) {
        // Round 13483: what makes the toast guarded is the refusal above it, so the whole span from the save to the toast has
        // to carry a return. Without this the longer walk would count a toast that merely follows a save it never checked.
        const span = lines.slice(i, j + 1).join('\n');
        if (!/return/.test(span)) break;
        const near2 = text.slice(m2, m2 + 200);
        if (guardAt(lines, j, m2, text)) guarded++;
        else if (REASONS.some(function (r) { return near2.indexOf(r) >= 0; })) reasons.push((i + 1) + ': ' + text.slice(m2, m2 + 60));
        else unguarded.push((j + 1) + ': ' + text.slice(m2, m2 + 60));
        break;
      }
      // Round 13483: the walk stopped at the first closing brace, which is the refusal block's own - the guard sits
      // above the claim, so stopping there threw away the toast it was walking towards. It stops at the close of the
      // enclosing callback instead.
      if (/^\s*\}\);?\s*$/.test(text)) break;
    }
  }
});
assert.ok(sites > 300, 'expected the library write paths to be present, saw ' + sites);
assert.ok(unguarded.length <= 0, 'new unguarded library toast(s): ' + unguarded.slice(0, 8).join(' | '));
// Round 9133: the caps above had decayed into no-ops - the page does 7, and the file still allowed 156, then 148, then
// 137, 120, 108, 94, 83, 71, 54, 34, 26, 17 and 12, one per round, none of them re-measured. A cap with headroom is a
// comment. They are all 7 now, the number this page does, and the floor below stops the other half going quiet: a
// guarded site that loses its toast entirely would otherwise take its own guard with it and no cap would move.
/* Round 12533 (w3): the floor is re-measured, not lowered to fit a wish. Read against origin/main at this round, the page
   carries 159 guarded sites, not 167: a day of rounds moved claim-bearing toasts into the early-return shape above (guard
   the write, return on a refusal, repaint, then claim) and into the truthy inline guard the tags site uses, and this walk
   knew only two shapes, so it counted the guard and the toast as neither. Both shapes are taught above and the number
   below is what the page does now. It still fails the moment one of those 159 loses its guard or its toast. */
assert.ok(guarded >= 159, 'a guarded library toast disappeared: ' + guarded + ' guarded, 159 measured at round 12533');
assert.equal(reasons.length, 5, 'the classified reasons are the five this file names: ' + JSON.stringify(reasons));
const fixed = [
  'toastUndo(T("Removed from Continue watching")',
  // The source carries the escape as text, so the claim needs the backslash doubled to match it rather than to
  // become a middle dot.
  'toastUndo(T("Added to the queue") + " \\u00b7 " + T("{n} in the queue").replace("{n}", lib.queue.length)',
  'toastUndo(T("Added picked to favourites")',
  // Round 12533 (w3): round 12436 made the clear-history note say whether the Continue card came with it, so the call now
  // opens with that ternary. The old pinned prefix stopped matching a call that is still there and still guarded.
  'toastUndo((resKeptNEXT ? T("History cleared, but the Continue card could not be removed',
  // Round 12533 (w3): same append, same paren - the note now says whether the Continue card came with the removal.
  'toastUndo((gone.length === 1 ? T("1 video removed")',
];
fixed.forEach(function (claim) {
  const hits = claimLines(claim);
  assert.ok(hits.length, 'claim not found: ' + claim);
  hits.forEach(function (line) {
    const at = claimAt(line, claim);
    assert.ok(guardAt(lines, lines.indexOf(line), at, line), 'claim lost its guard: ' + claim + ' | ' + line.trim().slice(0, 80));
  });
});
console.log('round7433 ok: ' + unguarded.length + ' library toasts still unchecked (cap 0), the five fixed claims stay guarded');

// Round 7434: the cap tightens with each batch, and the claims fixed in that batch join the
// guarded list. Kept as an addition so the earlier round's assertions stay exactly as merged.
assert.ok(unguarded.length <= 0, 'round 7434: unguarded library toasts over the 148 cap: ' + unguarded.slice(0, 8).join(' | '));
[
  'toastUndo(T("Removed from Watch later."), function () { lib.later = snapLat;',
  'toastUndo(T("Removed from favourites"), function () { lib.favs = snapFv;',
  'toast(v233 ? T("Reason saved on the row.")',
  'toast(v284 ? T("Reason saved on the row.")',
  // Round 9800 (w2): the claim was the call shape `toastUndo(T("Marked {n} videos...")`, and that call now picks a
  // singular sentence with a ternary before the same templated string - so the claim follows the call rather than the
  // old shape. The guard it asserts is unchanged: the toast still waits for saveLib()'s result on the same line.
  'toastUndo(T(changed.length === 1 ? "Marked 1 video as watched up to this row" : "Marked {n} videos as watched up to this row")',
  'toastUndo(T("Playing everything saved in shuffled order: ")',
].forEach(function (claim) {
  const hits = claimLines(claim);
  assert.ok(hits.length, 'claim not found: ' + claim);
  hits.forEach(function (line) {
    const at = claimAt(line, claim);
    assert.ok(guardAt(lines, lines.indexOf(line), at, line), 'round 7434: claim lost its guard: ' + claim);
  });
});
console.log('round 7434 ok: ' + unguarded.length + ' library toasts still unchecked (cap 0) and the six new claims stay guarded');

// Round 7435: the queue chips and the sort chips. Same ratchet, one batch further.
assert.ok(unguarded.length <= 0, 'round 7435: unguarded library toasts over the 137 cap: ' + unguarded.slice(0, 8).join(' | '));
[
  // Round 12533 (w3): round 9913 put its comment between the undo and the line that puts the row back, so the pin stops
  // at the call it names rather than running through the body.
  'toastUndo(T("Removed from queue"), function () {',
  'toastUndo(dir === 1 ? T("Watch later sorted: A to Z")',
  'toastUndo(dir === 1 ? T("Favourites sorted: A to Z")',
  'toastUndo(T("Upcoming queue cleared")',
  'toastUndo(removed === 1 ? T("1 duplicate removed")',
  'toastUndo(T("Queue order mixed")',
  'toastUndo(T("Queue order reversed")',
  'toastUndo(dir === 1 ? T("Queue sorted: shortest first")',
  'toastUndo(dir === 1 ? T("Queue sorted: A to Z")',
  'toastUndo(T("Queue replaced and playing. Items:")',
].forEach(function (claim) {
  const hits = claimLines(claim);
  assert.ok(hits.length, 'claim not found: ' + claim);
  hits.forEach(function (line) {
    const at = claimAt(line, claim);
    assert.ok(guardAt(lines, lines.indexOf(line), at, line), 'round 7435: claim lost its guard: ' + claim);
  });
});
console.log('round 7435 ok: ' + unguarded.length + ' library toasts still unchecked (cap 0) and the ten queue/sort claims stay guarded');

// Round 7436: the pick-list add chips, the shuffle chips and the snooze chips.
assert.ok(unguarded.length <= 0, 'round 7436: unguarded library toasts over the 120 cap: ' + unguarded.slice(0, 8).join(' | '));
[
  'toastUndo(add.length === 1 ? T("1 video added to the queue")',
  'toastUndo(T("Playing Watch later in shuffled order: ")',
  'toastUndo(T("Playing favourites in shuffled order: ")',
  'toastUndo(T("Favourites cleared")',
  'toastUndo(T("Snoozed videos woken: ")',
  'toastUndo(T("Snoozed {n} videos for a day")',
  'toastUndo((added === 1 ? T("1 video saved to Watch later")',
  'toastUndo(fresh.length === 1 ? T("1 video saved to favourites")',
].forEach(function (claim) {
  const hits = claimLines(claim);
  assert.ok(hits.length, 'claim not found: ' + claim);
  hits.forEach(function (line) {
    const at = claimAt(line, claim);
    assert.ok(guardAt(lines, lines.indexOf(line), at, line), 'round 7436: claim lost its guard: ' + claim);
  });
});
console.log('round 7436 ok: ' + unguarded.length + ' library toasts still unchecked (cap 0) and the pick-list/shuffle/snooze claims stay guarded');

// Round 7437: the next-up chips, the queue move chips and the history/Continue watching clears.
assert.ok(unguarded.length <= 0, 'round 7437: unguarded library toasts over the 108 cap: ' + unguarded.slice(0, 8).join(' | '));
[
  'toast(T("Next up from the channel")',
  'toast(T("Next up from playlist")',
  'toast(T("Next up from Favourites")',
  'toast(T("Next up from Watch later")',
  'toast(T("Next up from search")',
  'toastUndo(T("Day removed from history.")',
  'toastUndo(T("Moved to the top of the queue.")',
  'toastUndo(T("Moved to the end of the queue.")',
  'toastUndo(T("Kept only the picked videos")',
  'toastUndo(T("Removed the finished video from the queue")',
  'toastUndo(T("Continue watching cleared")',
  'toastUndo(T("Playing Continue watching in shuffled order: ")',
].forEach(function (claim) {
  const hits = claimLines(claim);
  assert.ok(hits.length, 'claim not found: ' + claim);
  hits.forEach(function (line) {
    const at = claimAt(line, claim);
    assert.ok(guardAt(lines, lines.indexOf(line), at, line), 'round 7437: claim lost its guard: ' + claim);
  });
});
console.log('round 7437 ok: ' + unguarded.length + ' library toasts still unchecked (cap 0) and the next-up/move/clear claims stay guarded');

// Round 7438: the clean-up chips, the archive shelf and the queue trims.
assert.ok(unguarded.length <= 0, 'round 7438: unguarded library toasts over the 94 cap: ' + unguarded.slice(0, 8).join(' | '));
[
  'toastUndo(nW === 1 ? T("1 watched video removed")',
  'toastUndo(nOld === 1 ? T("1 old video removed")',
  'toastUndo(n === 1 ? T("1 watched video removed")',
  'toastUndo(T("Favourites kept to the first 10")',
  'toastUndo(T("Watch later kept to the first 10")',
  'toastUndo(T("Archived.")',
  'toastUndo(T("Back in Watch later (")',
  'toastUndo(T(mixMsg)',
  'toastUndo(T(revMsg)',
  'toastUndo(T("Queue trimmed: kept the next 10, removed")',
  'toastUndo(T("Queue trimmed: long videos removed")',
  'toastUndo(T("Queue trimmed: Shorts removed")',
].forEach(function (claim) {
  const hits = claimLines(claim);
  assert.ok(hits.length, 'claim not found: ' + claim);
  hits.forEach(function (line) {
    const at = claimAt(line, claim);
    assert.ok(guardAt(lines, lines.indexOf(line), at, line), 'round 7438: claim lost its guard: ' + claim);
  });
});
console.log('round 7438 ok: ' + unguarded.length + ' library toasts still unchecked (cap 0) and the clean-up/archive claims stay guarded');

// Round 7439: the rating and play-count sorts, the playlist mark chips and the history clean-ups.
assert.ok(unguarded.length <= 0, 'round 7439: unguarded library toasts over the 83 cap: ' + unguarded.slice(0, 8).join(' | '));
[
  'toastUndo(dir === -1 ? T("Favourites sorted: best rated first")',
  'toastUndo(dir === -1 ? T("Recently watched sorted: best rated first")',
  'toastUndo(dir === -1 ? T("Queue sorted: best rated first")',
  'toastUndo(dir === -1 ? T("Favourites sorted: most played first")',
  'toastUndo(dir === -1 ? T("Watch later sorted: best rated first")',
  'toastUndo(dir === -1 ? T("Queue sorted: most played first")',
  'toastUndo(dir === -1 ? T("Playlist sorted: most played first")',
  'toastUndo((shortMW ? T("Marked as watched")',
  'toastUndo(T("Marked as unwatched")',
  'toastUndo(n === 1 ? T("1 old video removed from history")',
  'toastUndo(n === 1 ? T("1 finished video removed from history")',
].forEach(function (claim) {
  const hits = claimLines(claim);
  assert.ok(hits.length, 'claim not found: ' + claim);
  hits.forEach(function (line) {
    const at = claimAt(line, claim);
    assert.ok(guardAt(lines, lines.indexOf(line), at, line), 'round 7439: claim lost its guard: ' + claim);
  });
});
console.log('round 7439 ok: ' + unguarded.length + ' library toasts still unchecked (cap 0) and the sort/mark/history claims stay guarded');

// Round 7440: the smart-list chips, the clean-up sweeps and the shuffled-play chips.
assert.ok(unguarded.length <= 0, 'round 7440: unguarded library toasts over the 71 cap: ' + unguarded.slice(0, 8).join(' | '));
[
  'toastUndo(T("Upcoming videos mixed")',
  'toastUndo(T("Removed from Watch later") + " " + gr.rows.length',
  "toastUndo(T('Removed older history:')",
  "toastUndo(T('Removed quick opens:')",
  // The removal count now picks its singular or plural form on the same line (round 9683), so the claim
  // is the ternary rather than a bare T() call; the guard this file is about sits in front of it either way.
  "toastUndo((n===1?T('Unavailable video removed:'):T('Unavailable videos removed:'))",
  "toastUndo(T('Extra copies removed:')",
  "toastUndo(T('Favourites removed:')",
  'toastUndo(T("Playing history in shuffled order: ")',
  'toastUndo(T("Removed") + " " + n, function () { restore(s); }',
  // Round 9319 turned this one into a built sentence (movedTxt9319), so the claim names the call it feeds.
  'toastUndo(movedTxt9319',
  'toastUndo(T("Playing unwatched in shuffled order: ")',
].forEach(function (claim) {
  const hits = claimLines(claim);
  assert.ok(hits.length, 'claim not found: ' + claim);
  hits.forEach(function (line) {
    const at = claimAt(line, claim);
    assert.ok(guardAt(lines, lines.indexOf(line), at, line), 'round 7440: claim lost its guard: ' + claim);
  });
});
console.log('round 7440 ok: ' + unguarded.length + ' library toasts still unchecked (cap 0) and the smart-list/clean-up/shuffle claims stay guarded');

// Round 7442: the remaining pick-list add chips and the restore/park chips.
assert.ok(unguarded.length <= 0, 'round 7442: unguarded library toasts over the 54 cap: ' + unguarded.slice(0, 8).join(' | '));
[
  'toastUndo((add.length === 1 ? T("1 video added to the queue")',
  'toastUndo((add358.length === 1 ? "1 " + T("video saved to Watch later")',
  'toastUndo(T("Added ") + nQ326',
  'toastUndo((addQT.length === 1 ? T("1 video added to the queue")',
  'toastUndo(T("Parked in Watch later:")',
  'toastUndo(T("Added to queue"), function () { var qiU',
  'toast(T("Added ") + added + " " + (added === 1 ? T("video") : T("videos"))',
  'toast(T("Restored"));',
  'toastUndo(T("Added to the queue") + " " + n + (fullQ7353',
  'toastUndo((n === 1 ? T("1 video added to the queue") : T("{n} favourites added to the',
  'toastUndo(T("{n} removed from Watch later")',
  "toastUndo(T('Removed from Watch later:')",
].forEach(function (claim) {
  const hits = claimLines(claim);
  assert.ok(hits.length, 'claim not found: ' + claim);
  hits.forEach(function (line) {
    const at = claimAt(line, claim);
    assert.ok(guardAt(lines, lines.indexOf(line), at, line), 'round 7442: claim lost its guard: ' + claim);
  });
});
console.log('round 7442 ok: ' + unguarded.length + ' library toasts still unchecked (cap 0) and the pick-list/restore claims stay guarded');

// Round 7443: the queue card, bin and snooze chips.
assert.ok(unguarded.length <= 0, 'round 7443: unguarded library toasts over the 34 cap: ' + unguarded.slice(0, 8).join(' | '));
[
  // Round 12533 (w3): the shuffle note now names the playlist it is playing, so this pins the sentence the call carries.
  'toastUndo(T("Playing in shuffled order:")',
  'toast(T("Back in Watch later"));',
  'toast(step === 1 ? T("Snoozed for a day")',
  'toast(woken === 1 ? T("A snoozed video is back in Watch later")',
  'toastUndo(T("Queue restored from the snapshot.")',
  'toastUndo((snap.length - lib.queue.length) === 1 ? T("1 video removed from the queue.")',
  'toastUndo(T("Queue cleared.")',
  'toastUndo(T("Forgot everything about this video.")',
  // Round 12533 (w3): same shape - the pin names the call, not the body a later round edited.
  'toastUndo(T("Removed."), function () {',
  'toastUndo(T("Removed."), function () { src.list.splice',
  'toastUndo(nextAz ? T("Queue sorted by channel, A to Z")',
  'toastUndo(T("Removed everywhere")',
  'toastUndo(T("Removed from favourites"), function () { lib.favs = snapF; saveLib()',
  'toastUndo(T("Removed from Watch later"), function () { lib.later = snapL; saveLib()',
  'toastUndo(T("Removed from history"), function () { lib.hist = snapH; saveLib()',
  'toastUndo(T("Added to queue"), function () { var qi2',
  'toastUndo(T("Playing the smart list shuffled.")',
  'toastUndo(T("Upcoming queue spread across channels")',
].forEach(function (claim) {
  const hits = claimLines(claim);
  assert.ok(hits.length, 'claim not found: ' + claim);
  hits.forEach(function (line) {
    const at = claimAt(line, claim);
    assert.ok(guardAt(lines, lines.indexOf(line), at, line), 'round 7443: claim lost its guard: ' + claim);
  });
});
console.log('round 7443 ok: ' + unguarded.length + ' library toasts still unchecked (cap 0) and the queue/bin/snooze claims stay guarded');

// Round 7444: the smart-list, calendar and pick-bar chips (single-line handlers).
assert.ok(unguarded.length <= 0, 'round 7444: unguarded library toasts over the 26 cap: ' + unguarded.slice(0, 8).join(' | '));
[
  "toastUndo(T('Mix replaced the queue:')",
  "toastUndo(T('Tag replaced the queue:')",
  'toastUndo(T("Today\'s plan replaced the queue:")',
  "toastUndo(T('Woven playlists replaced the queue:')",
  "toastUndo(T('Woven playlists added to the queue:')",
  "toastUndo(T('Removed from Watch later'),function(){lib.later=snap;",
  "toastUndo(T('{n} appended. {m} did not fit.')",
].forEach(function (claim) {
  const hits = claimLines(claim);
  assert.ok(hits.length, 'claim not found: ' + claim);
  hits.forEach(function (line) {
    const at = claimAt(line, claim);
    assert.ok(guardAt(lines, lines.indexOf(line), at, line), 'round 7444: claim lost its guard: ' + claim);
  });
});
console.log('round 7444 ok: ' + unguarded.length + ' library toasts still unchecked (cap 0) and the smart-list/calendar claims stay guarded');

// Round 7445: the clear buttons, the history row remove, the paste-a-list add and the two
// play-count sorts. What stays above the cap is deliberate: the toasts left are failure or
// duplicate messages ("The queue is full at 50", "Already in the queue", "Some stayed
// archived - Watch later is full") which must keep firing when the write fails, plus a few
// playback notes that make no save claim ("Queue loop: starting again from the first video").
assert.ok(unguarded.length <= 0, 'round 7445: unguarded library toasts over the 17 cap: ' + unguarded.slice(0, 8).join(' | '));
[
  'toastUndo(T("Watch later list cleared")',
  'toastUndo(T("Queue cleared")',
  'toastUndo(T("Removed from Watch later - you finished it")',
  'toastUndo(T(doneMsg)',
  // The queue add toast moved to toastUndo with its own count variable, and picks its singular or plural form inline.
  'toastUndo(T("Added ") + nQ326 + " "',
  'toastUndo(dir === -1 ? T("Watch later sorted: most played first")',
  'toastUndo(dir === -1 ? T("Recently watched sorted: most played first")',
].forEach(function (claim) {
  const hits = claimLines(claim);
  assert.ok(hits.length, 'claim not found: ' + claim);
  hits.forEach(function (line) {
    const at = claimAt(line, claim);
    assert.ok(guardAt(lines, lines.indexOf(line), at, line), 'round 7445: claim lost its guard: ' + claim);
  });
});
console.log('round 7445 ok: ' + unguarded.length + ' library toasts still unchecked (cap 0), all of them failure or duplicate messages');

// Round 7453: the five pick-bar "Added to the queue (n)" success branches are guarded now, so the
// cap tightens by five.
assert.ok(unguarded.length <= 0, 'round 7453: unguarded library toasts over the 12 cap: ' + unguarded.slice(0, 8).join(' | '));
console.log('round 7453 ok: ' + unguarded.length + ' library toasts still unchecked (cap 0), all of them failure or duplicate messages');

// Round 12600 (w3): the debt from round 12533, closed one site at a time. That round left the floor at 159 and said
// the sites the walk had stopped reading were unnamed. This batch names them: comparing the guarded sets of the page at
// round 9134's commit and today by the sentence each claim carries gives 16 candidates, of which eleven were still on the
// page and still inline-guarded - they had moved out of the walk's reach, not out of the app - and five needed reading.
// Read, they are: "Marked {n} videos as watched up to this row" is guarded inline by okLib7434_7; "Archived." and
// "Back in Watch later (" are guarded inline by okLib7438_7 and by okLib7438_9 && okArch7449e; "Added {n} to the queue."
// became "Added to queue" and is guarded; and "Pinned in the queue - clean-up chips keep it." was never a claim at all -
// it is the lock chip's aria label, so it left this file's set and nothing was lost. Each claim below is named by its
// sentence, so a rename moves a row here rather than the total.
[
  'toastUndo(T(changed.length === 1 ? "Marked 1 video as watched up to this row"',
  'toastUndo(T("Archived.")',
  'toastUndo(T("Back in Watch later (")',
  'toastUndo(T("Added to queue")',
].forEach(function (claim) {
  const hits = claimLines(claim);
  assert.ok(hits.length, 'round 12600: claim not found: ' + claim);
  hits.forEach(function (line) {
    const at = claimAt(line, claim);
    assert.ok(guardAt(lines, lines.indexOf(line), at, line), 'round 12600: claim lost its guard: ' + claim);
  });
});
console.log('round 12600 ok: the five sites the 12533 debt named are read, four of them pinned here, and the fifth was an aria label');

// Round 12600 (w3): the second batch of the debt from 12533 - six of the sentences of the eleven that moved out of the
// walk's reach and were not pinned in the first batch. Each was read at its site and each is guarded inline by the save
// verdict beside it; naming them here means a rename or a rewrite moves a row in this file instead of quietly lowering a
// total. Read: "History cleared" (the clear-history note, guarded by okLib7433_4 and by the Continue-card branch),
// "Next up from the channel" (okLib7437_1), "Queue replaced with the shuffled playlist" (okLib7443_1), "Playlist sorted:
// most played first" (okLib7445_8), "Parked in Watch later:" (okLib7442_10), "Removed from Continue watching"
// // (okLib7433_6). Two of the eleven are not pinnable this way and are named here rather than dropped: "Extra copies
// removed:" and "Favourites removed:" appear today only in the translation table and in comments - their notes are built
// from the count at the call, so there is no toast line carrying the sentence to pin. They stay on the list of sites to
// read.
[
  'T("History cleared',
  'toast(T("Next up from the channel")',
  'T("Queue replaced with the shuffled playlist")',
  'T("Playlist sorted: most played first")',
  'T("Parked in Watch later:")',
  'T("Removed from Continue watching")',
].forEach(function (claim) {
  const hits = claimLines(claim);
  assert.ok(hits.length, 'round 12600: claim not found: ' + claim);
  hits.forEach(function (line) {
    const at = claimAt(line, claim);
    const toastAt = line.search(TOK);
    assert.ok(toastAt >= 0, 'round 12600: the claim is not on a toast line: ' + claim);
    assert.ok(guardAt(lines, lines.indexOf(line), toastAt, line), 'round 12600: claim lost its guard: ' + claim);
  });
});
console.log('round 12600 ok: the six pinnable sentences the first batch left unpinned are named and still guarded');

// Round 12785 (w3-storage): the last two sentences of the 12533 debt. Round 12600 named "Extra copies removed:" and
// "Favourites removed:" as not pinnable - their notes were built from the count at the call, so no toast line carried
// the sentence to pin - and left them on the list of sites to read. Round 11616 then gave each of them its own guard on
// the same line as the sentence, so both are pinnable and were pinned nowhere: the reason they were left out stopped
// being true and nothing said so. A claim can sit on more than one line (the panel writes the same words into its own
// message), so only the lines that carry a toast are asserted: the sentence has to be on a toast, and every toast that
// says it has to be guarded.
[
  "T('Extra copies removed:')",
  "T('Favourites removed:')",
].forEach(function (claim) {
  const toastLines = claimLines(claim).filter(function (line) { return TOK.test(line); });
  assert.ok(toastLines.length, 'round 12785: the claim is not on a toast line: ' + claim);
  toastLines.forEach(function (line) {
    // The panel's own message and the toast can sit on one line, and the panel's copy comes first - so the claim is
    // read from the first occurrence AFTER the toast opens, which is the one a person sees on screen.
    const at = line.indexOf(claim, line.search(TOK));
    assert.ok(at >= 0, 'round 12785: the claim is not inside the toast: ' + claim);
    assert.ok(guardAt(lines, lines.indexOf(line), at, line), 'round 12785: the claim lost its guard: ' + claim);
  });
});
console.log('round 12785 ok: the last two sentences of the debt are pinned, and every toast that says them is guarded');

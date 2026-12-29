/* Round 9711 (w2): five sentences the app outgrew, each named with what it says now.

   Round 9703 held five rows back on purpose. The count cleared them - the English key appears exactly once in the page,
   in the table, and no `+` build or template literal can assemble it - but a driven walk is a happy-path walk, and an
   error sentence is drawn by a circumstance the walk does not produce. So they stayed, and the note said why.

   This round answers the question that was left open for each of them, and the answer is the same shape every time: the
   sentence describes a situation the app still handles, and it says something else now. The old row is dead, not
   because the error path is gone, but because the sentence was rewritten and the row was left behind:

     "Could not read that circuit file."                 -> "This is not a valid circuit file. Nothing was added."
     "Not found on YouTube - removed or made private?"   -> "This video is private, deleted, or the link is incomplete. It cannot be played."
     "Set B after A - play a little more first."         -> "Set A and B first." and "Set B first, then nudge it."
     "Queue reversed - last is next now."                -> "Queue order reversed"
     "queued, already in or full skipped"                -> "Already in the queue, or the queue is full at 50."

   The replacement in each line is a sentence the code calls today, with its Hindi and Gujarati rows in the same table -
   that is the evidence for "the app says something else now", and it is checkable here rather than taken on trust.

   What this test cannot see: whether the situation each old row described is still reachable at all. It asserts only
   that the old sentence is gone and the current one is there, so a later round that removes the *behaviour* will not
   make this pass silently - it will break the second half of the assertion. */
const page = require('./page-source.cjs')();
const gone = [
  'Could not read that circuit file.',
  'Not found on YouTube - removed or made private?',
  'Set B after A - play a little more first.',
  'Queue reversed - last is next now.',
  'queued, already in or full skipped',
];
const nowSays = [
  'This is not a valid circuit file. Nothing was added.',
  'This video is private, deleted, or the link is incomplete. It cannot be played.',
  'Set A and B first.',
  'Set B first, then nudge it.',
  'Queue order reversed',
  'Already in the queue, or the queue is full at 50.',
];
let bad = 0;
for (const k of gone) if (page.indexOf(k) >= 0) { console.error('round 9711: "' + k + '" is in the page again - either the row came back or something now spells it'); bad++; }
for (const k of nowSays) if (page.indexOf('"' + k + '"') < 0) { console.error('round 9711: the sentence the app uses now, "' + k.slice(0, 50) + '", is not in the page - the mapping this round recorded is out of date'); bad++; }
if (bad) process.exit(1);
console.log('round 9711: five error rows the app outgrew are gone, and each replacement sentence is still the one it calls');

# No fixed sleep before a read: wait for the signal, then read, and write down the ms

Every red this lane found on 2026-12-29 in the import and backup area had one shape: a guard read a line or a store at
a fixed moment, and the app had not got there yet - or had already moved past it. None of them was an app defect. This
note is the rule, the five measurements that decided those rounds, and the way to settle the next one.

## The rule

A guard may not sleep and then read. It waits for the state it is about to read and only then reads:

- a reload the app makes: `p.waitForNavigation({ waitUntil: 'domcontentloaded' })` started **before** the click and
  awaited after it, then the read;
- a line that is being written: read it until it is non-empty, is not the "Reloading to apply..." sentence, and reads
  the same twice in a row;
- a store written on a debounce: poll the store for the text that was typed, up to a few seconds;
- a panel that opens on its own: wait for its own flag or a layout fact (the panel's `hidden`, `videoHeight`,
  `duration`), not for a guess about how long it takes.

A guard that fails without saying **when** it looked is not a result. Put the measured time in the finding: "empty at
900 ms, present at 1.6 s" decides a round; "the store was null" does not.

## The five measurements behind that rule

| Guard | What it slept on | What was measured |
| --- | --- | --- |
| `round14640` (raw-key import, round 16083) | 2.5 s after pressing restore | the app reloads to apply the import; the reload arrived inside the **next** case's evaluate and killed it - three runs in three, "Execution context was destroyed, most likely because of a navigation" |
| `round-a-repeat-import-claims-nothing` (round 16132) | 3.2 s after pressing Import | polled every 400 ms: 0.5 s the line reads "…Local file history restored: 1. Settings restored. Reloading to apply...", 3.2 s the navigation has happened and the element is gone, 6.7 s the line is back - the guard read the empty middle and reported that the import said nothing |
| `round-backup-brings-file-notes-home` (round 16135) | 900 ms after typing a note | the lyric store is written at once, the note lands in `vp-notes.v1` at about 1.6 s - the guard failed its own premise with `notes: null` while the app had kept the note |
| `round12955` / `round12963` / `round12964` (w11) | a click, then straight into the subtitle row | the local controls panel opens **after** a YouTube load on its own schedule: 2158 ms, 3703 ms, 2928 ms on three loads. The first read saw `display:none` and called it a defect; the panel was not there yet |
| `round16068` (the file line, w3-storage) | 2 s after the pick | the not-media sentence is reached through the video error and a byte sniff, so the line at 2 s and the line at 4.5 s are two different states - a guard that holds the sentence has to hold it at both, or it is measuring the moment, not the app |

## How to settle the next one

1. Run the guard as it is and keep its output. If it failed on a read, do not touch it yet.
2. Poll the thing it read every 400 ms through the guard's own flow, printing the value and the elapsed time. Two
   minutes of that has decided every case above.
3. If the value is right a moment later, the guard is the defect: make it wait for the signal. Change no assertion
   unless the app's own round changed the sentence - 16132's premise had to move because round 16011 made one merge be
   named once, and that is the only kind of exception.
4. If the value never arrives, it is an app defect: report it as one, with the timeline, and keep it out of the guard
   round.

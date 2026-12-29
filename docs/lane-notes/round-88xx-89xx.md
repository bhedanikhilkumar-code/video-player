# Lane notes: the core playback lane - the controls, seeking, media loading, and the length reader every surface asks

## Round 8899 lane note: what the resume arithmetic does at the boundary

Written down because this path is permissive rather than refusing, and a permissive path nobody has written down is a
defect waiting to be rediscovered at 3am. Nothing here is a defect claim. It is what four places do today, read from the
source and then measured on a twelve second headerless webm served by the test harness.

The four places do not agree.

`__vpPosUsable8215(t, dur)` gates the picked-file auto-resume and is the strictest of them: it answers yes only when
`t > 5` and `t < dur - 10`. Measured against a 12.001 s file it says no to 0.05, 10, 11.901, 11.95, 12.001 and 20. The
window is empty on any file shorter than fifteen seconds, and on a long file it refuses a saved position within ten
seconds of the end. A saved position past the end of a shorter file is therefore never resumed by that path: the file
opens at 0:00 and nothing is said, which reads exactly like "you never played this".

`seekRecipe8872(saved, known)` is the explicit-open path - a saved playlist position, and `applyPendingRestore8812` for
anything that is not the auto mark. It clamps with `max(0, min(saved, max(0, known - 0.1)))`, so it lands a tenth of a
second before the end rather than at it, and it dispatches `vp-recipe-clamped8872` when `saved > known`. Measured against
12.001 s: 20 gives 11.901, 12.001 gives 11.901, 11.95 gives 11.901, 10 gives 10, 0.05 gives 0.05. The sentence that
event produces - "Saved spot: {saved} seconds. It is past the end of this file, so this copy opened at {opened} seconds.
The recipe keeps the original spot for a longer copy." - is only painted while the recipe card's own state is "Recipe
restored. Press Play when ready."; the listener returns otherwise, so the same clamp reached any other way is silent.

The recovery card's Retry is the third. Its `finish()` sets `Math.min(t, duration - 0.1)` only when the element reports a
finite duration, and otherwise assigns the raw saved time and lets the element decide. That path does speak: measured end
to end, a link played to 0:10 whose address then served a 3.001 s file, the reload landed at 0:00 and both the card and
the session line said "Source reloaded from the start. This source would not jump back to where it stopped. Press Play
when ready."

`seekLocalTo8842` is the fourth: it clamps to `length`, not `length - 0.1`.

What the element does underneath is worth knowing before anyone "fixes" this arithmetic. On the headerless webm as this
harness serves it, `duration` came back finite on some loads (12.001) and Infinity on others, and `seekable` was `[0, 0]`
on every load measured - an empty seekable range. Asked for 20, 12.001, 11.95, 11.901, 10 or 0.05, the element fired
`seeked`, reported no error, kept `ended` false, and landed at 0:00 every time. So on this file no resume lands past the
end; it lands at the start, and the clamp above is what the app would use if the element could seek at all.

The length the app measures does not survive a reload either: `emptied` clears `lenKnown8812` and the detached learner
mark, and the reader answered null again until the seek bar was pressed or the next load reported a finite duration.
Every rule that needs the length is permissive inside that window, which is the state rounds 8889 to 8898 were all about.

So if a round is spent here it should be on the silence rather than the arithmetic: three of the four paths change a
saved position without a sentence a person can see, and only the recovery card says what happened.

Two structural facts make the picked-file path safe, and they are worth keeping as guarantees rather than observations,
because each has to keep holding if the gate ever changes. `saveLocalPositionNow` writes a place only when the same
`__vpPosUsable8215` would honour it, so the store never holds a position the gate would refuse. And the key is
`name|size|lastModified`, so a shorter copy of the same video is a different file with its own, absent, place. Together
they mean a picked file cannot be resumed somewhere its own length does not allow.

The empty window in `__vpPosUsable8215` is a choice, not a defect: not auto-resuming a twelve second video is defensible.
It is written down here with its arithmetic so nobody later reads it as a bug.

## Round 8899 lane note: a length mark that can outlive the source it was set for

Two probes disagreed, and the disagreement is the finding. Opening a headerless 60 s webm, leaving a place at 0:20,
switching to an mp4 and coming back stalled twice in a row: `lenKnown8812` stayed null, `lenPending8808` stayed "1" for
the whole six seconds watched, `lenProbe8806` and `lenDetached8812` never appeared, `pendingRestore8812` sat at
`"auto:20"` unresolved, and the file played from 0:00 with nothing said - every length-dependent control dead for that
load. The same sequence with the switch timed differently came back cleanly: the detached probe ran, recorded 60.001, and
the file resumed. So it is a race, not a deterministic defect, and it is written down rather than fixed, because a race
that cannot be made to fail on demand cannot be shown to be fixed either.

The shape it would have if it is real: `resolveLengthAtLoad8806` is wired to `loadeddata` and `canplay` only, sets
`lenPending8808`, and schedules a 300 ms timer whose first guard is `if (v.getAttribute("src") !== source8837) return;`.
That return leaves the mark set, and the mark's own guard (`if (v.dataset.lenPending8808) return;`) then refuses every
later attempt for the resource now loaded - so one early return would be permanent for that file. The probes logged every
scheduling and every run of that timer: each run it made was for the resource that was still loaded, so the guard was not
seen failing. The hypothesis is unconfirmed and is recorded as unconfirmed.


## The long session and the list's own actions at 500, measured (w31, 2026-12-25)

The record above left two things open. Both are measured now, on 7624e2e at 390x844, and both are honest.

**A long real playback session.** A 40-second file looping at 4x for 200 seconds, sampled every 15 seconds: the document
went 8,708 nodes to 8,751 in the first two loops and then held at 8,749-8,751 for the rest; localStorage oscillated
between 4,262 and 4,534 characters with no trend; the heap went 27.1 MB to 27.6 MB and then fell to 25.2 MB on a
collection. That is a session that fills its own numbers once and then stays there, not a leak.

**The list's own actions at 500 items.** With 500 picked files, sizes deliberately shuffled: "Sort by size" says "Files
sorted by size, largest first." and the list really is descending (41.0 KB first, 40.1 KB last); "Sort A to Z" says
"Files sorted A to Z." and the rows read clip-0000, clip-0001, clip-0002; "Clear other files" says "Cleared 499 other
files. The playing file stays open." and the card then reads the one file by name; "Copy list" puts 500 numbered rows on
the clipboard - the first "1. clip-0000.mp4 (0.0 MB)", the last "500. clip-0499.mp4 (0.0 MB)" - and says
"File list copied".

**Two things the landing lane had to fix in this lane's kits, so the next one does not ship them.** A guard that drives
Playwright must be named `.browser.cjs`, not `.test.cjs` - ci-static refuses the second name with "scripts that need
Playwright or the browser harness are named .browser.cjs". And an app round's prep must pass the bundle it replaces to
`scripts/mkpatch.py` as well as printing it in the delete list, or the gate gets no whole-file deletion line and audits
the twelve-megabyte bundle line by line.

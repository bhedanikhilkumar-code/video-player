# Writing a test here

Three rules, learned the hard way. They apply to every test in this directory.

**Build the precondition before you measure.** A panel that needs a file, a row,
a language or a settled layout shows nothing until it has one, and a sweep over
what happens to be visible measures whatever the page felt like hiding. Load the
file, seed the row, set the language, wait for the layout to stop moving - then
measure.

**Prove the guard fails before you trust it.** Write the check, then break the
thing it exists to catch in a scratch copy and watch it go red naming that
thing. A guard that has never failed is a guard nobody has tested. Run it
against the commit before the fix when there is one.

**Print what it actually measured.** A sweep that saw nothing and a sweep that
saw everything correct both report success. Print the count, the sample or the
list, so the two look different in the log.

**Take your round number from your own block.** Each lane owns a range and never
leaves it - worker 2: 81xx, worker 3: 82xx, worker 4: 83xx, worker 5: 84xx,
worker 6: 85xx, worker 7: 86xx, worker 8: 87xx. Take the next free number inside
your block and increment it. Numbers already used stay as they are; nothing gets
renumbered. Eight lanes checking main for a free number still collide, because
two can open a pull request in the same minute.

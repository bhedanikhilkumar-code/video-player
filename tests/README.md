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

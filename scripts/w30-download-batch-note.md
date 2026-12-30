## The download card speaks for the batch, the row for its own file (round w30, third round)

Driven against a stubbed downloader (two queued links, the first one's Save link answered 404, the second's file
served), watching every write into a live region: the sentence "Save link is no longer available. Download again from
this row." arrived **twice** - once into the row's own region `#dlQSr` and then again into the card's result line
`#dlStatus`, which is a `role="status"` of its own. A screen-reader user heard it twice in a row. The same run also
caught a wrong sentence: the card ended the batch with "2 downloads finished." although one of the two files was not on
the server at all.

Both come from one place. `queueResult9061()` wrote the card's result line, and it counted a finished task whose Save
check found the file gone as a file that arrived, and its success side reused the per-file sentence when every finished
row was gone. The card speaks for the batch; the row speaks for its own file, and the per-file sentence belongs to the
row.

The repair: the batch counts what arrived (`done - gone`), the card's success side never writes the per-file Save-link
sentence, and when nothing arrived and nothing failed the card writes nothing - the rows have already said why. No new
sentence was added: the app's own strings carry both cases.

**Decided, not deferred:** when every finished file's Save link is gone (nothing arrived, nothing failed) the card says
nothing. That is the true state - each row has already said why - and repeating it in a batch line is exactly the double
announcement this round removed. No new sentence is to be written for that case; a future round that wants one needs
Hindi and Gujarati rows and a reason better than symmetry.

The guard (`tests/round-<N>-a-download-failure-is-said-once.browser.cjs`) drives the two-link case and requires the
per-file sentence to appear in the row's region only, and the batch line to count the one that arrived. It is red on
the base on both counts (the duplicate first, and - with the count mutated back to `done` - "2 downloads finished."),
and green after the repair.

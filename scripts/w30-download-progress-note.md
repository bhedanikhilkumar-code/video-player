## The line counts up, the announcement does not (round w30, fourth round)

Driven against a stubbed downloader (a formats lookup, then a download reporting 20/40/60/80%), watching every write
into a live region and sampling what a person sees in the line: the single download wrote a **new percentage into
`#dlStatus` on every poll**, and `#dlStatus` is a `role="status"`. A five-poll download said "Making the MP3... 20%",
40%, 60%, 80%; a real one that reports finer steps says a hundred of them. The queue's own region refuses percentages on
purpose - round 13054's guard asserts "no percentage is ever said" - so the same app treated a percentage as noise in
one place and streamed it in another.

The repair keeps the visible line counting up on every poll and moves the number into a span the accessibility tree does
not carry (`aria-hidden="true"`), so the live region's sentence changes once when the work starts instead of once per
poll. Measured after: two announcements for the whole download ("Making the MP3..." and "Done! Your download will start:
file"), and the visible line still walked 20, 40, 60, 80.

Two things this round does not do, recorded rather than quietly dropped:

- **No halfway mark.** A 50% announcement would either need a sentence that does not exist in Hindi and Gujarati, or it
  would put the number back into the live text and make the line flip between "Making the MP3..." and "Making the MP3...
  50%", announcing the prefix twice. Two announcements per download is inside the four the seam allows.
- **The failure case is guarded on a fresh page.** A download that fails between two polls is driven on a second page
  with the failure armed before the lookup (reopening the formats box on the same page is what did not work): two
  running polls, then the server gives up. Measured: "Making the MP3..." once, then the failure sentence once in
  `#dlError` (`role="alert"`), no percentage at all - two announcements for a download that ends badly. The guard pins
  that too.

The guard (`tests/round-<N>-the-line-counts-up-the-announcement-does-not.browser.cjs`) pins, in both cases: no
percentage in any announcement, at most four announcements for the clean download (two for the failing one), the failure
sentence said exactly once, and a visible line that still changes and never goes backwards. It is red on
the base (the percentages are the announcements) and green after the repair; with the span put back into the
accessibility tree it goes red again. Measured ~55 s on this box, budget 150 s.

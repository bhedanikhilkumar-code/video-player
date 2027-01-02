## A removed queue row keeps the caret in the queue (round w30, fifth round)

The download queue's render puts the caret back on the same row's same control after every repaint, and on the row
itself when that control is gone (rounds 12987 and 13038). Neither helps once the **row** is gone. Measured with a
stubbed downloader, two rows queued, the waiting row's Remove chip focused: one press later `document.activeElement`
was `BODY` - the top of the document - while the queue was still on screen with a row in it. A person reading the queue
with a keyboard was back at the top of the page and had to tab through the whole document to find the queue again.

The same fall happened from the other side of the list. The head chips (Clear, Clear finished, Retry failed, Start) are
hidden by the same render, and a control that becomes hidden does not keep the caret: with the Clear chip focused and
pressed, the caret was on `BODY` again. The announcement worked in both cases ("Removed from the queue: One", "Download
queue cleared") - it was the caret that was lost.

The repair is one place, the render that owns the caret: the focused row's index and the focused head chip are noted
before the swap, and after the head's own render a caret that fell to `BODY` is put back inside the card - on the row
that took the removed row's place, else on the queue's own heading, else on the card's heading when the whole queue
block has gone. Nothing here adds a tab stop: the rows are already `tabIndex = -1`, and the two headings get
`tabindex="-1"` only when the caret is put on them.

The guard (`tests/round-<N>-a-removed-row-keeps-the-caret-in-the-queue.browser.cjs`) pins all three shapes: the caret
on the queue heading after the Clear chip hides itself, on a row that is still in the queue after a row is removed, and
on the card heading when the last row goes and the queue block hides. Measured ~45 s on this box, budget 120 s. It is
red on the base (caret on `BODY` in every shape), green after the repair, and red under mutation - dropping the
row-index fallback sends the caret to the heading instead of a row, and dropping the card-heading fallback leaves it on
`BODY` when the queue empties.

Not measured: a row removed by the batch drain while its own control has the caret (the drain removes rows the server
finished, and the same fallback covers it in code, but the guard drives only the two presses above).

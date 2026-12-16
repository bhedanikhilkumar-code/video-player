# Lane notes: index

Every lane used to append to this one file, so a landing that touched it collided with every other lane landing at
the same moment - a rebase and a force-push each time, for a file nobody reads in order. The notes now live one
file per lane under `docs/lane-notes/`, and this page is the index. It holds no notes of its own.

Append to the file for your lane. If your lane has no file here yet, add one named after its branch prefix and a
row to this table; do not append to another lane's file, and do not rewrite what is in it.

| file | sections | what it holds |
| --- | --- | --- |
| [ci.md](lane-notes/ci.md) | 3 | The Actions queue and its API: why cancel accepts and does nothing, force-cancel, and why a concurrency group keyed on the ref was one group for every run. |
| [w2.md](lane-notes/w2.md) | 70 | The captions, settings, shortcut-help and i18n lane. Everything whose branch names w2. |
| [w7.md](lane-notes/w7.md) | new | The downloader, the download queue and its status line, and which note holds the line. |
| [round-96xx-97xx.md](lane-notes/round-96xx-97xx.md) | 46 | The same captions lane, from before its branches were named w2/ - cue selects, cloze cards, the caption reader, the sheet. Frozen: append to w2.md. |
| [w3.md](lane-notes/w3.md) | 14 | The storage lane: saves, the write order, what a refused write frees. |
| [round-94xx-95xx.md](lane-notes/round-94xx-95xx.md) | 7 | Rounds whose branches named no lane: dead keys, formatters, an offer on the wrong surface. Frozen unless a round lands under that branch prefix again. |
| [history.md](lane-notes/history.md) | 7 | Sections from branches that predate the per-lane naming, and one-rule / clean-sweep notes. Frozen. |
| [round-90xx-91xx.md](lane-notes/round-90xx-91xx.md) | 1 | The finder lane: the Search-everything box, its filter, sorting, match highlighting and rows. |
| [w6.md](lane-notes/w6.md) | 1 | One section from the hang lane. |
| [w8.md](lane-notes/w8.md) | 2 | Fetching main in this box, and measuring a surface after it has stopped moving. |
| [w13.md](lane-notes/w13.md) | 1 | Full screen, picture-in-picture and the media session: what the OS is handed, what each surface promises, and the file that had no picture to float. |
| [round-88xx-89xx.md](lane-notes/round-88xx-89xx.md) | 2 | The core playback lane: the controls, seeking, media loading, and the length reader every surface asks. Rounds whose branches named no lane. |
| [w4.md](lane-notes/w4.md) | 21 | The player's visual design and accessibility: focus, contrast, tap targets, the sweeps that measure them, the widths where a layout stops holding, what a measuring instrument owes the page, and how a count about the suite can be wrong. |
| [w17.md](lane-notes/w17.md) | 3 | Long strings and mixed direction: a number inside a sentence (the count-of-a-set audit and the Getting started line that ignored its count), the two sites that still shorten a name by UTF-16 units, and the placeholder audit that came back clean. |

175 sections in all. The split was made by blaming each heading, following it to the merge commit that brought it
in, and reading the branch name off that pull request - so a section sits in the file its own branch names, not in
the file its subject suggests. `git log` on any moved section recovers the same answer.

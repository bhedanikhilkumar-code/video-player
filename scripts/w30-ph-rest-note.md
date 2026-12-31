
## The rest of the placeholder fields fit (round w30, fourteenth round)

Four more fields state a rule or an example in their placeholder and were narrower than it. Measured on main at 360 and 390
wide, in English, Hindi and Gujarati:

| field | placeholder (en) | needs | had |
| --- | --- | --- | --- |
| `#tgIn` | Tag (e.g. workout) | 128px | 112-142px |
| `#whIn` | Title or link | 77px | -17 to 13px (two chips squeezed it) |
| `#lpLinkIn303` | https://... direct .mp4 / .mp3 link | 225px | 161-191px |
| `#clSearch422` | Search circuits, videos and loop names | 278px | 210-240px |

Each repair is its own rule, because a blanket rule made two of them narrower: the link box went 161 -> 129 and the circuits
search 210 -> 187, since their rows do not wrap.

- `#tgIn`: a 10px horizontal padding. No layout change (row stays 92px).
- `#whIn`: its own line in a wrapping row. Row 44 -> 92px, accepted: a cut label is worse than a line.
- `#lpLinkIn303`: its own line in a wrapping row. Row 48 -> 104px, Play link below it, still drawn.
- `#clSearch422`: a 10px padding, and the English placeholder shortened to "Search circuits, videos, loops". The Hindi and
  Gujarati placeholders already fit (196 and 198px), so the new translation key keeps their existing wording, and the
  aria-label keeps the full sentence, so the accessible name loses nothing.

The guard (`tests/w30-the-rest-of-the-placeholders-fit.browser.cjs`) holds four things per field in all three languages at
360 and 390 wide: the whole placeholder fits its text area, the field is still drawn, its row grew by no more than one line,
and every control beside it is still drawn. Red on the base (`128 into 112` for the tag box), green with the repair, ~33 s
against a 120 s budget.

Not covered: `#plName`. It measured 182px wide with a 176px label earlier, but on this boot it is 294px wide with 244px of
text area and fits - the earlier number did not repeat, so it is left out of this round rather than claimed as a defect.

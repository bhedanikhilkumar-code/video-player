"""One row of rounds/needs-tag.md, and how to read one back.

Round 16035 (w13), from main's identity audit: a row named the tag, the version, the merge, the reason and the day, and not the lane or the
round that owe the tag - so the desk said a tag was owed without saying whose work was missing. The two columns are appended, so a reader that
takes the first five by position still works and an older row still parses with them empty.
"""

COLUMNS = ['tag', 'version', 'merge', 'why', 'day', 'lane', 'round']


def format_row(tag, version, merge, why, day, lane=None, number=None):
    """The row as it is written: seven cells, the last two naming whose round owes the tag."""
    cells = [str(tag), str(version), str(merge), str(why or '').replace('|', '/'), str(day),
             str(lane or ''), str(number or '')]
    return '| ' + ' | '.join(cells) + ' |'


def parse_row(line):
    """A row as a dict. An older five-column row parses with lane and round empty, and is still a row."""
    cells = [c.strip() for c in str(line or '').strip().strip('|').split('|')]
    out = {}
    for i, key in enumerate(COLUMNS):
        out[key] = cells[i] if i < len(cells) else ''
    return out

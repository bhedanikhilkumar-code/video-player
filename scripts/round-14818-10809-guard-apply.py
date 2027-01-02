#!/usr/bin/env python3
"""Round 14818 (w29): round10809's fixture mentions the file in real code, not in a comment.

The guard builds two fixture guards whose only reference to index.html was a comment. Round w13 made the sample match read
the source with its comments removed, so the fixture was never a candidate: guards_naming returned an empty sample and the
guard called that a selection failure - it was measuring nothing at all. The mention is real code now, which is what a guard
that reads a file looks like.
"""
import io, sys

PATH = 'tests/round10809-over-budget-is-a-failure.test.cjs'
OLD = """      '// GUARD-BUDGET: 2 s - a fixture, so the sample fits the call\\n// it reads index.html\\n');"""
NEW = """      '// GUARD-BUDGET: 2 s - a fixture, so the sample fits the call\\n' +
      // Round 10809 (w29): the match reads the source with its comments removed (round w13's rule), so a mention that lives
      // only in a comment is not a match key and this fixture was never a candidate - the guard measured an empty sample
      // and called it a selection failure. The mention is real code now, which is what a guard that reads a file looks like.
      'const page = require("node:path").join(__dirname, "..", "index.html");\\n' +
      'module.exports = page;\\n');"""

s = io.open(PATH, encoding='utf-8').read()
if NEW in s:
    print('round 14818: already applied')
    sys.exit(0)
if s.count(OLD) != 1:
    raise SystemExit('round 14818: the fixture line is not in %s (%d matches)' % (PATH, s.count(OLD)))
io.open(PATH, 'w', encoding='utf-8', newline='\n').write(s.replace(OLD, NEW))
print('round 14818: the fixture names index.html in code')

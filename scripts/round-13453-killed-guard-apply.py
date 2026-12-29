#!/usr/bin/env python3
"""Round 13453 (w9): a guard killed on the base pass is unmeasured, not inherited.

guards_failing_on_base returned a guard it killed as red on the base, and red on the base is the waived list. So a guard too
slow to fit its own declared budget was inherited as if main were red and its failure on this tree was waived: a landing
green having measured nothing, with the log claiming main was red. The 30 s default is under several guards' real cost
(7518 declares 30 s and takes ~85 s), so this is happening on rounds now, not hypothetically.

A kill goes in its own bucket. It is never a red, it is never inherited, and the landing prints it as a hole with the guard's
name. Nothing about over_budget changes: a guard the landing itself edits still blocks when it cannot finish.
"""
import sys

def must(path, old, new, why):
    s = open(path, encoding='utf-8').read()
    if s.count(old) != 1:
        sys.exit('apply: %s is not where this round expects it in %s (%d matches)' % (why, path, s.count(old)))
    open(path, 'w', encoding='utf-8').write(s.replace(old, new, 1))

LAND = 'scripts/land.py'

must(LAND, """    red = set()
    unmeasured = []
""", """    red = set()
    unmeasured = []
    # Round 13453 (w9): the guards this pass killed at their own declared budget. A kill is not a measurement of the base,
    # so it is neither a red nor an inherited red, and it is reported separately rather than waived.
    killed = set()
""", 'the base pass accumulators')

must(LAND, """        except subprocess.TimeoutExpired:
            return rel
        return rel if first.returncode != 0 else None
""", """        except subprocess.TimeoutExpired:
            # Round 13453 (w9): this used to return the guard as red on the base, and red on the base is the waived list -
            # so a guard too slow for its own declared budget was inherited as if main were red, and its failure on the
            # tree was waived. A kill says nothing about the base. It goes in its own bucket and the landing names it.
            killed.add(rel)
            return None
        return rel if first.returncode != 0 else None
""", 'the timeout handler in the base pass')

must(LAND, """    if not rels or not base:
        return None, []
""", """    if not rels or not base:
        return None, [], set()
""", 'the base pass return when there is nothing to measure')
must(LAND, """        subprocess.run(['rm', '-rf', tmp], capture_output=True, text=True)
        return None, []
""", """        subprocess.run(['rm', '-rf', tmp], capture_output=True, text=True)
        return None, [], set()
""", 'the base pass return when the worktree cannot be created')

must(LAND, """        subprocess.run(['rm', '-rf', tmp], capture_output=True, text=True)
    return red, unmeasured
""", """        subprocess.run(['rm', '-rf', tmp], capture_output=True, text=True)
    return red, unmeasured, killed
""", 'the base pass return')

must(LAND, """def inherited_sentence(inherited, base):""",
     """def killed_sentence(killed, base):
    \"\"\"The guards the base pass killed at their own declared budget, each named, because the landing sampled a hole.

    Round 13453 (w9), from main: a kill was being returned as red on the base and inherited, so a landing that sampled a
    guard too slow for its declaration went green having measured nothing and said main was red. The hole is named here in
    land.py's own words, with the guard and the tree, because a hole that is counted and not named reads as coverage.
    \"\"\"
    return ('land: %d guard(s) could not be measured at the base because they were killed at the budget they declare for '
            'themselves (%s), so this landing sampled a hole where they would have been and cannot say whether it broke '
            'them: %s. A kill is not evidence that the base is red, so none of these is inherited; the declaration is the '
            'defect, and the nightly sweep is where it gets fixed.'
            % (len(killed), (base or 'no base named')[:8], ', '.join(killed)))


def inherited_sentence(inherited, base):""", 'the sentence helper')

must(LAND, """        _base_red, _unmeasured = guards_failing_on_base(
            root, args.base, sorted(set(list(failed or []) + _edited_guards)), env=env, first=_first)
        caused, inherited, fixed = split_guard_failures(failed or [], _base_red, _edited_guards)
""", """        _base_red, _unmeasured, _killed = guards_failing_on_base(
            root, args.base, sorted(set(list(failed or []) + _edited_guards)), env=env, first=_first)
        # Round 13453 (w9): a kill is not a red. The guards killed at the base come out of both sides of the split - not
        # caused, because a kill measured nothing, and not inherited, because a kill is not evidence about main - and the
        # landing names them below as the hole it sampled.
        _killed = set(_killed or ())
        _failed_for_split = [g for g in (failed or []) if g not in _killed]
        caused, inherited, fixed = split_guard_failures(
            _failed_for_split, None if _base_red is None else [g for g in _base_red if g not in _killed], _edited_guards)
""", 'the call site')

must(LAND, """        if _base_red is None and failed:""",
     """        _holes = [g for g in (failed or []) if g in _killed]
        if _holes:
            print(killed_sentence(_holes, args.base))
        if _base_red is None and failed:""", 'the hole report')

# the guard that already unpacks the base pass: same measurement, one more bucket
TEST = 'tests/round12958-the-base-says-which-reds-it-already-had.test.cjs'
must(TEST, '    red, unmeasured = land.guards_failing_on_base(work, base, rels)',
     '    red, unmeasured, killed = land.guards_failing_on_base(work, base, rels)', 'the 12958 unpack')
must(TEST, '_none_red, _none_un = land.guards_failing_on_base(work, base, rels, wall=0)',
     '_none_red, _none_un, _none_killed = land.guards_failing_on_base(work, base, rels, wall=0)',
     'the 12958 wall-0 unpack')
must(TEST, "_b_red, _b_un = land.guards_failing_on_base(work, 'deadbeefdeadbeefdeadbeefdeadbeefdeadbeef', rels)",
     "_b_red, _b_un, _b_killed = land.guards_failing_on_base(work, 'deadbeefdeadbeefdeadbeefdeadbeefdeadbeef', rels)",
     'the 12958 bad-base unpack')
print('apply: round 13453 applied')

# Round 13453 (w9): two expectations in this guard went stale when round 13012 added the second pass, which measures every
# guard the wall did not reach on its own. They are re-pinned to what the code does and says, not loosened: a wall of zero
# now measures every guard alone, so the two guards that are red at the base come back red, and the unmeasured list is
# emptied by that pass instead of holding all four. This guard has been failing on main since 13012 and was waived as
# inherited on every landing that sampled it, which is the same defect as the one this round repairs.
must(TEST, """assert.deepEqual(out.wall0_red, [], 'a wall of zero measures nothing: ' + JSON.stringify(out.wall0_red));
assert.equal(out.wall0_unmeasured.length, 4,
  'a wall of zero names every guard it did not measure rather than calling them inherited: ' + JSON.stringify(out.wall0_unmeasured));""",
     """assert.deepEqual(out.wall0_red, ['tests/guard-a.test.cjs', 'tests/guard-c.test.cjs'],
  'a wall of zero still measures every guard alone, so the base reds are named: ' + JSON.stringify(out.wall0_red));
assert.equal(out.wall0_unmeasured.length, 0,
  'the second pass measures every guard the wall did not reach, so nothing is left unmeasured: ' + JSON.stringify(out.wall0_unmeasured));""",
     'the wall-0 expectations')

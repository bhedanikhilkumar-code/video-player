"""Which of a round's own files a plan adopted after a re-apply does not carry.

Round 155xx (w13), from main and w10's --files-from-prep measurement: a bundle's name is its content hash. A re-apply onto a moved base
rewrites the bundle, so the plan the lock adopts names app-1.<new>.js while the plan the round was written against named app-1.<old>.js.
The check that refuses "another round's plan" compared the two lists literally, so every bundle round was refused as another round's
work - the plan was this round's, with its bundle renamed by the base.

The slot is the file: app-<n>. A round's own files must all appear in the plan, except that a bundle is matched by its slot rather than
by its name, and a slot the round wrote must appear exactly once - two bundles in one slot is the stale-bundle defect, not a match.
"""
import os
import re

BUNDLE = re.compile(r'^app-(\d+)\.[0-9a-f]{6,}\.js$')


def _split(paths):
    plain, slots = set(), {}
    for path in (paths or ()):
        name = os.path.normpath(str(path))
        got = BUNDLE.match(os.path.basename(name))
        if got:
            slots.setdefault('app-' + got.group(1), []).append(name)
        else:
            plain.add(name)
    return plain, slots


def missing_round_files(round_files, plan_files, retired=()):
    """The round's own files the plan does not carry, bundles matched by slot. A sentence per problem, empty when the plan is this
    round's.

    A slot the round wrote and the plan does not carry is reported by its slot name, because the name it was written under is the one
    thing that is allowed to change. A slot the plan carries twice is reported too: that is a stale bundle riding beside the new one,
    which no comparison of names would have caught.
    """
    round_plain, round_slots = _split(round_files)
    plan_plain, plan_slots = _split(plan_files)
    # Round 155xx (w13), from main and w3's 16011: a re-apply inside the lock can leave the base's bundle in the tree while the plan carries
    # its deletion - the plan retires it by name, so two bundles in one slot is exactly right at that moment and not a stale one riding
    # along. What is retired is not carried, so it is not counted here.
    gone = {os.path.normpath(str(p)) for p in (retired or ())}
    plan_slots = {slot: [p for p in paths if p not in gone] for slot, paths in plan_slots.items()}
    out = [p for p in sorted(round_plain - plan_plain)]
    for slot in sorted(round_slots):
        carried = plan_slots.get(slot) or []
        if not carried:
            out.append(slot)
        elif len(carried) > 1:
            out.append('%s carries %d bundles (%s)' % (slot, len(carried), ', '.join(sorted(carried))))
    return out

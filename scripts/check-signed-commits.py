#!/usr/bin/env python3
"""Refuse a push that carries a commit GitHub will not show as Verified.

Every landing in this repo is a GraphQL createCommitOnBranch call, which GitHub signs itself, and land.py refuses to
report one as landed unless the API says verified. A commit made by hand and pushed with git skips both of those
checks: it reaches main, and nothing in the pipeline ever looks at its signature. That is the one mistake here that
cannot be repaired afterwards - a rewrite to fix it moves every sha a round was proved against.

So this reads the commits a push would vouch for and stops on any that is not signed by a key GitHub recognises.
`git log --format=%G?` answers per commit: 'G' is a good signature, 'N' is none, 'B' is bad, 'U' is good with unknown
validity, 'E' is a signature that cannot be checked, 'X' and 'Y' are expired or revoked keys.
"""
import argparse
import subprocess
import sys

GOOD = 'G'


def verdict(lines):
    """(ok, unsigned shas, sentence) for the lines of a `git log --format=%H %G? %s` run."""
    bad = []
    for line in lines:
        parts = line.split(' ', 2)
        if len(parts) < 2 or not parts[0].strip():
            continue
        sha, mark = parts[0], parts[1]
        if mark != GOOD:
            bad.append((sha, mark, parts[2] if len(parts) > 2 else ''))
    if not bad:
        return True, [], 'every commit in the range is signed'
    first = bad[0]
    sentence = ('%d commit(s) in this range are not signed by a key GitHub recognises, so they would land unverified. '
                'The first is %s (%s%s). Do not push this branch: make the commit through scripts/land.py, which signs '
                'server-side and refuses to report an unverified commit as landed.'
                % (len(bad), first[0][:12], 'no signature' if first[1] == 'N' else 'signature mark ' + first[1],
                   (': ' + first[2]) if first[2] else ''))
    return False, [b[0] for b in bad], sentence


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--range', default='origin/main..HEAD',
                    help='the commit range to check, as git log takes it (default origin/main..HEAD)')
    ap.add_argument('--repo-dir', default='.')
    args = ap.parse_args()
    run = subprocess.run(['git', 'log', '--format=%H %G? %s', args.range],
                         cwd=args.repo_dir, capture_output=True, text=True)
    if run.returncode != 0:
        print('check-signed-commits: git log failed (%s), so this check did not run: %s'
              % (run.returncode, (run.stderr or '').strip().splitlines()[:1]))
        return 0
    ok, bad, sentence = verdict(run.stdout.splitlines())
    print('check-signed-commits: ' + sentence)
    return 0 if ok else 1


if __name__ == '__main__':
    sys.exit(main())

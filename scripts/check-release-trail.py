#!/usr/bin/env python3
"""Every app round that landed has a tag, a release and a package - and the ones that do not are named.

    python3 scripts/check-release-trail.py [--count 20] [--releases-json FILE] [--registry-json FILE]

Round 14144 (w22), from main: the rule is his and it is old - a round that changes app code gets a version tag, a GitHub
Release and a package update - and nothing enforced it. The audit on 2026-12-25 that found round 13940 took three lists and
a person: a tag list, a release list and a workflow-run list. That is the shape this script replaces, so the next hole is
named the moment a release runs rather than by the next audit.

Three questions per app round, in the order a person asks them:

  1. is there a tag on the commit that landed the round?
  2. does that tag have a release?
  3. does the package registry hold that version?

A round that fails any of them is named with the sentence that says which one. Rounds that carry no app code are skipped:
they publish nothing, so there is nothing to look for.

The two lookups that need the network can be handed in as files (--releases-json, --registry-json) so a guard can drive the
whole thing offline, or asked for here with --ask. A registry it cannot read is reported as unknown rather than as a hole: a
token without packages:read is not evidence that a version is missing.

A round that merged without a version can be DECLARED in rounds/release-trail-exceptions.txt rather than backfilled: one line
per round, "14115 e7ae9d8c - merged without a version; named, not backfilled". A declared round is not counted as a hole, and it
is still named in the output, so the record says what happened instead of hiding it. A declared round that turns out to have a
tag, or a line whose merge does not match the round, is reported - an exception list that is never read is a place holes go to
be forgotten.

Round NEXT (w22), from main: the sentence above said "without them the script asks GitHub and the registry itself", and it did
not - both stayed None and every column printed "not asked", so the one thing the check exists for could never be answered
from CI. --ask is that promise made true: gh release list for the releases, npm view for each tagged version, and any failure
that is not a definite 404 is 'unknown' rather than a hole.
"""
import argparse
import json
import os
import re
import subprocess
import sys

APP_CODE = ('index.html', 'scripts/bundles.manifest')
VERSION = re.compile(r'^v(\d+)\.(\d+)$')


def git(*args, cwd=None):
    return subprocess.run(['git'] + list(args), cwd=cwd, capture_output=True, text=True)


def version_key(tag):
    m = VERSION.match(tag)
    return (int(m.group(1)), int(m.group(2))) if m else (-1, -1)


def carries_a_version(merge, cwd):
    """Whether this round touched package.json - which is what makes a version tag expected.

    Round w13, from main: a fix-only app round - app-1/app-2/app-3 or index.html, no package.json - ships no new function and
    has no version, so its missing tag is expected and not a hole. A round that does touch package.json still owes a tag, a
    release and a package, so this does not turn a real hole green.
    """
    files = git('diff', '--name-only', merge + '^1', merge, cwd=cwd).stdout.split(chr(10))
    return any(f.strip() == 'package.json' for f in files)


def is_app_round(merge, cwd):
    files = git('diff', '--name-only', merge + '^1', merge, cwd=cwd).stdout.split('\n')
    for f in files:
        base = os.path.basename(f)
        if f in APP_CODE or base.startswith('app-') and base.endswith('.js') or base == 'sw.js':
            return True
    return False


# Round NEXT (w22): the two binaries --ask shells out to, named so a guard (or a box with a wrapper) can point at its own
# without a PATH fight. Unset is the plain name, which is what CI and this box both have.
GH_BIN = os.environ.get('VP_GH_BIN') or 'gh'
NPM_BIN = os.environ.get('VP_NPM_BIN') or 'npm'


def asked_releases(repo):
    """The releases GitHub holds, as {tag: row}, or None when it cannot be read.

    Round NEXT (w22): --ask. gh is what every workflow runner and this box both have; a failure here is not a hole in the
    trail, it is a question that could not be asked, and None says exactly that.
    """
    out = subprocess.run([GH_BIN, 'release', 'list', '--limit', '200', '--json', 'tagName', '--repo', repo],
                         capture_output=True, text=True)
    if out.returncode != 0:
        print('check-release-trail: the release list could not be read (%s), so the release column stays unasked'
              % ((out.stderr or '').strip().splitlines() or ['no reason given'])[-1][:160], file=sys.stderr)
        return None
    try:
        return {r.get('tagName'): r for r in json.loads(out.stdout or '[]')}
    except ValueError:
        return None


def asked_registry(name, tags, registry_url='https://npm.pkg.github.com'):
    """{tag: True|False|'unknown'} for the versions a tagged release would have published.

    Round NEXT (w22): --ask. One `npm view` per tag, because the registry has no way to ask about a list at once. A version
    the registry answers with E404 is absent - that is the one answer that is a hole. A refusal (no token, no packages:read,
    no network) is 'unknown': a question that could not be asked is not a version that is missing.
    """
    answers = {}
    for tag in tags:
        version = tag[1:] + '.0' if VERSION.match(tag) else None
        if not version:
            continue
        out = subprocess.run([NPM_BIN, 'view', '%s@%s' % (name, version), 'version', '--registry=' + registry_url],
                             capture_output=True, text=True)
        if out.returncode == 0:
            answers[tag] = (out.stdout or '').strip() == version
        elif 'E404' in (out.stderr or '') or 'E404' in (out.stdout or ''):
            answers[tag] = False
        else:
            answers[tag] = 'unknown'
    return answers


EXCEPTIONS = 'rounds/release-trail-exceptions.txt'


def declared(cwd, path):
    """{round: (sha, reason)} from the exception file, or {} when there is none.

    Round NEXT (w22), from main: a round that merged without a version is a fact that cannot be undone - a tag cut on it now
    would be a release older than the ones above it, and GitHub would call it the latest. The list is how the fact is recorded
    instead of hidden: one line per round, the round number, the merge it landed as, and the reason after a dash.
    """
    full = os.path.join(cwd, path)
    if not path or not os.path.exists(full):
        return {}
    out = {}
    with open(full, encoding='utf-8') as fh:
        for line in fh:
            line = line.strip()
            if not line or line.startswith('#'):
                continue
            m = re.match(r'^(\d+)\s+([0-9a-f]{7,40})\s*-\s*(.*)$', line)
            if m:
                out[int(m.group(1))] = (m.group(2).lower(), m.group(3).strip())
    return out


def stale_declarations(cwd, path, ref='origin/main'):
    """Every line of the exception list, checked - not only the rounds inside this run's window.

    Round 14990 (w22), from main and a measurement: the file was validated only for the rounds this run printed, so a line
    older than --count was never looked at. I added a line naming a merge that does not exist and a line naming the wrong merge
    for a declared round, and the check printed its usual holes and said nothing about either. A malformed line was worse: the
    reader skips it without a word, so the line is not in the record at all while the file still looks like it says something.

    Returns one sentence per bad line: a shape that does not read, a merge that is not on the ref, a merge whose subject does
    not name that round, a round declared twice, and a declared round that has since been tagged (the line is stale).
    """
    full = os.path.join(cwd, path)
    if not path or not os.path.exists(full):
        return []
    shape = re.compile(r'^(\d+)\s+([0-9a-f]{7,40})\s*-\s*(.*)$')
    bad, seen = [], {}
    with open(full, encoding='utf-8') as fh:
        for n, line in enumerate(fh, 1):
            text = line.strip()
            if not text or text.startswith('#'):
                continue
            m = shape.match(text)
            if not m:
                bad.append('line %d of %s reads %r and is not "<round> <merge> - <reason>", so the reader skips it and the '
                           'line is not in the record at all' % (n, path, text[:70]))
                continue
            number, sha = int(m.group(1)), m.group(2).lower()
            if number in seen:
                bad.append('round %d is declared twice in %s (lines %d and %d) - the second line is the one that counts, so '
                           'the first says nothing' % (number, path, seen[number], n))
            seen[number] = n
            commit = git('cat-file', '-e', sha + '^{commit}', cwd=cwd)
            if commit.returncode != 0:
                bad.append('round %d is declared in %s against %s, and that is not a commit - the line names a merge that '
                           'does not exist' % (number, path, sha[:8]))
                continue
            # A fixture repository has no origin/main, so the ref the line is checked against is the one this repo has: the
            # remote-tracking main when it exists, HEAD otherwise. A commit that is not an ancestor of the ref it was checked
            # against is a declared merge that never landed, which is not an exception.
            _ref = ref
            if git('rev-parse', '--verify', '--quiet', ref, cwd=cwd).returncode != 0:
                _ref = 'HEAD'
            on_ref = git('merge-base', '--is-ancestor', sha, _ref, cwd=cwd)
            if on_ref.returncode != 0:
                bad.append('round %d is declared in %s against %s, which is not on %s - a declared merge that never landed '
                           'is not an exception, it is a hole' % (number, path, sha[:8], _ref))
            subject = git('log', '-1', '--format=%s', sha, cwd=cwd).stdout.strip()
            if ('Round %d' % number) not in subject:
                bad.append('round %d is declared in %s against %s, whose subject is %r - the line names the wrong merge'
                           % (number, path, sha[:8], subject[:70]))
            tags = git('tag', '--points-at', sha, cwd=cwd).stdout.split()
            if tags:
                bad.append('round %d is declared in %s as an exception, but %s now names its merge - the line is stale'
                           % (number, path, ', '.join(tags)))
    return bad


def main(argv):
    ap = argparse.ArgumentParser()
    ap.add_argument('--count', type=int, default=20)
    ap.add_argument('--ask', action='store_true',
                    help='ask GitHub for the releases and the registry for the versions, instead of reading them from files')
    ap.add_argument('--registry-url', default='https://npm.pkg.github.com')
    ap.add_argument('--ledger', default='rounds/NUMBERS.md')
    ap.add_argument('--repo', default='.')
    ap.add_argument('--github-repo', default=os.environ.get('GITHUB_REPOSITORY', 'bhedanikhilkumar-code/video-player'),
                    help='owner/name to ask GitHub about, when --ask is used')
    ap.add_argument('--releases-json', help='a file holding the GitHub releases list, instead of asking')
    ap.add_argument('--registry-json', help='a file holding {"version": "present"|"absent"} answers, instead of asking')
    ap.add_argument('--package', default='package.json')
    ap.add_argument('--skip-newest', type=int, default=0,
                    help='app rounds at the head to leave out of the count: this check runs on the newest round\'s own '
                         'release, so its release does not exist yet when the check starts (round w13)')
    ap.add_argument('--exceptions', default=EXCEPTIONS,
                    help='rounds that merged without a version and are declared rather than backfilled; empty disables it')
    args = ap.parse_args(argv)
    cwd = args.repo

    # The rounds, newest first, with the merge commit each one landed as.
    log = git('log', '--first-parent', '--format=%H|%s', '-n', '400', 'HEAD', cwd=cwd).stdout.split('\n')
    landed = []
    for line in log:
        if '|' not in line:
            continue
        sha, subject = line.split('|', 1)
        m = re.search(r'Round (\d+)', subject)
        if m:
            landed.append((int(m.group(1)), sha))
    if not landed:
        print('check-release-trail: no round merge commits in the last 400 first-parent commits of HEAD', file=sys.stderr)
        return 2

    # Tags, newest versions first, each resolved to the round its commit names.
    tags = git('for-each-ref', '--format=%(refname:short) %(objectname) %(*objectname)', 'refs/tags', cwd=cwd).stdout.split('\n')
    versioned = []
    for line in tags:
        parts = line.split()
        if not parts or not VERSION.match(parts[0]):
            continue
        commit = parts[2] if len(parts) > 2 else parts[1]
        versioned.append((version_key(parts[0]), parts[0], commit))
    versioned.sort(reverse=True)
    tag_by_round = {}
    for _, tag, commit in versioned[:max(40, args.count * 3)]:
        subject = git('log', '-1', '--format=%s', commit, cwd=cwd).stdout
        m = re.search(r'Round (\d+)', subject)
        if m:
            tag_by_round.setdefault(int(m.group(1)), tag)

    with open(os.path.join(cwd, args.ledger), encoding='utf-8') as fh:
        ledger = fh.read()
    rows = {}
    for line in ledger.split('\n'):
        m = re.match(r'^\|\s*(\d+)\s*\|', line)
        if m:
            rows[int(m.group(1))] = line.strip()

    if args.releases_json:
        with open(args.releases_json, encoding='utf-8') as fh:
            releases = {r.get('tag_name'): r for r in json.load(fh)}
    elif args.ask:
        releases = asked_releases(args.github_repo)
    else:
        releases = None
    registry = None
    if args.registry_json:
        with open(args.registry_json, encoding='utf-8') as fh:
            registry = json.load(fh)
    with open(os.path.join(cwd, args.package), encoding='utf-8') as fh:
        package = json.load(fh)
    if args.ask and registry is None:
        # Only the tags this run will actually print are asked about: the registry has no list endpoint worth paying for.
        registry = asked_registry(package.get('name'), list(tag_by_round.values()), args.registry_url)

    exceptions = declared(cwd, args.exceptions)
    # Round 14990 (w22), from main: the list is checked whole, before the window is walked. A declared round the window
    # never reaches is exactly where a wrong merge sits, and a line the reader cannot parse was never in the record at all.
    declared_bad = stale_declarations(cwd, args.exceptions)
    checked, problems, unknown, excused, stale = 0, [], [], [], []
    # the bad lines join the holes the window finds, so a run that passes has read the whole list and found it true
    problems.extend(declared_bad)
    print('%-7s %-8s %-8s %-9s %s' % ('round', 'tag', 'release', 'registry', 'verdict'))
    # Round w13, from main and w6: this check runs on the newest round's own release, so that round's release does not
    # exist yet when the check starts - v90.2's was created at 15:25:54Z after two runs had already gone red on it. The
    # newest rounds are left out by name instead of being called holes; everything behind them is checked as before.
    skipped = []
    for number, merge in landed:
        if number not in rows:
            continue
        if not is_app_round(merge, cwd):
            continue
        if len(skipped) < max(0, args.skip_newest):
            skipped.append(number)
            print('%-7d %-8s %-8s %-9s %s' % (number, '-', '-', '-', 'just landed, not counted'))
            continue
        checked += 1
        tag = tag_by_round.get(number)
        if not tag:
            if number in exceptions:
                sha, reason = exceptions[number]
                if merge.lower().startswith(sha):
                    print('%-7d %-8s %-8s %-9s %s' % (number, '-', '-', '-', 'declared'))
                    excused.append((number, reason))
                else:
                    print('%-7d %-8s %-8s %-9s %s' % (number, '-', '-', '-', 'EXCEPTION MISMATCH'))
                    problems.append('round %d is listed in %s for %s, but it landed as %s - the line names the wrong merge'
                                    % (number, args.exceptions, sha[:8], merge[:8]))
            elif not carries_a_version(merge, cwd):
                print('%-7d %-8s %-8s %-9s %s' % (number, '-', '-', '-', 'fix round, no version expected'))
            else:
                print('%-7d %-8s %-8s %-9s %s' % (number, '-', '-', '-', 'NO TAG'))
                problems.append('round %d landed as %s and has no version tag, so nothing was released for it'
                                % (number, merge[:8]))
        else:
            if number in exceptions:
                stale.append(number)
                problems.append('round %d is listed in %s as an exception, but it is tagged %s - take it off the list'
                                % (number, args.exceptions, tag))
            has_release = None if releases is None else (tag in releases)
            holds = None
            if registry is not None:
                holds = registry.get(tag)
            state = {True: 'yes', False: 'NO', None: 'not asked'}[has_release]
            reg = {True: 'yes', False: 'NO', None: 'not asked', 'unknown': 'unknown'}.get(holds, str(holds))
            verdict = 'ok'
            if has_release is False:
                verdict = 'NO RELEASE'
                problems.append('round %d is tagged %s and that tag has no release' % (number, tag))
            elif holds is False:
                verdict = 'NOT PUBLISHED'
                problems.append('round %d is tagged %s and the registry does not hold that version' % (number, tag))
            elif holds == 'unknown':
                verdict = 'registry unknown'
                unknown.append(number)
            print('%-7d %-8s %-8s %-9s %s' % (number, tag, state, reg, verdict))
        if checked >= args.count:
            break

    print('')
    if skipped:
        print('%d just-landed round(s) left out of the count: %s - this run is publishing the newest of them, so its '
              'release did not exist when the check started' % (len(skipped), ', '.join(str(n) for n in skipped)))
    if excused:
        print('%d declared exception(s): %s' % (len(excused), '; '.join(
            'round %d - %s' % (n, r or 'no reason given') for n, r in excused)))
    if problems:
        print('The release trail has %d hole(s):' % len(problems), file=sys.stderr)
        for p in problems:
            print('  ' + p, file=sys.stderr)
        return 1
    print('the last %d app round(s) each have a tag, a release and a package%s, with %d named above as a declared exception'
          % (checked, '' if not unknown else ' (%d registry answer(s) unknown: %s)'
             % (len(unknown), ', '.join(str(n) for n in unknown)), len(excused))
          if excused else
          'the last %d app round(s) each have a tag, a release and a package%s'
          % (checked, '' if not unknown else ' (%d registry answer(s) unknown: %s)'
             % (len(unknown), ', '.join(str(n) for n in unknown))))
    return 0


if __name__ == '__main__':
    sys.exit(main(sys.argv[1:]))

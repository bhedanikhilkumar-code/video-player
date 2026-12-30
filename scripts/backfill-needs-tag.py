#!/usr/bin/env python3
"""Prune and backfill rounds/needs-tag.md for bhedanikhilkumar-code/video-player.

Two jobs, in this order:

  PRUNE   A row is only a row if its tag is really absent. For every row, if refs/tags/<tag> exists on
          origin the row is false and is dropped. This alone clears a large part of the list.

  BACKFILL For each remaining row: take the next free version (tags and version claims both count as
          taken), create ONE commit on that row's merge through the GitHub API that sets package.json to
          that version, tag that commit, and dispatch package-release.yml so the Release is cut and npm
          updated. The commit is made through the API as the repository owner, so it reads Verified.

Idempotent: a row whose tag now exists is pruned on the next run; a version that is taken is skipped; a
tag that already exists is never re-cut. Nothing is written unless --apply is given - the default is a
dry run that prints exactly what it would do.

Usage
  python3 backfill-needs-tag.py --repo-dir /path/to/video-player            # dry run, prints the plan
  python3 backfill-needs-tag.py --repo-dir /path/to/video-player --apply    # does it
  python3 backfill-needs-tag.py --repo-dir ... --apply --update-ledger      # also commits the pruned rows

Token: GITHUB_TOKEN in the environment, or --token-file PATH (a file holding just the token).

Exit codes: 0 nothing failed, 1 at least one row failed (its reason is printed), 2 the plan could not be read.
"""

import argparse
import base64
import json
import os
import re
import subprocess
import sys
import time
import urllib.error
import urllib.request

API = 'https://api.github.com'
ROW = re.compile(r'^\|\s*(v\d+\.\d+)\s*\|\s*([0-9.]+)\s*\|\s*([0-9a-f]{6,40})\s*\|(.*)$')


def token(args):
    if args.token_file:
        with open(args.token_file, encoding='utf-8') as fh:
            return fh.read().strip()
    value = (os.environ.get('GITHUB_TOKEN') or '').strip()
    if not value:
        sys.exit('no token: set GITHUB_TOKEN or pass --token-file')
    return value


class Api:
    def __init__(self, tok, repo):
        self.tok = tok
        self.repo = repo
        self.calls = 0

    def __call__(self, method, path, body=None, quiet=False):
        url = path if path.startswith('http') else API + path
        data = None if body is None else json.dumps(body).encode('utf-8')
        req = urllib.request.Request(url, data=data, method=method)
        req.add_header('Authorization', 'Bearer ' + self.tok)
        req.add_header('Accept', 'application/vnd.github+json')
        req.add_header('X-GitHub-Api-Version', '2022-11-28')
        if data is not None:
            req.add_header('Content-Type', 'application/json')
        self.calls += 1
        try:
            with urllib.request.urlopen(req, timeout=60) as fh:
                raw = fh.read().decode('utf-8')
                return json.loads(raw) if raw.strip() else {}
        except urllib.error.HTTPError as exc:
            detail = ''
            try:
                detail = exc.read().decode('utf-8')[:300]
            except Exception:
                pass
            if quiet:
                return {'_http_error': exc.code, '_detail': detail}
            raise RuntimeError('%s %s -> http %s %s' % (method, path, exc.code, detail))


def git(repo_dir, *args, check=True):
    out = subprocess.run(['git', '-C', repo_dir] + list(args), capture_output=True, text=True)
    if check and out.returncode != 0:
        raise RuntimeError('git %s failed: %s' % (' '.join(args), (out.stderr or '').strip()[:300]))
    return out.stdout.strip()


def remote_tags(repo_dir):
    """Every tag name on origin, without the ^{} dereference lines."""
    out = git(repo_dir, 'ls-remote', '--tags', 'origin')
    tags = set()
    for line in out.splitlines():
        ref = line.split('\t')[-1].strip()
        if ref.startswith('refs/tags/') and not ref.endswith('^{}'):
            tags.add(ref[len('refs/tags/'):])
    return tags


def remote_version_claims(repo_dir):
    """Every refs/versions/<v> name on origin: a claimed version is taken even when no tag names it."""
    out = git(repo_dir, 'ls-remote', 'origin', 'refs/versions/*')
    claims = set()
    for line in out.splitlines():
        ref = line.split('\t')[-1].strip()
        if ref.startswith('refs/versions/'):
            claims.add(ref[len('refs/versions/'):])
    return claims


def version_key(name):
    nums = [int(p) for p in re.findall(r'\d+', str(name))[:2]]
    while len(nums) < 2:
        nums.append(0)
    return tuple(nums)


def next_free_version(taken):
    """The next version nobody has: one past the highest (major, minor) any tag or claim names."""
    highest = (0, 0)
    for name in taken:
        key = version_key(name)
        if key > highest:
            highest = key
    major, minor = highest
    while True:
        minor += 1
        candidate = 'v%d.%d' % (major, minor)
        if candidate not in taken:
            return candidate


def read_rows(path):
    rows, lines = [], []
    with open(path, encoding='utf-8') as fh:
        for number, line in enumerate(fh, 1):
            lines.append(line)
            m = ROW.match(line.rstrip('\n'))
            if m:
                rows.append({'line': number, 'tag': m.group(1), 'version': m.group(2),
                             'merge': m.group(3), 'why': m.group(4).strip(' |')})
    return rows, lines


def bump_package_json(api, repo, merge_sha, new_version):
    """One commit on top of `merge_sha` whose package.json carries `new_version`, made through the API.

    The commit is created on a throwaway branch and the branch is deleted once the tag points at the
    commit, so main is never moved by this script.
    """
    branch = 'backfill/%s' % new_version
    api('POST', '/repos/%s/git/refs' % repo, {'ref': 'refs/heads/%s' % branch, 'sha': merge_sha})
    try:
        got = api('GET', '/repos/%s/contents/package.json?ref=%s' % (repo, branch))
        text = base64.b64decode(got.get('content') or '').decode('utf-8')
        fresh, count = re.subn(r'("version"\s*:\s*")[^"]*(")',
                               lambda m: m.group(1) + new_version.lstrip('v') + '.0' + m.group(2), text, count=1)
        if not count:
            raise RuntimeError('package.json at %s has no version line' % merge_sha[:8])
        put = api('PUT', '/repos/%s/contents/package.json' % repo,
                  {'message': 'Backfill %s: the merge %s never got its tag' % (new_version, merge_sha[:8]),
                   'content': base64.b64encode(fresh.encode('utf-8')).decode('ascii'),
                   'sha': got.get('sha'), 'branch': branch})
        return put['commit']['sha'], branch
    except Exception:
        api('DELETE', '/repos/%s/git/refs/heads/%s' % (repo, branch), quiet=True)
        raise


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--repo-dir', required=True, help='a clone of the repository with an origin remote')
    parser.add_argument('--repo', default='bhedanikhilkumar-code/video-player')
    parser.add_argument('--ledger', default='rounds/needs-tag.md')
    parser.add_argument('--token-file')
    parser.add_argument('--apply', action='store_true', help='do it; without this nothing is changed')
    parser.add_argument('--update-ledger', action='store_true',
                        help='with --apply, also commit the pruned rows out of the ledger on main')
    parser.add_argument('--only', default='', help='comma separated tags to handle, for a first run')
    parser.add_argument('--limit', type=int, default=0, help='handle at most N rows this run')
    args = parser.parse_args()

    path = os.path.join(args.repo_dir, args.ledger)
    rows, lines = read_rows(path)
    if not rows:
        print('no rows in %s - nothing to do' % path)
        return 0
    tags = remote_tags(args.repo_dir)
    claims = remote_version_claims(args.repo_dir)
    print('read %d row(s); %d tag(s) and %d version claim(s) on origin' % (len(rows), len(tags), len(claims)))

    prune, work = [], []
    for row in rows:
        if row['tag'] in tags:
            prune.append(row)
        else:
            work.append(row)
    print('\nPRUNE: %d row(s) whose tag exists on origin (false rows)' % len(prune))
    for row in prune:
        print('  %-9s merge %s - tag %s exists, row dropped' % (row['tag'], row['merge'][:8], row['tag']))

    if args.only:
        wanted = {t.strip() for t in args.only.split(',') if t.strip()}
        work = [r for r in work if r['tag'] in wanted]
    if args.limit:
        work = work[:args.limit]
    print('\nBACKFILL: %d row(s) still missing a tag' % len(work))

    taken = set(tags) | set(claims)
    plan = []
    for row in work:
        version = next_free_version(taken)
        taken.add(version)
        plan.append((row, version))
        print('  %-9s merge %s -> %s (tag %s)' % (row['tag'], row['merge'][:8], version, version))

    if not args.apply:
        print('\ndry run: nothing was changed. %d row(s) would be pruned, %d backfilled, '
              'about %d API calls.' % (len(prune), len(plan), 6 * len(plan) + 2))
        return 0

    api = Api(token(args), args.repo)
    failures = []
    done = []
    dropped_late = []
    for row, version in plan:
        try:
            head = api('GET', '/repos/%s/commits/%s' % (args.repo, row['merge']), quiet=True)
            if head.get('_http_error'):
                raise RuntimeError('merge %s cannot be read (%s)' % (row['merge'][:8], head.get('_http_error')))
            # The ledger carries eight characters; every API call needs the full sha. This is the one that is used.
            merge_sha = head.get('sha') or ''
            if len(merge_sha) < 40:
                raise RuntimeError('merge %s did not resolve to a full sha (%r)' % (row['merge'][:8], merge_sha))
            # Round 16652's lesson, learned twice in fifteen minutes: the row was read when the plan was made, and a
            # landing's own release can publish that tag between then and now - v471.4 and v472.1 were both cut on a merge
            # whose tag appeared while the backfill was running. A version claim does not help against a lane that never
            # claims, so the row's own tag is read again here, immediately before anything is claimed or written, and a row
            # whose tag now exists is dropped instead of tagged.
            _seen = api('GET', '/repos/%s/git/ref/tags/%s' % (args.repo, row['tag']), quiet=True)
            if not _seen.get('_http_error'):
                print('  %-9s tag %s appeared while this run was planning, so the row is dropped instead of tagged'
                      % (row['tag'], row['tag']))
                dropped_late.append(row)
                continue
            # Claim the version FIRST, so two lanes cannot cut one version for the same row: a claim that already exists
            # answers 422 and this row takes the next free version instead of colliding on the tag.
            claim = api('POST', '/repos/%s/git/refs' % args.repo,
                        {'ref': 'refs/versions/%s' % version, 'sha': merge_sha}, quiet=True)
            if claim.get('_http_error'):
                if claim['_http_error'] == 422:
                    raise RuntimeError('version %s is already claimed (422) - rerun to take the next free one' % version)
                raise RuntimeError('version %s could not be claimed (%s)' % (version, claim['_http_error']))
            try:
                commit_sha, branch = bump_package_json(api, args.repo, merge_sha, version)
            except Exception:
                api('DELETE', '/repos/%s/git/refs/versions/%s' % (args.repo, version), quiet=True)
                raise
            api('POST', '/repos/%s/git/refs' % args.repo, {'ref': 'refs/tags/%s' % version, 'sha': commit_sha})
            api('DELETE', '/repos/%s/git/refs/heads/%s' % (args.repo, branch), quiet=True)
            api('POST', '/repos/%s/actions/workflows/package-release.yml/dispatches' % args.repo,
                {'ref': 'main', 'inputs': {'tag': version}})
            release_id = ''
            for _ in range(20):
                time.sleep(15)
                found = api('GET', '/repos/%s/releases/tags/%s' % (args.repo, version), quiet=True)
                if not found.get('_http_error'):
                    release_id = found.get('id')
                    break
            done.append((row, version, commit_sha, release_id))
            print('  %-9s -> %s commit %s tag %s release %s'
                  % (row['tag'], version, commit_sha[:9], version, release_id or 'not yet (workflow still running)'))
        except Exception as exc:
            failures.append((row, version, str(exc)[:300]))
            print('  %-9s -> %s FAILED: %s' % (row['tag'], version, str(exc)[:300]))

    print('\nRESULT: %d pruned, %d backfilled, %d failed, %d API calls'
          % (len(prune) + len(dropped_late), len(done), len(failures), api.calls))
    for row, version, commit_sha, release_id in done:
        print('  row %s (%s, merge %s) -> %s | commit %s | tag %s | release %s'
              % (row['tag'], row['version'], row['merge'][:8], version, commit_sha, version, release_id or '-'))
    for row, version, why in failures:
        print('  FAILED row %s (merge %s): %s' % (row['tag'], row['merge'][:8], why))

    if args.update_ledger and prune:
        gone = {r['line'] for r in prune}
        kept = [line for number, line in enumerate(lines, 1) if number not in gone]
        api('PUT', '/repos/%s/contents/%s' % (args.repo, args.ledger),
            {'message': 'needs-tag: drop %d row(s) whose tag exists on origin' % len(prune),
             'content': base64.b64encode(''.join(kept).encode('utf-8')).decode('ascii'),
             'sha': api('GET', '/repos/%s/contents/%s?ref=main' % (args.repo, args.ledger)).get('sha'),
             'branch': 'main'})
        print('  ledger updated: %d row(s) removed on main' % len(prune))

    return 1 if failures else 0


if __name__ == '__main__':
    sys.exit(main())

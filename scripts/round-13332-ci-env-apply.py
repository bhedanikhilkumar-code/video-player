#!/usr/bin/env python3
"""Round 13332 (w9): the CI environment layer, so a runner reports code failures and named skips instead of environment reds.

Three things a GitHub runner does not have, and one place that reads what it cannot run:

1. A committer. The gate refuses a landing whose committer is empty - "this landing would commit as nobody" - and thirteen
   guards drive a landing, so thirteen of them went red on a refusal that says nothing about the code.
2. A GitHub token. Every guard that drives a landing reads it from the vault, which a runner does not have; the token now
   comes from VP_GITHUB_TOKEN or GITHUB_TOKEN first, and when there is none the landing stops with a sentence rather than a
   traceback.
3. yt-dlp. round13289's guard imports it; the job never installed it, so it failed with ModuleNotFoundError.
4. A parent commit. One guard reads origin/main~1, which a shallow checkout does not carry.

And the reading: a script that stopped for want of a token or playwright is a skip with its reason, counted in the summary
line and printed with the others, not a failure. That is the part that keeps the next environment gap visible instead of
letting it look like a defect.
"""
import sys

def must(path, old, new, why):
    s = open(path, encoding='utf-8').read()
    if s.count(old) != 1:
        sys.exit('apply: %s is not where this round expects it in %s (%d matches)' % (why, path, s.count(old)))
    open(path, 'w', encoding='utf-8').write(s.replace(old, new, 1))


LAND = 'scripts/land.py'
must(LAND, """def token():
    if API_STUB:
        return 'stub-token'
    path = os.environ.get('VP_GH_TOKEN_FILE') or DEFAULT_TOKEN_FILE
    with open(path) as fh:
        return fh.read().strip()""",
     '''def token():
    """The GitHub token this call acts with: the environment first, then the file a lane box keeps.

    Round 13332 (w9): a GitHub runner has no vault, so every guard that drives a landing died with a FileNotFoundError that
    read as a defect in the code under test. The token comes from VP_GITHUB_TOKEN or GITHUB_TOKEN when the environment has
    one, and when neither is set and the file cannot be read the landing stops with a sentence a runner can recognise as
    "this cannot run here" rather than a traceback.
    """
    if API_STUB:
        return 'stub-token'
    env = (os.environ.get('VP_GITHUB_TOKEN') or os.environ.get('GITHUB_TOKEN') or '').strip()
    if env:
        return env
    path = os.environ.get('VP_GH_TOKEN_FILE') or DEFAULT_TOKEN_FILE
    try:
        with open(path) as fh:
            return fh.read().strip()
    except OSError as e:
        stop(3, 'no GitHub token: VP_GITHUB_TOKEN and GITHUB_TOKEN are unset and %s could not be read (%s). A lane box keeps '
             'the token in the vault; a runner has neither, and a guard that needs one cannot run here'
             % (path, e.strerror or e))''',
     'the token reader')

CI = 'scripts/ci-regressions.py'
must(CI, """SKIP_ON_RUNNER = [
    (re.compile(r'/home/sandbox/\\.vault'), 'reads the vault token that only a lane box has'),
]""",
     """SKIP_ON_RUNNER = [
    (re.compile(r'/home/sandbox/\\.vault'), 'reads the vault token that only a lane box has'),
]

# Round 13332 (w9): a script that got far enough to ask for something a runner cannot supply is a skip with a reason, not a
# red. The list above is decided from the script's source before it runs; this one is decided from what it printed, because
# the token is read by land.py and the playwright check is made at run time - neither is visible in the guard's own text.
ENVIRONMENT_SKIPS = [
    (re.compile(r'no GitHub token: VP_GITHUB_TOKEN and GITHUB_TOKEN are unset'),
     "no GitHub token on a runner, and the vault is a lane box's"),
    (re.compile(r'playwright is not loadable'), 'playwright is not installed on a runner'),
]


def environment_skip(text):
    \"\"\"Why this script stopped for the environment rather than for the code, or None.\"\"\"
    for pattern, reason in ENVIRONMENT_SKIPS:
        if pattern.search(text or ''):
            return reason
    return None""",
     'the skip list')

must(CI, """    print(text, flush=True)
    (out / (file.name + '.log')).write_text(text)
    results.append({'file': str(file), 'exit_code': code, 'status': 'pass' if code == 0 else 'fail',
                    'seconds': round(time.monotonic() - start, 2)})""",
     """    print(text, flush=True)
    (out / (file.name + '.log')).write_text(text)
    stopped_for = environment_skip(text) if code else None
    if stopped_for:
        # Round 13332 (w9): the environment, not the code. It is counted as a skip and printed with the others, so the
        # summary says how many and why without anyone opening a log.
        print(f'SKIP {file}: {stopped_for}', flush=True)
        results.append({'file': str(file), 'exit_code': code, 'status': 'skip', 'reason': stopped_for,
                        'seconds': round(time.monotonic() - start, 2)})
        print('::endgroup::', flush=True)
        continue
    results.append({'file': str(file), 'exit_code': code, 'status': 'pass' if code == 0 else 'fail',
                    'seconds': round(time.monotonic() - start, 2)})""",
     'the per-script result')

WF = '.github/workflows/ci.yml'
must(WF, """      - run: python3 scripts/ci-regressions.py node --shard ${{ matrix.shard }} --shards 4""",
     """      # Round 13332 (w9): a runner has no committer, so every guard that drives a landing died on the gate's own refusal -
      # "this landing would commit as nobody" - which says nothing about the code. The identity is the runner's.
      - name: Give the runner a committer identity
        run: |
          git config --global user.name "CI runner"
          git config --global user.email "ci-runner@users.noreply.github.com"
      # Round 13332 (w9): one guard reads origin/main~1, and a shallow checkout does not carry it.
      - name: Deepen the checkout so origin/main~1 exists
        run: git fetch --quiet --deepen 2 origin main || true
      # Round 13332 (w9): round13289's guard imports yt_dlp, a server dependency this job never installed.
      - name: Install yt-dlp for the server-import guards
        run: python3 -m pip install --quiet yt-dlp
      - run: python3 scripts/ci-regressions.py node --shard ${{ matrix.shard }} --shards 4""",
     'the node shard step')

print('apply: the token comes from the environment, the runner gets a committer and yt-dlp, and a stop for the environment '
      'is counted as a skip')

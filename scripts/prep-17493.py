#!/usr/bin/env python3
"""Round 17493 (w13): the deployed check runs as a routine, not as a one-off.

scripts/smoke-deployed.cjs landed in round 17472 (w14), and it is the only check in this repository that reads the bytes a
person receives rather than the readable tree: the deploy strips comments and indentation (scripts/strip-script.mjs, about
12.9 MB to 6.6 MB) and moves the Hindi and Gujarati rows into lang-hi.<hash>.js and lang-gu.<hash>.js, named by the page's
own metas (scripts/split-languages.mjs). Nothing runs that script - not on a schedule, not on a push. A check that runs only
when somebody remembers it is a check that is stale the first time the deploy breaks, which is exactly the failure it exists
to catch.

So this round adds the schedule: .github/workflows/smoke-deployed.yml runs the landed script every six hours and on demand
against any base URL. It installs the browser from this repository's own lockfile (npm ci, then playwright install chromium)
and keeps a literal concurrency group of its own, so a gate run in ci.yml can never replace it and it can never replace a
gate.

Tooling round: no package.json and no bundle, so it lands with --tooling.

Run as: python3 scripts/prep-17493.py [tree]
"""
import os
import subprocess
import sys

cwd = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else os.getcwd())
SCRIPT = 'scripts/smoke-deployed.cjs'
WORKFLOW = '.github/workflows/smoke-deployed.yml'
PREP = 'scripts/prep-17493.py'
WORKFLOW_TEXT = '# The deployed site, checked as a routine rather than as a one-off.\n#\n# Every guard in tests/ reads this repository\'s own source: unminified, with the Hindi and Gujarati rows inline. What a\n# person actually receives is the built artifact - `npm run build:package` (scripts/package-static.mjs) strips comments and\n# indentation (scripts/strip-script.mjs, about 12.9 MB to 6.6 MB) and moves the Hindi and Gujarati rows into\n# lang-hi.<hash>.js and lang-gu.<hash>.js, naming them in the page\'s `vp-lang-hi` and `vp-lang-gu` metas\n# (scripts/split-languages.mjs). Nothing in this repository read those bytes until scripts/smoke-deployed.cjs was pointed at\n# the live site by hand. This workflow is what makes that routine.\n#\n# It boots the deployed page, plays a library row, switches the language and checks that the pack fetched is the one the\n# page\'s own meta names, filters a list, and fails if the page throws. About half a minute, so it can run often.\nname: Smoke the deployed site\n\non:\n  schedule:\n    - cron: \'17 */6 * * *\'\n  workflow_dispatch:\n    inputs:\n      base:\n        description: \'Base URL to check\'\n        required: false\n        default: \'https://vp-player.pages.dev/\'\npermissions:\n  contents: read\nconcurrency:\n  # A literal group name, so a gate run in ci.yml can never replace it and it can never replace a gate.\n  group: smoke-deployed-bhedanikhilkumar-code-video-player\n  cancel-in-progress: true\njobs:\n  smoke:\n    name: The bytes the deploy serves\n    runs-on: ubuntu-latest\n    timeout-minutes: 10\n    steps:\n      - uses: actions/checkout@v4\n      - uses: actions/setup-node@v4\n        with:\n          node-version: \'22\'\n      - name: Install the browser this check drives\n        run: |\n          npm ci --ignore-scripts --no-audit --no-fund\n          npx playwright install --with-deps chromium\n      - name: Check the deployed site\n        env:\n          BASE: ${{ inputs.base || \'https://vp-player.pages.dev/\' }}\n        run: node scripts/smoke-deployed.cjs "$BASE"\n'


def run(c):
    return subprocess.run(c, cwd=cwd, check=True, capture_output=True, text=True).stdout.strip()


# base check: the round must not already be on main
# The base has to move before anything is written, and a reset that cannot run leaves the tree on the OLD tip - the guard
# then runs against stale code while everything looks green (w9's silent-stale-tip hazard). tests/fixtures carries files
# that are chmod a-w, which makes `git reset --hard` exit 128 with "unable to unlink ...: Permission denied", so the tree
# is made writable first, the reset's status is fatal, and the tip is read back rather than assumed.
subprocess.run(['git', 'fetch', '--quiet', 'origin', '+refs/heads/main:refs/remotes/origin/main'], cwd=cwd, check=True)
subprocess.run(['chmod', '-R', 'u+w', 'tests/fixtures'], cwd=cwd)
reset = subprocess.run(['git', 'reset', '--hard', '--quiet', 'origin/main'], cwd=cwd, capture_output=True, text=True)
if reset.returncode != 0:
    print('round 17493: the tree could not be reset to origin/main (exit %d): %s - refusing to run on a stale tip'
          % (reset.returncode, ((reset.stderr or '') + (reset.stdout or '')).strip()[-300:]))
    sys.exit(5)
head = run(['git', 'rev-parse', 'HEAD'])
main_tip = run(['git', 'rev-parse', 'origin/main'])
if head != main_tip:
    print('round 17493: HEAD is %s and origin/main is %s after the reset - refusing to run on a stale tip' % (head, main_tip))
    sys.exit(5)
# fleet trap (main, 07:51): an untracked app-<hash>.js left by an earlier attempt makes the gate refuse the tree with
# "carries X in its content but Y in its name", and a reset does not remove it.
subprocess.run(['git', 'clean', '-fdq', 'app-*.js'], cwd=cwd, check=True)
subprocess.run(['sh', 'scripts/keep-base-bundle.sh', 'origin/main'], cwd=cwd, check=True)

# The workflow drives a script, so the script has to be on the base: a schedule that calls a file nobody landed is a red
# run that says nothing about the site.
if not os.path.exists(os.path.join(cwd, SCRIPT)):
    print('round 17493: %s is not on the base, so there is nothing for the schedule to run - re-read the tree' % SCRIPT)
    sys.exit(5)
# Tracked on the base means the round landed; untracked means a copy this prep wrote on an earlier run, which is rewritten
# and re-validated rather than mistaken for a landing.
tracked = subprocess.run(['git', 'ls-files', '--error-unmatch', WORKFLOW], cwd=cwd, capture_output=True, text=True)
if tracked.returncode == 0:
    if open(os.path.join(cwd, WORKFLOW), encoding='utf-8').read() == WORKFLOW_TEXT:
        print('round 17493: already applied')
        sys.exit(0)
    print('round 17493: %s is on the base and says something else - re-read it before writing over it' % WORKFLOW)
    sys.exit(5)

os.makedirs(os.path.join(cwd, '.github', 'workflows'), exist_ok=True)
with open(os.path.join(cwd, WORKFLOW), 'w', encoding='utf-8', newline='\n') as fh:
    fh.write(WORKFLOW_TEXT)

# The workflow has to parse and keep its schedule and its step: a schedule GitHub refuses, or a job with no step, is a
# check nobody runs.
run([sys.executable, '-c',
     'import sys, yaml\n'
     'd = yaml.safe_load(open(sys.argv[1]))\n'
     'on = d.get("on", d.get(True))\n'
     'assert on["schedule"][0]["cron"] == "17 */6 * * *", "the schedule moved"\n'
     'steps = d["jobs"]["smoke"]["steps"]\n'
     'assert steps, "the smoke job has no steps"\n'
     'assert any("smoke-deployed.cjs" in (s.get("run") or "") for s in steps), "no step runs the deployed check"\n'
     'assert d["concurrency"]["group"].startswith("smoke-deployed-"), "the concurrency group is not literal"\n',
     WORKFLOW])

patch = 'scripts/patch-module-17493.py'
files = [WORKFLOW, PREP]
base = run(['git', 'rev-parse', 'HEAD'])
subprocess.run([sys.executable, 'scripts/mkpatch.py', patch, base, *files], cwd=cwd, check=True)
manifest = open(os.path.join(cwd, patch), encoding='utf-8').read()


def carried(name, text):
    if ("io.open('%s'" % name) in text:
        return True
    return any(line.startswith('HUNK') and ('"%s ' % name) in line for line in text.splitlines())


missing = [n for n in files if not carried(n, manifest)]
if missing:
    print('round 17493: the patch names but does not carry: ' + ', '.join(missing))
    sys.exit(5)
print('round 17493: applied - ' + WORKFLOW + ', patch ' + patch)

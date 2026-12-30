# Lane notes: the CI queue and the Actions API

## Draining a queue: cancel is not force-cancel

On 2026-12-15 the repository held 964 queued runs with one or two executing, and the v35.9 publish run had been
queued since 07:13:03Z, 4h38m, never picked up.

`POST /repos/{owner}/{repo}/actions/runs/{id}/cancel` answers `202 Accepted` and looks like it worked. It does not
clear a queued run at any useful rate: 958 cancels were accepted with no failures and the depth went 964 -> 817 in
13 minutes, about 35 a minute, then slowed to about 5 a minute. Re-issuing 763 of the same cancels moved the depth
by 5. A drain that reports "958 cancelled, 0 failures" and a depth that has barely moved is the API accepting, not
the runs ending - check the depth, not the status code.

`POST /repos/{owner}/{repo}/actions/runs/{id}/force-cancel` applies immediately. 758 force-cancels at 10 in
parallel took about 80 seconds with no failures, and the depth went 758 -> 5 -> 3 inside 90 seconds. The publish
run at the head of that queue started at 11:42:50Z and published v35.9 at 11:44:41Z.

Force-cancel kills a run that is executing, so filter on `status=queued` first and keep every in-progress run and
every run you mean to keep. Confirm the depth with `actions/runs?status=queued&per_page=1` and read `.total_count`,
which lags the individual run objects by a few seconds.

## A concurrency group is not a queue limit

ci.yml keyed its group on `github.sha` for pushes and `github.ref` for pull requests, and it separated nothing. Every
run of the workflow landed in one group, `ci-CI - real regressions and security-refs/heads/main`, pull_request runs
on round branches included. The run page says so in its own words: "Canceling since a higher priority waiting
request for ci-CI - real regressions and security-refs/heads/main exists".

A group holds one running run and one pending run; everything else waits behind them. So each new run replaced the
pending slot and cancelled the run that held it - with zero jobs, which is why 299 of the last 300 completed runs
were `cancelled` with no jobs at all - while the runs behind it stayed queued. The head of the line was replaced
every few minutes and never got a runner, so the queue grew while nothing executed.

Two things that do not help: `cancel-in-progress: false` does not stop a pending run being replaced, and a group
keyed on the commit only means there is nothing to supersede, so every commit adds a queued run. If a run must not
be replaced by another workflow's runs, give it a literal group name; an expression that resolves to the default
branch collapses every event into one group.

## The volume that started it

Two triggers, one per round: the pull request opening queued a full matrix and the merge queued another, 11 jobs on
a PR run and 8 on a push run. A round opens and merges its pull request about two seconds apart, so the PR run could
never finish before the branch was merged and was cancelled unstarted. 341 runs were created on 12-15 before 11:00Z,
about 8,600 jobs behind them, against runners that delivered a first job about 23 hours after a run was created.

ci.yml now triggers on the three-hourly gate, the nightly and a manual dispatch, and on nothing else. The tip is
proven at least every three hours instead of once per commit, and a merge creates no run at all.

## What one run costs, and what the account actually gives

Measured on 2026-12-15 from the job timings of five runs that executed (49129041265, 49275318689,
49274726792, 49271509605, 49103074066), skipping the jobs that were cancelled at the 24-hour mark with a start
time but no runner:

- static 12 s, gitleaks 20 s, python and bandit about 1 minute, node shard 13 to 20 minutes, browser shard 26 to
  28 minutes.
- The most jobs ever executing at the same time across the repository is 11, at 11:34:56Z on 12-15, with three
  runs going at once. Runs in progress sit between 1 and 4. There is no visible hard cap below 11; what starved
  the queue was its depth and the group that replaced its head, not a one-run limit.
- A gate run of node 4 shards, static, python, secrets and summary is 8 jobs and about 21 minutes of wall clock
  when the shards run together.

Scheduled events are not delivered reliably on this account. The 12:00Z gate on 12-15 was never created - the
newest schedule run in the repository was still the one from 12-14T08:57Z - and the two scheduled runs before it
were created and then never given a runner (49087216631 queued since 12-13T08:28Z, 49249189515 pending since
12-14T08:57Z). Treat a cron as best-effort: a gate that has not appeared within 30 minutes of its cron time is an
alert, not a run that happened.

So the browser suite is manual dispatch only. A 20-shard run at 26 to 28 minutes a shard is not something this
account can carry on a schedule, and a check that cannot finish reads as coverage while proving nothing. What runs
on the schedule is the node half, the static checks, python and the secret scan; the browser suite runs when
someone dispatches it.

## The gate no longer rests on the scheduler alone

Since 2026-12-16 the gate fires twice a day (02:00 and 14:00 IST) and also on a push to main that touches the
workflow, the gate scripts, the manifests, `server/` or the security tests, where a merge run cancels the previous
merge run while a gate group is never cancelled by merges, and the residual gap is accepted rather than closed with
a credential: a day with no such merge and two dropped fires means the gate does not run that day.

## An install step, and why only one job has one

The static job failed in 12 seconds on 2026-12-16 with "strip: the stripper needs the acorn parser, and this
worktree does not have it installed". Round 9166 (62b19f79) made the shipped artifact stripped of comments and
indentation, round 9171 (4618a65f) made a missing parser a loud error, and the job's steps were checkout,
setup-node, run the test: nothing installed a devDependency, so the check could not run at all and the daily gate
would have been red on every fire from then on.

The step is `npm ci --ignore-scripts --no-audit --no-fund`, at the repository root because strip-script.mjs
resolves acorn through `createRequire` from `scripts/`, and `--ignore-scripts` because playwright's postinstall
would otherwise pull browsers this job never uses.

The four node shards need the same step, and the first dispatch run after the static fix is what showed it: 1831
of 1837 regression scripts passed and the six failures included round9166's strip test and round9170's artifact
test, both of which run `scripts/package-static.mjs` and therefore need acorn. "The shards run plain node and
never load a package" was wrong. The other jobs still get nothing: the python job installs its own requirements
with pip, the secret scan runs in a gitleaks container, and the summary job only reads the artifacts. The browser
suite keeps its own shape, `npm install --prefix /tmp/vp-test-tools playwright@1.56.1`, because that is a tool for
the harness rather than a dependency of the repository.

verify-package.yml and scripts/publish-release.sh ran `npm run build:package` with no install step either, so the
next release verification and the next publish would have failed the same way. verify-package gets the same
unconditional step, because a clean runner has no node_modules to guard. publish-release.sh does not: it runs
inside a worktree the lanes are using, where an unconditional `npm ci` would delete and reinstall node_modules
under a round in progress, so it resolves acorn first, installs only when it is missing, and exits non-zero with a
sentence naming the parser if it still cannot resolve.

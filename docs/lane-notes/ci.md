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

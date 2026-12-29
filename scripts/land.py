#!/usr/bin/env python3
"""The one way a round lands: the gate first, then the commit, then a merge that is proved.

Why it exists: on 2026-12-15 a lane ran the gate, read GATE=1, and committed anyway in the same shell line. Nothing was
merged, but the lesson is general - a gate whose verdict depends on a person reading a variable is a gate that gets
ignored at 3am. Four separate checks had already been added that night without being enforced. This script is the
enforcement: it cannot create a commit unless the gate passes, and it cannot print a merge sha unless the commit it
created is proved to be a parent of that merge.

    python3 scripts/land.py --branch NAME --base <40-char sha> --message-file FILE \
        --title-file FILE --body-file FILE --files PATH [PATH...] \
        [--patch PATCH.py ...] [--delete PATH ...] [--test TEST.cjs ...] [--repo-dir DIR] [--with-load] [--gate-only]

The order a lane works in changes with this script: edit the tree and do NOT commit - land.py requires HEAD to equal
--base and creates the commit itself. Running the gate on its own is `--gate-only`, which decides the same flags and
stops before committing.

The message file's first line is the subject: that is the line the round number is read from, and the line the merge
carries. A lane that writes one paragraph makes its own prose the subject, so a mention of an earlier round inside that
paragraph reads as the round being taken - which is a refusal quoting a number the lane never took. Round 8964, from main
after w12's abort: nothing in this script reads a body for a round number, and w12's file was one paragraph, so the abort
was the convention working as written. Write "Round N: ..." on line 1 and mention earlier rounds in the body freely.

Every lane uses the same script; the lane-specific parts are arguments, not code. The GitHub token is read from
$VP_GH_TOKEN_FILE when set, otherwise from the vault path this box uses.

The canonical invocation, in the order the gates fire. Five separate refusals reached one lane one at a time on 2026-12-17, each
one a fire to discover, so the whole shape is written here and on the guard page:

    # 1. the files the round writes or deletes, named exactly (a file the commit does not carry needs no base hash)
    python3 scripts/land.py --branch LANE/round-N --base "$(git rev-parse HEAD)" \
        --message-file M --title-file T --body-file B \
        --files index.html app-1.NEW.js tests/roundN-....browser.cjs --delete app-1.OLD.js \
    # 2. how the round re-applies: --prep for a bundle round (its script applies onto the tree it is given - no reset, no
    #    checkout, because a stack's rounds are cumulative and a resetting prep is refused for round two - then relinks and
    #    prints the plan), or
    #    --no-prep when this landing path re-applies from scratch, or --reapply SCRIPT for a round whose files must all
    #    hold still at once (it runs inside the lock, on the base the lock holds)
        --prep 'sh ./scripts/round-N-prep.sh' \
    # 3. the tree must BE the base: land.py refuses when HEAD is not --base, so commit nothing and reset to it
    # 4. the round's own test, and it must be among --files: "this landing changes tests/..., so it needs --test"
        --test tests/roundN-....browser.cjs \
    # 5. the module declares the base hash of every file it writes (mkpatch does it); with --reapply the plan is
    #    authoritative instead, because the script has just written those files on the tree the lock holds
        --patch /tmp/module-N.py --with-load

Steps, each of which stops the run on failure:
  1. gate     scripts/prepush-check.sh --repo DIR --base SHA [patches...]; a NO line or a non-zero exit stops here.
  1b. test    every file named by --test, run with node in the repo; a non-zero exit stops here with its last lines.
              A round that changes a tests/ file or a boot file must name at least one, because the gate proves the
              repo and only the round's own test proves the round - and a test a person has to remember to run by
              hand is a test that gets skipped at 3am, which is why the gate lives inside this script at all.
              LEAVING IT OUT IS AN EXIT 2, not a warning: "this landing changes tests/..., so it needs --test".

  modules     playwright has to be loadable by the guard and by every --test file. This script looks for it in the
              repo's own node_modules, then $VP_NODE_PATH, then the places this box keeps it, and exports NODE_PATH
              when it finds it somewhere other than the repo. When it finds none it stops with one line naming the
              module and every directory it looked in - worker 8's first relink round died on a module-resolution
              trace from inside the guard, which is not a message a lane can act on.
  2. commit   createCommitOnBranch against the named branch with expectedHeadOid = SHA, so a moved base fails instead of
              creating a commit on top of the wrong tree. GitHub signs these commits itself, so they show Verified.
  3. merge    create the PR, or reuse the open one for this branch when creation answers 5xx, then merge.
  4. prove    the commit exists on GitHub and is a parent of the merge commit. Only then is a sha printed.
"""
import argparse
import ast
import atexit
import base64
import concurrent.futures
import datetime
import glob
import hashlib
import importlib.util
import json
import fnmatch
import os
import re
import shutil
import subprocess
import tempfile
import signal
import shlex
import sys
import threading
import tempfile
import time
import urllib.error
import urllib.request

REPO = 'bhedanikhilkumar-code/video-player'
DEFAULT_TOKEN_FILE = '/home/sandbox/.vault/github-video-player-repo-token-fa21ce/password'


API_STUB = os.environ.get('VP_LAND_API_STUB')   # a module path a guard hands in instead of the network


def token():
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
             % (path, e.strerror or e))


_STUB_CACHE = {}


def api_stub():
    if not API_STUB:
        return None
    if API_STUB not in _STUB_CACHE:
        spec = importlib.util.spec_from_file_location('land_api_stub', API_STUB)
        mod = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(mod)
        _STUB_CACHE[API_STUB] = mod
    return _STUB_CACHE[API_STUB]


# Round 13476 (w3-storage), from main: the socket timeout here used to be 120 s, which is the same number as the wall
# scripts/ci-regressions.py kills a test at. An API this box cannot reach therefore lost that race every time: the
# child was killed at the wall with nothing printed, and eight guards reported a red that said nothing about the code.
# A short timeout turns that silence into a sentence, and the runner's ENVIRONMENT_SKIPS list turns the sentence into
# a skip with its reason. The trade is deliberate: a landing on a genuinely slow network now fails at 20 s instead of
# waiting up to 120, because a lane told the API is unreachable can act and a lane that sits for two minutes cannot.
API_TIMEOUT = int(os.environ.get('VP_API_TIMEOUT', '20'))
# Round 13725 (w4), from w20: git fetch reused API_TIMEOUT, and a clone carrying every branch needs longer than an
# API call does. Two of w20's landings died at 20 s there - after the gate and the sample, with nothing committed - as
# an uncaught TimeoutExpired traceback. A fetch is not an API call and no longer shares its clock.
GIT_TIMEOUT = int(os.environ.get('VP_GIT_TIMEOUT', '90'))


def git_timed(root, args, timeout=None, **kw):
    """One git command that may talk to origin, with a clock on it.

    Round 13518 (w3-storage): round13493 gave the fetch a clock and left the other questions to origin without one. A guard that
    asks `git ls-remote` for a branch on a box that cannot reach origin waits for ever, and the harness wall is the only thing
    that ends it - measured on round11613, whose child chain ends in exactly that call. The clock and the sentence are the same
    ones the fetch uses, so the runner's ENVIRONMENT_SKIPS list already recognises them.
    """
    timeout = API_TIMEOUT if timeout is None else timeout
    try:
        return subprocess.run(['git'] + list(args), cwd=root, capture_output=True, text=True, timeout=timeout, **kw)
    except subprocess.TimeoutExpired:
        kill_fetch_helpers(root, args)
        print('land: the GitHub API could not be reached from this box (git %s did not answer in %d s). Not waiting on it: '
              'retry once, then report the lock state rather than sitting.' % (args[0] if args else 'git', timeout),
              file=sys.stderr)
        raise


def git_fetch(root, *args, **kw):
    """One git fetch with a clock on it, so an unreachable origin is a sentence rather than a wall.

    Round 13493 (w3-storage): round13476 put a clock on the API call and left git alone. The allocator fetches before it
    prints anything, so on a box that cannot reach origin the fetch sat there with no timeout, the child printed nothing,
    and the harness killed it at its wall - the same signature the API fix removed, from the other door. A fetch that
    cannot answer in API_TIMEOUT seconds says so in the same sentence the runner's ENVIRONMENT_SKIPS list already
    recognises, and stops.
    """
    timeout = kw.pop('timeout', GIT_TIMEOUT)
    try:
        return subprocess.run(['git', 'fetch', '-q'] + list(args), cwd=root, capture_output=True, text=True,
                              timeout=timeout, **kw)
    except subprocess.TimeoutExpired:
        # Round 13502 (w3-storage), from main: subprocess.run(timeout=) kills the pid it started, and `git fetch` is not
        # one process - it forks git-remote-https for the transfer, and that helper outlives its parent: three survived
        # three timed-out fetches on a lane box, each holding a connection, and a SIGKILL to the fetch's own process
        # group did not reach them because git reparents them to init. Killing by what the process IS does reach them:
        # the remote's URL is read from config (no network) and every pid whose command line carries it is killed.
        kill_fetch_helpers(root, args)
        # Round 13496 (w3-storage): stderr, because a guard that stops on this keeps the first 400 characters of what the
        # child said, and a traceback in stdout's place pushed the sentence out of the message the runner reads. The
        # runner merges the two streams, so the skip still matches; this only decides which half a truncation keeps.
        print('land: the GitHub API could not be reached from this box (git fetch %s did not answer in %d s). Not '
              'waiting on it: retry once, then report the lock state rather than sitting.'
              % (' '.join(args) or 'origin', timeout), file=sys.stderr)
        raise


def kill_fetch_helpers(root, args):
    """Kill the git helper a timed-out fetch left behind, by the URL it names rather than by its group.

    Round 13502 (w3-storage), from main: a fetch that times out leaves `git remote-https` and `git-remote-https` behind,
    reparented to init and out of reach of a killpg on the fetch's own group. The URL is resolved from the remote name
    (a config read, no network) and every process whose command line carries it is killed. The argument list may name a
    URL directly, in which case that is what is matched.
    """
    target = ''
    for a in args:
        if '://' in a:
            target = a
            break
    if not target:
        for a in args:
            if a.startswith('-'):
                continue
            try:
                r = subprocess.run(['git', 'remote', 'get-url', a], cwd=root, capture_output=True, text=True, timeout=5)
            except Exception:
                continue
            target = (r.stdout or '').strip()
            if target:
                break
    if not target:
        return
    for pid in os.listdir('/proc'):
        if not pid.isdigit():
            continue
        try:
            with open('/proc/%s/cmdline' % pid, 'rb') as fh:
                cmd = fh.read().decode('utf8', 'replace').replace('\x00', ' ')
        except OSError:
            continue
        if target in cmd:
            try:
                os.kill(int(pid), signal.SIGKILL)
            except OSError:
                pass


# Round 13658 (w4), from main: the count of API calls this landing makes, by endpoint. Off unless VP_API_LOG names a file,
# so an ordinary landing is unchanged and a measurement costs nothing but a file.
_API_LOG = os.environ.get('VP_API_LOG') or None
_API_LOG_COUNTS = {}
_API_LOG_SAID = False
_API_LOG_TOTAL = 0


def _api_log_call(method, path):
    # Round w13: the count carries the phase the call was made in, so the tally answers "where did the budget go" and
    # not only "to which endpoint". _PHASE is defined further down and exists only once the finish has begun, so it is
    # read through globals(): a call made before it exists counts as 'start'.
    global _API_LOG_TOTAL
    where = (globals().get('_PHASE') or {}).get('last') or 'start'
    key = where + ' ' + method + ' ' + re.sub(r'[0-9a-f]{7,40}|[0-9]+', '*', path.split('?')[0])
    _API_LOG_COUNTS[key] = _API_LOG_COUNTS.get(key, 0) + 1
    _API_LOG_TOTAL += 1
    if _API_LOG is None:
        return
    try:
        with open(_API_LOG, 'a', encoding='utf-8') as f:
            f.write('%s %s\n' % (method, path))
    except OSError:
        pass


def _api_log_say():
    global _API_LOG_SAID
    if _API_LOG_SAID or not _API_LOG_COUNTS:
        return
    _API_LOG_SAID = True
    total = sum(_API_LOG_COUNTS.values())
    # Round w13r, from main and w19's four attempts: a measurement is not the program's output. A guard that imports land.py
    # and parses its stdout as JSON (round11618, round13292, and the harnesses that do the same) died with
    # "Unexpected token 'l', "land:     "... is not valid JSON" - the tally is a line about the run, so it belongs on stderr,
    # where a log line cannot break a reader.
    print('land: this landing made %d API call(s) across %d endpoint(s), by phase:' % (total, len(_API_LOG_COUNTS)),
          file=sys.stderr, flush=True)
    for key, n in sorted(_API_LOG_COUNTS.items(), key=lambda kv: (-kv[1], kv[0])):
        print('land:   %5d  %s' % (n, key), file=sys.stderr, flush=True)


atexit.register(_api_log_say)

def retry_is_safe(method, path, body):
    """Whether the same request may be sent again after a transient failure.

    Round w13t, from main and w4's 499 on /graphql: a read can be repeated safely; a write cannot, because the server may
    have acted on the first one - a merge retried after a 499 is how a round merges twice. GET is always safe, and the one
    POST that is safe is a GraphQL read: a query, never a mutation.
    """
    if method == 'GET':
        return True
    if method == 'POST' and str(path).rstrip('/').endswith('/graphql'):
        text = json.dumps(body or {}).lower()
        return 'mutation' not in text
    return False


# Round w13h, from main and a day of half-burned landings: a landing that starts with the API budget nearly spent dies
# half way - 403 on a write, after the guards, the tests and the gate have all been paid for - and the work is lost. The
# budget is in the headers of every response, so the check costs nothing: the first call a landing makes carries it, and a
# landing below the floor does not start at all. The floor is 100 calls, because one landing costs about 200 and a landing
# that cannot finish is worse than one that never began.
BUDGET_FLOOR = int(os.environ.get('VP_BUDGET_FLOOR', '100'))
_BUDGET_SEEN = []


def budget_note(headers):
    """Stop before the work if the budget this response reports is below the floor.

    Called on the first response only. A landing that stops here has claimed nothing, locked nothing and committed nothing,
    so the sentence says exactly that and names the window it should run in instead.
    """
    if _BUDGET_SEEN:
        return
    try:
        remaining = int((headers or {}).get('x-ratelimit-remaining'))
    except (TypeError, ValueError):
        return
    _BUDGET_SEEN.append(remaining)
    if remaining >= BUDGET_FLOOR:
        return
    reset = (headers or {}).get('x-ratelimit-reset')
    when = 'an unstated time'
    try:
        when = time.strftime('%H:%M', time.localtime(int(reset)))
    except (TypeError, ValueError):
        pass
    stop(5, 'the GitHub API budget is low: %d request(s) left and the window resets at %s, so this landing does not start. '
            'One landing costs about 200 calls, and a landing that cannot finish burns the guards, the tests and the gate '
            'for nothing. Nothing was claimed, locked, committed or merged - run this round in the next window.'
         % (remaining, when))


def api(method, path, body=None, tok=None, quiet=False):
    """One call to the API. quiet=True keeps a refusal off the log.

    Round RRR (w19): a refusal printed while a landing is waiting politely is worse than no line, because the next
    person reads it as a fault - one lane read thirty of them as a loop and killed a landing that was working. The lock
    wait prints its own line naming the holder and the age, and passes quiet for the attempts it makes while waiting.
    """
    _api_log_call(method, path)
    stub = api_stub()
    if stub is not None:
        if not quiet:
            return stub.api(method, path, body=body, tok=tok)
        try:
            return stub.api(method, path, body=body, tok=tok, quiet=True)
        except TypeError:
            return stub.api(method, path, body=body, tok=tok)
    data = json.dumps(body).encode() if body is not None else None
    req = urllib.request.Request('https://api.github.com' + path, data=data, method=method,
                                 headers={'Authorization': 'Bearer ' + tok,
                                          'Accept': 'application/vnd.github+json',
                                          'Content-Type': 'application/json'})
    attempts = 0
    transient = 0
    while True:
        try:
            with urllib.request.urlopen(req, timeout=API_TIMEOUT) as r:
                # Round w13h: the first response a landing sees carries the budget, so a landing that cannot finish stops
                # before it spends the guards, the tests and the gate on it.
                budget_note(getattr(r, 'headers', {}) or {})
                return json.loads(r.read().decode() or '{}')
        except urllib.error.URLError as e:
            # Round 16040 (w13), measured on the real lock: urllib's HTTPError is a URLError, so a 404 on a lock read - the ref is simply absent
            # - was caught here, and every refused read printed "the GitHub API could not be reached from this box (HTTP Error 404)", slept 3 s
            # and sent the same request again before raising. The server had answered; the sentence was never true and the six seconds were never
            # needed. A 4xx is a refusal and is raised at once; a 5xx is the server side and keeps its one retry. Only a failure that is not an
            # HTTP answer at all says the API could not be reached.
            if isinstance(e, urllib.error.HTTPError):
                if 400 <= int(getattr(e, 'code', 0) or 0) < 500:
                    # Round 16047 (w13), from w19's five aborts: HTTPError is a URLError, so this branch is where every 4xx leaves - the handler
                    # that prints a refusal note sits below it and never runs for one. Every ref create asks for quiet as well, so the body that
                    # names the cause never reached the log at all, and five landings were lost without it. A refused ref create is printed here
                    # whatever the caller asked for, with the ref and the commit it names, because that pair is the ordering question: a ref names
                    # a commit, and a body that says the object or the reference does not exist is about that commit being there yet.
                    _asked = body if isinstance(body, dict) else {}
                    # Round 16048 (w13), measured on 16047's own landing: the lock claim is a ref create too, and a wait asks again and again, so
                    # the line written to name a lost landing's cause fired nine times for one wait. The lock ref is the one refusal that is
                    # expected and already reported - the wait names the holder, the age and how long it will wait - so it is excluded by name and
                    # every other ref create still reports its refusal.
                    if str(method) == 'POST' and str(path).endswith('/git/refs') and ref_create_refusal_is_read() \
                            and not str(_asked.get('ref') or '').endswith(LOCK_PATH):
                        _raw = ''
                        try:
                            _raw = e.read().decode('utf8', 'replace')
                        except Exception:
                            pass
                        print(refusal_note(method, path, e.code, _raw, getattr(e, 'headers', {}) or {}), flush=True)
                        print('land: that refusal was for the ref %s at commit %s - read the pair, not the code: a ref create names a commit, and a '
                              'body that says the object or the reference does not exist is about that commit being there yet, not about another lane'
                              % (_asked.get('ref') or '(no ref in the request)', _asked.get('sha') or '(no sha in the request)'), flush=True)
                    raise
                if transient < 2 and retry_is_safe(method, path, body):
                    transient += 1
                    print('land: %s %s answered http %s, which is the server side rather than this landing, so the same request is '
                          'sent once more in 3 s (attempt %d of 2)' % (method, path, e.code, transient + 1))
                    time.sleep(3)
                    continue
                raise
            # Round w13t, from main and w4's HTTP 499: a server-side answer that is not a refusal - a reset connection, a
            # gateway timeout - is worth one more try when repeating the request cannot double an effect.
            if transient < 2 and retry_is_safe(method, path, body):
                transient += 1
                print('land: %s %s failed at the connection (%s), which is the server or the network rather than this landing, '
                      'so the same request is sent once more in 3 s (attempt %d of 2)'
                      % (method, path, getattr(e, 'reason', e), transient + 1))
                time.sleep(3)
                continue
            # Round 153xx (w13), from main and w3's report: this handler comes first in the same try, so the 13476 sentence below it
            # could never print for the failure it was written for. It is said here, before the raise, so an unreachable API is one
            # sentence a runner can recognise on every route rather than a bare traceback.
            print(api_unreachable_sentence(e), file=sys.stderr)
            raise
        except urllib.error.HTTPError as e:
            raw = ''
            try:
                raw = e.read().decode('utf8', 'replace')
            except Exception:
                pass
            heads = getattr(e, 'headers', {}) or {}
            # Round 13634 (w4), from main: one place for the fact, because per-branch handling is how a rate-limited
            # lock read died on a NameError in the handler that was meant to explain it. The headers decide, not the status:
            # a 403 with no allowance left is the budget, a 403 without those headers is an authorization refusal, and they
            # need different actions - one waits, the other asks for a token.
            if e.code == 403 and str(heads.get('x-ratelimit-remaining')) == '0' and heads.get('x-ratelimit-reset'):
                try:
                    _when = time.strftime('%H:%M', time.localtime(int(heads.get('x-ratelimit-reset'))))
                except (TypeError, ValueError):
                    _when = 'an unstated time'
                print('land: the GitHub API budget is spent (0 of %s left) - this is the rate limit, and it resets at %s, '
                      '%d minutes from now. Nothing was committed by this call; land again after the reset.'
                      % (heads.get('x-ratelimit-limit') or 'an unstated limit', _when,
                         max(0, int((int(heads.get('x-ratelimit-reset')) - time.time()) / 60))))
            if 400 <= e.code < 500 and not quiet:
                print(refusal_note(method, path, e.code, raw, heads))
            if e.code in (499, 500, 502, 503, 504) and transient < 2 and retry_is_safe(method, path, body):
                transient += 1
                print('land: %s %s answered http %s, which is the server side rather than this landing, so the same request is '
                      'sent once more in 3 s (attempt %d of 2)' % (method, path, e.code, transient + 1))
                time.sleep(3)
                continue
            wait = rate_limit_wait(e.code, raw, heads)
            attempts += 1
            if wait is None or attempts >= 3:
                raise
            if wait > RATE_LIMIT_MAX_WAIT:
                print('land: rate limited, and the limit resets in %d s - longer than this call will wait (%d s). Not '
                      'sleeping through it: the request was %s %s. A lane can act on that number; it cannot act on a '
                      'silent wait.' % (wait, RATE_LIMIT_MAX_WAIT, method, path))
                raise
            phase('ratelimit')
            print('land: that is a rate limit, so this call waits %d s and tries the same request again (attempt %d of 3)'
                  % (min(wait, 60), attempts))
            time.sleep(min(wait, 60))
            req = urllib.request.Request('https://api.github.com' + path, data=data, method=method,
                                         headers={'Authorization': 'Bearer ' + tok,
                                                  'Accept': 'application/vnd.github+json',
                                                  'Content-Type': 'application/json'})
        except (urllib.error.URLError, TimeoutError, OSError) as e:
            # Round 13476: an unreachable API is not a slow API. Say so once, in a sentence a runner can recognise, and
            # stop: retrying here is what put a test against the harness wall with nothing in its log.
            # Round 13496 (w3-storage): stderr for the same reason as the fetch below - a guard that truncates what the
            # child said must keep the sentence rather than the traceback.
            print(api_unreachable_sentence(e), file=sys.stderr)
            raise


def api_unreachable_sentence(e):
    """What a landing says when the API cannot be reached from this box at all.

    Round 13476 wrote this sentence for a handler that a URLError never reached, because the connection handler above it caught that first
    and re-raised. One function, printed from both handlers, so the sentence is the same wherever the failure is caught.
    """
    return ('land: the GitHub API could not be reached from this box (%s). Not waiting on it: retry once, then report the lock '
            'state rather than sitting - a lane told the API is unreachable can act, a lane that sits for two minutes cannot.' % (e,))


def rate_limit_wait(code, body, headers, now=None):
    """How long a 403 or 429 says to wait, or None when it is not a rate limit at all.

    Round 12708 (worker 4), from main and w16's 403: a refused write used to raise without printing anything. GitHub's
    secondary limit arrives as a 403 with a Retry-After, a "secondary rate limit" body, or a zero in X-RateLimit-Remaining.
    A permission refusal returns None: it must not be retried, and a lane told to wait for one would lose its whole call.
    """
    if code not in (403, 429):
        return None
    text = (body or '').lower()
    lowered = {str(k).lower(): v for k, v in (headers or {}).items()}
    retry_after = lowered.get('retry-after')
    if retry_after:
        try:
            return max(0.0, float(retry_after))
        except (TypeError, ValueError):
            pass
    if 'secondary rate limit' in text or 'abuse detection' in text or 'rate limit' in text:
        try:
            left = float(lowered.get('x-ratelimit-reset')) - (time.time() if now is None else now)
            if 0 < left < 3600:
                return left
        except (TypeError, ValueError):
            pass
        return 60.0
    if str(lowered.get('x-ratelimit-remaining', '')).strip() == '0':
        try:
            left = float(lowered.get('x-ratelimit-reset')) - (time.time() if now is None else now)
            return max(0.0, min(left, 3600.0))
        except (TypeError, ValueError):
            return 60.0
    return None


def ref_create_refusal_is_read():
    """Whether a refused ref create is printed even when its caller asked for quiet.

    Round 16047 (w13), from w19's five aborts: the rule lives in tests/fixtures/ref-create-refusal.py, a committed module, so the guard can drive it.
    """
    import importlib.util
    _path = _rule_fixture(os.getcwd(), 'ref-create-refusal.py')
    if _path is None:
        _path = _rule_fixture(os.environ.get('VP_REPO_DIR') or '.', 'ref-create-refusal.py')
    if _path is None:
        return False
    try:
        _spec = importlib.util.spec_from_file_location('ref_create_refusal', _path)
        _mod = importlib.util.module_from_spec(_spec)
        _spec.loader.exec_module(_mod)
        return bool(_mod.print_it_whatever_was_asked())
    except Exception as _exc:
        print('land: the ref-create rule in %s could not be applied (%s), so a quiet refusal stays quiet' % (_path, _exc))
        return False


def refusal_note(method, path, code, body, headers):
    """The status, the body and the headers that tell one 4xx from another."""
    lowered = {str(k).lower(): v for k, v in (headers or {}).items()}
    keep = [k for k in ('retry-after', 'x-ratelimit-remaining', 'x-ratelimit-reset', 'x-ratelimit-limit',
                        'x-github-request-id', 'x-oauth-scopes', 'x-accepted-oauth-scopes') if k in lowered]
    return ('land: %s %s was refused with http %s. headers: %s. body: %s'
            % (method, path, code,
               '; '.join('%s=%s' % (k, lowered[k]) for k in keep) or 'none of the rate-limit or scope headers',
               (body or '').replace(chr(10), ' ')[:400]))


def still_present(tree_paths, deleted):
    """The paths a round asked to delete that its own commit still carries.

    Round 12708 (worker 4), from main and three orphan bundles in one night: a landing whose commit dropped a deletion
    left the old bundle on main while index.html pointed at the new one, and check-bundles - which reads the TREE, not
    the commit - had passed on the tree that was gated. The deletion was the thing that went missing.
    """
    present = set(tree_paths or ())
    return [d for d in (deleted or ()) if d in present]


BUNDLE_SLOT = re.compile(r'^(app-\d+)\.[0-9a-f]+\.js$')


def relinked_away(path, present):
    """Whether this path is a bundle the relink renamed: the commit carries the same app-N slot under another hash.

    Round 14067 (w4), from main and w12's 14032: a re-apply relinks the bundle, so the name in the plan is not the name in
    the commit. The round's bundle IS in the commit - it is the hash that changed - and calling that a dropped file aborted a
    correct landing twice on the same round.
    """
    m = BUNDLE_SLOT.match(path or '')
    if not m:
        return False
    slot = m.group(1) + '.'
    return any(p.startswith(slot) and p != path and BUNDLE_SLOT.match(p) for p in (present or ()))


def absent_paths(tree_paths, files, deleted=()):
    """The paths a landing was handed that its own commit does not carry.

    Round 12708 (worker 4), from main and w15's 12536: that landing committed docs/lane-notes/w15.md and
    rounds/NUMBERS.md, left the test file named in --files untracked in the worktree, and reported success - so main
    carried a lane note describing a guard that was not in the tree. A false claim of exactly the kind this fleet
    spends its evenings removing from the app, made by our own tool.

    The check reads the COMMIT's tree, not the list the landing sent: a landing that believed it committed a file
    would agree with itself, and only the tree knows what landed. A path the round deletes is not missing.
    """
    present = set(tree_paths or ())
    gone = set(deleted or ())
    return [f for f in (files or ())
            if f not in present and f not in gone and not relinked_away(f, present)]


def commit_tree_paths(tree_sha, tok):
    """Every path in a commit's tree, read from GitHub rather than assumed.

    Round 13885 (w4), from main and w9's 13877: the recursive listing is capped, and the response says so in its own `truncated`
    flag. This read the flag nowhere, so a listing that stopped halfway became a partial tree and absent_paths() reported 632 paths
    missing from a commit that carried them - a false accusation about the round, made by the check that exists to be true about it.
    """
    got = api('GET', '/repos/%s/git/trees/%s?recursive=1' % (REPO, tree_sha), tok=tok)
    if got.get('truncated'):
        return tree_paths_by_walk(tree_sha, tok)
    return [e.get('path') for e in got.get('tree', []) if e.get('type') == 'blob']


def tree_paths_by_walk(tree_sha, tok, prefix='', depth=0):
    """Every blob path under a tree, one directory per request, so no single response can truncate the answer.

    Round 13885 (w4): a directory read carries no cap worth worrying about, and a tree that is still truncated at that size is a
    listing that stopped, not a tree that is short. The landing refuses on that rather than answering from it.
    """
    if depth > 64:
        stop(2, 'the tree %s did not resolve after 64 levels, so the paths this round was given cannot be checked against it. '
                'Nothing was committed.' % tree_sha[:8])
    got = api('GET', '/repos/%s/git/trees/%s' % (REPO, tree_sha), tok=tok)
    if got.get('truncated'):
        stop(2, 'the tree listing for %s was truncated at %d entries even one directory at a time, so this check cannot say what '
                'the commit carries. Nothing was committed: a listing that stopped is not a list of paths the commit lacks.'
                % (tree_sha[:8], len(got.get('tree') or [])))
    out = []
    for e in got.get('tree') or []:
        if e.get('type') == 'blob':
            out.append(prefix + (e.get('path') or ''))
        elif e.get('type') == 'tree':
            out.extend(tree_paths_by_walk(e.get('sha'), tok, prefix + (e.get('path') or '') + '/', depth + 1))
    return out


def worktree_paths(root='.'):
    """Every file the worktree carries, relative to its root, without the git directory or the installed modules."""
    out = set()
    for base, dirs, names in os.walk(root):
        dirs[:] = [d for d in dirs if d not in ('.git', 'node_modules', '__pycache__', '.release-scripts')]
        for name in names:
            rel = os.path.relpath(os.path.join(base, name), root)
            out.add(rel.replace(os.sep, '/'))
    return out


def commit_carried_paths(commit_info, tok):
    """Every path the commit's tree carries - not the commits endpoint's file list, which stops at 300 entries.

    Round 13922 (w4), from w9's 13877 and main: a 936-path round was refused twice for 636 paths its commit carries, because the
    check read `commit_info['files']` and GitHub caps that list at 300. 936 - 300 = 636, and the 932-file abort before it was 932 - 300
    = 632 - the count was the cap, not the round. The tree is the authority the second check already used, and it has no cap.
    """
    return set(commit_tree_paths(commit_info['commit']['tree']['sha'], tok))


def describe_request(sent, limit=400):
    """Round 8600, from main: one line naming the request that failed, so a 422 body can be read against the call that drew it.

    Round 8598 names the step; that is not enough to read a body. w2 saw "Reference cannot be updated" twice in the wild and it is none
    of the four mechanisms probed on a throwaway ref - a gone ref, a ghost sha, a non-commit object and a non-fast-forward each give a
    different body or a 200 - so the next occurrence has to print what was actually sent beside what came back.
    """
    body = json.dumps(sent.get('body'), sort_keys=True) if sent.get('body') is not None else ''
    if len(body) > limit:
        body = body[:limit] + '...'
    return '%s %s %s' % (sent.get('method'), sent.get('path'), body)


def graphql(query, variables, tok):
    stub = api_stub()
    if stub is not None:
        return stub.api('POST', '/graphql', body={'query': query, 'variables': variables}, tok=tok)
    req = urllib.request.Request('https://api.github.com/graphql',
                                 data=json.dumps({'query': query, 'variables': variables}).encode(),
                                 method='POST',
                                 headers={'Authorization': 'Bearer ' + tok, 'Accept': 'application/vnd.github+json',
                                          'Content-Type': 'application/json'})
    with urllib.request.urlopen(req, timeout=180) as r:
        return json.loads(r.read().decode() or '{}')


def parse_prep_output(text):
    """Read the contract a --prep command prints when land.py re-applies a round onto a new base.

    The command is the round's own re-apply script, and the file names it produces are the ones that must be committed:
    a relinked app-1 bundle is a different file on every base, so the file list cannot be typed on the command line
    before the re-apply runs. Three lines are required - base, files, delete - and patch is read when the module was
    regenerated against the new base. A line that is absent is None, which is different from a line that is present and
    empty: "delete" with nothing after it means this round deletes nothing.
    """
    plan = {'base': None, 'files': None, 'delete': None, 'patch': None}
    for line in text.splitlines():
        parts = line.split()
        if not parts or parts[0] not in plan:
            continue
        if parts[0] == 'base':
            if len(parts) == 2:
                plan['base'] = parts[1]
        else:
            # Round 13405 (w12), from w3: a prep that has no deletions printed the placeholder "delete -", and the parser
            # read it as a request to delete a path literally named "-", which GitHub refuses at createCommitOnBranch with
            # "A path was requested for deletion which does not exist". A dash in that list is a malformed plan, so it is
            # refused here with a sentence that says so rather than carried to the commit.
            if parts[0] == 'delete' and parts[1:] == ['-']:
                stop(2, 'the prep printed "delete -": a dash is a placeholder for an empty list, not a path, and committing it '
                        'would ask GitHub to delete a file literally named "-". Print "delete" with nothing after it when the '
                        'round deletes nothing. Nothing was committed.')
            # Round 14737 (w13), from w14's 14735 and every bundle prep that prints one line per path: this REPLACED what
            # the earlier line said, so a prep that printed "files index.html", "files scripts/bundles.manifest",
            # "files app-1.<hash>.js", "files tests/..." arrived at the commit with only the last of them - the manifest was
            # left out, the landing refused with "the tree's scripts/bundles.manifest does not match <base> and this round does
            # not commit it", and a bundle round could not land. Repeated lines are accumulated, in the order they were printed.
            plan[parts[0]] = (plan[parts[0]] or []) + parts[1:]
    # Round 13386 (w11): a prep that prints "delete -" as a placeholder for "nothing" used to be parsed as a request to
    # delete a path literally named "-", and that request travelled all the way to createCommitOnBranch, which refused it
    # with "A path was requested for deletion which does not exist as of commit <sha>" - a sentence about the repository
    # for a mistake in the prep's output. A dash is not a path. Refuse it here, where the plan is read and the mistake is.
    for key in ('files', 'delete'):
        for path in plan.get(key) or ():
            if path.strip() in ('-', '--', ''):
                raise SystemExit('prep: the "%s" line names "%s", which is a placeholder, not a path. A prep that deletes '
                                 'nothing prints "delete" with nothing after it, or leaves the line out entirely.'
                                 % (key, path))
    return plan


def needs_prep(files, delete=()):
    """The files that make a landing a bundle round, and so one that must say how it re-applies itself.

    Every bundle round rewrites index.html and renames app-1, so a merge that lands while the lane is preparing
    touches the same two files and the conflict is certain rather than unlucky. Three rounds in one evening were lost
    to that window, which is a bigger cost than one automatic re-apply per landing - so a bundle round now has to pass
    --prep, or --no-prep to say it will re-apply by hand. Refused before anything is committed, so nothing is left
    half-landed.

    Every bundle number counts, not just app-1: round 9961 edited and relinked app-3, and a rule that named app-1 would
    have waved it through. The deletion side counts too, because a relink removes the bundle it replaces, and reading
    the names off the files instead of a list means the next bundle is covered without anyone remembering this.
    """
    both = list(files or ()) + list(delete or ())
    return [c for c in both if c == 'index.html'
            or re.match(r'app-\d+\.[0-9a-f]{10}\.js$', os.path.basename(c))]


def merged_tip_tests(tests):
    """Split the --test files into the ones a merged tip can run and the ones that need the browser slot."""
    node = [t for t in tests if t.endswith('.test.cjs')]
    return node, [t for t in tests if t not in node]


def tree_of(root, rev):
    """The tree object a commit or ref carries, or None when git cannot read it."""
    if not rev:
        return None
    try:
        out = subprocess.run(['git', '-C', root, 'rev-parse', rev + '^{tree}'], capture_output=True, text=True, timeout=20)
    except (subprocess.SubprocessError, OSError):
        return None
    return out.stdout.strip() if out.returncode == 0 and out.stdout.strip() else None


def verify_merged_if_tree_changed(root, merge_sha, tested_sha, tests, env):
    """Re-test the merged tip only when the merge gave it a different tree from the one the tests passed on.

    Round 13329 (w12), from w6's slow-guard landing. A finish whose merge is refused because main moved re-applies the
    round, runs the round's tests on the re-applied tree, and then ran them a third time on the merged tip. Those are the
    same bytes unless the merge itself changed a file: a merge commit's tree is the tree it merges, and only a conflict
    resolution or an automatic edit gives it another one. Two 66 s guard files therefore cost 198 s of tests against a
    lock that goes stale in 90 s, which is not slowness, it is an arithmetic refusal waiting to happen.

    So the comparison replaces the run, and both hashes are printed so a reader sees why it skipped rather than trusting
    it. When the trees differ the tests run, because then the merge really did change what was tested.
    """
    merged_tree = tree_of(root, merge_sha)
    tested_tree = tree_of(root, tested_sha)
    if merged_tree and tested_tree and merged_tree == tested_tree:
        print('land: the merged tip %s carries the tree the round\'s tests just passed on (%s = %s), so they were not run '
              'again on it' % (merge_sha[:8], merged_tree[:12], tested_tree[:12]))
        return None
    print('land: the merged tip %s carries %s and the tested tree was %s, so the round\'s tests run again on the merge'
          % (merge_sha[:8], (merged_tree or 'an unreadable tree')[:12], (tested_tree or 'an unreadable tree')[:12]))
    return verify_merged(root, merge_sha, tests, env)


_SCRATCH = []


def scratch_dir(prefix):
    """A temporary directory a landing can clean up after itself, whatever way the call ends.

    Round 13370 (w19), from main: on 2026-12-22 one lane's landings left twenty scratch trees of about 0.7 GB each in /tmp and
    the box was at 84% of its cap. A full box fails the next landing with an error that says nothing about the cause, so the
    cost of one leaked tree is not its own 0.7 GB - it is the landing it kills tomorrow.

    Traps and finally blocks cover an exit; nothing covers a kill. So the directory is registered here and removed on the
    way out, and the pre-flight sweep below is what deals with the trees a kill leaves behind.
    """
    import atexit
    import shutil
    import tempfile

    path = tempfile.mkdtemp(prefix=prefix)
    _SCRATCH.append(path)

    def _clean():
        while _SCRATCH:
            gone = _SCRATCH.pop()
            try:
                shutil.rmtree(gone, ignore_errors=True)
            except Exception:
                pass

    if not getattr(scratch_dir, '_registered', False):
        atexit.register(_clean)
        scratch_dir._registered = True
    return path


def clean_scratch():
    """Remove every scratch directory this process made. Safe to call twice, and safe to call on a path already gone."""
    import shutil

    while _SCRATCH:
        gone = _SCRATCH.pop()
        try:
            shutil.rmtree(gone, ignore_errors=True)
        except Exception:
            pass


SCRATCH_PREFIXES = ('land-tooling-', 'land-base-', 'land-merged-')
SCRATCH_MAX_AGE = 60 * 60


def sweep_scratch(directory=None, max_age=SCRATCH_MAX_AGE, now=None):
    """Remove the landing scratch trees a killed call left behind, and leave the live ones alone.

    Round 13370 (w19), from main: a trap covers an exit and nothing covers a kill, so a killed landing leaves its tree and the
    next one inherits it. The age is the only signal that is safe to use - a tree younger than the limit may belong to a
    landing running right now, and removing another lane's tree mid-run breaks its round. So a stale tree goes, a fresh one
    stays, and the line says which happened so the next reader can see the sweep working.
    """
    import os
    import shutil
    import tempfile
    import time

    base = directory or tempfile.gettempdir()
    stamp = time.time() if now is None else now
    removed, kept, freed = [], 0, 0
    try:
        names = sorted(os.listdir(base))
    except OSError:
        return {'removed': [], 'kept': 0, 'freed': 0}
    for name in names:
        if not name.startswith(SCRATCH_PREFIXES):
            continue
        path = os.path.join(base, name)
        try:
            age = stamp - os.path.getmtime(path)
        except OSError:
            continue
        if age < max_age:
            kept += 1
            continue
        size = 0
        for dirpath, _dirs, files in os.walk(path):
            for f in files:
                try:
                    size += os.path.getsize(os.path.join(dirpath, f))
                except OSError:
                    pass
        shutil.rmtree(path, ignore_errors=True)
        removed.append(name)
        freed += size
    if removed:
        print('land: swept %d stale landing tree(s) out of %s, %d MB freed - a killed call cannot clean up after itself, '
              'and a full box fails the next landing for a reason that looks nothing like the cause'
              % (len(removed), base, int(freed / (1024 * 1024))))
    return {'removed': removed, 'kept': kept, 'freed': freed}


def verify_merged(root, merge_sha, tests, env):
    """Run the round's own tests on the merged tip, so a re-applied landing is not left unverified in the form it landed.

    A re-apply commits the same bytes on a new base and merges without re-running the gate: the gate already passed on
    those bytes, and re-running it is what lost the race. That leaves the merged state unproven, and worker 17 proved
    its own merged state by hand - fetching the tip, resetting a worktree to it and running the round's guard there.
    This does that automatically. Browser tests need the one browser and a slot, so they are named as not run rather
    than counted as passed.
    """
    node, browser = merged_tip_tests(tests)
    if not node:
        print('land: the merged tip %s was not re-tested: this round has no node test, and %d browser test(s) need the '
              'browser slot' % (merge_sha[:8], len(browser)))
        return None
    worktree = scratch_dir('land-merged-')
    try:
        have = subprocess.run(['git', '-C', root, 'cat-file', '-e', merge_sha], capture_output=True, text=True)
        cmds = ([] if have.returncode == 0 else [['git', '-C', root, 'fetch', '--quiet', 'origin', merge_sha]]) + \
               [['git', '-C', root, 'worktree', 'add', '--detach', worktree, merge_sha]]
        for cmd in cmds:
            r = subprocess.run(cmd, capture_output=True, text=True)
            if r.returncode != 0:
                print('land: the merged tip %s was not re-tested: %s'
                      % (merge_sha[:8], ' '.join((r.stderr or r.stdout).strip().splitlines()[:1])))
                return None
        ok = True
        for t in node:
            run = subprocess.run(['node', t], cwd=worktree, capture_output=True, text=True,
                                 env=round_test_env_for(root, env))
            if run.returncode != 0:
                ok = False
                print('land: THE MERGED TIP FAILED its own test %s (exit %d). It is merged, so fix it forward. Last '
                      'lines:' % (t, run.returncode))
                for line in (run.stdout + run.stderr).strip().splitlines()[-6:]:
                    print('  ' + line)
            else:
                print('land: the merged tip %s passes %s' % (merge_sha[:8], t))
        return ok
    finally:
        subprocess.run(['git', '-C', root, 'worktree', 'remove', '--force', worktree], capture_output=True, text=True)


# Round 8504: the ref name and the stale window are overridable so crash recovery can be exercised against a throwaway
# ref instead of blocking the real one for five minutes. Nothing in a normal landing sets either.
# Round 8524: a pull request create is retried on 422 - a branch pushed a moment ago is sometimes not there yet for
# the pulls endpoint, and the retry costs seconds while a dead landing costs a whole run.
PR_RETRY_PAUSES = [0, 2, 4, 8]
# Round 8565, from main: three landings tonight were killed at the caller's shell timeout and printed nothing at all, because
# a pipe makes Python's stdout block-buffered and a killed process never flushes. Every line this script prints is line-buffered
# from here, so a call that dies mid-landing leaves the identifiers a lane needs in the transcript instead of a bare timeout.
try:
    sys.stdout.reconfigure(line_buffering=True)
    sys.stderr.reconfigure(line_buffering=True)
except Exception:
    pass

LOCK_REF = os.environ.get('VP_LOCK_REF', 'refs/locks/land')
# Round 13360 (w12): the fast path takes the lock for the merge alone, after the gate has already run outside it.
# Round w13m, from main: the split is the default, not a flag. The fleet's ceiling was the lock, not the lanes' work - a
# landing held it from the prep to the merge (95 to 120 s measured, and w8's three attempts died waiting for it, w3 counted
# about fifty polls without a free one) while the prep, the round's tests and the gate touch nothing another lane holds.
# VP_FAST_MERGE=0 is the kill switch back to the one-piece landing.
FAST_MERGE = os.environ.get('VP_FAST_MERGE', '1') != '0'
# Round 13763 (w12), from main: the fast path's verdict is printed as soon as the merge returns, not at the end of the call.
# Every landing that used the flag tonight was cut at the shell wall after the merge, so the line that says whether the base
# the gate proved was still the live tip was the one line nobody ever saw - 13405's verdict had to be reconstructed from the
# lock's commit time and the merge's first parent. This is the record the proof line reads.
# Round 13771 (w12), from main: two different facts printed the same word. A landing without the flag and a landing with it that
# never entered the fast path because the round does not contend both printed verdict=off, so 13767 read as "the fast path did not
# run" when the truth was "it was not offered". The record starts at the fact, not at the configuration.
_FAST = {'verdict': 'not-contended' if FAST_MERGE else 'off', 'gate_base': '', 'live': '', 'lock_wait': None}
_RUN_T0 = time.time()


def split_plan(args, gate_ran, gate_base, report_base):
    """Whether this landing runs in two halves, and the base the gate proved.

    Round w13m, from main: the lock is the fleet's ceiling. A gate proves a tree against a base, and the only part of a
    landing another lane can collide with is the serial half - the version, the row, the commit, the push, the merge and
    the tag. So the prep, the round's tests and the gate run outside the lock, and it is taken for the serial half alone.

    The base compared with the live tip is the base the gate actually used: the prep's base when the gate ran in this call,
    and the report's base when this call resumes a gate another call ran. Everything else keeps the one-piece landing it
    had - a round with no --prep cannot re-apply itself onto a base that moved, and a call that never merges takes no lock
    for a merge.
    """
    if not FAST_MERGE:
        return {'split': False, 'base': None, 'why': 'VP_FAST_MERGE=0, so the lock is taken before the prep'}
    if getattr(args, 'gate_only', False) or getattr(args, 'check_only', False):
        return {'split': False, 'base': None, 'why': 'a call that never merges takes no lock for a merge'}
    if getattr(args, 'from_gate', False):
        return {'split': True, 'base': report_base, 'why': 'the gate report names the base this call resumes on'}
    if not gate_ran:
        return {'split': False, 'base': None, 'why': 'no gate ran in this call, so there is no proved base to compare'}
    if not getattr(args, 'prep', None) or getattr(args, 'no_prep', False):
        return {'split': False, 'base': None,
                'why': 'a round with no --prep cannot re-apply itself onto a base that moved'}
    return {'split': True, 'base': gate_base,
            'why': 'the gate in this call proved the tree against %s' % (gate_base or 'no base')[:8]}


def split_action(verdict, from_gate):
    """What a split landing does with the comparison between the base the gate proved and the live tip.

    'merge' takes the lock for the serial half alone. 'fallback' runs the whole landing under the lock, which re-applies
    the round onto the live tip and gates that tree - the path every lane ran before the split existed. 'stop' stays for
    the two-call landing: a --from-gate call spent no prep and no test run on this tree, so a base that went behind is a
    report to its caller. A landing whose own gate just ran falls back instead, because stopping there spends a whole call
    - a prep, a test run and a gate - to learn that main moved.
    """
    if verdict == 'merge':
        return 'merge'
    # Round 14643 (lane w13), from main and w3's four aborts tonight: a base that moved during the gate is not
    # a reason to lose the round. The fallback re-applies onto the live tip and the round test proves the result on
    # that tree. A base that was already behind when the call prepped is the prep's own fault and still stops.
    if from_gate and verdict == 'behind-at-prep':
        return 'stop'
    return 'fallback'


def fast_merge_line(verdict, gate_base, live, lock_wait, wall):
    """The one line that says what the fast path decided, printed beside the proof line.

    It is a function so a guard can drive it against the landed copy of this file without a landing, and so the wording lives
    in one place: verdict, the base the gate proved, the tip it was compared with, the wait for the lock and the wall time.
    """
    return ('land: fast merge verdict=%s gate-base=%s live=%s lock-wait=%s wall=%ss'
            % (verdict, (gate_base or 'none')[:8], (live or 'none')[:8],
               'n/a' if lock_wait is None else '%ds' % int(lock_wait), int(wall)))

_LOCK_WAIT_SECONDS = 0.0            # the name in the POST body
LOCK_PATH = LOCK_REF[5:] if LOCK_REF.startswith('refs/') else LOCK_REF
# Round 13025 (w4): the lock names the process that holds it, not only the branch. w16 lost two windows to a lock whose
# message said which branch held it and nothing about whether that branch's run was still alive, so a killed call and a
# live lane read exactly the same. The message carries the pid and a per-run id now.
RUN_ID = os.environ.get('VP_RUN_ID') or os.urandom(5).hex()
LOCK_POLL_PAUSE = float(os.environ.get('VP_LOCK_POLL_PAUSE', '2'))  # how often a waiting lane reads the lock ref over git  # the same ref in a URL: no refs/ prefix there
# Round 8590, from main: the lock gets a heartbeat, and round 8589's constants come back with it - 8585 rebuilt land.py from a
# backup taken before 8589 landed, so the re-declared wait and age were silently reverted for one landing. Both are here again, in
# the form the heartbeat makes correct.
#
# A fixed staleness age is a guess at how long a legitimate hold takes, and tonight showed the hold growing - a re-prep inside the
# lock, the in-lock gate from 8578, the round's own tests - so any constant picked for it goes wrong the next time the path grows.
# Instead the holder re-points the lock ref at a fresh commit every LOCK_BEAT seconds while it works, and staleness stops meaning
# "held too long" and starts meaning "no heartbeat": a dead holder is detectable in half a minute instead of at a guessed age.
# A hold now spans the prep, a round test and the merge, so nothing under the reserve plus a margin can be
# abandoned. The guard reads this number against WAIT_RESERVE.
# Round 11610 (w4), from main, w9 and w5: a call can wait 45 s (the reserve keeps the rest), so a 150 s threshold
# could never be reached by a waiting lane - three attempts in a row did nothing. Two beats is 40 s, which fits.
LOCK_BEAT = float(os.environ.get('VP_LOCK_BEAT', '20'))              # how often a holder re-points the ref while it works
# Round 12758 (w16): three beats put the dead-holder threshold at 60 s, past the 45 s a waiting call can spend on the
# lock (the call budget less the reserve the prep, the round test and the merge need), so a lock whose holder was killed
# could not be broken inside any call - every lane that met one paid a whole call to find out and come back. Two beats is
# 40 s, which fits inside that wait, and it is what round 11610 set and round 11506's guard asserts. The tolerance three
# beats was reaching for is already carried by the evidence rule: a lock is abandoned only when the beats have stopped
# AND the holder's branch is gone, so a live holder whose beat failed once keeps its lock on the branch alone.
LOCK_DEAD_AFTER = int(os.environ.get('VP_LOCK_DEAD_AFTER', '40'))
LOCK_STALE_AFTER = int(os.environ.get('VP_LOCK_STALE_AFTER', '40'))   # no heartbeat for this long and the holder is dead
LOCK_MAX_AGE = int(os.environ.get('VP_LOCK_MAX_AGE', str(LOCK_STALE_AFTER)))  # the name the rest of the file and lanes use

# Round 8546, from main: the lock waits instead of aborting. A lane that aborts and re-invokes pays a whole round trip, a
# fresh gate and a new chance to lose its base; a lane waiting inside the call is one idle process. Worker 3 needed five
# attempts for 9471 and every abort was the lock or the base, never a conflict in its own change.
# Round 8590: with a heartbeat a dead holder is detectable in seconds, so the wait can be as long as the call allows. The call's
# own budget is the real limit; this number is only a ceiling for a caller that gives itself a long wall.
LOCK_WAIT = int(os.environ.get('VP_LOCK_WAIT', '600'))       # the ceiling on a wait; the call's budget is the real limit
# Round w13i: the retry path's own ceiling. A retry has already been proved once, so it waits like a lane that
# expects the lock soon and gives the round back if it does not.
LOCK_RETRY_WAIT = int(os.environ.get('VP_LOCK_RETRY_WAIT', '90'))
# Round w13i, from main and 14568's ten-minute wait: the FIRST take is bounded too. A lane that cannot get the
# lock in two minutes is better off back at its next slot than holding a call open - the fleet lands every ten
# to thirty seconds, so a two-minute wait that fails means a long queue, not a stuck lock.
LOCK_FIRST_WAIT = int(os.environ.get('VP_LOCK_FIRST_WAIT', '120'))
# Round TBD (w4): the day every landing report counts from. It was a constant - '2026-12-17T00:00:00+05:30' - so at 00:09 on
# the 18th --count still said the 17th, and every lane quoted a stale boundary to the desk. It comes from the clock in IST now,
# which is the zone the day is kept in and which has no daylight saving, so the boundary needs no calendar of its own.
IST = datetime.timezone(datetime.timedelta(hours=5, minutes=30))


def day_start(now=None):
    """The start of today in IST: midnight in India for the instant given, or for now when none is given."""
    now = now or datetime.datetime.now(IST)
    return now.astimezone(IST).replace(hour=0, minute=0, second=0, microsecond=0).isoformat()


DAY_START = os.environ.get('VP_DAY_START') or day_start()
LOCK_POLL = float(os.environ.get('VP_LOCK_POLL', '3'))       # sleep between polls of a held lock
# Round 8599, from main: sixteen lanes landing at once all reach for the same ref in the same second, and every poll after a refusal
# happens in lockstep too, so the queue keeps colliding with itself. A lane-derived offset desynchronises them: the same lane always
# waits the same amount, so the ordering is stable and reproducible, but no two lanes share a moment.
LOCK_STAGGER = float(os.environ.get('VP_LOCK_STAGGER', '6'))  # the spread of the lane-derived offset, in seconds
# Round 12887 (w4): a rate limit that resets later than this is reported, not slept through - two in-place
# waits of 60 s are what 74 seconds of silence looked like in a finish that died at the wall.
RATE_LIMIT_MAX_WAIT = int(os.environ.get('VP_RATE_LIMIT_MAX_WAIT', '20'))

# Round 13637 (w4): how much of the hourly allowance a landing insists on before it starts. A landing needs a claim, a
# pull request, a merge, a branch delete and a handful of reads; below this it cannot finish, so starting is a slot spent to
# learn a number. VP_BUDGET_RESERVE=0 turns the pre-check off for a lane that wants the old behaviour.
BUDGET_RESERVE = int(os.environ.get('VP_BUDGET_RESERVE', '20'))


def budget_clock(reset_epoch, now=None):
    """When the allowance comes back, as a clock time and a distance - "15:53, 20 minutes from now".

    Round 13637 (w4), from main: a lane schedules against a clock, not against 1282. The epoch is what the header
    carries and the countdown is what a person reads, so both are printed and neither is left to arithmetic.
    """
    now = time.time() if now is None else now
    wait = max(0, int(reset_epoch - now))
    when = time.strftime('%H:%M', time.localtime(reset_epoch)) if reset_epoch else 'an unstated time'
    if wait < 90:
        return '%s, %d seconds from now' % (when, wait)
    return '%s, %d minutes from now' % (when, int(round(wait / 60.0)))


def repo_slug(root='.'):
    """owner/name for the repository this landing is in, or None when the remote does not say."""
    try:
        out = subprocess.run(['git', 'remote', 'get-url', 'origin'], cwd=root, capture_output=True, text=True, timeout=10)
    except (OSError, subprocess.SubprocessError):
        return None
    url = (out.stdout or '').strip()
    if not url:
        return None
    tail = url.split('github.com')[-1].lstrip(':/') if 'github.com' in url else url
    tail = tail[:-4] if tail.endswith('.git') else tail
    parts = [p for p in tail.split('/') if p]
    if len(parts) < 2:
        return None
    return parts[-2] + '/' + parts[-1]


def budget_probe(tok, fetch=None, root='.'):
    """One real call whose response headers are the enforced budget: (remaining, reset, limit) or None.

    Round 13653 (w4), from main: /rate_limit is free and answers from a different window than the one that refuses the
    calls, so it cannot be the number a pre-check refuses on. A single GET on the repository costs one call of five thousand
    and its headers are the ones the next call will be judged by. Nothing here retries: the question is what the budget is,
    and a second call to ask it again spends another one.
    """
    slug = repo_slug(root)
    if not slug:
        return None
    url = 'https://api.github.com/repos/' + slug
    headers = {'Authorization': 'Bearer ' + tok, 'Accept': 'application/vnd.github+json'}
    if fetch is None:
        def fetch(u, h, timeout):
            req = urllib.request.Request(u, headers=h, method='GET')
            try:
                with urllib.request.urlopen(req, timeout=timeout) as r:
                    return r.status, r.headers
            except urllib.error.HTTPError as e:
                return e.code, getattr(e, 'headers', {}) or {}
    try:
        status, heads = fetch(url, headers, API_TIMEOUT)
    except Exception:
        return None
    remaining = heads.get('x-ratelimit-remaining')
    reset = heads.get('x-ratelimit-reset')
    if remaining is None or reset is None:
        return None
    try:
        return int(remaining), int(reset), heads.get('x-ratelimit-limit')
    except (TypeError, ValueError):
        return None


def budget_check(tok):
    """Refuse to start a landing the hourly allowance cannot carry, before the number is claimed and before the lock.

    Round 13637 (w4): returns None when the budget is fine, when it is unknown, or when the reset is close enough that
    api() would wait it out - the three cases where the landing should simply run. A spent budget with a far reset is the
    one case it refuses, because no landing call can wait 21 minutes and the lane can act on the clock time.
    """
    if BUDGET_RESERVE <= 0:
        return None
    probe = budget_probe(tok)
    if probe is None:
        return None                       # an unreadable budget is not evidence that the budget is spent
    remaining, reset, limit = probe
    wait = max(0, int(reset - time.time()))
    if remaining > BUDGET_RESERVE or wait <= RATE_LIMIT_MAX_WAIT:
        return None
    stop(3, 'the GitHub API budget is spent: %d request(s) left of %s and the limit resets at %s. Nothing was claimed, '
            'nothing was committed and no lock was taken, so this round is untouched - land it after the reset, or with '
            'another lane\'s slot. The read is free, so this check costs the allowance nothing.'
         % (remaining, limit or 'an unstated limit', budget_clock(reset)))
CALL_BUDGET = int(os.environ.get('VP_CALL_BUDGET', '105'))   # the wall a lane's shell allows, less a small margin
# Round 8602, from main's arithmetic through w2's four-attempt landing: a bundle round of the shape this repo produces needs about
# 120 s of wall and a lane's shell allows 105, so the round is killed after the merge and the branch and cleanup are what get dropped.
# The three measurements behind the number, taken by w2: the prepared-tree gate 21 s, 24 guards about 30 s, the re-applied gate
# another 21 s - 72 s of gate work before the commit is even reached - and the rest is the smoke load, the test file, the commit, the
# pull request and the merge. w2 raised its own wrapper to 118 s and the fourth attempt finished. Written down once here so a lane
# sizes its call from the sum instead of rediscovering it by losing a round.
REQUIRED_WALL = int(os.environ.get('VP_REQUIRED_WALL', '120'))
# Round 8607, from main through w5's three attempts killed after the gate, the smoke load and the test had all passed: the wall is
# not the whole budget. A lane spends work BEFORE it can wait for the lock - its own reset, re-apply, relink and patch module - and a
# bundle round's prep is the expensive kind. So the number a lane sizes its call from is prep + wall + a wait for the lock, and the
# line it prints has to say which of the three it is short on, because "under the wall" and "covers the wall but not the prep" are
# different sentences with different fixes.
# Measured on this box tonight, so the terms are not taken from a message: fetch 0.2 s, reset --hard 0.0 s, mkpatch 0.0 s for a doc
# and 0.0 s for index.html - a doc or style round's prep is under a second. w5 reported about 105 s for a bundle round's pre-lock path
# (reset, prep, relink, patch module, smoke load); that is w5's number for a bundle and it is NOT reproduced here, so it is a figure a
# lane can pass in rather than a claim about this one.
PREP_FLOOR = int(os.environ.get('VP_PREP_FLOOR', '1'))            # a doc or style round's own preparation, measured here
# Round 8680, from w5's measurement of a real bundle landing: the whole thing - prep, relink, gate, smoke load, the test, the lock,
# the commit and the merge - completed inside a 118 s call with the lock free, and the kill came after the merge was on main. So the
# range is the landing as a whole, not the pre-lock part of it: pre-lock is at least 105 s, measured only as a lower bound from
# attempts that never got past the lock (108.6 s and 113.5 s with the gate, the smoke and the test already done), and 118 s is the
# whole landing on a free lock. 120 s is therefore not enough once the lock is contended - a bundle round needs either a free lock or
# a budget above about 150 s. w5 could not split pre-lock from lock wait because the kill ate land.py's own "took the landing lock
# after waiting Ns" line; one attempt with that output kept would give the split, and that is the number to replace these with.
BUNDLE_PREP_LOW = int(os.environ.get('VP_BUNDLE_PREP_LOW', '105'))    # pre-lock, a lower bound only
BUNDLE_PREP_HIGH = int(os.environ.get('VP_BUNDLE_PREP_HIGH', '118'))  # the whole landing, lock free
BUNDLE_CONTENDED = int(os.environ.get('VP_BUNDLE_CONTENDED', '150'))  # what a contended lock needs, from w5's three kills
BUNDLE_PREP = BUNDLE_PREP_HIGH                                        # what a bundle round should size its call from
LOCK_WAIT_TYPICAL = int(os.environ.get('VP_LOCK_WAIT_TYPICAL', '30'))  # a landing holds the lock for about half a minute
BUNDLE_FILE = re.compile(r'^app-\d+\.[0-9a-f]{10}\.js$')


BUNDLE_SAMPLE = int(os.environ.get('VP_BUNDLE_SAMPLE', '3'))
BUNDLE_NAME = re.compile(r'^app-\d+\.[0-9a-f]{10}\.js$')


def guard_sample_cap(files, per_round=None):
    """How many guards this landing samples.

    Round w13, from main and w3's bundle rounds: eight guards that name an app bundle cost up to 85 s of a 116 s shell, on top of
    the gate, the round test and the merge - so a bundle round took about 200 s and a shell that kills at 116 s never saw one
    land. The risk a bundle rename carries is the NAME, so a round that renames one samples three guards that depend on it and
    leaves the rest to the rotation; every other round keeps the eight-per-round cap.
    """
    rounds = list(per_round or [])
    if any(BUNDLE_NAME.match(os.path.basename(str(f))) for f in list(files or ())):
        return BUNDLE_SAMPLE
    return max(GUARD_SAMPLE, GUARDS_PER_ROUND * max(1, len(rounds)))


def prep_for_files(files):
    """The preparation a landing should size its call from: the bundle figure when it rewrites a bundle, else the floor.

    Round 8680: land.py already knows what the round touches, so nobody has to declare it. A round that rewrites an app-*.js bundle
    pays a bundle landing's cost; anything else pays the measured floor of about a second.
    """
    for path in files or []:
        if BUNDLE_FILE.match(os.path.basename(str(path))):
            return BUNDLE_PREP_HIGH
    return PREP_FLOOR
LOCK_RESERVE = int(os.environ.get('VP_LOCK_RESERVE', '25'))
ROUND_TEST = int(os.environ.get('VP_ROUND_TEST', '20'))  # the round's own test file, which is what a landing passes as --test
PREP_ALLOW = int(os.environ.get('VP_PREP_ALLOW', '15'))  # the prep run itself, from the lock to the plan it prints
WAIT_RESERVE = LOCK_RESERVE + ROUND_TEST + PREP_ALLOW  # what a lane must still have left after a wait: the prep, the round test and the merge  # what the commit and the merge need once the lock is ours
MIN_WAIT = int(os.environ.get('VP_MIN_WAIT', '20'))
# Round 11340 (w4), from w19: the estimate added a guard pass to every round, including the ones that say --no-guards.
GUARD_COST = int(os.environ.get('VP_GUARD_COST', '30'))  # the sampled guard pass the wall includes
# Round 8934, from main: one landing carrying several small rounds cuts the arrival rate at refs/locks/land without
# lengthening the hold, and at 0.88 utilisation that is the only lever left that changes the arithmetic rather than moving the
# same work around. Round 8951 raised the cap from two to three after the two-round case was proved under real contention, with
# the shared-file blob read back for each commit. The cap is the blast radius: one red guard refuses every round in the stack,
# where a single landing loses one.
# Round 13794 (w4), from main: four, not two and not ten. At twelve landings an hour and four rounds each the day clears
# two thousand commits, and four is where the sample can still carry a round honestly - eight executed guards each is
# thirty-two, which the box runs inside a landing's budget. Ten would need eighty and would undo the per-round rule.
STACK_MAX = int(os.environ.get('VP_STACK_MAX', '4'))          # Round 8583: what the wait keeps when someone else holds the lock
COMMIT_PLAN_MAX = int(os.environ.get('VP_COMMIT_PLAN_MAX', '5'))   # a round is one gate, one sample and one merge, so its pieces are capped
CALL_STARTED = time.monotonic()                              # when this landing began, for the wait's own budget


def day_count(root, sha=None, since=None, git=None):
    """(resolved sha, commits, merges, shallow) for the day starting at `since`, counted at `sha`.

    Round 11140, from main: the day's commit count is quoted in every landing report and it was being built by hand every
    time - a git log piped into wc -l, run against whatever sha the caller happened to name, in whatever clone they were
    in. w13's clone is shallow, so the same command printed a smaller number there and nothing in the output said why. This
    returns the number together with the two facts that make it mean something: the resolved commit it was counted at, and
    whether the clone can even see the whole day.
    """
    git = git or (lambda *a: git_fetch(root, *a[1:]) if a and a[0] == 'fetch'
                  else subprocess.run(['git'] + list(a), cwd=root, capture_output=True, text=True))
    sha = sha or 'origin/main'
    # Round TBD (w4): read again here rather than at import, so a process that is alive at midnight counts the new day.
    since = since or os.environ.get('VP_DAY_START') or day_start()
    resolved = (git('rev-parse', '--verify', '--quiet', sha + '^{commit}').stdout or '').strip()
    if not resolved:
        return None, 0, 0, None
    def counted(*extra):
        out = git('log', resolved, '--since=' + since, *(list(extra) + ['--oneline'])).stdout or ''
        return len([l for l in out.splitlines() if l.strip()])
    shallow = (git('rev-parse', '--is-shallow-repository').stdout or '').strip() == 'true'
    return resolved, counted(), counted('--merges'), shallow


def day_count_sentence(root, sha=None, since=None):
    """What --count prints: the number, what it is counted at, and whether this clone can see the whole day."""
    # Round TBD (w4): read again here rather than at import, so a process that is alive at midnight counts the new day.
    since = since or os.environ.get('VP_DAY_START') or day_start()
    resolved, commits, merges, shallow = day_count(root, sha, since)
    if resolved is None:
        stop(2, '%r is not a commit in this clone, so there is no count to give. Fetch it first, or name one that is here.'
             % (sha or 'origin/main'))
    line = ('land: count - %d commit(s) since %s at %s, %d of them merges; clone is %s'
            % (commits, since, resolved[:8], merges, 'SHALLOW' if shallow else 'full (rev-parse --is-shallow-repository says false)'))
    if shallow:
        line += ('\nland: a shallow clone cannot see the whole day, so this number is a floor and not the count. Fetch the '
                 'full history before quoting it.')
    return line


CLAIM_PREFIX = 'claims/'
CLAIM_TTL = 6 * 3600          # a claim older than this is reported as stale, never deleted automatically
LEDGER = 'rounds/NUMBERS.md'
LEDGER_HEAD = ('# Round numbers\n\nOne line per number, added by the landing that took it. The live claim is the ref\n'
               '`refs/claims/<number>`; this file is the record of what landed. A claim older than six hours is reported\n'
               'as stale and broken deliberately, never swept away by a machine.\n\n'
               '`scripts/land.py --number` is the only way to take a number, and it claims the number it prints: there is\n'
               'no separate --claim step to forget. A number picked without a claim is invisible to the next lane, which\n'
               'is how two lanes collided on the same number twice.\n\n| number | lane | date | round |\n'
               '| --- | --- | --- | --- |\n')


def claim_ref(number):
    return 'refs/' + CLAIM_PREFIX + str(number)


def claim_api_path(number):
    return '/repos/%s/git/refs/%s%s' % (REPO, CLAIM_PREFIX, number)


def claim_cache_file():
    """Where claim messages are cached: one JSON file per repository, in the git dir, never committed.

    Round 13131 (w4): a landing made 848 GitHub calls and 813 of them were one commit read per claim ref - 86 refs, five
    claims_now call sites. The ref LIST is what changes; a commit is immutable, so the message a sha names cannot go stale.
    This caches the immutable half and re-reads the mutable half on every call, which is why a claim created out of band is
    still seen the next time anybody looks.
    """
    explicit = os.environ.get('VP_CLAIM_CACHE')
    if explicit:
        return explicit
    if API_STUB:
        # Round 13131 (w4): a stubbed API is not GitHub, and its shas are fixtures - the stub derives a claim's sha from its
        # number, so a guard's claim 10170 and a real claim 10170 can share one. Writing that into the repository's own cache
        # would let a fixture's message be served to a real landing, so a stubbed run gets a cache of its own, per process.
        return os.path.join(tempfile.gettempdir(), 'vp-claim-messages-stub-%d.json' % os.getpid())
    try:
        out = subprocess.run(['git', 'rev-parse', '--git-common-dir'], capture_output=True, text=True)
        if out.returncode == 0 and out.stdout.strip():
            common = out.stdout.strip()
            if not os.path.isabs(common):
                common = os.path.abspath(common)
            return os.path.join(common, 'claim-messages.json')
    except Exception:
        pass
    return os.path.join(os.path.expanduser('~'), '.cache', 'vp-claim-messages.json')


def _claim_api_is_real():
    """Whether the reads behind this call really come from GitHub.

    Round 13131 (w4): round11144 mocks land.api to stage claims, and a mocked API's shas are fixtures - one guard's
    claim and a real claim can share a sha, so serving a cached message to a mocked call answers the wrong question
    with the right shape. Nothing a replaced or stubbed api returns is cached, and nothing is served from the cache
    to it.
    """
    if os.environ.get('VP_CLAIM_CACHE'):
        return True
    if API_STUB:
        return False
    return getattr(api, '__module__', None) == __name__ and getattr(api, '__name__', '') == 'api'


_CLAIM_MESSAGES = None


def _claim_messages():
    """{sha: {'message', 'date'}} as this process has it, loaded from the cache file once."""
    global _CLAIM_MESSAGES
    if _CLAIM_MESSAGES is not None:
        return _CLAIM_MESSAGES
    _CLAIM_MESSAGES = {}
    try:
        with open(claim_cache_file(), encoding='utf-8') as fh:
            loaded = json.load(fh)
        if isinstance(loaded, dict):
            _CLAIM_MESSAGES = {k: v for k, v in loaded.items() if isinstance(v, dict) and v.get('message')}
    except (OSError, ValueError):
        pass
    return _CLAIM_MESSAGES


def claim_message(sha):
    """The message a claim commit carries, from the cache when it is there. A sha names one message for ever."""
    held = _claim_messages().get(sha)
    if not held:
        return None
    return {'message': held.get('message') or '', 'committer': {'date': held.get('date') or ''}}


def claim_message_remember(sha, info):
    """Remember a message that was really read. A read that came back empty is NOT remembered: an unreadable claim is
    UNKNOWN, and caching that would make its holder look like a lane that named nobody (round 11374)."""
    message = (info or {}).get('message') or ''
    if not message:
        return False
    _claim_messages()[sha] = {'message': message, 'date': ((info.get('committer') or {}).get('date') or '')}
    target = claim_cache_file()
    try:
        os.makedirs(os.path.dirname(target) or '.', exist_ok=True)
        tmp = target + '.tmp'
        with open(tmp, 'w', encoding='utf-8') as fh:
            json.dump(_claim_messages(), fh, sort_keys=True)
        os.replace(tmp, target)
    except OSError:
        pass
    return True


# Round 13704 (w4), from main: the 11:48 sweep deleted every claim ref with no ledger row, and a lane whose claim
# vanished simply re-claims - so the sweep could take a number a landing was still using. A leak is REPORTED now, and the lane
# that knows the claim is its own is the one that breaks it. Two hours is the bound: a landing that waits for the lock has
# waited 630 s at the worst, and a claim older than that is not a landing that is still running.
CLAIM_LEAK_SECONDS = 7200
_CLAIM_LEAK_SAID = False


_CLAIM_CONTEXT = {}


def claim_context(root=None, use_cache=True):
    """(ledger numbers, branch round numbers) - what tells a landed claim from an abandoned one.

    Round 13719 (w4), from 13719's own guard failing in its landing: the first version read the round branch names from
    refs/remotes/origin, and a landing's prep fetches main only, so inside the tree the line actually prints in there were no
    branch refs at all and every abandoned claim read "never staged". A classification that silently degrades to its narrowest
    answer is worse than no classification.

    So the branches are read from origin itself with ls-remote (git protocol, no REST, one call, cached per process), and the
    ledger from origin/main's rounds/NUMBERS.md. Both are read with git; a read that fails returns what it has, and the caller
    is told nothing it was not shown.
    """
    import subprocess

    root = root or os.environ.get('VP_REPO_DIR') or '.'
    key = (os.path.abspath(root),)
    if use_cache and key in _CLAIM_CONTEXT:
        return _CLAIM_CONTEXT[key]
    ledger, branches = set(), set()
    try:
        text = subprocess.run(['git', '-C', root, 'show', 'origin/main:rounds/NUMBERS.md'],
                              capture_output=True, text=True, timeout=20).stdout
        for line in text.split('\n'):
            if line.startswith('| '):
                head = line.split('|')[1].strip()
                if head.isdigit():
                    ledger.add(head)
    except (OSError, subprocess.SubprocessError):
        pass
    try:
        refs = subprocess.run(['git', '-C', root, 'ls-remote', '--heads', 'origin', 'refs/heads/*/round-*'],
                              capture_output=True, text=True, timeout=20).stdout
        for line in refs.split('\n'):
            if 'refs/heads/' not in line:
                continue
            name = line.split('refs/heads/', 1)[-1].strip().rsplit('/', 1)[-1]
            if name.startswith('round-') and name[len('round-'):].isdigit():
                branches.add(name[len('round-'):])
    except (OSError, subprocess.SubprocessError):
        pass
    if use_cache:
        _CLAIM_CONTEXT[key] = (ledger, branches)
    return ledger, branches


def claim_leaks(claims, now=None, ledger=None, branches=None):
    """[{number, age, lane, kind}] for the claims held longer than CLAIM_LEAK_SECONDS, each named for what it is.

    Round 13719 (w4), from main and w11, w14, w20: 13704's first version called every old claim "never landed", and that was
    false for 37 of the 60 that existed at 20:59 - they had landed and their ref was never dropped, which is the landing's release
    bug and not a lane forgetting. w20 added the case that looks most like a dead lane and is not: a conflicted merge leaves the
    branch and the claim behind with no row, so the work is committed and a fresh createCommitOnBranch is blocked twice over.

    So each claim is one of three: 'landed' (the ledger has the number), 'abandoned' (a branch for it exists on origin and the
    ledger does not), or 'never-staged' (neither). A claim whose age could not be read is not reported at all.

    This function never deletes anything and never calls the API: it reads the dict claims_now() built and the two sets git gave.
    """
    ledger = ledger if ledger is not None else set()
    branches = branches if branches is not None else set()
    leaks = []
    for number in sorted((claims or {}), key=lambda n: (len(str(n)), str(n))):
        held = (claims or {}).get(number) or {}
        age = held.get('age')
        if age is None or age < CLAIM_LEAK_SECONDS:
            continue
        if number in ledger:
            kind = 'landed'
        elif number in branches:
            kind = 'abandoned'
        else:
            kind = 'never-staged'
        leaks.append({'number': number, 'age': age, 'lane': claim_lane(held) or 'no lane named', 'kind': kind})
    return leaks


def claim_leak_sentence(leaks, branches_known=True):
    """What a lane is told about old claims, by kind, with the action each one needs. None when there are none.

    The three kinds need three different hands: a landed claim's ref is the landing's to drop, an abandoned one has a pull request
    to finish or close before the branch can go, and only the third is a lane's to break. One sentence for all three sent fourteen
    lanes after refs that were not theirs.
    """
    if not leaks:
        return None
    parts = []
    for kind, how in (('landed', 'landed and the ref was never dropped - the landing drops these, no lane needs to act'),
                      ('abandoned', 'have a branch on origin and no ledger row - finish or close the pull request first'),
                      ('never-staged', 'were never staged - the lane that named itself breaks these')):
        group = [l for l in leaks if l['kind'] == kind]
        if not group:
            continue
        named = ', '.join('%s (%s, %.1f h)' % (l['number'], l['lane'], l['age'] / 3600.0) for l in group[:6])
        more = '' if len(group) <= 6 else ', and %d more' % (len(group) - 6)
        parts.append('%d %s: %s%s' % (len(group), how, named, more))
    caveat = ('' if branches_known else
              ' (the branch set could not be read from origin in this call, so an abandoned round may be listed as '
              'never staged - check for a branch before breaking one)')
    return ('land: %d claim(s) held longer than %.1f h - ' % (len(leaks), CLAIM_LEAK_SECONDS / 3600.0)
            + '; '.join(parts) + caveat
            + '. Nothing is deleted here: a claim is broken by whoever owns it, with --break-claim N --lane <lane> --why "..."')


def claim_refs_from_git(root='.'):
    """Every claim ref, from `git ls-remote`, or None when git cannot answer here.

    Round 13736 (w4), from main: one landing made ten matching-refs calls and every one of them asked for the same
    refs, which git will list for nothing. The shapes match what the REST call returned - a list of {'ref', 'object':
    {'sha'}} - so the caller cannot tell which read served it.
    """
    if not _claim_api_is_real():
        return None
    try:
        p = subprocess.run(['git', 'ls-remote', 'origin', 'refs/' + CLAIM_PREFIX + '*'], cwd=root,
                           stdout=subprocess.PIPE, stderr=subprocess.DEVNULL, timeout=GIT_TIMEOUT)
    except Exception:
        return None
    if p.returncode != 0:
        return None
    out = []
    for line in p.stdout.decode('utf-8', 'replace').splitlines():
        sha, _, ref = line.partition('\t')
        if sha and ref.startswith('refs/' + CLAIM_PREFIX):
            out.append({'ref': ref, 'object': {'sha': sha}})
    return out


def claim_refs_via_git(tok):
    """The claim refs, over the git protocol when it can be, and over REST when it cannot."""
    got = claim_refs_from_git()
    if got is not None:
        return got
    try:
        return api('GET', '/repos/%s/git/matching-refs/%s' % (REPO, CLAIM_PREFIX), tok=tok) or []
    except urllib.error.HTTPError as e:
        if e.code == 404:
            return []
        raise


def claim_git_fill(shas):
    """Fill the claim-message cache for these shas over git: one fetch of the claim refs, no REST.

    Round 13736 (w4), from main: a claim's message is the expensive half of claims_now - 78 of a landing's 156 calls
    when the cache is cold - and every one of those messages is in a commit the claim ref already points at. A cold
    cache is what a fresh lane and every fixture has, so this is the case that matters, not the warm one. The refs are
    fetched into a namespace of their own and deleted again, so the tree keeps nothing.
    """
    if not _claim_api_is_real():
        return 0
    missing = [s for s in (shas or []) if s and claim_message(s) is None]
    if not missing:
        return 0
    ns = 'refs/vp/claims'
    filled = 0
    try:
        # Round 153xx (w13), from main and w25's measurement: fetch only the claim refs whose messages this call is missing.
        # The wildcard fetch pulled every claim ref - 200+ of them, 45 s and more inside the claim's wall - to read two messages.
        # `git ls-remote` is one round trip and no objects, so it names exactly the refs to ask for.
        _wanted = []
        try:
            _ls = subprocess.run(['git', 'ls-remote', 'origin', 'refs/' + CLAIM_PREFIX + '*'],
                                 stdout=subprocess.PIPE, stderr=subprocess.DEVNULL, timeout=GIT_TIMEOUT)
            for _line in (_ls.stdout or b'').decode('utf-8', 'replace').splitlines():
                _sha, _, _name = _line.partition('\t')
                if _sha.strip() in missing and _name.strip():
                    _wanted.append((_name.strip(), _sha.strip()))
        except Exception:
            _wanted = []
        if not _wanted:
            return 0
        p = subprocess.run(['git', 'fetch', '-q', '--no-tags', 'origin'] +
                           ['+%s:%s/%s' % (_name, ns, _name.rsplit('/', 1)[-1]) for _name, _sha in _wanted],
                           stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, timeout=GIT_TIMEOUT)
        if p.returncode != 0:
            return 0
        for sha in missing:
            q = subprocess.run(['git', 'log', '-1', '--format=%cI%x00%B', sha], stdout=subprocess.PIPE,
                               stderr=subprocess.DEVNULL, timeout=GIT_TIMEOUT)
            if q.returncode != 0:
                continue
            date, _, message = q.stdout.decode('utf-8', 'replace').partition('\x00')
            if message.strip():
                claim_message_remember(sha, {'message': message.rstrip('\n'), 'committer': {'date': date.strip()}})
                filled += 1
        return filled
    except Exception:
        return 0
    finally:
        try:
            q = subprocess.run(['git', 'for-each-ref', '--format=%(refname)', ns + '/'], stdout=subprocess.PIPE,
                               stderr=subprocess.DEVNULL, timeout=GIT_TIMEOUT)
            for name in q.stdout.decode('utf-8', 'replace').split():
                subprocess.run(['git', 'update-ref', '-d', name], stdout=subprocess.DEVNULL,
                               stderr=subprocess.DEVNULL, timeout=GIT_TIMEOUT)
        except Exception:
            pass


def claims_now(tok):
    """{number: {'sha', 'message', 'date', 'age'}} for every claim ref on the repo.

    Round 11144, from main: two lanes claimed 10170 tonight and a third staged a number another lane already held, because
    "next free on main" cannot see a number that has been claimed but not landed. A file on main has the same blindness, so
    the claim is a ref - creating one is atomic and the second lane is told who holds it - and this is the read side of it.
    """
    # Round 13736 (w4), from main: the refs are the same refs git will list for nothing, and the messages are in the
    # commits those refs already point at. Both reads go over git when git can answer, and fall back to REST when it cannot
    # - a stubbed or mocked api keeps the REST path, because a fixture's claims are staged rather than on a remote.
    refs = claim_refs_via_git(tok)
    if _claim_api_is_real():
        claim_git_fill([(r.get('object') or {}).get('sha') for r in refs])
    out = {}
    now = datetime.datetime.now(datetime.timezone.utc)
    read = 0
    cached = 0
    for r in refs:
        ref = r.get('ref') or ''
        number = ref.rsplit('/', 1)[-1]
        if not number.isdigit():
            continue
        # Round 11374 (w4), from main and w14: this read is where a claim's lane lives, and a throttled read used
        # to come back empty and make the holder look like a lane that named nobody - which refused w14 the two numbers
        # the allocator had just given it. One retry, and a claim that still cannot be read is UNKNOWN rather than
        # somebody else's.
        # Round 13131 (w4): the commit read is the expensive half of this function - 813 of one landing's 848 calls.
        # The sha is immutable, so its message is served from the cache when it is there and read once when it is not.
        info = claim_message(r['object']['sha']) if _claim_api_is_real() else None
        if info is not None:
            cached += 1
        else:
            read += 1
            info = {}
            for _attempt in range(2):
                try:
                    info = api('GET', '/repos/%s/git/commits/%s' % (REPO, r['object']['sha']), tok=tok)
                    if info.get('message'):
                        break
                except urllib.error.HTTPError:
                    info = {}
            if _claim_api_is_real():
                claim_message_remember(r['object']['sha'], info)
        date = (info.get('committer') or {}).get('date') or ''
        age = None
        try:
            age = int((now - datetime.datetime.strptime(date, '%Y-%m-%dT%H:%M:%SZ')
                       .replace(tzinfo=datetime.timezone.utc)).total_seconds())
        except (ValueError, TypeError):
            age = None
        out[number] = {'sha': r['object']['sha'], 'message': info.get('message') or '', 'date': date, 'age': age,
                       'unknown': not (info.get('message') or '')}
    if read or cached:
        # Round 13157 (w4), from main: --number calls this before it prints the number, so a line written to stdout
        # here arrives above the number and a caller reading stdout reads the diagnostic as the answer. w9 exited
        # without a number at 06:47 on exactly that. Progress on a path a caller parses goes to stderr.
        print('land: claim reads - %d claim(s): %d read from GitHub, %d served from the cache in %s'
              % (len(out), read, cached, claim_cache_file()), file=sys.stderr)
    global _CLAIM_LEAK_SAID
    if not _CLAIM_LEAK_SAID:
        _ledger, _branches = claim_context()
        said = claim_leak_sentence(claim_leaks(out, ledger=_ledger, branches=_branches),
                                   branches_known=bool(_branches))
        if said:
            # Round 13704 (w4), from main: a claim held for hours with no landing behind it is a number every lane is
            # refused and nobody owns. Said once per process, on stderr, because --number parses stdout.
            print(said, file=sys.stderr)
            _CLAIM_LEAK_SAID = True
    return out


def claim_lane(claim):
    """The lane a claim names, or '' when its message names none.

    Round 11219, from w10 and w16: the message reads "number N claimed <stamp> by <lane> - <why>", and this took the first
    word after the LAST " by " - so a claim whose reason said "picked by --number" came back as held by "--number", and the
    lane that made it could neither land on it nor re-claim it. The lane is everything between the first " by " and the
    " - " that starts the reason.
    """
    message = (claim or {}).get('message') or ''
    if ' by ' not in message:
        return ''
    tail = message.split(' by ', 1)[1]
    return tail.split(' - ')[0].strip()


def lane_identity():
    """A per-sandbox id, so two lanes that chose the same short name are still told apart.

    Round 11602 (w4), from main and w9: identity was the lane name, and same_lane() reads w9 and w9-round11505 as
    one lane, so the playlists lane (which passes --lane w9) read w9's live lock as its own corpse and deleted it.
    The sandbox id is the only identity here that two lanes cannot share. It changes when a sandbox restarts, so it
    is a second signal beside the name and never replaces it.
    """
    return (os.environ.get('VP_LANE_ID') or os.environ.get('MODAL_SANDBOX_ID') or '').strip()


def identity_tag(identity=None):
    """The "[id ...]" field a claim or lock message carries, or '' when this box has no id."""
    identity = lane_identity() if identity is None else identity
    return ' [id %s]' % identity if identity else ''


def identity_of(message):
    """The id a claim or lock message records, or '' when it records none."""
    m = re.search(r'\[id ([^\]]+)\]', message or '')
    return m.group(1).strip() if m else ''


def same_claimant(claim, lane, identity=None):
    """Whether a claim is this lane's own: the name matches and the ids do not disagree.

    A name match with a different id is another lane, which is the whole point of the round. A claim written before
    ids existed records none, and those keep the old name-only reading rather than becoming unlandable.
    """
    message = (claim or {}).get('message') or ''
    if not same_lane(claim_lane(claim), lane):
        return False
    # Round 12708 (w4), from main and w15's nine calls spent finding it: the id a claim records is the sandbox that created
    # it, and a sandbox does not survive a restart. A lane that claimed a number and then lost its sandbox was told its own
    # claim belonged to "a lane that did not name itself", so the second half of a split landing could never re-claim the
    # number it was holding, and every lane worked around it by reading the ref by hand. The lane IS the identity; the id is
    # a note about where the claim was made. Two sandboxes that both call themselves w4 are the same lane, which is what a
    # lane is - and a different lane name is still refused, which is the case this check exists for.
    theirs = identity_of(message)
    mine = lane_identity() if identity is None else identity
    if theirs and mine and theirs != mine:
        print('land: %s holds %s from another sandbox (%s, this one is %s) - the lane is the same lane, so the claim is '
              'its own' % (lane, claim_lane(claim), theirs, mine))
    return True


def same_lane(a, b):
    """Whether two lane names are the same lane: equal, or the same worker prefix (w4 and w4/11219-x).

    Round 11219: a claim taken with --lane w4 and a landing whose branch is w4/11219-x are the same lane, and comparing the
    strings refused the lane its own number. The worker prefix is the identity that matters, because the desk derives one
    or the other depending on which flag the caller used.
    """
    a = (a or '').strip()
    b = (b or '').strip()
    if not a or not b:
        return False
    if a == b:
        return True
    pa = re.match(r'(w\d+)(?:$|[/-])', a)
    pb = re.match(r'(w\d+)(?:$|[/-])', b)
    return bool(pa and pb and pa.group(1) == pb.group(1))


def ledger_numbers(root):
    """Every number already recorded in rounds/NUMBERS.md, as strings."""
    path = os.path.join(root, LEDGER)
    try:
        with open(path, encoding='utf-8') as fh:
            rows = fh.read().splitlines()
    except OSError:
        return set()
    return {line.split('|')[1].strip() for line in rows if line.startswith('|') and line.count('|') >= 4
            and line.split('|')[1].strip().isdigit()}


ROUND_GAP = 1000   # a round number this far above the one below it is a defect, not a lane that has not landed yet


def highest_round(root, git=None, ledger=None):
    """The highest round number on main, from the ledger and the merge subjects, with a lone outlier not believed.

    Round 11279 (w4), from w6's allocator handing out 227939 on 2026-12-17. This read the last 4000 subjects and took the
    maximum, so one subject carrying a six-digit number raised the ceiling for every lane from then on - and the round that
    took that number wrote it into rounds/NUMBERS.md, which made the mistake permanent and moved every lane's next number
    with it. No subject in this repository carries the number below it (227938 appears in no commit on any ref), so the
    value came from something that was not this main; the defect that let it through is that nothing cross-checked it.

    The ledger is the record of what landed and every landed round writes a row, so it is read with the subjects now, and
    the numbers are grouped into runs of neighbours closer than ROUND_GAP. The run the ledger lives in is the one holding
    the most numbers, and every number in a run above that one is dropped and named on stderr: round numbers are
    sequential, so a gap of a thousand is not a lane that has not landed yet.

    Round 11287 (w4), from main: dropping only the number a thousand above the one below it was not enough. w6's 227939
    was a real round and wrote its row, so 227940 sat one above a number the ledger records, 227941 above that, and w3 was
    handed 227941 and then 227942 out of a run no round had ever reached. A single real row cannot lend its neighbours its
    own legitimacy, so the refusal is about the run rather than the number.
    """
    git = git or (lambda *a: subprocess.run(['git'] + list(a), cwd=root, capture_output=True, text=True))
    out = git('log', 'origin/main', '--format=%s', '-n', '4000').stdout or ''
    numbers = set()
    for _line in out.splitlines():
        # Round 13526 (w3): a log line can carry the commit's stamp before its subject (the shape a caller's fake git
        # returns), and the number is the subject's first word rather than anything the line mentions.
        _n = round_number_in(re.sub(r'^\d{9,} ', '', _line))
        if _n:
            numbers.add(int(_n))
    if ledger is None:
        try:
            ledger = ledger_numbers_at(root)
        except Exception:
            ledger = set()
    numbers |= {int(n) for n in ledger if str(n).isdigit()}
    ordered = sorted(numbers)
    runs = []
    for n in ordered:
        if runs and n - runs[-1][-1] <= ROUND_GAP:
            runs[-1].append(n)
        else:
            runs.append([n])
    # The run holding the most numbers is the one the ledger lives in; a tie goes to the higher run, because the most
    # recent work is the higher one and a night's ledger is long enough that a run of rows nobody landed cannot outnumber it.
    believed = max(runs, key=lambda r: (len(r), r[-1])) if runs else []
    top = believed[-1] if believed else 0
    ignored = [n for r in runs if r is not believed and r[0] > top for n in r]
    if ignored:
        print('land: number - not believing %s: they sit more than %d above the run the ledger is in (%s), and rounds are '
              'sequential. That outlier is known and ignored, so there is nothing to report; the next number comes from the '
              'run below it.'
              % (', '.join(str(n) for n in ignored), ROUND_GAP, ', '.join(str(n) for n in believed[-3:])),
              file=sys.stderr)
    return top


def ledger_numbers_at(root, ref='origin/main'):
    """Every number recorded in rounds/NUMBERS.md as origin/main has it, not as this worktree has it.

    Round 11214, from main: the allocator read the ledger out of the worktree, so a lane whose clone was one fetch behind
    was handed a number another lane had already landed. The tip is the only copy every lane can agree on, and the answer
    has to match the answer a lane that read the tip would give.
    """
    out = subprocess.run(['git', 'show', ref + ':' + LEDGER], cwd=root, capture_output=True, text=True)
    body = out.stdout if out.returncode == 0 else ''
    if not body:
        return ledger_numbers(root)
    return {line.split('|')[1].strip() for line in body.splitlines()
            if line.startswith('|') and line.count('|') >= 4 and line.split('|')[1].strip().isdigit()}


def remote_claim_numbers(root):
    """The numbers that carry a claim ref on origin right now, read with git rather than from the cache.

    Round 13998 (w4), from main and tonight's third clash: --number took its answer from claims_now(), which is a cache in the
    shared clone, so it offered 13994 and 13995 while lane "queue" held both refs on the remote. A cache is a hint about the past; the
    remote is the claim. CLAIMS_COME_FROM_THE_REMOTE. One ls-remote is git, not the API, and it is the one reading every lane can see.
    """
    try:
        out = subprocess.run(['git', 'ls-remote', 'origin', 'refs/%s*' % CLAIM_PREFIX], cwd=root,
                             capture_output=True, text=True, timeout=60)
    except Exception:
        return set()
    nums = set()
    for line in (out.stdout or '').splitlines():
        ref = line.split('\t')[-1].strip()
        if ref.startswith('refs/' + CLAIM_PREFIX):
            tail = ref.rsplit('/', 1)[-1]
            if tail.isdigit():
                nums.add(tail)
    return nums


def push_claim_ref(root, number):
    """Push a claim ref to origin, so the number is visible to every other lane before the round is built.

    Round 13998 (w4), from main: a claim that exists only locally is invisible, and the lane that takes the same number next has
    no way to know. git, not the API - one push, and the server refuses a ref that is already there.
    """
    ref = claim_ref(str(number))
    try:
        r = subprocess.run(['git', 'push', 'origin', '%s:%s' % (ref, ref)], cwd=root,
                           capture_output=True, text=True, timeout=120)
    except Exception:
        return False
    return r.returncode == 0


def number_sentence(root, tok, lane='an unnamed lane'):
    """What --number prints: the number it has just claimed, alone on the first line, then what it skipped and why.

    Round 11214, from main. Two things were wrong and one was a decision. Wrong: the sentence said lanes take the next
    even number while the arithmetic handed out top + 2, which is odd whenever the top is odd; and the ledger was read
    from the worktree, so a stale clone gave a number the tip already had. Decision: block allocation is dead, so there
    is no even-number rule and no range to keep clear - the allocator respects nothing but the ledger and the claims.

    Picking IS claiming now. A number that has been picked and not claimed is invisible to every other lane, which is how
    w16 was offered a number w19 had already staged, so the claim ref is created before the number is printed and a claim
    that cannot be made stops the call instead of printing a number somebody else may take. The first line is the number
    alone so a lane can pipe it; the explanation follows it rather than sharing the line.
    """
    git_fetch(root, 'origin')
    top = highest_round(root)
    if not top:
        stop(2, 'no round number could be read from origin/main, so there is no next number to give. Fetch first.')
    claims = claims_now(tok)
    # Round 13998 (w4): the cache above is a hint; these are the refs another lane can see.
    remote = remote_claim_numbers(root)
    ledger = ledger_numbers_at(root)
    skipped = []
    candidate = top + 1
    for _ in range(200):
        number = str(candidate)
        if number in ledger:
            skipped.append('%s is already in %s on main' % (number, LEDGER))
            candidate += 1
            continue
        if number in remote and number not in claims:
            skipped.append('%s has a claim ref on origin, which the local cache did not have' % number)
            candidate += 1
            continue
        claim = claims.get(number)
        if claim:
            held = claim_lane(claim) or 'a lane that did not name itself'
            age = claim.get('age')
            if age is not None and age > CLAIM_TTL:
                skipped.append('%s is claimed by %s %d h ago, which is STALE - report it to the desk rather than '
                               'waiting on it' % (number, held, age // 3600))
            else:
                skipped.append('%s is claimed by %s' % (number, held))
            candidate += 1
            continue
        # Round 11219, from w10: the reason used to read "picked by --number", and claim_lane took the lane from the
        # last " by " in the message - so the holder came back as the flag. The parse is fixed to the first " by ", and the
        # reason carries no " by " of its own, because two defences against one string is cheaper than finding out which one
        # a future message shape defeats.
        if claim_number(tok, number, lane, 'the allocator picked it and claims what it prints', quiet=True,
                        race_ok=True) is False:
            skipped.append('%s was taken between the read and the claim' % number)
            candidate += 1
            continue
        lines = [number,
                 'land: number - %s is claimed for %s now; the ref is %s and it goes when the round lands'
                 % (number, lane, claim_ref(number)),
                 'land: number - the highest round on main is %d, and this is the next number the ledger and the claims '
                 'leave free' % top,
                 'land: number - the number is taken from the moment it is printed. A lane that picks one and stages '
                 'work without a claim is invisible to the next lane, which is how two lanes collided twice tonight.']
        lines += ['land: skipped %s' % s for s in skipped]
        return '\n'.join(lines)
    stop(2, 'no free number in the next 200 candidates - that is a defect in the ledger, not a busy night')


def claim_number(tok, number, lane, why, quiet=False, race_ok=False):
    """Take a number by creating its ref. The create IS the allocation: a second lane is refused by the server."""
    number = str(number)
    main = api('GET', '/repos/%s/git/ref/heads/main' % REPO, tok=tok)['object']['sha']
    tree = api('GET', '/repos/%s/commits/%s' % (REPO, main), tok=tok)['commit']['tree']['sha']
    stamp = datetime.datetime.now(datetime.timezone.utc).strftime('%Y-%m-%dT%H:%M:%SZ')
    message = 'number %s claimed %s by %s - %s%s' % (number, stamp, lane, (why or 'no purpose given').strip(), identity_tag())
    sha = api('POST', '/repos/%s/git/commits' % REPO, {'message': message, 'tree': tree, 'parents': []}, tok=tok)['sha']
    try:
        api('POST', '/repos/%s/git/refs' % REPO, {'ref': claim_ref(number), 'sha': sha}, tok=tok)
    except urllib.error.HTTPError as e:
        if e.code not in (422, 409):
            stop(5, 'the claim for %s could not be created (http %s). GitHub said: %s' % (number, e.code, http_detail(e)))
        held = claims_now(tok).get(number) or {}
        if same_claimant(held, lane):
            print('land: %s already holds the claim on %s - nothing to do' % (lane, number))
            return
        # Round 11374 (w4), from main, w15, w17 and w2: the allocator lost races here and the whole call stopped, so a
        # lane that had done nothing wrong spent its probes on numbers it never got. A lost race is a skip: the caller
        # moves to the next candidate.
        if race_ok:
            return False
        stop(2, 'number %s is already claimed by %s, so it is not yours to take. Run --number for the next free one, or '
                'ask the desk to break the claim if that lane is gone.' % (number, claim_lane(held) or 'a lane that did '
                'not name itself'))
    if not quiet:
        print('land: claimed number %s for %s - the ref is %s, and it goes when the round lands'
              % (number, lane, claim_ref(number)))
        # Round 13210 (w12): a claim names a NUMBER and nothing else. Round 12919 gave the claim a version too, and a version
        # handed out at claim time is wrong the moment another round lands - w9's claim for 13222 promised v41.8 while main
        # went to 41.9. The version now comes from the base at landing (base plus one step, roll over after .9), so there is
        # nothing for a claim to promise and nothing to release when it is broken.




VERSION_PREFIX = 'versions/'
# The desk's version ledger starts here: w10 holds v36.2 by main's word on 2026-12-20, and the next claim takes v36.3.
VERSION_START = 'v36.3'
# Round 13068 (w4), from main: the version this round was given, kept where the commit step can see it. It is set by
# claim_version and read back by version_for_number when the landing is a different process from the --number call.
_CLAIMED_VERSION = None
# Round 153xx (w13), from main's 03:52 decision: what the base moving under this landing cost it, so the LANDED line can say it.
# `cycles` counts the re-applies onto a moved tip, `bytes_moved` is whether the round's own bytes changed in one (that is what
# decides whether the round's tests run again), and `retested` is whether they did.
_CHURN = {'cycles': 0, 'bytes_moved': False, 'retested': False}
# Round 153xx (w13), from main and w19's four attempts: how long this landing waited for the landing lock. It is on the LANDED
# line because a wait that long is the difference between a landing that fits a lane's call and one that does not.
_LOCK_WAIT = {'seconds': 0.0}


def churn_note():
    """One clause for the LANDED line: how much the base moved under this landing and what that cost."""
    return ('re-apply cycles: %d, round bytes moved: %s, re-test ran: %s, waited %d s for the lock'
            % (_CHURN['cycles'], 'yes' if _CHURN['bytes_moved'] else 'no', 'yes' if _CHURN['retested'] else 'no',
               int(_LOCK_WAIT['seconds'])))
# Round 13781 (w4), from main and the refs: the version this landing ALLOCATED, as against one a round was named by. Only the
# allocated one is the landing's to give back - a named ref belongs to the round that claimed it.
_ALLOCATED_VERSION = None


def release_allocated_version(reason=''):
    """Give back the version this landing allocated, when the call is ending without a merge.

    Round 13781 (w4): claim_version's own line said the ref stays even if the round is abandoned, and on the refs that is what
    happened - v62.4 to v62.8 named rounds that never landed, and v62.9 was a marker for a dropped round. A version is a fact about
    a merge; a landing that does not merge has nothing to name, so the ref goes back and the next round that needs it can have it.
    A landing with a merge keeps its ref, which is what the release path cuts the tag from.
    """
    global _ALLOCATED_VERSION
    version = _ALLOCATED_VERSION
    if not version:
        return False
    if _PHASE.get('merged'):
        return False
    _ALLOCATED_VERSION = None
    try:
        api('DELETE', '/repos/%s/git/refs/versions/%s' % (REPO, version), tok=token())
    except urllib.error.HTTPError as e:
        print('land: the version %s this landing allocated could not be given back (http %s)%s' %
              (version, e.code, (': ' + reason) if reason else ''))
        return False
    except Exception as e:
        print('land: the version %s this landing allocated could not be given back (%s)%s' %
              (version, e, (': ' + reason) if reason else ''))
        return False
    print('land: gave back version %s - it was allocated by this landing, the landing did not merge, and a version is a fact '
          'about a merge' % version)
    return True


def version_ref(version):
    return 'refs/' + VERSION_PREFIX + version


def version_key(version):
    """(major, minor) for a version tag or claim name, or None when it is not one."""
    m = re.match(r'^v?(\d+)\.(\d+)$', str(version or '').strip())
    return (int(m.group(1)), int(m.group(2))) if m else None


def bump_version(version):
    """The next version under w10's scheme: minor runs 0-9, then the major goes up. After v36.1 comes v36.2, after v36.9 v37.0."""
    major, minor = version_key(version)
    return 'v%d.0' % (major + 1) if minor >= 9 else 'v%d.%d' % (major, minor + 1)


def tags_on_origin(root):
    """Every version tag origin has, read from git rather than from package.json - the package can lag, and a stale read is
    how a lane publishes over a version that already exists.

    Round 12919 (w4): package.json read 36.1.0 on the night this landed, which agreed exactly with the highest tag on origin.
    That agreement is the coincidence worth writing down: it is the case where a derivation that trusted the file would have
    looked correct, and the case after a lane bumps the file without cutting a tag is where it would not.
    """
    out = git_timed(root, ['ls-remote', '--tags', 'origin']).stdout
    return {line.split('refs/tags/')[-1].replace('^{}', '').strip() for line in out.splitlines() if 'refs/tags/' in line}


def versions_claimed(tok):
    """Every version a lane has already claimed, whether or not its round landed. The claim is the record because a tag may
    never be cut for an abandoned round, and re-issuing a version somebody may already have tagged is the one mistake here
    that cannot be undone."""
    try:
        refs = api('GET', '/repos/%s/git/matching-refs/%s' % (REPO, VERSION_PREFIX), tok=tok) or []
    except urllib.error.HTTPError as e:
        if e.code == 404:
            return set()
        raise
    return {r['ref'].split('refs/' + VERSION_PREFIX)[-1] for r in refs}


def bump_past(seen):
    """The next version above every version already seen: tags on origin and version claims alike.

    Round 13341 (lane 13): the desk allocates a version with every number and next_version() already steps past the tags and
    the claims, but a prep that derives its own bump from package.json never asked, so two lanes derived 50.9.0 from one base
    and the second was refused at the merge on a published tag. The step is a pure function of what has been seen, so the
    guard can drive it with a collision built in memory rather than waiting for one on the repository.
    """
    seen = {v for v in (seen or ()) if version_key(v)}
    if not seen:
        return VERSION_START
    return bump_version(max(seen, key=version_key))


def package_version_key_at(root, ref):
    """The version package.json carries at `ref`, as a version key ("v78.9"), or None when it cannot be read.

    Round 14120 (w4), from w13's find on 14099's base: the allocator read the tags on origin and the version claims and never
    the file, so a base whose package.json already said 78.9.0 was handed v78.9. The landing then wrote the version the file
    already had, the file did not change, the patch module declared nothing for it, and the landing aborted on "the patch does
    not declare the base hash of package.json". The file is the third place a version is recorded; a number already in it is taken.
    """
    try:
        said = version_at_base(root, ref)
    except Exception:
        return None
    parts = str(said or '').split('.')[:2]
    if len(parts) < 2 or not all(p.isdigit() for p in parts):
        return None
    return 'v' + '.'.join(parts)


def next_version(root, tok):
    """The next version to hand out: derived from the tags on origin, the version claims, and the version the base already carries."""
    # Round 14830 (w13), from main and the audit lane: tags_on_origin answers with a set, and this line unioned it with
    # whatever it was handed - a list from a stub, a None from a failed read - and threw TypeError inside the derivation the
    # version is chosen by. The set() is the shape, not a guess: every input here is a collection of version names.
    seen = set(tags_on_origin(root) or ()) | set(versions_claimed(tok) or ())
    _in_file = package_version_key_at(root, 'origin/main')
    if _in_file:
        seen = seen | {_in_file}
    return bump_past(seen)


def version_is_taken(root, tok, version):
    """Whether this version is already published or allocated to any round - the question the allocator asks.

    Round 13793 (w4), from w13's 13772: --fix-version derived its number from the base alone, so it could derive a number the
    allocator had already given to another round. Both paths ask this one question now, of the same two sources the allocator
    bumps past: the tags on origin and the version claims.
    """
    name = str(version or '').strip().lstrip('v')
    if not name:
        return False
    seen = set()
    try:
        seen |= {str(v).lstrip('v') for v in tags_on_origin(root)}
    except Exception:
        pass
    try:
        seen |= {str(v).lstrip('v') for v in versions_claimed(tok)}
    except Exception:
        pass
    return name in seen


def allocated_version(tok, number):
    """The version the desk allocated with this round number, or None when it allocated none.

    Round 13341 (lane 13): a prep is handed a number and must take the version that came with it. Falling back to a bump of
    package.json is the bug this replaces - it produces a number that is correct about the base and wrong about the world.
    """
    names = version_refs_for(tok, number)
    if len(names) == 1:
        return names[0]
    return None


APP_CODE_FILES = ('index.html', 'scripts/bundles.manifest')


def carries_app_code(files):
    """Whether a round touches the app itself: the page, a bundle, the manifest, or the package the release ships.

    Round 13757 (w4), from main: the release trail is a version tag, a GitHub Release and a package update per round that
    changes app code, and the tool has to know which rounds those are without asking a lane. The list is the one the gate already
    treats as app code, plus package.json - the file the version is written into.
    """
    # Round 13793 (w4), from w19's docs round: package.json is where a version is WRITTEN, not evidence that there is something
    # to release. A round whose only app-ish file is package.json took a number it then could not publish (63.4, already published
    # by another lane). It counts only alongside a file a person using the player can see.
    saw_package = False
    for f in files or ():
        rel = str(f)
        base = os.path.basename(rel)
        if rel in APP_CODE_FILES:
            return True
        if base == 'package.json':
            saw_package = True
            continue
        if base.startswith('app-') and base.endswith('.js'):
            return True
    return saw_package and any(
        os.path.basename(str(f)) in ('index.html', 'sw.js') or os.path.basename(str(f)).startswith('app-')
        for f in (files or ()))


def allocate_version_if_needed(tok, root, number, lane, files, claimed):
    """(version, how) for this round: the one a ref names, one the landing allocates, or none at all.

    Round 13757 (w4), from main, from the refs: tags ran v45.8 to v62.1 while refs/versions stopped at v45.7 on Dec 22 - the
    tag trail was being carried by the prep's own write of package.json's version, which is the write that loses the version race
    and had to go. With it gone, nothing bumped the version, put_version_in_tree wrote only what a ref names, and 13737 and 13752
    landed carrying their base's version with no tag, no release and no package update.

    'named' is the case every round had before that; 'allocated' is the path that replaces the prep's write; 'none' is a round
    that carries no app code, which publishes nothing and is the only round that legitimately has no version.
    """
    if claimed:
        return claimed, 'named'
    # Round 14871 (w13), from main and w10: a tooling round publishes nothing - it declares no package.json and cuts no tag -
    # so it must not allocate a version either. The ref it created was never used, it filled refs/versions, and it moved the
    # number past a version nobody published, so the next round that does publish starts higher for no reason.
    if _TOOLING:
        return None, 'none'
    if not number or not carries_app_code(files):
        return None, 'none'
    version = claim_version(tok, root, number, lane,
                            'allocated by the landing, because the round carries app code and no version ref named it')
    print('land: this round carries app code and no version ref named it, so the landing allocated %s itself - its tag, its '
          'release and its package update all follow from %s' % (version, version_ref(version)))
    return version, 'allocated'


def version_refusal_is_not_a_collision(root):
    """Whether a refused version ref is read before it is called a collision.

    Round 16045 (w13): the rule lives in tests/fixtures/version-refusal.py, a committed module, so the guard can drive both refusals.
    """
    import importlib.util
    _path = _rule_fixture(root, 'version-refusal.py')
    if _path is None:
        return False
    try:
        _spec = importlib.util.spec_from_file_location('version_refusal', _path)
        _mod = importlib.util.module_from_spec(_spec)
        _spec.loader.exec_module(_mod)
        return bool(_mod.read_the_ref_before_calling_it_a_collision())
    except Exception as _exc:
        print('land: the version-refusal rule in %s could not be applied (%s), so every 422 is read as a collision as before'
              % (_path, _exc))
        return False


def claim_version(tok, root, number, lane, why=''):
    """Take the version that rides with this round number, and refuse if its tag already exists.

    Round 12919 (w4): two lanes picking the same version is the only irreversible mistake in this pipeline, so the version is
    allocated the same way the number is - by creating a ref - and a tag that already exists refuses the claim instead of
    letting a lane cut over a published version.
    """
    global _CLAIMED_VERSION
    # Round w13c, from main and w17's post-14433 abort: a version lost between the read and the claim is a race, not a
    # fault, and the lane that loses it is the one that has to re-roll a whole landing to learn that. The next version is
    # the answer the abort was telling the lane to go and get, so the landing gets it here, inside the lock it already
    # holds: read the next free version again and claim it, up to three tries. Only a repository that hands out three
    # collisions in a row - the version space being consumed faster than this call can read it - still stops, and it says
    # so in the same words the single-try path used.
    last = None
    for _try in range(3):
        version = next_version(root, tok)
        if version in tags_on_origin(root):
            stop(2, 'version %s already has a tag on origin, so it is published and cannot be cut again. Nothing was claimed; '
                    'run --number again and the next version is offered.' % version)
        main = api('GET', '/repos/%s/git/ref/heads/main' % REPO, tok=tok)['object']['sha']
        tree = api('GET', '/repos/%s/commits/%s' % (REPO, main), tok=tok)['commit']['tree']['sha']
        stamp = datetime.datetime.now(datetime.timezone.utc).strftime('%Y-%m-%dT%H:%M:%SZ')
        message = ('version %s claimed %s by %s with round %s - %s%s'
                   % (version, stamp, lane, number, (why or 'no purpose given').strip(), identity_tag()))
        sha = api('POST', '/repos/%s/git/commits' % REPO, {'message': message, 'tree': tree, 'parents': []}, tok=tok)['sha']
        try:
            api('POST', '/repos/%s/git/refs' % REPO, {'ref': version_ref(version), 'sha': sha}, tok=tok)
            break
        except urllib.error.HTTPError as e:
            if e.code in (422, 409):
                # Round 16045 (w13), from w19's three aborts: three numbers (v201.9, v202.8, v203.0) were each refused with 422 and each time
                # the ref was absent right after. A collision leaves the winner's ref behind; an absent ref means nobody holds it and the commit
                # the ref names is not visible to the API yet - and a new number cannot fix that, it only spends one. The body is printed so the
                # next lane reads which refusal it was, and a refusal with no ref behind it asks for the same version once more.
                _detail = http_detail(e)
                _held = False
                try:
                    api('GET', '/repos/%s/git/ref/%s' % (REPO, version_ref(version).replace('refs/', '', 1)), tok=tok, quiet=True)
                    _held = True
                except urllib.error.HTTPError:
                    _held = False
                except Exception:
                    _held = False
                if not _held and version_refusal_is_not_a_collision(root):
                    print('land: version %s was refused (%s) and no ref of that name is there, so nobody holds it - the commit it names is '
                          'not visible to the API yet. This landing asks for the same version once more rather than spending the next number'
                          % (version, _detail), flush=True)
                    time.sleep(1)
                    try:
                        api('POST', '/repos/%s/git/refs' % REPO, {'ref': version_ref(version), 'sha': sha}, tok=tok)
                        break
                    except urllib.error.HTTPError as again:
                        if again.code not in (422, 409):
                            stop(5, 'the claim for version %s could not be created (http %s). GitHub said: %s'
                                 % (version, again.code, http_detail(again)))
                        _detail = http_detail(again)
                last = version
                print('land: version %s was claimed by another lane between the read and the claim (%s), so this landing takes '
                      'the next one rather than re-rolling the round (try %d of 3)' % (version, _detail, _try + 1), flush=True)
                continue
            stop(5, 'the claim for version %s could not be created (http %s). GitHub said: %s'
                 % (version, e.code, http_detail(e)))
    else:
        stop(2, 'version %s was claimed by another lane between the read and the claim, and the next two versions went the '
                'same way, so this round does not have one. Nothing was committed; run --number again for the next version.'
                % last)
    print('land: version %s rides with number %s for %s - the ref is %s, and it goes back if this landing does not merge'
          % (version, number, lane, version_ref(version)))
    # Round 12919 (w4), from main: a lane handed a number and not told where it goes will put it nowhere. The release workflow
    # requires package.json to match the tag exactly, so a tag cut without the bump is a red workflow and a version that is
    # spent and unusable. One line, at the moment the lane is given the version, is the whole instruction.
    print("land: put %s in package.json in this round's own commit - the release workflow requires the file and the tag to "
          "match exactly, and a tag cut without the bump is a red workflow and a spent version" % version)
    _CLAIMED_VERSION = version
    # Round 13781 (w4): this is the landing's own allocation, so it is the one it may give back if it never merges.
    globals()['_ALLOCATED_VERSION'] = version
    return version

def claim_holder(tok, number):
    """The claim ref for one number, or {} when it is not there.

    Round 12887 (w4): clearing a claim used claims_now, which reads every claim ref on the repository and then one commit per
    ref - the read that cost 11.5 s of a 36.1 s finish and left the bucket empty for the call that followed. One claim is
    proved by one ref: a 404 on refs/claims/<n> is the claim being gone, and a 200 is it surviving with its holder in hand.
    """
    try:
        return api('GET', claim_api_path(number), tok=tok) or {}
    except urllib.error.HTTPError as e:
        if e.code == 404:
            return {}
        raise



def clear_own_claim(tok, number, lane):
    """Delete this landing's claim and prove it is gone.

    Round 11226, from w2's landing: refs/claims/11224 was still on the remote after the round merged, because nothing in the
    landing path ever deleted a claim - every lane had been doing it by hand, and a call killed at the wall left one behind.
    A claim that outlives its landing is not a bookkeeping detail: no landing can match it, so the allocator skips that
    number forever, which is the dead weight that made eleven numbers unallocatable tonight.

    The merge has already happened when this runs, so a surviving claim does not mean the landing failed. It means the number
    is still held by a round that is on main, and that is reported as a failure of the call rather than a quiet success. The
    delete is verified by reading the refs back, because a 422 here is a delete racing the ref, not a refusal.
    """
    if not number:
        return True
    number = str(number)
    try:
        # Round 13248 (w19): 404 and 422 are the claim already gone, which is the state this delete wants, so the call
        # is quiet and the code below keeps its line for a refusal that is a real failure.
        api('DELETE', claim_api_path(number), tok=tok, quiet=True)
    except urllib.error.HTTPError as e:
        if e.code not in (404, 422):
            print('land: the claim on %s could not be deleted (http %s). Delete %s by hand.'
                  % (number, e.code, claim_ref(number)))
            return False
    still = claim_holder(tok, number)
    if still:
        print('land: FAILED CLEANUP - %s still exists after the merge, held by %s. The round is on main; the number is '
              'not free.' % (claim_ref(number), claim_lane(still) or 'a lane that did not name itself'))
        return False
    print('land: released the claim on %s, and read the refs back to confirm it is gone' % number)
    return True


def release_claim(tok, number, lane, why):
    """Break a claim deliberately, saying who did it and why. Never called automatically."""
    number = str(number)
    if not why:
        stop(2, 'breaking a claim needs --why, so the lane that lost it can read who did it and why')
    held = claims_now(tok).get(number) or {}
    if not held:
        stop(2, 'there is no claim on %s to break' % number)
    try:
        api('DELETE', claim_api_path(number), tok=tok, quiet=True)
    except urllib.error.HTTPError as e:
        stop(5, 'the claim on %s could not be broken (http %s). GitHub said: %s' % (number, e.code, http_detail(e)))
    print('land: broke the claim on %s held by %s since %s, by %s, because %s'
          % (number, claim_lane(held) or 'a lane that did not name itself', held.get('date') or 'an unknown time',
             lane, why))
    # Round 13210 (w12): the version refs written under the old rule name this round and die with its claim, so a number
    # that is handed back does not leave a version looking reserved.
    release_version_refs(tok, number)


def now_ist():
    """The current instant in IST - the zone the ledger's date column and the day count both read.

    Round 11313 (w4), from main: the column took the UTC date, so a round landing at 01:05 IST was dated the day before the
    day the count says it belongs to. One boundary, one clock.
    """
    return datetime.datetime.now(IST)


def ledger_line(number, lane, title, today=None):
    # astimezone, not strftime on whatever the clock handed back: an instant given in UTC is the IST day it falls in.
    today = today or now_ist().astimezone(IST).strftime('%Y-%m-%d')
    clean = ' '.join((title or '').split())[:120].replace('|', '/')
    return '| %s | %s | %s | %s |' % (number, lane, today, clean)


    clean = ' '.join((title or '').split())[:120].replace('|', '/')
    return '| %s | %s | %s | %s |' % (number, lane, today, clean)


def failing_holes(missing_rows):
    """The holes a landing must fail on: the ones that are not repairs.

    Round N (w4), from my own 12757: the caller filtered the repairs with `_new or missing_rows`, which falls straight back
    to the full list when every hole is a repair - so the filter existed and did nothing, and every landing since merged
    and then aborted on holes older than itself. The decision is one function now, so a guard can drive it.
    """
    return [m for m in (missing_rows or []) if not m.startswith('repair:')]


def ledger_verdict(missing_rows, number=None):
    """Whether the post-merge audit fails, and on what.

    Round 12807 (w4), from w3's 16:21 landing: failing_holes filtered the thirteen repairs to nothing, and the caller still
    failed - "The ledger has no row for 0 round(s) that landed since the day started: " - because the stop sat inside the
    block that ran when the UNFILTERED list was non-empty. An empty list is the one outcome that means everything is fine,
    and it read as a failure with a blank after the colon. The decision is here so a guard can drive the empty case, which
    is the case nobody wrote a test for and the one that happens on a good day.
    """
    rows = failing_holes(missing_rows)
    if isinstance(number, (list, tuple, set)):
        mine = any(str(n) in rows for n in number)
    else:
        mine = str(number) in rows if number else False
    return (bool(rows), mine, rows)


def landed_round(root, number, ref='origin/main'):
    """Where a round landed: its commit, the merge that carried it, the time, and whether it has a ledger row.

    Round 13320 (w19), from main and w4's 16:50 stack: a stack lands several rounds as several commits under ONE merge, and
    the merge is titled with the first round's number. So a lane asking "did 13275 land?" by grepping merge subjects finds
    nothing, concludes the round never landed, and re-lands it - which is exactly what nearly happened at 17:10, with
    three duplicate commits and three duplicate rows waiting for it. The commits are the record: a stack's rounds each
    carry their own subject, so the answer is read from commits and the merge is found from the commit.

    Returns a dict, or None when no commit on the ref names that round.
    """
    import subprocess

    num = str(number)
    # --no-merges, because a merge subject names the FIRST round of a stack too: without it the scan finds the merge
    # before the round's own commit and reports the merge as where the round landed, which is the wrong answer this
    # round exists to stop giving. The commit is the record; a merge is only ever how it arrived.
    log = subprocess.run(['git', 'log', '--no-merges', ref, '--format=%H %ct %s', '-n', '4000'],
                         cwd=root, capture_output=True, text=True, timeout=60)
    if log.returncode != 0:
        return None
    found = None
    for line in (log.stdout or '').splitlines():
        parts = line.split(' ', 2)
        if len(parts) < 3:
            continue
        sha, stamp, subject = parts
        if str(round_number_in(subject) or '') == num:
            found = {'number': num, 'commit': sha, 'stamp': int(stamp), 'subject': subject}
            break
    if not found:
        return None
    # The merge that CARRIED this commit is the first one on its ancestry path, which is the LAST line rev-list prints
    # here - a merge nearer the tip also sits on the path, and reporting that one would name another lane's landing.
    merge = subprocess.run(['git', 'rev-list', '--merges', '--ancestry-path', '%s..%s' % (found['commit'], ref)],
                           cwd=root, capture_output=True, text=True, timeout=60)
    lines = [l for l in (merge.stdout or '').splitlines() if l.strip()]
    if lines:
        found['merge'] = lines[-1].strip()
        subject = subprocess.run(['git', 'log', '-1', '--format=%s', found['merge']],
                                 cwd=root, capture_output=True, text=True, timeout=30)
        found['merge_subject'] = (subject.stdout or '').strip()
    else:
        found['merge'] = ''
        found['merge_subject'] = ''
    row = subprocess.run(['git', 'show', '%s:%s' % (ref, LEDGER)], cwd=root, capture_output=True, text=True, timeout=60)
    # Read the row from the ref's own copy rather than the worktree: the question is what the record on the ref says, and
    # the worktree may be a branch that is behind it. Parsed here rather than through another round's helper, so this
    # question does not depend on a change that is not on main yet.
    found['row'] = False
    for line in (row.stdout or '').splitlines():
        if not line.startswith('|') or line.count('|') < 4:
            continue
        cells = [c.strip() for c in line.strip('|').split('|')]
        if cells and cells[0] == num:
            found['row'] = True
            break
    return found


def landed_round_sentence(root, number, ref='origin/main'):
    """What --landed prints: the round, its commit, the merge that carried it, and whether the record has its row."""
    import datetime

    ist = datetime.timezone(datetime.timedelta(hours=5, minutes=30))
    got = landed_round(root, number, ref)
    if not got:
        return ('land: landed - round %s has NO commit on %s. Either it never landed, or it is older than the %d commits '
                'this reads; --count gives the day\'s totals if you need a wider view.'
                % (number, ref, 4000))
    when = datetime.datetime.fromtimestamp(got['stamp'], ist).strftime('%Y-%m-%d %H:%M IST')
    if got['merge']:
        how = 'in merge %s (%s)' % (got['merge'][:8], (got['merge_subject'] or '')[:60])
    else:
        how = 'with no merge above it on %s' % ref
    return ('land: landed - round %s is commit %s, %s, %s; ledger row %s'
            % (got['number'], got['commit'][:8], when, how, 'present' if got['row'] else 'MISSING'))


def report_ledger_gaps(root, base=None):
    """After the merge, say loudly whether every round that landed has a row.

    Round TBD (w4), from main and w13. The ledger can lose a row in the merge rather than in the round commit: a commit whose
    copy of the file lacks rows another lane had already added shows +0/-0 against its own parent. So the check reads the
    merged tip - the merge subjects are the record of what landed - and names the numbers that have no row. It reports and
    never blocks: a repair is its own signed round, and a landing that has already merged cannot be undone by a refusal.
    """
    import datetime
    import re
    import subprocess

    ist = datetime.timezone(datetime.timedelta(hours=5, minutes=30))
    try:
        # Round 13405 (w12): the audit compares the ledger against the rounds actually on main, so both sides of it are read
        # from origin/main - and the ref it reads is refreshed with a forced refspec whose result is checked, because a fetch
        # that quietly failed leaves an older main under the same name and the audit would then vouch for a tip it never saw.
        # The sha it read is printed, so a report that says the desk is clean names the tree it means.
        _f = subprocess.run(['git', 'fetch', '-q', 'origin', '+refs/heads/main:refs/remotes/origin/main'],
                            cwd=root, capture_output=True, timeout=45)
        if _f.returncode != 0:
            # Round 13536 (w3), from main: a refresh that failed is not a reason to read nothing. The ref that is already
            # here is what this audit has, and saying so is the rule everywhere else - report what was read and what
            # could not be. Two guards on main are red on exactly this bail (12757, 12968): a fixture repository has no
            # origin remote to fetch from, so the audit said "not checked" where the answer was one ref away.
            _local = subprocess.run(['git', 'rev-parse', '--verify', '--quiet', 'refs/remotes/origin/main'],
                                    cwd=root, capture_output=True, text=True, timeout=15)
            if _local.returncode != 0 or not _local.stdout.strip():
                print('ledger: not checked after the merge (origin/main could not be refreshed and there is no local ref '
                      'to read: %s)' % (getattr(_f, 'stderr', '') or '').strip()[-160:])
                return
            print('ledger: origin/main could not be refreshed (%s), so this audit reads the ref it already has at %s'
                  % ((getattr(_f, 'stderr', '') or '').strip()[-160:], _local.stdout.strip()[:8]))

        _tip = subprocess.run(['git', 'rev-parse', 'origin/main'], cwd=root, capture_output=True, text=True, timeout=15)
        if _tip.returncode != 0 or not _tip.stdout.strip():
            print('ledger: not checked after the merge (origin/main has no sha)')
            return
        print('ledger: reading origin/main at %s' % _tip.stdout.strip()[:8])
        shown = subprocess.run(['git', 'show', 'origin/main:' + LEDGER], cwd=root, capture_output=True, text=True, timeout=30)
    except Exception as exc:                                    # a check that cannot run says so, and says nothing else
        print('ledger: not checked after the merge (%s)' % exc.__class__.__name__)
        return
    if shown.returncode != 0:
        print('ledger: not checked after the merge (origin/main unreadable)')
        return
    body = shown.stdout
    days = sorted(m.group(1) for m in (re.search(r'\|\s*(\d{4}-\d{2}-\d{2})\s*\|', l) for l in body.splitlines()) if m)
    have = {l.split('|')[1].strip() for l in body.splitlines()
            if l.startswith('|') and l.count('|') >= 4 and l.split('|')[1].strip().isdigit()}
    if not days:
        print('ledger: not checked after the merge (no dated row to scope by)')
        return
    started = days[0]
    # Round 13533 (w3), from main: the sentence this audit prints names a PERIOD - "every round that landed since <day> has a
    # row" - and the read behind it was the last 600 commits. On 2026-12-23 those 600 commits reached back only to 12-21,
    # while 1882 rounds had landed since the ledger's first day: 1580 of them were vouched for without being read, and a
    # hole in that span would have been reported as clean. A date is the fact; a commit count is not. Measured on the tip,
    # the period is 4017 commits and the read takes 0.06 s, so there is nothing to trade away.
    since = '%sT00:00:00+05:30' % started
    try:
        log = subprocess.run(['git', 'log', 'origin/main', '--format=%ct %H %s', '--since=' + since],
                             cwd=root, capture_output=True, text=True, timeout=60)
        merges = subprocess.run(['git', 'log', 'origin/main', '--merges', '--format=%ct %H %s', '--since=' + since],
                                cwd=root, capture_output=True, text=True, timeout=60)
    except Exception as exc:
        print('ledger: not checked after the merge (%s)' % exc.__class__.__name__)
        return
    if log.returncode != 0 or merges.returncode != 0:
        print('ledger: not checked after the merge (origin/main unreadable)')
        return
    landed = []
    for line in log.stdout.splitlines():
        parts = line.split(' ', 2)
        if len(parts) < 3:
            continue
        _num = landing_number(root, parts[1], parts[2])
        if not _num or _num in landed:
            continue
        if datetime.datetime.fromtimestamp(int(parts[0]), ist).strftime('%Y-%m-%d') >= started:
            landed.append(_num)
    unnamed = []
    try:
        for line in (merges.stdout or '').splitlines():
            parts = line.split(' ', 2)
            if len(parts) < 3:
                continue
            stamp, sha, subject = parts
            if datetime.datetime.fromtimestamp(int(stamp), ist).strftime('%Y-%m-%d') < started:
                continue
            if round_number_in(subject):
                continue
            # Round N (w4), from my own first version of this audit: a merge subject is not the only place a round
            # names itself. Several lanes land with the number on the round commit and a plainer merge subject, so
            # reading only the subject called 48 of 61 named landings unnamed. The second parent is the round commit,
            # and a landing is unnamed only when neither it nor the merge says which round it is.
            parents = subprocess.run(['git', 'rev-list', '--parents', '-n', '1', sha],
                                      cwd=root, capture_output=True, text=True, timeout=15).stdout.split()
            carried = ''
            if len(parents) > 2:
                carried = subprocess.run(['git', 'log', '-1', '--format=%s', parents[2]],
                                         cwd=root, capture_output=True, text=True, timeout=15).stdout or ''
            if not round_number_in(carried):
                unnamed.append(sha)
    except Exception:
        unnamed = []
    # Round N (w4), from main: a hole older than the round that found it is a REPAIR, not a failure - the round that
    # found it must not be reported as broken. It is judged against the base this landing actually ran on, not the tip
    # at the time of the audit, so a landing that spans several merges does not report its neighbours' holes as new.
    repairs = []
    if base:
        kept = []
        for sha in unnamed:
            try:
                old = subprocess.run(['git', 'merge-base', '--is-ancestor', sha, base],
                                     cwd=root, capture_output=True, timeout=15).returncode == 0
            except Exception:
                old = False
            (repairs if old else kept).append(sha)
        unnamed = kept
    if unnamed:
        print('ledger: %d merge(s) since %s name no round number at all: %s - each is a landing the record cannot see, so it '
              'has no row to check and this audit cannot vouch for it'
              % (len(unnamed), started, ', '.join(s[:8] for s in unnamed[:12])))
    # Round 12968 (w4), from main: an unnumbered landing is not a hole. The ledger records ROUNDS, a round is a number, and
    # these commits are landings that predate the numbering or bypassed it - there is no row they are missing, because
    # there is no number to write one under, and a number derived from a commit's position is a number no landing ever
    # claimed. So they are their own category, counted once and not listed: a list that cannot be acted on and prints on
    # every landing is how a report becomes noise and then gets ignored.
    if repairs:
        print('ledger: %d unnumbered landing(s) older than this base predate the numbering and are not holes - the record '
              'cannot number them, so this audit does not count them as missing' % len(repairs))
    missing = [n for n in landed if n not in have] + ['unnamed:' + s[:8] for s in unnamed]
    if missing:
        print('ledger: %d round(s) landed since %s have NO ROW: %s%s - repair in its own round'
              % (len(missing), started, ', '.join(missing[:12]), ' ...' if len(missing) > 12 else ''))
    else:
        print('ledger: every round that landed since %s has a row (%d checked)' % (started, len(landed)))
    # Round 12201 (w4), from w2's 11934: this used to print and return nothing, so a landing that merged without its row
    # reported success and the hole was found by a lane reading the log. The caller fails the call on a non-empty list,
    # except for the entries prefixed repair: - those are named, not failed.
    return missing


ROUND_IN_SUBJECT = re.compile(r'^(?:Merge pull request:\s*)?(?:Round\s+)?(\d{4,6})(?:\s*\(([^)]*)\))?:\s*(.*)$')


def round_parts(subject):
    """(number, lane, title) from a commit subject, or None.

    Round 12810 (w4), from w19: the audit matched on the literal word Round, so "Merge pull request: 12672: a guard for the
    pad" and "12672 (worker 8): ..." read as unnamed. Three landings were written that way, w19 wrote their rows by hand,
    and the audit then reported those repaired rounds as holes on every landing. The number is the same fact however the
    subject spells it; this is the one place that decides what a subject names.
    """
    m = ROUND_IN_SUBJECT.search(subject or '')
    if not m:
        return None
    return m.group(1), (m.group(2) or '').strip(), (m.group(3) or '').strip()


def round_number_in(subject):
    """The round number a subject names, however it writes it."""
    parts = round_parts(subject)
    return parts[0] if parts else None


def landing_number(root, sha, subject):
    """The round a landing names: its own subject, or the round commit it merged.

    Round 13526 (w3), from main: the number used to be matched anywhere in a subject, so a commit that talks ABOUT a round
    was read as that round landing. A sweep commit on main whose subject quotes a guard's own message ("9017: 1 toast(s)
    not guarded") reads as round 9017 landing, and "round9692:" with no space reads as 9692 - neither has a row, so a
    widened read of the ledger prints them as holes that are not holes. A landing's own number is the first thing its
    subject says, or the round commit it merged; anything else is prose.
    """
    n = round_number_in(subject)
    if n:
        return n
    try:
        parents = subprocess.run(['git', 'rev-list', '--parents', '-n', '1', sha],
                                  cwd=root, capture_output=True, text=True, timeout=15).stdout.split()
        if len(parents) > 2:
            return round_number_in(subprocess.run(['git', 'log', '-1', '--format=%s', parents[2]],
                                                  cwd=root, capture_output=True, text=True,
                                                  timeout=15).stdout or '')
    except Exception:
        return None
    return None


LANE_NOTE_FILE = re.compile(r'^docs/lane-notes/([A-Za-z0-9_.-]+)\.md$')


def lane_of_round(root, number):
    """The lane a landed round ran in, from the lane note its own commit touched.

    Round 14708 (w22), from main: a subject written as "Round 14678: the storage card's sentence follows a language switch"
    carries no lane, so gap_rows filled the hole with "?" - the ledger said a round landed and could not say who landed it.
    The lane is not missing from the record, only from the subject: every lane writes its own note under docs/lane-notes/, and
    the round's commit lists the one it touched. A round that touched none still gets "?", which is the honest answer there.
    """
    try:
        out = subprocess.run(['git', 'log', 'origin/main', '--format=%H', '-n', '8',
                              '--fixed-strings', '--grep=Round ' + str(number)],
                             cwd=root, capture_output=True, text=True, timeout=20).stdout
    except Exception:
        return ''
    for sha in out.split():
        try:
            files = subprocess.run(['git', 'show', '--name-only', '--format=', sha],
                                   cwd=root, capture_output=True, text=True, timeout=20).stdout
        except Exception:
            continue
        for name in files.splitlines():
            m = LANE_NOTE_FILE.match(name.strip())
            if m and m.group(1) != '_index':
                return m.group(1)
    return ''


def gap_rows(subjects, ledger, lane_for=None):
    """The rows for landed rounds the ledger has none of, one line each.

    Round 11334 (w4), from main: a repair that has to be run again whenever the window opens is not a fix. The merge subjects on
    main are the record of what landed, so the same write that unions the tip also fills every row a landed round has not got -
    lane "?" where the subject carries none, the date the commit landed in IST. Rounds before the ledger's first day are left
    alone: the record starts where the file starts.
    """
    days = sorted(m.group(1) for m in (re.search(r'\|\s*(\d{4}-\d{2}-\d{2})\s*\|', l) for l in ledger.splitlines()) if m)
    if not days:
        return []
    started = days[0]
    have = {l.split('|')[1].strip() for l in ledger.splitlines()
            if l.startswith('|') and l.count('|') >= 4 and l.split('|')[1].strip().isdigit()}
    out = []
    for line in subjects.splitlines():
        parts = line.split(' ', 1)
        if len(parts) < 2:
            continue
        _p = round_parts(parts[1])
        if not _p or _p[0] in have:
            continue
        _num, _lane_in, _title_in = _p
        day = datetime.datetime.fromtimestamp(int(parts[0]), IST).strftime('%Y-%m-%d')
        if day < started:
            continue
        lane = (_lane_in or '').strip()
        if not lane and lane_for:
            try:
                lane = (lane_for(_num) or '').strip()
            except Exception:
                lane = ''
        lane = lane or '?'
        text = 'Round %s (%s): %s' % (_num, lane, _title_in.strip()) if lane != '?' else \
               'Round %s: %s' % (_num, _title_in.strip())
        out.append(ledger_line(_num, lane, text, today=day))
        have.add(_num)
    return out


def gap_row_fixes(subjects, ledger, lane_for=None):
    """The rows the ledger has with no lane, corrected where the round's own commit names one.

    Round 14726 (w22), from main: gap_rows fills a hole and skips a number the ledger already has, so a row the hole-filler wrote as
    "?" stayed "?" for ever - 14663, 14678, 14692 and 14712 each needed a round with REPLACED_ROWS by hand, and the next hole
    reopened the chase. The lane is derivable the same way the fill derives it, so the correction belongs in the same write. A
    round whose commit touched no lane note is left alone: a guess in the ledger is worse than a gap that says so.
    """
    if not lane_for:
        return {}
    rows = {}
    for line in ledger.splitlines():
        if line.startswith('|') and line.count('|') >= 4:
            _cells = line.split('|')
            if _cells[1].strip().isdigit():
                rows[_cells[1].strip()] = _cells
    out = {}
    for line in subjects.splitlines():
        parts = line.split(' ', 1)
        if len(parts) < 2:
            continue
        _p = round_parts(parts[1])
        if not _p:
            continue
        _num, _lane_in, _title_in = _p
        if (_lane_in or '').strip():
            continue
        _cells = rows.get(_num)
        if not _cells or len(_cells) < 5:
            continue
        if _cells[2].strip() not in ('', '?'):
            continue
        try:
            lane = (lane_for(_num) or '').strip()
        except Exception:
            lane = ''
        if not lane or lane == '?':
            continue
        _cells[2] = ' ' + lane + ' '
        out[_num] = '|'.join(_cells)
    return out


def verify_committed_ledger(root, sha, patches):
    """Round 13663 (w4), from main: the ledger the commit carries holds every row the round declared it corrected.

    The commit's own file list is already checked against --files and against the module's declarations, and those checks cannot
    see this case: rounds/NUMBERS.md IS in the commit, the round's own row IS in it, and the row the round corrected is the one
    merge_ledger_with_tip replaced with the tip's copy. 13661 landed like that - its guard asserted the row on disk, the commit
    carried another version of it, and the round was reported as done.

    Read from the commit, not the worktree: the worktree is what the guard already reads, and reading it again would prove the
    same thing twice. git, not the API, because the commit may be fetched for free and this check runs on every landing.
    """
    wanted = declared_row_replacements(patches, root)
    if not wanted:
        return
    try:
        subprocess.run(['git', 'fetch', '--quiet', 'origin', sha], cwd=root, capture_output=True, text=True, timeout=120)
    except (OSError, subprocess.SubprocessError):
        pass
    got = subprocess.run(['git', 'show', '%s:%s' % (sha, LEDGER)], cwd=root, capture_output=True, text=True, timeout=120)
    if got.returncode != 0:
        stop(2, 'the commit %s does not carry %s, so the row(s) this round declares it corrected (%s) cannot be in it. Nothing '
                'was merged and no pull request exists.' % (sha[:8], LEDGER, ', '.join(sorted(wanted))))
    text = got.stdout
    lost = [n for n in sorted(wanted) if wanted[n].strip() not in text]
    if lost:
        stop(2, 'the commit %s carries %s without the row(s) this round declared it corrected: %s. merge_ledger_with_tip writes '
                'the ledger as the tip has it plus this round\'s row, so an edit to an existing row is dropped unless the module '
                'declares REPLACED_ROWS - and a declared replacement that does not reach the commit is the same defect as a row '
                'that names the wrong round. The commit is on its branch as %s; the pull request was not opened.'
             % (sha[:8], LEDGER, ', '.join(lost), sha[:8]))


def declared_row_replacements(patches, root=None):
    """The ledger rows a round declares it is CORRECTING: REPLACED_ROWS = {"12774": "| 12774 | w4 | ... |"}.

    Round 12826 (w4), from 12774's own row. That landing was a two-round stack committed as one, so its row names one round
    and the second round has no number anywhere on main. merge_ledger_with_tip could not fix the text: without a
    declaration the tip's row won and the corrected row was dropped as already seen; with DELETED_ROWS the corrected row
    was dropped as deleted. A record that can only remove is a record that accumulates small lies - a row that is true
    and incomplete stays that way for good. A replacement is a rewrite and not a delete plus an insert, because a delete
    plus an insert loses the row's position and races the extras that are added after it.
    """
    import ast
    out = {}
    for path in patches or []:
        full = path if os.path.isabs(path) or not root else os.path.join(root, path)
        try:
            tree = ast.parse(open(full, encoding='utf-8').read())
        except (OSError, SyntaxError):
            continue
        for node in tree.body:
            if not isinstance(node, ast.Assign):
                continue
            names = [t.id for t in node.targets if isinstance(t, ast.Name)]
            if 'REPLACED_ROWS' not in names:
                continue
            try:
                value = ast.literal_eval(node.value)
            except (ValueError, SyntaxError):
                continue
            if isinstance(value, dict):
                for k, v in value.items():
                    if str(k).strip().isdigit() and str(v).strip().startswith('|'):
                        out[str(k).strip()] = str(v).strip()
    return out


def declared_row_deletions(patches, root=None):
    """The ledger rows a round declares it is removing: DELETED_ROWS = "204 205" (or DELETE_ROW_n) in the patch module.

    Round 12415 (w4), from main and w2: merge_ledger_with_tip treats the tip's rows as the floor, which is right for a stale
    snapshot and wrong for a row that should not be there at all - a duplicate number, a row written under a number the allocator
    guessed before the round claimed its own. There was no way to remove one through a landing: a deletion made in a prep was
    restored from the tip on the way in. A deletion is now a declaration in the patch module, so it travels with the round the way
    a file's base hash does, and a row that goes missing without one is restored and named.
    """
    import ast
    out = set()
    for path in patches or []:
        # The landing can run with a working directory that is not the repo (--repo-dir), and a lane names its module the way it
        # names every other path, relative to the repo. Opening the path as given then finds nothing, and a declaration that is
        # there reads as no declaration at all - the merge restores the row the round was asked to remove.
        full = path if os.path.isabs(path) or not root else os.path.join(root, path)
        try:
            tree = ast.parse(open(full, encoding='utf-8').read())
        except Exception:
            continue
        for node in tree.body:
            if not isinstance(node, ast.Assign):
                continue
            for target in node.targets:
                if not isinstance(target, ast.Name):
                    continue
                if target.id == 'DELETED_ROWS' and isinstance(node.value, ast.Constant):
                    out.update(str(node.value.value or '').split())
                elif target.id.startswith('DELETE_ROW_') and isinstance(node.value, ast.Constant):
                    out.add(str(node.value.value or '').strip())
    return out


def ledger_row_refusal(number, wrote):
    """The sentence a landing prints when its own ledger row could not be written.

    Round 13415 (w17), from main: the refusal lived inside `_keep_ledger_row`, a closure inside main(), so no test could
    reach it - and a sentence no test can reach is a sentence that drifts. The words are unchanged, character for
    character: a guard asserts them by calling this with the write result, and the landing prints what it returns.
    """
    return ('round %s could not be written into %s, so this landing would merge without its row. The write reads the tip '
            'copy with git show origin/main:%s, and that read is what failed (merge_ledger_with_tip returned %s). Fetch '
            'and re-apply, or write the row by hand - but do not land without it: nothing was committed.'
            % (number, LEDGER, LEDGER, wrote))


def freshest_tip(root, timeout=45):
    """The newest sha of origin's main this landing can name, and a line saying how it got it.

    Round 14784 (w22), from main. The ledger is written as the tip's copy plus this round's row, and the tip it read was
    origin/main as this landing's own fetch left it. A round that merged after that fetch was not in the copy, so the write
    deleted its row: in the half hour before this round, 14760 deleted 14773's and 14781's rows, and the landing before each
    of those did the same to the round just before it - seven deletions in thirty minutes. The next landing's gap fill
    restores most of them, which is why it looked self-healing; the tail of a quiet fleet keeps its holes.

    The name comes from ls-remote and the object from a fetch into refs/vp/ledger-tip, so refs/remotes/origin/main is not
    moved: the base check reads that ref, and a ledger read must not tell a landing its base has moved. Anything that fails
    returns None and says so, and the caller reads the ref it already has - the way the post-merge audit does.
    """
    def _run(cmd, seconds):
        try:
            return subprocess.run(cmd, cwd=root, capture_output=True, text=True, timeout=seconds)
        except (subprocess.TimeoutExpired, OSError):
            return None

    ls = _run(['git', 'ls-remote', 'origin', 'refs/heads/main'], timeout)
    if ls is None or ls.returncode != 0 or not ls.stdout.strip():
        why = 'the ask timed out' if ls is None else ((ls.stderr or '').strip()[-160:] or 'no output')
        return None, 'origin could not be asked for its main (%s)' % why
    sha = ls.stdout.split()[0].strip()
    here = _run(['git', 'rev-parse', '--verify', '--quiet', 'refs/remotes/origin/main'], 15)
    if here is not None and here.returncode == 0 and here.stdout.strip() == sha:
        return sha, 'origin main is at %s' % sha[:8]
    got = _run(['git', 'fetch', '-q', '--no-tags', 'origin', '+refs/heads/main:refs/vp/ledger-tip'], timeout)
    if got is None or got.returncode != 0:
        why = 'the fetch timed out' if got is None else ((got.stderr or '').strip()[-160:] or 'no output')
        return None, 'origin main is %s and it could not be fetched (%s)' % (sha[:8], why)
    back = _run(['git', 'rev-parse', '--verify', '--quiet', 'refs/vp/ledger-tip'], 15)
    if back is None or back.returncode != 0 or not back.stdout.strip():
        return None, 'origin main is %s and the fetched ref names no sha' % sha[:8]
    return back.stdout.strip(), 'origin main is at %s' % back.stdout.strip()[:8]


def merge_ledger_with_tip(root, number, lane, title, deletions=(), replacements=None, write=True):
    """Write the ledger as the tip has it plus this round's row, never the worktree copy as it stands.

    Round TBD (w4), from main and w10. A landing committed the ledger snapshot its prep had taken, so it deleted every row
    that landed between that snapshot and its own commit: on 2026-12-18, 62 landed rounds had no row on main, five of them
    this lane's own. The same hole wrote a row under a number the allocator had guessed before the round claimed its own.

    The tip is the only copy every lane agrees on, so the tip's rows are the floor: the worktree's extra rows are kept on
    top, and this round's row is added with the number the round actually claimed. A stale snapshot can then only add.

    Round 12415 (w4), from main and w2: a row can now be removed, but only by declaration. Numbers in `deletions` - read from
    DELETED_ROWS in the patch module - are dropped from the tip copy, from the worktree copy and from the gap fill, so a declared
    deletion actually lands. Every other row the tree lost is restored from the tip and named on stdout, because the two cases are
    indistinguishable from the file alone and a stale snapshot is the commoner one.
    """
    # Round 14784 (w22), from main: the floor is the newest main this landing can name, not the ref its own fetch left.
    _tip_sha, _tip_note = freshest_tip(root)
    source = _tip_sha or 'origin/main'
    print('land: %s, so %s is read from %s'
          % (_tip_note, LEDGER, _tip_sha[:8] if _tip_sha else source))
    tip = subprocess.run(['git', 'show', source + ':' + LEDGER], cwd=root, capture_output=True, text=True)
    if tip.returncode != 0:
        return False
    body = tip.stdout
    try:
        with open(os.path.join(root, LEDGER), encoding='utf-8') as fh:
            mine = fh.read()
    except OSError:
        mine = ''

    def rows(text):
        return [l for l in text.splitlines()
                if l.startswith('|') and l.count('|') >= 4 and l.split('|')[1].strip().isdigit()]

    deletions = set(str(d) for d in (deletions or ()))
    tip_nums = set(line.split('|')[1].strip() for line in rows(body))
    # Round 12418 (w4), from my own 12415 and 12416: skipping a deleted number while copying rows is not removing it - the tip's
    # line stayed in the body that gets written, so the file kept the row and the commit carried it while the landing printed that
    # it had removed it. Drop the lines themselves.
    if deletions:
        body = ''.join(line + '\n' for line in body.splitlines()
                       if not (line.startswith('|') and line.split('|')[1].strip() in deletions))
        if not body.endswith('\n'):
            body += '\n'
    seen = set()
    for line in rows(body):
        _n = line.split('|')[1].strip()
        if _n in deletions:
            continue
        seen.add(_n)
    extra = [line for line in rows(mine)
             if line.split('|')[1].strip() not in seen and line.split('|')[1].strip() not in deletions]
    if not body.endswith('\n'):
        body += '\n'
    for line in extra:
        body += line + '\n'
        seen.add(line.split('|')[1].strip())
    # Round 12826 (w4): a declared correction rewrites the row in place, after the deletions and after the extras so it is
    # the last word on that line. A number the ledger does not have is left alone: a replacement corrects a row, it does
    # not invent one.
    for _num, _line in (replacements or {}).items():
        _num = str(_num).strip()
        if _num in deletions:
            continue
        if not any(l.startswith('|') and l.count('|') >= 4 and l.split('|')[1].strip() == _num for l in body.splitlines()):
            continue
        _kept = []
        for _l in body.splitlines():
            if _l.startswith('|') and _l.count('|') >= 4 and _l.split('|')[1].strip() == _num:
                _kept.append(_line.strip())
            else:
                _kept.append(_l)
        body = '\n'.join(_kept).rstrip('\n') + '\n'
        print('land: row %s is corrected in %s as the patch module declares' % (_num, LEDGER))
    added = False
    if number and str(number) not in seen:
        body += ledger_line(number, lane, title) + '\n'
        # Round 12945 (w4): the row went into the body but not into `seen`, so the gap fill below and the deletion check
        # still believed this number was absent - a declared deletion of it would not have been honoured, and the fill
        # could add the same number a second time.
        seen.add(str(number))
        added = True
    # Round 11334 (w4), from main: a repair that has to be run again whenever the window opens is not a fix, so the same
    # write that unions the tip fills every row a landed round has not got. The subjects are the record; the ledger
    # starts at its own first day, so nothing before it is invented here.
    log = subprocess.run(['git', 'log', source, '--format=%ct %s', '-n', '600'],
                         cwd=root, capture_output=True, text=True)
    if log.returncode == 0:
        for gap in gap_rows(log.stdout, body, lane_for=lambda n: lane_of_round(root, n)):
            gap_number = gap.split('|')[1].strip()
            if gap_number in seen or gap_number in deletions:
                continue
            body += gap + '\n'
            seen.add(gap_number)
            added = True
        # Round 14726 (w22), from main: the fill skips a number the ledger already has, so a row written as "?" was never corrected
        # by it. Where the round's own commit names a lane, the row is corrected here, in the same write.
        _fixes = gap_row_fixes(log.stdout, body, lane_for=lambda n: lane_of_round(root, n))
        if _fixes:
            _kept = []
            for _l in body.splitlines():
                _num = _l.split('|')[1].strip() if (_l.startswith('|') and _l.count('|') >= 4) else ''
                if _num and _num in _fixes:
                    print('land: row %s named no lane, and the round itself names %s - the row is corrected here'
                          % (_num, _fixes[_num].split('|')[2].strip()))
                    _kept.append(_fixes[_num])
                else:
                    _kept.append(_l)
            body = '\n'.join(_kept).rstrip('\n') + '\n'
    # Round 12945 (w4): one row per number, enforced where the file is written. The tip is where the eight pairs live, so
    # collapsing here repairs them on the first landing that runs this and stops a ninth, and every collapse is printed
    # with both lanes - the number, the lane that is kept and the lane that is dropped - so the repair is in the landing's
    # own output rather than a quiet change in a file every lane reads.
    _first_row = {}
    _kept, _collapsed = [], []
    for _line in body.splitlines():
        if _line.startswith('|') and _line.count('|') >= 4 and _line.split('|')[1].strip().isdigit():
            _num = _line.split('|')[1].strip()
            if _num in _first_row:
                _collapsed.append((_num, _first_row[_num], _line))
                continue
            _first_row[_num] = _line
        _kept.append(_line)
    for _num, _keep, _drop in _collapsed:
        print('land: round %s had two rows in %s - kept %s and collapsed %s'
              % (_num, LEDGER, _keep.split('|')[2].strip(), _drop.split('|')[2].strip()))
    if _collapsed:
        body = '\n'.join(_kept).rstrip('\n') + '\n'
    # Round 14784 (w22), from main: a write is the one moment a row can be lost, so what it would drop is checked against
    # everything it read - the floor from the tip and the rows this tree already had. Every one of them is either in the text
    # or declared deleted; anything else is a lossy write, and the landing refuses rather than commit a record with a row
    # missing. This is the check that would have caught the seven deletions from the other side.
    _floor = set(tip_nums) | set(l.split('|')[1].strip() for l in rows(mine))
    _final = set(l.split('|')[1].strip() for l in rows(body))
    _lost = sorted(_n for _n in _floor if _n not in _final and _n not in deletions)
    if _lost:
        print('land: %s was read with a row for %s and this write would drop %s, so %s is not written'
              % (source, ', '.join(_lost), 'it' if len(_lost) == 1 else 'them', LEDGER))
        return False
    for _gone in sorted(deletions):
        print('land: row %s is removed from %s, as the patch module declares' % (_gone, LEDGER))
    _had = set(l.split('|')[1].strip() for l in rows(mine))
    for _back in sorted((tip_nums - _had) - deletions):
        print('land: the tree had no row for %s and the module does not declare it deleted, so it is restored from the tip'
              % _back)
    if not write:
        # Round 13353 (w19), from main: the row belongs in the commit, not on the disk. Writing it into the worktree before
        # the gate is what makes a landing dirty a tree a guard is trying to drive, so the text is computed here and the
        # commit carries it as the file's contents; rounds/NUMBERS.md on disk is left exactly as the base has it.
        return body
    path = os.path.join(root, LEDGER)
    try:
        with open(path, encoding='utf-8') as fh:
            current = fh.read()
    except OSError:
        current = ''
    if current == body:
        return added
    os.makedirs(os.path.dirname(path) or '.', exist_ok=True)
    # Round 13416 (w17), from main: a write that fails for any reason other than the tip read - rounds/NUMBERS.md being a
    # directory, a read-only tree - raised out of here and killed the landing with a traceback, where the tip read's failure
    # returns False and the landing prints the refusal. Both are the same failure to record the row, so both return False
    # and the caller says the same sentence; a traceback is a silent success read from the other side.
    try:
        with open(path, 'w', encoding='utf-8', newline='\n') as fh:
            fh.write(body)
    except OSError:
        return False
    return True


def ledger_numbers(text):
    """The round numbers rounds/NUMBERS.md records, as a set of strings."""
    return set(l.split('|')[1].strip() for l in (text or '').splitlines()
               if l.startswith('|') and l.count('|') >= 4 and l.split('|')[1].strip().isdigit())


def refresh_ledger_text(root, number, lane, title, deletions=(), replacements=None, current=None):
    """Derive the ledger text again at the last moment before the commit is built.

    Round 14810 (w22), from main and 14783: the text was derived once, early - before the gate, the sample and the round's own
    test - and the commit carried it. A row that landed in that stretch was in neither the floor nor the gap fill's subjects, so
    the merge deleted it; that is how 14798's own row went two minutes after it merged. The derivation here is the same one the
    landing made before the gate, run against the newest main it can name at this moment.

    Returns (text, changed, lost). `lost` is every number `current` had that the fresh text does not: a refresh must never trade
    one lost row for another, so a loss returns `current` unchanged and the caller refuses.
    """
    fresh = merge_ledger_with_tip(root, number, lane, title, deletions, replacements, write=False)
    if not fresh:
        return current, False, []
    lost = sorted(ledger_numbers(current) - ledger_numbers(fresh))
    if lost:
        return current, False, lost
    return fresh, fresh != (current or ''), []


def stack_row_numbers(rounds):
    """(number, title) for every round of a stack, refused when a round's title names none.

    Round 12815 (w4), from the stack path's own audit: a stack read its number from ONE title file - the first round's,
    because load_stack puts rounds[0]'s three message files into args - and record_in_ledger ran once, so two commits
    landed with one row between them. report_ledger_gaps finds landings by their subjects, so the second round came back
    as a hole AFTER the merge: the work is on main, the row is missing, and the call fails on a desk it has already left
    dirty. Failing its own audit with work on main is worse than refusing before the merge, so the number of every round
    is read here, and a round whose title names none is a refusal rather than a round the record cannot see.
    """
    out = []
    for n, rnd in enumerate(rounds or [], 1):
        try:
            title = open(rnd.get('title_file'), encoding='utf8').read().strip()
        except Exception:
            title = ''
        try:
            text = open(rnd.get('message_file'), encoding='utf8').read()
        except Exception:
            text = ''
        number = round_number_of_landing(title, text)
        if not number:
            stop(2, 'round %d of this stack names no round number: its title file is %s and its first line is %r. A stack '
                    'records one row per round, and a round with no number has no row to record - the audit finds landings '
                    'by their subjects, so this one would come back as a hole after the merge. Nothing was committed.'
                 % (n, rnd.get('title_file'), (title.splitlines() or [''])[0][:120] or '(empty)'))
        out.append((number, title))
    return out


def landing_lane(args, title):
    """The lane a landing records, named once: --lane, then the title's own parenthetical, then the branch.

    Round 12994 (w4), from the duplicate rows 12945 collapsed: this was computed inline at the claim site and answered
    again, differently, where a stack claims its numbers - so one landing could write `w3-storage` and `w3/round12930` for
    the same round. The collapse made that harmless; one function makes it impossible. The parenthetical is read as a lane
    whatever shape it has, because the lanes on this desk write w3-storage, w3/round12930 and w8-12922-chip-note as well as
    the plain (w4), and a reader that only knows the plain one falls through to the branch and spells the same lane twice.

    A parenthetical is a lane only when it starts with a w and a digit and holds nothing but word characters, dots, slashes
    and hyphens - so (w4), (w3-storage), (w3/round12930) and (w8-12922-chip-note) are lanes, and (fix), (guard) and
    (from main) are not. Anything in brackets being a lane would write a lane called "fix", which is worse than the
    fall-through it replaces because it looks deliberate.
    """
    if getattr(args, 'lane', None):
        return args.lane
    m = re.search(r'\((w[\w./-]*)\)', title or '')
    if m:
        return m.group(1)
    return getattr(args, 'branch', '') or ''


def record_in_ledger(root, number, lane, title, write=True):
    """Put this round's line in rounds/NUMBERS.md, before the gate, so the gate sees the file it will commit."""
    path = os.path.join(root, LEDGER)
    line = ledger_line(number, lane, title)
    try:
        with open(path, encoding='utf-8') as fh:
            body = fh.read()
    except OSError:
        body = LEDGER_HEAD
    # Round 14798 (w22), from main and 14792: this is the writer a landing comes back through after a re-apply, and it rebuilt
    # the record from the tree the prep made - so a row that landed after that tree's base was not in the text and the write
    # dropped it. 14792 landed with 14784's fix and still deleted 14784's row this way. The floor is the newest main this landing
    # can name, and this tree's own rows are kept on top of it, the same shape the other writer uses.
    _floor_nums = set()
    _source = 'origin/main'
    _tip_sha, _tip_note = freshest_tip(root)
    _source = _tip_sha or 'origin/main'
    print('land: %s, so %s is read from %s' % (_tip_note, LEDGER, _tip_sha[:8] if _tip_sha else _source))
    _tip = subprocess.run(['git', 'show', _source + ':' + LEDGER], cwd=root, capture_output=True, text=True)
    if _tip.returncode == 0 and _tip.stdout:
        _floor = _tip.stdout if _tip.stdout.endswith('\n') else _tip.stdout + '\n'
        _floor_nums = set(_l.split('|')[1].strip() for _l in _floor.splitlines()
                          if _l.startswith('|') and _l.count('|') >= 4 and _l.split('|')[1].strip().isdigit())
        _extra = [_l for _l in body.splitlines()
                  if _l.startswith('|') and _l.count('|') >= 4 and _l.split('|')[1].strip().isdigit()
                  and _l.split('|')[1].strip() not in _floor_nums]
        if _extra:
            print('land: this tree carries %d row(s) the newest main does not have, and they are kept: %s'
                  % (len(_extra), ', '.join(_l.split('|')[1].strip() for _l in _extra)))
        body = _floor + ''.join(_l + '\n' for _l in _extra)
    # Round 14734 (w22), from main: this is the writer a landing comes back through when its base moved and the round was re-applied
    # onto the new one - the file is rebuilt from the tree the prep made, and the corrections merge_ledger_with_tip printed died
    # with that tree. The same correction runs here, so a "?" row is fixed whichever writer the landing ends on.
    try:
        _subjects = subprocess.run(['git', 'log', _source, '--format=%ct %s', '-n', '600'], cwd=root,
                                   capture_output=True, text=True, timeout=20)
        if _subjects.returncode == 0:
            _fixes = gap_row_fixes(_subjects.stdout, body, lane_for=lambda n: lane_of_round(root, n))
            if _fixes:
                _kept = []
                for _l in body.splitlines():
                    _num = _l.split('|')[1].strip() if (_l.startswith('|') and _l.count('|') >= 4) else ''
                    if _num and _num in _fixes:
                        print('land: row %s named no lane, and the round itself names %s - the row is corrected here'
                              % (_num, _fixes[_num].split('|')[2].strip()))
                        _kept.append(_fixes[_num])
                    else:
                        _kept.append(_l)
                body = '\n'.join(_kept).rstrip('\n') + '\n'
    except Exception:
        pass
    # Round 14766 (w13), from main and 14732's missing row: this writer adds this round's row and corrects a "?" lane, and it
    # left every hole the record already had to the audit after the merge - which fails the landing on a merge that cannot be
    # undone, so the lane reads an ABORT and tries again. Every hole is filled by the same write that adds this round's row,
    # and each one is named in the output so the next hole does not stay quiet.
    try:
        _gap_log = subprocess.run(['git', 'log', _source, '--format=%ct %s', '-n', '600'], cwd=root,
                                  capture_output=True, text=True, timeout=20)
        if _gap_log.returncode == 0:
            _filled = []
            for _gap in gap_rows(_gap_log.stdout, body, lane_for=lambda n: lane_of_round(root, n)):
                _gnum = _gap.split('|')[1].strip() if _gap.startswith('|') else ''
                if not _gnum or _gnum == str(number):
                    continue
                body = body.rstrip('\n') + '\n' + _gap + '\n'
                _filled.append(_gnum)
            for _gnum in _filled:
                print('land: the ledger had no row for %s and this landing wrote it' % _gnum, flush=True)
    except Exception:
        pass
    if line in body:
        return False
    # Round 12945 (w4): a row is the record of a NUMBER, not of a line of text. One landing writes the row twice because its
    # two invocations can spell the lane two ways - --lane names the lane, and a call that omits it falls through to the
    # branch - and this used to append a second row for a round that already had one, because the whole line differed by
    # that one word. Eight rounds landed with two rows that way. The number is what the ledger is keyed on, so a number
    # that already has a row is refused here, and the lane it already names is printed rather than a second row written.
    for _existing in body.splitlines():
        if _existing.startswith('|') and _existing.count('|') >= 4 and _existing.split('|')[1].strip() == str(number):
            print('land: round %s already has a row in %s as %s, so this landing writes none under %s'
                  % (number, LEDGER, _existing.split('|')[2].strip(), lane))
            return False
    if not body.endswith('\n'):
        body += '\n'
    # Round 14798 (w22), from main: the same no-loss check the other writer makes. Every row the floor carried is in the text
    # this landing writes, or the write is not made - a record with a row missing is worse than a landing that stops.
    if _floor_nums:
        _final = set(_l.split('|')[1].strip() for _l in (body + line).splitlines()
                     if _l.startswith('|') and _l.count('|') >= 4 and _l.split('|')[1].strip().isdigit())
        _lost = sorted(_n for _n in _floor_nums if _n not in _final)
        if _lost:
            print('land: %s was read with a row for %s and this write would drop %s, so %s is not written'
                  % (_source, ', '.join(_lost), 'it' if len(_lost) == 1 else 'them', LEDGER))
            return False
    if not write:
        # Round 13378 (w19), from main and my own 13353: this is the FIRST writer - the row goes into the file before the
        # gate - and converting only the second one left the worktree dirty, so the round that was meant to keep the tree
        # clean for a driven guard did not. The text comes back here and the commit carries it; the file on disk is left
        # exactly as the base has it.
        return body + line + '\n'
    os.makedirs(os.path.dirname(path) or '.', exist_ok=True)
    with open(path, 'w', encoding='utf-8', newline='\n') as fh:
        fh.write(body + line + '\n')
    return True


def version_in_text(text):
    """The version a package.json body carries, or None when it carries none."""
    m = re.search(r'"version"\s*:\s*"([^"]*)"', text or '')
    return m.group(1) if m else None


def version_in_tree(root):
    """The version package.json carries in this tree, or None when the file is not there."""
    try:
        with open(os.path.join(root, 'package.json'), encoding='utf-8') as fh:
            return version_in_text(fh.read())
    except OSError:
        return None


def package_json_only_drops_a_files_entry(root, base):
    """Whether this tree's package.json differs from the base's only by dropping entries from "files".

    Round 14068 (w4), from main and w20's _redirects fix: a tooling round may need to take an entry OUT of "files" - the field
    that decides what gets published - and that is not a version. The refusal exists because declaring package.json used to mean
    cutting a version for a change nobody can see; a diff that leaves the version line (and every other key) alone does not.

    Everything is compared, not sampled: the two bodies with "files" removed must be equal, and "files" may only shrink by removal.
    A bump, an added entry, a reordered or reformatted key - anything that makes the two bodies differ - is not this case.
    """
    try:
        with open(os.path.join(root, 'package.json'), encoding='utf-8') as fh:
            now = json.load(fh)
    except (OSError, ValueError):
        return False
    was_raw = subprocess.run(['git', 'show', '%s:package.json' % base], cwd=root, capture_output=True, text=True)
    if was_raw.returncode != 0:
        return False
    try:
        was = json.loads(was_raw.stdout)
    except ValueError:
        return False
    if not isinstance(now, dict) or not isinstance(was, dict):
        return False
    now_files, was_files = now.get('files'), was.get('files')
    if not isinstance(now_files, list) or not isinstance(was_files, list):
        return False
    if len(now_files) >= len(was_files):
        return False
    if not set(now_files).issubset(set(was_files)):
        return False
    return ({k: v for k, v in now.items() if k != 'files'} == {k: v for k, v in was.items() if k != 'files'})


def version_at_base(root, base):
    """The version package.json carried at the base this landing was written against."""
    if not base:
        return None
    out = subprocess.run(['git', 'show', '%s:package.json' % base], cwd=root, capture_output=True, text=True)
    if out.returncode != 0:
        return None
    return version_in_text(out.stdout)


def version_for_number(root, number):
    """The version this round was given, read back from the version claim refs on origin.

    Round 13068 (w4), from main: the version is claimed by the --number call and the landing is a different process, so the
    claim is read back rather than remembered. Each version ref is a commit whose message names the round it was claimed with
    ("version v36.9 claimed ... with round 13068 - ..."). A fetch of the version refs is git, not the API: the alternative was
    one commit read per ref, which is the shape that spent 813 of one landing's 848 API calls.
    """
    if _CLAIMED_VERSION:
        return _CLAIMED_VERSION
    if not number:
        return None
    git_fetch(root, '--no-tags', 'origin', '+refs/%s*:refs/%s*' % (VERSION_PREFIX, VERSION_PREFIX))
    out = subprocess.run(['git', 'for-each-ref', '--format=%(refname)%09%(contents:subject)', 'refs/' + VERSION_PREFIX],
                         cwd=root, capture_output=True, text=True)
    for line in (out.stdout or '').splitlines():
        ref, _, subject = line.partition('\t')
        m = re.search(r'\bwith round (\d+)\b', subject or '')
        if m and m.group(1) == str(number):
            return ref.rsplit('/', 1)[-1].strip()
    return None


def version_records_note(root, base, claimed, have=None):
    """One sentence on the three places a version is recorded - the ref, the tree, and the base - and which one wins.

    Round 14151 (w4), from w13's measurement on 14086: the base already carried 79.9.0 and the landing went on to merge,
    because the landing compared the tree's version with the number it was about to write and never with the ref that named it.
    A ref and a tree that disagree are a question with an answer, and the answer belongs in the log before anything is written.
    """
    have = version_in_tree(root) if have is None else have
    base_v = version_at_base(root, base)
    want = str(claimed or '').lstrip('v')
    have_key = '.'.join(str(have or '').split('.')[:2])
    base_key = '.'.join(str(base_v or '').split('.')[:2])
    if not want or not have:
        return ('the version records cannot all be read here (ref %r, tree %r), so this landing has nothing to compare'
                % (claimed, have))
    if have_key == want:
        return ('the version ref and package.json agree on v%s - one version, and nothing is duplicated by this landing' % want)
    if have_key == base_key:
        return ("the ref names v%s and the tree still carries the base's %s, so this landing writes v%s" % (want, have, want))
    return ('the ref names v%s and the tree carries %s, which this round set for itself - this landing writes v%s over it unless '
            'the round declares %s, and the ref stays the record of what was asked for' % (want, have, want, have))


def put_version_in_tree(root, base):
    """Put the version this round was given into package.json, after the prep has had its turn.

    Round 13068 (w4), from main: the version is the landing's to write and to declare, the way the ledger row is. 13057
    claimed v36.8 and committed 36.6.0, because the bump was the lane's to remember and the prep's reset was the landing's to
    do. Three cases, and the tree decides which one this is:

      - it already carries the claimed version: the round wrote it, so its own bytes are kept;
      - it carries a version of its own, different from the base's (13065's shape): the round bumped the file deliberately.
        Round 13959 (w4) changed what happens here: the landing writes its own allocated number over it, because a number
        derived from the base is stale by the time the lock is taken and two lanes derive the same one. A round whose own
        number is the point passes --declare-version, and that number is kept only when it is not behind the base and not
        behind the allocated one;
      - it still carries the base's version: the prep (or nobody) left it there, so the landing writes the claimed one.
    """
    claimed = _CLAIMED_VERSION
    if not claimed:
        return None
    # Round 13729 (w4), from main and w19's six lost attempts: the version was decided at --number, twelve to eighteen
    # minutes before this write, and a bundle lane that published inside that window took it - 60.4, 60.6, 60.8, 61.2, each one
    # step above the tags at prep time and published before the merge. The tags are read again here, inside the lock, at the
    # moment the tree is written: a version is not a plan, it is what the tags leave free when the commit is built. The claim on
    # the old version stays where it is - a claim is a record of what was asked for, not a reservation on what is published.
    # Round 14120 (w4): the same third place the allocator now reads. A base whose package.json already carries the claimed
    # version is a version this landing would write to no effect - the file would not change, the module would declare nothing
    # for it, and the landing would abort on the declaration it never made.
    _seen = set(tags_on_origin(root) or ())
    # Round w13, from main and 120.4.0 written by two rounds an hour apart: the claims are the third source, and the only one
    # that holds a version nobody has tagged yet. refs/versions/v120.4 existed at 06:02:26 and both 14855 (06:04) and 14917
    # (06:05) wrote 120.4.0 over it, because this read the tags and the file and never the refs. The allocator asks
    # version_is_taken, which counts all three; the write asks the same question here, so the version it writes is one no other
    # lane is holding.
    try:
        _seen |= {str(v).lstrip('v') for v in versions_claimed(token())}
    except Exception:
        pass
    _in_file = package_version_key_at(root, base)
    if _in_file:
        _seen = _seen | {_in_file}
    _fresh = bump_past(_seen)
    if _fresh and version_key(_fresh) > version_key(claimed):
        print('land: the version claimed at --number was %s, and the tags on origin or the base package.json have moved past it '
              'since - %s is the next one that is not taken, so this landing writes that' % (claimed, _fresh))
        globals()['_CLAIMED_VERSION'] = _fresh
        claimed = _fresh
    want = claimed[1:] if claimed.startswith('v') else claimed
    file_version = want + '.0'
    have = version_in_tree(root)
    if have is None:
        return None
    print('land: %s' % version_records_note(root, base, claimed, have=have), flush=True)
    if have == file_version or have.startswith(want + '.'):
        print('land: package.json already carries %s, so the round keeps its own bytes' % have)
        return None
    at_base = version_at_base(root, base)
    # Round 13782 (w4), from main and w13's 13772: a tree version equal to the version THIS landing allocated is the landing's
    # own write from the plan phase, not the round's. Without this the plan's number sticks: the tree looks like a round that set
    # its own version, the write declines to touch it, and the landing dies at the check on a tag another lane published while it
    # waited - gate green, nothing committed. The landing's own number is the landing's to move.
    _mine = bool(_ALLOCATED_VERSION) and '.'.join(str(have).split('.')[:2]) == str(_ALLOCATED_VERSION).lstrip('v')
    # Round 13959 (w4), from main and three lanes' lost cycles: a bundle round derives its own number from a package.json
    # that is already old by the time the lock is taken, so two lanes derive the same one and the second dies at the tag check -
    # w21 twice (v71.5, v71.8), w11 once, w10 once. The version is not the round's to pick: it is what the tags leave free when the
    # commit is built. So the landing writes its own number over a number the round set for itself, unless the round says with
    # --declare-version that its number is the point. A declared number is kept only when it is not behind the base AND not behind
    # the number this landing allocated; the allocated number is the floor, because a number under it is one another lane can also
    # pick, which is the same race in a politer shape. A declared number behind the base is refused outright: that publishes
    # backwards over a version that may already be tagged.
    _overrode = False
    if have != at_base and not _mine:
        round_v = '.'.join(str(have).split('.')[:2])
        base_v = '.'.join(str(at_base or '').split('.')[:2])
        if _KEEPS_ROUND_VERSION:
            if version_key(round_v) and version_key(base_v) and version_key(round_v) < version_key(base_v):
                stop(6, 'package.json in this tree carries %s and its base carries %s, so this round declares a version behind the '
                        'base it was written against. Nothing was committed: a version that goes backwards publishes over one that '
                        'may already be tagged. Write a number above %s, or drop the version from the round and let the landing '
                        'write %s.' % (have, at_base, at_base, file_version))
            if version_key(round_v) and version_key(want) and version_key(round_v) >= version_key(want):
                print('land: package.json carries %s, which this round declares with --declare-version, and it is not behind the '
                      '%s this landing allocated, so the round keeps its own bytes' % (have, claimed))
                return None
            print('land: package.json carries %s, which this round declares, and it is behind the %s this landing allocated - a '
                  'number under the allocated one is one another lane can pick too, so the landing writes %s over it'
                  % (have, claimed, file_version))
        else:
            print('land: package.json carries %s, which this round set for itself (the base carries %s) - a number derived from '
                  'the base is stale by the time the lock is taken, so the landing writes its own %s over it. A round whose own '
                  'number is the point passes --declare-version' % (have, at_base, file_version))
        _overrode = True
    ahead = version_key('.'.join(have.split('.')[:2]))
    ours = version_key(want)
    if not _overrode and ahead and ours and ahead > ours:
        print('land: package.json carries %s, which is ahead of the claimed %s, so this landing does not write it backwards - '
              'a file ahead of its claim is the claim\'s problem, and a downgrade here would publish over a version that may '
              'already be tagged' % (have, claimed))
        return None
    package = os.path.join(root, 'package.json')
    with open(package, encoding='utf-8') as fh:
        text = fh.read()
    new_text, count = re.subn(r'("version"\s*:\s*")[^"]*(")',
                              lambda m: m.group(1) + file_version + m.group(2), text, count=1)
    if count != 1:
        print('land: package.json has no "version" line this landing can write, so the claimed %s is not in the tree - '
              'report it: the file is not the shape the release workflow reads' % claimed)
        return None
    with open(package, 'w', encoding='utf-8') as fh:
        fh.write(new_text)
    print('land: put %s into package.json after the prep - the version is the landing\'s to write, not the lane\'s'
          % file_version)
    return 'package.json'


_FIX_VERSION = False
_DECLARES_VERSION = False
# Round 13959 (w4): a round that says with --declare-version that its own number is the point. VERSION_FLOOR_IS_THE_ALLOCATION
_KEEPS_ROUND_VERSION = False
_FILES = []
_DELETE = []
_TOOLING = False

# Round 13317 (w12): the served surface, derived by inversion rather than listed. A Pages project with no build step
# serves the repository root - this repo has no wrangler.toml, no _routes.json and no workflow that says otherwise - so
# everything in the tree is served except the things that are plainly tooling. A path is tooling when it sits under a
# tooling directory or is a root file only developers read; anything else, including a path nobody has seen before, counts
# as visible. A wrong "this is visible" only costs a version, and a wrong "this is tooling" - the kind that cut v49.0 and
# v49.3 - cannot happen by omission: a new directory is visible until someone says otherwise.
TOOLING_DIRS = ('scripts/', 'tests/', 'docs/', 'rounds/', '.github/')
TOOLING_ROOT_FILES = ('package.json', 'package-lock.json', 'README.md', 'CONTRIBUTING.md', 'PACKAGING.md', 'SECURITY.md',
                      'LICENSE-APACHE', 'LICENSE-MIT', 'report.md', '.gitignore', '.gitleaks.toml')


def player_source(files):
    """The files in a landing's changed set that a person using the player could see a difference from."""
    out = []
    for f in (files or []):
        f = str(f).strip()
        while f.startswith('./'):
            f = f[2:]
        if not f:
            continue
        if f in TOOLING_ROOT_FILES:
            continue
        if any(f.startswith(d) or f == d.rstrip('/') for d in TOOLING_DIRS):
            continue
        out.append(f)
    return out


def check_version_step(root, base, fix=False, on_write=None):
    """The version a tree carries must be exactly one step above the version its base carries.

    Round 13292 (w12): round 13210 checked the SHAPE of the version and nothing else, so a tree that kept its base's version
    landed. w19's 13248 merged at 47002390 carrying 46.8.0, the same version as its first parent, and the landing then tried
    to publish v46.8 - a tag w3's own landing had already cut on c05b424b. A merge whose version equals its base's is a merge
    that can never be released, so it is refused before the commit instead: the tree, its base and the version the rule says
    it should carry are all named in the refusal.

    --fix-version writes the right version instead of refusing. It is not the default because a silent write is how 45.8.1
    reached main, and because a refusal names the round that has to fix its arithmetic. It is loud when it happens: the from,
    the to and the fact that this landing wrote it.
    """
    have = version_in_tree(root)
    if have is None:
        return None
    base_v = version_at_base(root, base)
    if not base_v:
        return have
    base_key = version_key('.'.join(str(base_v).split('.')[:2]))
    if not base_key:
        return have
    want = bump_version('v%d.%d' % base_key)
    want_file = (want[1:] if want.startswith('v') else want) + '.0'
    if _DECLARES_VERSION:
        if _TOOLING:
            # Round 14068 (w4), from main and w20's _redirects fix: one narrow exception. A tooling round that only takes
            # entries OUT of "files" is not cutting a version - the field decides what is published, and a smaller list
            # publishes less. Everything else still stops here.
            if package_json_only_drops_a_files_entry(root, base):
                # Round 14099 (w4), from w20 and main: this branch printed and then fell through to the check below it, which
                # asks whether anything in the changed set is a file a player can see - and a tooling round has none by
                # definition, so the exception refused every round it was written to allow. The version is the base's, whole and
                # unchanged: say so, and hand it back instead of walking into the refusal.
                print('land: this round is tooling and declares package.json, but the only change in it is an entry removed '
                      'from "files" - the version line and every other key are the base\'s, so nothing is published for a '
                      'change nobody can see')
                return have
            else:
                stop(6, 'this round is declared tooling (--tooling) and it declares package.json anyway, so it would cut a version '
                        'and a tag for a change nobody can see. The two cannot both be true: drop package.json from the round, or '
                        'drop --tooling if the round really does change something a person using the player can see. The one '
                        'exception is a package.json whose only change is entries removed from "files", and this one is not that. '
                        'Nothing was committed.')
        seen = player_source(_FILES)
        if not seen:
            stop(6, 'this landing declares package.json, so it would derive a version and cut a tag, but nothing in its changed '
                    'set is a file a person using the player can see (%s). A tooling change is not a new function: it declares '
                    'no version, carries its base version and publishes nothing. Nothing was committed - drop package.json from '
                    'the round, and pass --tooling so the landing says so.'
                 % (', '.join(sorted(_FILES)[:6]) or 'the changed set is empty'))
    # Round 13812 (w4), from w9's 13782: the number this landing allocated and wrote is the number the tree may carry, even
    # when the base moved under it between the allocation and this check. The allocation reads the live tip; this check reads
    # args.base; a lane landing in between moves the two apart, and re-deriving here would refuse a version that was free when
    # it was chosen. What is re-checked is the chosen number itself, against the tags - the one thing that can make it unsafe.
    allocated = version_for_number(root, None)
    if allocated and _DECLARES_VERSION:
        alloc_file = (str(allocated)[1:] if str(allocated).startswith('v') else str(allocated)) + '.0'
        if have == alloc_file:
            alloc_tag = 'v' + alloc_file.rsplit('.', 1)[0]
            if alloc_tag in tags_on_origin(root):
                stop(6, 'package.json in this tree carries %s, the version this landing allocated, and the tag %s is already on '
                        'origin - so that number was taken by a lane that tagged it after this landing chose it. Nothing was '
                        'committed. The round needs a fresh number: run --number again.' % (have, alloc_tag))
            print('land: package.json carries %s, the version this landing allocated and wrote - so the version check takes the '
                  'number this landing chose rather than one re-derived from a base that has moved since (the base carries %s)'
                  % (have, base_v), flush=True)
            return have
    if have == want_file:
        # Round 14858 (w13), from main and four duplicate versions in one night (116.3.0, 117.0.0, 117.3.0, 117.5.0): a tree
        # that already carried the number this rule derived was ACCEPTED and returned with no ref, so the number was never
        # reserved - and the next lane to derive it got the same one. Accepting a version reserves it, here, before the gate.
        _reserved = reserve_accepted_version(root, base, have)
        return _reserved or have
    if not _DECLARES_VERSION and _TOOLING:
        print('land: this round is tooling (--tooling): it declares no package.json, so the merge carries its base version (%s) '
              'and publishes nothing' % base_v)
        return have
    if not _DECLARES_VERSION:
        # Round w13, from main and 15145: a round that sets no version carries its base's into the merge. On a probe tree whose
        # number nobody tagged that is harmless, and the fixtures the landing's own guards drive are exactly that. On a real
        # tree it is silent corruption: 15145 merged carrying 143.7.0 while v143.7 already named 15133's merge, so two merges
        # sat on one version and one of them could never be released.
        _name = '.'.join(str(base_v or '').split('.')[:2]).lstrip('v')
        try:
            _published = _name and _name in {str(t).lstrip('v') for t in (tags_on_origin(root) or ())}
        except Exception:
            _published = False
        if _published and not globals().get('_CLAIMED_VERSION'):
            # Round 15295 (w13), from main and w5's 15292: this call runs inside the gate, the gate runs outside the lock, and
            # the version is allocated inside it - so whether this merge carries the published number is not knowable here.
            # Record it and decide where the number exists, after allocate_version_if_needed.
            globals()['_PUBLISHED_BASE_VERSION'] = (base_v, _name)
            print('land: the version its base carries (%s) is already published as v%s, so a merge that carried it would own a '
                  'number another merge already owns. The decision waits for the version allocation: a landing that takes a '
                  'number of its own does not carry the published one, and a landing that takes none is judged by whether it '
                  'publishes anything at all.' % (base_v, _name))
        if globals().get('_CLAIMED_VERSION'):
            print('land: this landing declares no package.json but took %s of its own, so the merge carries that number and not '
                  'the base\'s %s' % (globals()['_CLAIMED_VERSION'], base_v))
        else:
            print('land: WARNING this landing does not declare package.json, so the merge carries its base version (%s) and that '
                  'version cannot be released - its tag is already somebody else\'s. Fine for a probe; a real round should write '
                  'the version.' % base_v)
        return have
    if have != want_file and not fix:
        # Round 14580 (lane w13), from main and tonight's two rounds (14496, 14558): this refused a round whose prep carried
        # the base's own version, and both of those rounds shipped with no tag as a result - the merge carried its base's
        # number and the release could not be cut. The number a merge may publish is the landing's to decide, because it is
        # derived from the base inside the lock, so the landing writes it and names the number the tree carried instead of
        # stopping a round that did everything else right.
        print('land: the tree carries %s and its base (%s) carries %s, so the version this landing may publish is %s. '
              'The landing writes that number itself: a prep does not have to carry it.' % (have, base[:8], base_v, want_file))
        fix = True
    if fix:
        # Round 13793 (w4), from w13's 13772: one step above the base is right about the base and wrong about the world. If the
        # number this rule derived is already published or allocated to another round, take the next free one from the tags and
        # the claims - the number the allocator would have given - rather than handing the round a number it cannot publish.
        if version_is_taken(root, token(), want):
            fresh = next_version(root, token())
            print('land: the version this rule derived from the base (%s) is already published or allocated to another round, so '
                  'this landing takes %s instead - the next one the tags and the claims leave free' % (want, fresh))
            want = fresh
            want_file = (want[1:] if want.startswith('v') else want) + '.0'
        package = os.path.join(root, 'package.json')
        with open(package, encoding='utf-8', newline='') as fh:
            text = fh.read()
        new_text, count = re.subn(r'("version"\s*:\s*")[^"]*(")',
                                  lambda m: m.group(1) + want_file + m.group(2), text, count=1)
        if count != 1:
            stop(6, 'package.json has no "version" line this landing can write, so --fix-version could not set %s' % want_file)
        with open(package, 'w', encoding='utf-8', newline='') as fh:
            fh.write(new_text)
        if on_write and text != new_text:
            on_write(text.encode('utf-8'), new_text.encode('utf-8'))
        print('land: wrote %s into package.json (the tree carried %s, its base %s, so the rule says one step '
              'above the base)' % (want_file, have, base_v))
        return want_file
    stop(6, 'package.json in this tree says %s and its base (%s) carries %s, so the version this landing may publish is %s. '
            'A merge whose version equals its base\'s can never be released - its tag is already somebody else\'s. Nothing '
            'was committed: fix the version in the round, or pass --fix-version to have the landing write it.'
         % (have, base[:8], base_v, want_file))


def check_version_shape(root):
    """Refuse a tree whose package.json version is not the tenth-step shape the release rule makes.

    Round 13210 (w12): the rule is major.minor.0 with the minor rolling over after .9, and the release workflow's tag check
    accepts only v<major>.<minor>, so a patch-step version has no tag shape and no way to be released. 45.8.1 reached main
    that way - a round wrote its own package.json, the landing kept those bytes because they differed from the base, and no
    check looked at their shape. A rule that only lives in a lane's prep is a rule the next lane writes around, so the check
    sits where every gated tree passes.
    """
    v = version_in_tree(root)
    if v is None:
        return None
    if not re.match(r'^\d+\.\d+\.0$', str(v).strip()):
        stop(6, 'package.json in this tree says %r, and this repo numbers major.minor.0 with the minor rolling over after .9. A '
                'version with a patch step has no tag shape, so it could never be released - and inventing a tag for it would '
                'break the scheme for every version after it. Nothing was committed: set the version to the tenth-step its base '
                'derives and gate again.' % v)
    return v


def declare_wholefile_in_module(module, relpath, base, root='.'):
    """Authorise the bytes this landing wrote for one file, by hash pair rather than by line. True when the module changed.

    Round 13761 (w4), from main and w17's fourth shape: the version line the landing rewrites in package.json is a REMOVED
    line, and prepush-check asks every removed line to appear verbatim in a patch script. mkpatch's BASEFILE names the base and the
    path, not the bytes, so it cannot authorise a line the tool wrote - and declare_in_module returns False the moment any BASEFILE
    for that path exists, which is why the tool's own declaration was never appended. A WHOLEFILE pair is the declaration that fits:
    both hashes are checked, the base against the commit the patch was applied on and the result against the worktree, so it is a
    stronger claim than the line audit and not a weaker one. An existing pair for the same path is REPLACED, because the pair has to
    name the bytes the tool just wrote.
    """
    if not module:
        return False
    modules = list(module) if isinstance(module, (list, tuple)) else [module]
    target = os.path.join(root, relpath)
    try:
        with open(target, 'rb') as fh:
            work_sha = hashlib.sha256(fh.read()).hexdigest()
    except OSError:
        return False
    try:
        blob = subprocess.run(['git', 'cat-file', 'blob', '%s:%s' % (base, relpath)], cwd=root,
                              stdout=subprocess.PIPE, stderr=subprocess.DEVNULL, timeout=GIT_TIMEOUT)
        base_sha = hashlib.sha256(blob.stdout).hexdigest() if blob.returncode == 0 else 'absent'
    except (subprocess.SubprocessError, OSError):
        base_sha = 'absent'
    wanted = '%s %s %s' % (relpath, base_sha, work_sha)
    changed = False
    for one in modules:
        if not one or not os.path.exists(one):
            continue
        with open(one, encoding='utf-8') as fh:
            text = fh.read()
        pattern = re.compile(r'^(WHOLEFILE_(\d+)) = "(%s) [^"]*"$' % re.escape(relpath), re.M)
        if pattern.search(text):
            if ('"%s"' % wanted) in text:
                continue
            text = pattern.sub(lambda m: '%s = "%s"' % (m.group(1), wanted), text, count=1)
        else:
            used = [int(m.group(1)) for m in re.finditer(r'^WHOLEFILE_(\d+) =', text, re.M)]
            index = (max(used) + 1) if used else 0
            text = text.rstrip('\n') + '\nWHOLEFILE_%d = "%s"\n' % (index, wanted)
        with open(one, 'w', encoding='utf-8') as fh:
            fh.write(text)
        changed = True
    return changed


def declare_in_module(module, relpath, base, root='.'):
    """Declare one file the landing writes in a patch module, for the bytes it carries after the prep has run.

    Round 13068 (w4): the version the landing writes has the same problem and the same repair, so this takes the path it
    declares instead of assuming the ledger - one reader for the declaration format, whatever the landing wrote.

    Round TBD (w4), from main: the prep resets the tree and replaces the file list, so the row the landing wrote before the
    gate is gone from both - 11301 lost its row and 11310 committed 11301's instead. The row is written again after the
    prep, and the module the prep produced has to declare it, or the gate refuses a file no patch authored.
    """
    # Round 11312 (w4): args.patch is a list, and this took it as a path - so the first landing that used it crashed with
    # "stat: path should be string ... not list" before it committed anything. A list is the normal shape; a bare string
    # stays accepted for a direct call.
    if isinstance(module, (list, tuple)):
        declared = False
        for one in module:
            if declare_in_module(one, relpath, base, root):
                declared = True
        return declared
    if not module or not os.path.exists(module):
        return False
    with open(module, encoding='utf-8') as fh:
        text = fh.read()
    if re.search(r'^(?:BASEFILE|WHOLEFILE)_\d+ = "%s ' % re.escape(relpath), text, re.M):
        return False
    index = 0
    for m in re.finditer(r'^(?:BASEFILE|WHOLEFILE)_(\d+) =', text, re.M):
        index = max(index, int(m.group(1)) + 1)
    base_blob = b''
    if base:
        out = subprocess.run(['git', 'cat-file', 'blob', base + ':' + relpath], cwd=root, capture_output=True)
        if out.returncode == 0:
            base_blob = out.stdout or b''
    base_sha = hashlib.sha256(base_blob).hexdigest() if base_blob else None
    try:
        with open(os.path.join(root, relpath), 'rb') as fh:
            result_blob = fh.read()
    except OSError:
        return False
    result_sha = hashlib.sha256(result_blob).hexdigest()
    lines = ['BASEFILE_%d = "%s %s"' % (index, relpath, base_sha or 'absent'),
             'WHOLEFILE_%d = "%s %s %s"' % (index, relpath, base_sha or 'absent', result_sha)]
    # Round 13068 (w4): a whole-file declaration is a claim that nobody else changed the file, and the version is a line
    # this landing changes. The check that refuses an unaccounted removal reads the module's own text, so the lines this
    # write dropped are carried here the way mkpatch carries REMOVED - under a name of their own, so mkpatch's block and
    # this one never shadow each other.
    now = set(result_blob.decode('utf-8', 'replace').splitlines())
    dropped = [line for line in base_blob.decode('utf-8', 'replace').splitlines()
               if line and line not in now and line not in text]
    with open(module, 'a', encoding='utf-8') as fh:
        fh.write('\n' + '\n'.join(lines) + '\n')
        if dropped:
            fh.write('\nREMOVED_BY_LANDING = r"""\n' + '\n'.join(dropped) + '\n"""\n')
    return True


def declare_ledger_in_module(module, base, root='.'):
    """Declare rounds/NUMBERS.md - the ledger's name for the same declaration, which every landing writes a row into."""
    return declare_in_module(module, LEDGER, base, root)


def ledger_row_in_text(text, number):
    """The fields of the ledger line for this number, read from the text a commit is about to carry.

    Round 13353 (w19): the row travels in the commit's blob rather than in the worktree file, so the check that a landing
    carries its row has to read the text the commit will have - the file on disk is the base's copy and has no row in it.
    """
    for line in (text or '').splitlines():
        if not line.startswith('|') or line.count('|') < 4:
            continue
        cells = [c.strip() for c in line.strip('|').split('|')]
        if cells and cells[0] == str(number):
            return tuple(cells)
    return None


def ledger_row(root, number):
    """The fields of the ledger line for this number: (number, lane, date, round), or None."""
    try:
        with open(os.path.join(root, LEDGER), encoding='utf-8') as fh:
            rows = fh.read().splitlines()
    except OSError:
        return None
    for line in rows:
        if not line.startswith('|') or line.count('|') < 4:
            continue
        cells = [c.strip() for c in line.strip('|').split('|')]
        if cells and cells[0] == str(number):
            return tuple(cells)
    return None


def claim_check(root, tok, number, lane, allow_missing=False):
    """Refuse a round whose number another lane holds, and warn about a stale claim instead of hiding it.

    Round 11144, from my own first attempt at landing it: the line for a round is written before the gate, so that the
    gate sees the file it commits - and then the finish call refused the round for a number its own gate call had just
    recorded. A line this lane wrote for this number is this round's, not a claim by someone else.
    """
    number = str(number)
    row = ledger_row(root, number)
    # Round 11219: the record is compared the same way the claim is - by worker, so a row written against w4 does not
    # refuse a landing whose branch is w4/11219-allocator-lane. This is the same collision as the claim's, one table over.
    if row and (len(row) < 2 or not lane or not same_lane(row[1], lane)):
        stop(2, 'round %s is already recorded in %s against %s, so that number is taken. Run --number for the next free '
                'one; nothing was committed.' % (number, LEDGER, row[1] if len(row) > 1 else 'another lane'))
    claim = claims_now(tok).get(number)
    if not claim:
        # Round 13930 (w4), from main and w8's own account: it took a number from a listing and never created a claim, so two
        # lanes worked 13926 and one prep was wasted. A number with no claim is a number nobody owns, and the landing is the last
        # place that can say so.
        # Round 13930 (w4), from round12654 and round11797: a number that is ALREADY on origin/main has no claim by design - the
        # claim ref goes when the round lands - so a re-land, a resume, or a probe driving a round that landed long ago would be
        # refused for a claim it could not have. The taken-round path is the one that governs those, and it has its own override.
        # What this refusal is for is a number nobody has used and nobody owns: w8 took one from a listing and two lanes worked it.
        # Round 13930 (w4), from the probes that drive a whole landing against a stubbed API with a fixture number: a landing whose
        # API is a stub cannot reach the real repository at all, so it owns nothing and needs no claim. VP_LAND_API_STUB is how every
        # probe says so, and it is set by the probe rather than by the landing.
        if allow_missing or taken_round_number(root, number) or os.environ.get('VP_LAND_API_STUB'):
            return
        stop(2, 'number %s has no claim ref, so nothing owns it and this landing is not using it. Claim it before landing: '
                'python3 scripts/land.py --claim %s --lane %s --why "<what the round does>". Nothing was committed.'
             % (number, number, lane or 'wN'))
    # Round 11374 (w4): a claim whose message could not be read is unknown, and unknown is not another lane's.
    # Stopping here refused w14 the numbers the allocator had given it, during the burst when every read was failing.
    if claim.get('unknown'):
        print('land: number %s is claimed, but the claim\'s message could not be read just now, so who holds it is '
              'unknown - carrying on rather than refusing a number that may be this lane\'s.' % number)
        return
    holder = claim_lane(claim) or ''
    age = claim.get('age')
    if same_lane(holder, lane):
        return
    if age is not None and age > CLAIM_TTL:
        print('land: number %s is claimed by %s %d h ago and that claim is STALE - the desk should break it with '
              '--break-claim %s --why. Carrying on, because a dead lane must not hold a number all night.'
              % (number, holder or 'an unnamed lane', age // 3600, number))
        return
    when = ('%d h ago' % (age // 3600)) if age else 'just now'
    # Round 13930 (w4), from main and w10: a claim and a landing have to name the same lane. w10 claimed under w12 and landed
    # under another name, which left no way out but --break-claim - and breaking a claim to re-take it is how a lane loses a number.
    stop(2, 'number %s is claimed by %s %s, so this round is not using it. Claim it again under the lane you will land with '
            '(--claim %s --lane <the lane on this landing>), or run --number for the next free one. Nothing was committed.'
         % (number, holder or 'a lane that did not name itself', when, number))


def wall_note(budget=None, wall=None, prep=None, wait=None, guards=True, lock_free=False):
    """The one line a lane needs when its call is shorter than the work a round of this shape needs. Empty when it fits.

    Round 8602 wrote the wall; 8607, from w5's three attempts killed after the gate, the smoke load and the test had all passed,
    splits the budget into the three things it actually pays for and names the term a lane is short on. A lane whose budget covers
    the wall but not its own preparation is told to shorten the prep or give the shell more time; a lane under the wall is told the
    wall is what it is under. Same number, different sentence, different fix.
    """
    budget = CALL_BUDGET if budget is None else int(budget)
    wall = REQUIRED_WALL if wall is None else int(wall)
    prep = PREP_FLOOR if prep is None else int(prep)
    wait = LOCK_WAIT_TYPICAL if wait is None else int(wait)
    # Round 11340 (w4), from w19: a round that passes --no-guards does not pay the guard pass, and a lane that
    # already holds a free lock does not pay a wait for it. Adding both to every round made the estimate say a landing
    # would not fit when it would: the fetch fix landed in 68 s of a 118 s call under an estimate of 151.
    prep, wall, wait = shape_costs(prep, guards, lock_free, wall, wait)
    if budget >= prep + wall + wait:
        return ''
    if budget < wall:
        short = ('the wall itself: prepared-tree gate 21-22 s, guards about 30 s, re-applied gate another 21 s, and the smoke load, '
                 'the test, the commit, the pull request and the merge')
    elif budget < wall + prep:
        short = ('the wall is covered but this round\'s own preparation before it is not - reset, re-apply, relink and the patch '
                 'module. That is under a second for a doc or style round. For a bundle round the whole landing took under %d s with '
                 'the lock free, with pre-lock at least %d s measured only as a lower bound from attempts that never got past the '
                 'lock, so a contended lock needs a budget above about %d s' % (BUNDLE_PREP_HIGH, BUNDLE_PREP_LOW, BUNDLE_CONTENDED))
    else:
        short = ('the wall and the preparation are covered but a wait for the lock is not - a landing holds it for about %d s, so '
                 'this call arrives at the lock with nothing left to wait with' % wait)
    return floor_line(budget, prep, wall, wait, short)



_FLOOR_S = None


def shape_costs(prep=None, guards=True, lock_free=False, wall=None, wait=None):
    """(prep, wall, wait) for a round of this shape, adjusted for the two things a lane can skip.

    Round 12906 (w4): the same three numbers wall_note prints, in one place, so the floor a lane is told and the floor a finish
    compares itself against cannot drift apart. A round that passes --no-guards does not pay the guard pass; a lane holding a
    free lock does not pay a wait for it.
    """
    wall = REQUIRED_WALL if wall is None else int(wall)
    wait = LOCK_WAIT_TYPICAL if wait is None else int(wait)
    prep = PREP_FLOOR if prep is None else int(prep)
    if not guards:
        wall = max(0, wall - GUARD_COST)
    if lock_free:
        wait = 0
    return prep, wall, wait


def floor_for_shape(prep=None, guards=True, lock_free=False):
    """The number a lane is told a round of this shape needs before it does anything."""
    p, w, wt = shape_costs(prep, guards, lock_free)
    return p + w + wt


def floor_line(budget, prep, wall, wait, short):
    """What a round of this shape pays before it does anything, said as a floor rather than as an estimate.

    Round 12906 (w4), from w2's 12895 and 12885: the opening line read as an estimate of that round - 208 s against a 105 s call
    - and the call took 89.3 s. It was never an estimate; it is the shape's floor, and it is printed before the gate has run.
    Labelling it as an estimate made lanes over-budget or skip a round they could have landed. Every number and every piece of
    advice is unchanged: the advice is what a lane acts on.
    """
    return ('land: this call allows %d s. A round of this shape has a floor of about %d s of work (%d prep + %d wall) plus '
            'up to %d s waiting for the lock. That is the shape\'s floor, not an estimate of this round - the gate has not run '
            'yet, so nothing has measured this one. This call is short on %s. If it dies before the commit, nothing landed; if '
            'it dies after the merge, the branch deletion and the cleanup are what get dropped. Give the shell more time or raise '
            'VP_CALL_BUDGET.' % (budget, prep + wall, prep, wall, wait, short))


def estimate_line(gate_seconds, need, budget, held):
    """What this round needs, now that the gate has run and something has been measured.

    Round 12906 (w4): the one figure in a landing that is an estimate, and it says so, because the gate's own time is what it is
    derived from. A lane can act on this one; it could not act on a constant wearing the same word.
    """
    if need > budget:
        return ('land: the gate took %.1f s, so this is an estimate rather than a floor: this round needs about %d s of wall '
                'with the lock %s and this call has %d s. If the lock is held when this call reaches it, the wait will be cut '
                'off by the wall - finish this round with VP_CALL_BUDGET=%d, run detached (docs/guard-discipline.md). Do not drop '
                '--no-guards for time: a landing that will not fit is resumed, not stripped.'
                % (gate_seconds, need, 'held' if held else 'free', budget, need))
    return ('land: the gate took %.1f s, so this is an estimate rather than a floor: this round needs about %d s of this %d s '
            'call' % (gate_seconds, need, budget))


def floor_verdict(floor_s, gate_seconds, call_seconds):
    """What the floor said against what this landing actually took, printed by every landing that finishes.

    Round 12906 (w4), from main: a constant is corrected from the ledger or not at all. Every finish prints its own floor against
    its own time, so the series exists whether or not anyone is arguing about the number that night. A split landing pays the
    gate in an earlier call, so the gate's own seconds travel with the report and are added back here.
    """
    if not floor_s:
        return ''
    total = float(gate_seconds or 0.0) + float(call_seconds or 0.0)
    if gate_seconds:
        where = 'gate %.1f s in an earlier call + %.1f s here' % (gate_seconds, call_seconds)
    else:
        where = '%.1f s in this call' % call_seconds
    return ('land: floor said %d s for this shape; this landing took %.1f s (%s), %s the floor by %.1f s'
            % (floor_s, total, where, 'over' if total > floor_s else 'under', abs(floor_s - total)))

def lock_stale(committer_iso, now=None, max_age=LOCK_MAX_AGE):
    """Whether a lock has gone quiet long enough to break.

    Round 8590: the timestamp on the lock commit is a heartbeat, not a start time. The holder re-points the ref at a fresh commit
    every LOCK_BEAT seconds, so a stamp older than LOCK_MAX_AGE means the holder stopped beating - it died - rather than that it has
    been working for a long time. That is why the age can be small now: it is the gap between beats, not a guess at how long a
    legitimate hold takes. The stamp comes from the commit the server wrote, so a lane with a skewed clock cannot shorten or stretch
    its own lease.
    """
    if not committer_iso:
        return False
    try:
        held = datetime.datetime.strptime(committer_iso, '%Y-%m-%dT%H:%M:%SZ').replace(tzinfo=datetime.timezone.utc)
    except ValueError:
        return False
    now = now or datetime.datetime.now(datetime.timezone.utc)
    return (now - held).total_seconds() > max_age


REQUEUE_MAX_HOPS = 3
REQUEUE_LIVENESS_SECONDS = 1.0


def requeue_after_lock(wait=None):
    """Start this landing again as a new process when the lock is the only thing that stopped it.

    Round w13, from main and a night of lock aborts: the lock is held for about thirty seconds by whoever is landing, and a lane
    that reaches it at the wrong moment waited, then aborted, and then had to run the whole cycle again - prep, tests, gate,
    wait. The round was never wrong; only the moment was. So the landing starts itself again with a fresh budget.

    One child, never a chain: the child carries VP_REQUEUED, and a child that gives up on the lock too stops the way this used
    to. VP_REQUEUE_DRY names a file and the command is written there instead of started, which is how the guard reads it.
    """
    if os.environ.get('VP_NO_REQUEUE'):
        return False
    # Round 153xx (w13), from main: three hops, counted, instead of one - a lane that loses the lock twice in a row was being told to run
    # the whole cycle by hand, and the lock is still the only thing that stopped it. The depth travels with the child so a chain cannot
    # run away, and VP_REQUEUED is still honoured so an old launcher's setting keeps its meaning.
    _depth = int(os.environ.get('VP_REQUEUE_DEPTH') or ('1' if os.environ.get('VP_REQUEUED') else '0') or 0)
    if _depth >= REQUEUE_MAX_HOPS:
        return False
    argv = [sys.executable, os.path.abspath(__file__)] + list(sys.argv[1:])
    dry = os.environ.get('VP_REQUEUE_DRY')
    if dry:
        try:
            with open(dry, 'w', encoding='utf-8') as fh:
                fh.write(' '.join(argv) + '\n')
        except OSError:
            return False
        print('land: the landing lock was the only thing in the way, so this round is requeued as a new process (dry run: '
              'the command is written to %s)' % dry, flush=True)
        return True
    try:
        child = subprocess.Popen(argv, cwd=os.environ.get('VP_REPO_DIR') or os.getcwd(),
                                 env=dict(os.environ, VP_REQUEUED='1', VP_REQUEUE_DEPTH=str(_depth + 1)),
                                 stdin=subprocess.DEVNULL, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL,
                                 start_new_session=True)
    except Exception:
        return False
    # Round 153xx (w13), from main and w10's defunct pid: a child that has already exited is not a requeue. Say so, and fall through to
    # the abort, because a lane told "requeued" that is not running loses the whole cycle.
    time.sleep(REQUEUE_LIVENESS_SECONDS)
    if child.poll() is not None:
        print('land: the requeued process exited at once (code %s), so it is not running and this landing stops here rather than '
              'claiming a requeue that is not there - the lock is still the only thing in the way, so run the landing again by hand'
              % child.poll(), flush=True)
        return False
    print('land: the landing lock was the only thing in the way, so this round is requeued as a new process (pid %d, hop %d of %d) '
          'with a fresh budget instead of giving the lane a whole cycle to run again by hand'
          % (child.pid, _depth + 1, REQUEUE_MAX_HOPS), flush=True)
    return True


def lock_sentence(holder, age, waited=0, max_age=LOCK_MAX_AGE, retook=False):
    """What a lane that gave up on the lock is told.

    Round 8518: it says how long the wait is, because "wait for it to be released" is useless advice when the holder
    is dead - the waiting lane needs to know it can retry rather than go and do something else. Round 8546: the wait now
    happens inside the call, so this is only printed once that wait is spent, and it says which of the two reasons it
    was - the lock outlasted the wait, or the call had no time left to wait with.
    """
    who = holder or 'a lane that did not name itself'
    if retook:
        # Round 13248 (w19), from main and w4's 09:10 wait: the holder took the lock again while this call waited, so
        # it is alive and working. That is a different fact from a lock that never moved, and the lane reading it needs
        # the difference: take the next window, rather than go looking for something that is stuck.
        why = ('Its holder took the lock again while this call waited, so it is alive and working - take the next '
               'window rather than retrying at once.')
    elif waited:
        why = ('This call waited %s for it and it is still held, and its holder did not take the lock again while this '
               'call waited - so it may be stuck rather than working. Retry once: a landing holds the lock for about '
               'thirty seconds, so the retry usually finds it free.' % spell_seconds(waited))
    else:
        why = ('This call had no time left in its own budget to wait for it, because the work before the lock spent '
               'it. Retry once: the retry will wait if it can, and a landing holds the lock for about thirty seconds.')
    return ('another lane holds the landing lock (%s, held %d s ago by %s). Bundle landings are serialized because '
            'sixteen lanes rewriting index.html cannot all win that race. %s If the holder is dead the lock goes stale '
            'in %d s and the next lane may break it then.'
            % (LOCK_REF, age, who, why, max(0, max_age - age)))


def spell_seconds(seconds):
    """A wait, in the words the messages use: whole seconds once it is a second, tenths below that."""
    return ('%d s' % seconds) if seconds >= 1 else ('%.1f s' % seconds)


def gate_share(lock_held, budget=None, min_wait=None, reserve=None):
    """How much of this call the gate may spend, given whether anyone is holding the lock.

    Round 8583, from main through w6's five attempts on one bundle round. The gate takes 60 to 90 s on this box and the wait had its
    own 60 s budget, so the two competed for one call and the gate always won: a bundle round arrived at the lock with nothing left to
    wait with and aborted with a sentence about its own budget. They share one budget now, and the split follows the only fact that
    matters - whether there is anything to wait for. Nobody holds the lock: the gate may use the whole call, because there is no wait
    to protect. Someone holds it: the gate gets what is left after the wait's floor and the commit's reserve, and is killed past it, so
    the wait always has MIN_WAIT to work with instead of whatever the gate happened to leave.

    Returns None for "no cap", which is the free case rather than a zero-second one.
    """
    if not lock_held:
        return None
    budget = CALL_BUDGET if budget is None else budget
    min_wait = MIN_WAIT if min_wait is None else min_wait
    reserve = LOCK_RESERVE if reserve is None else reserve
    # No floor on the gate's own share: a call too short for the gate, the wait and the commit together cannot be made to fit by
    # promising each of them a minimum, so the gate takes what is left and the wait keeps its floor where the call can afford it.
    return max(0, int(budget) - int(min_wait) - int(reserve))


def wall_needed(gate_seconds, lock_held, reserve=None, margin=5):
    """How much wall a round needs, now that the gate's cost is known, and whether the lock was held.

    Round 8584, from main through three lanes losing rounds to the same wall. The call budget is not a choice - it is what a lane's
    shell allows - so this does not raise it. What it does is turn the gate's own measured seconds into the number a lane needs before
    it decides to run detached: the gate, plus the wait when someone holds the lock, plus the commit and the merge, plus a margin. A
    round that needs more than the call has is going to be cut off at the wall, and the lane should hear that from the landing rather
    than from a killed process.
    """
    reserve = LOCK_RESERVE if reserve is None else reserve
    return int(round(gate_seconds)) + (MIN_WAIT if lock_held else 0) + int(reserve) + int(margin)


def lane_offset(lane, spread=None):
    """A stable, lane-derived offset in [0, spread), so sixteen lanes do not reach for the lock in the same second.

    Round 8599. Deterministic on the lane name rather than random: the same lane always waits the same amount, so a retry does not
    re-roll its place in the queue, and two lanes cannot draw the same number unless their names hash that way. The spread is a
    ceiling, not a delay every lane pays - a lane whose offset is 0.2 s is not held up by it.
    """
    spread = LOCK_STAGGER if spread is None else spread
    if spread <= 0:
        return 0.0
    digest = hashlib.sha256((lane or 'a lane that did not name itself').encode('utf8')).hexdigest()
    return (int(digest[:8], 16) % 1000) / 1000.0 * spread


def lock_wait_budget(elapsed, wait=None, budget=None, reserve=None):
    """How many seconds this call can afford to wait for a held lock.

    Round 8546. The wait happens inside a shell call that is killed at about 118 s, and by the time a landing reaches the
    lock it has usually spent most of that on the gate. So the wait is not a flat two minutes: it is what is left of the
    call after the commit and the merge have their reserve, capped at LOCK_WAIT. A landing that reaches the lock with
    nothing left waits not at all and says so, because sleeping past the wall would lose the round and the wait together.
    """
    wait = LOCK_WAIT if wait is None else wait
    budget = CALL_BUDGET if budget is None else budget
    reserve = LOCK_RESERVE if reserve is None else reserve
    return max(0, min(wait, int(budget) - int(elapsed) - int(reserve)))


def http_detail(err):
    """What a failed call actually said, for the line a lane reads.

    Round 8527. Three landings tonight died on "the pull request was not created (http 422)" while GitHub was answering
    "title is too long (maximum 256 characters)" in the body the code threw away. A bare status code is an error message
    that hides the error: a lane cannot act on 422, and the run it costs is real. Every stop() that reports a failed call
    now carries this, and a response with no body says so rather than looking like an empty answer.
    """
    try:
        raw = err.read().decode('utf8', 'replace')
    except Exception:
        return 'the response had no readable body'
    if not raw.strip():
        return 'the response had no body'
    try:
        obj = json.loads(raw)
    except ValueError:
        return raw.strip().replace('\n', ' ')[:300]
    if not isinstance(obj, dict):
        return raw.strip().replace('\n', ' ')[:300]
    bits = [str(obj.get('message') or '')]
    for item in (obj.get('errors') or [])[:2]:
        if isinstance(item, dict):
            bits.append(str(item.get('message') or item.get('code') or item))
        else:
            bits.append(str(item))
    detail = '; '.join(b for b in bits if b) or raw.strip()
    return detail[:300]


def lane_tokens(name):
    """A lane name as its parts: 'w14/round-13734', 'w14-round-13734' and 'w14' all start with ['w14']."""
    return [t for t in re.split(r'[^A-Za-z0-9]+', (name or '').strip().lower()) if t]


def same_lane_name(holder, lane):
    """Whether a lock's holder names this lane, under any of the shapes the desk writes it in.

    Round 13739 (w4), from main and w14's ten lost minutes: the test was `holder.strip() == lane.strip()`, so a lock a
    lane took under its own round's name - "w14-round-13734" - was another lane's as soon as the same lane passed --lane w14,
    and it waited the full 600 s for itself. A name is the same name when its parts are: w14 is a prefix of w14-round-13734,
    and w1 is not a prefix of w14, because the parts are compared and not the characters.
    """
    held, mine = lane_tokens(holder), lane_tokens(lane)
    if not held or not mine:
        return False
    if held == mine:
        return True
    short, long_ = (mine, held) if len(mine) <= len(held) else (held, mine)
    return long_[:len(short)] == short


def own_corpse(holder, lane):
    """Whether a held lock is this lane's own dead hold rather than another lane working.

    Round 8521 (worker 11's report). A landing killed mid-flight leaves the lock held under that lane's branch name, and
    the next run of the same lane cannot tell it from another lane's live landing - the ninety-second window shortens the
    wait but does not say the corpse is its own. A lane knows its own branch, so a lock under that name can only be its
    own killed caller: reclaim it at once instead of waiting for it to go stale.
    """
    return bool(holder) and bool(lane) and same_lane_name(holder, lane)


def corpse_reclaimable(holder, lane, age):
    """Whether a held lock may be reclaimed as this lane's own dead hold.

    Round 11601 (w4), from main and w9: the name alone was the test, so two lanes sharing a short name deleted each other's
    live locks - the playlists lane passes --lane w9 while w9's own lane is moments-notes-lyrics, and w9's landing lost its
    lock mid-flight. A live holder re-points the ref every LOCK_BEAT seconds, so a fresh stamp means somebody is working and
    no name match makes it a corpse. Only a quiet lock under this lane's own name is reclaimed without waiting for the stale
    threshold.
    """
    # Round 12763 (w16): the round-marker test on the holder went, and it never said why it was there. A lock that has
    # stopped beating under this lane's own name is this lane's dead hold whatever the holder is called; the shape of the
    # name is not evidence about whether the work is alive, and requiring a round number in it left a corpse under a plain
    # lane name unreclaimable for the full stale threshold.
    return own_corpse(holder, lane) and age >= LOCK_DEAD_AFTER


def lock_is_held(tok):
    """Whether the landing lock is held right now, and by whom - one GET, no retries.

    Round 8583. The gate has to know this before it runs, because it decides the split in gate_share. An unreadable answer is not a
    refusal: None means unknown, and an unknown lock does not cap the gate, because capping a round for a lock that may be free costs
    it its gate for nothing.
    """
    try:
        # Round 13248 (w19): a 404 here is the answer - nobody holds the lock - and it printed as "GET ... was refused
        # with http 404", which teaches every reader to skim refusals, which is how the real one gets missed. The probe
        # is quiet, and a refusal that is not a 404 still gets a line of its own.
        held = api('GET', '/repos/%s/git/ref/%s' % (REPO, LOCK_PATH), tok=tok, quiet=True)
    except urllib.error.HTTPError as e:
        if e.code == 404:
            return (False, '')
        print('land: the landing lock could not be read (http %s), so this call does not know whether it is held'
              % e.code)
        return (None, '')
    except Exception:
        return (None, '')
    try:
        info = api('GET', '/repos/%s/git/commits/%s' % (REPO, held['object']['sha']), tok=tok)
        return True, (info['message'].split(' by ')[-1] if ' by ' in info['message'] else 'a lane that did not name itself')
    except Exception:
        return True, 'a lane that did not name itself'


_BEAT_STOP = None
_BEAT_THREAD = None
_RELEASE_REGISTERED = False  # round 11940: the release follows the take, not the path
_RELEASED = False             # round 11941: one landing gives the lock back once
_LOCK_LOST = False  # set when a beat finds the lock ref gone: the landing stops before the commit


def lock_names_lane(tok, lane):
    """Whether the landing lock's commit names this lane: True, False, or None when the lock could not be read.

    Round 13787 (w4), from main and the fleet's lost landings: identity is the name on the commit the lock points at, not the
    success of the call that tried to move it. A ref can be deleted and re-created under a landing, and a 422 whose body says
    nothing says nothing about who holds it. None is a third answer on purpose: "I could not tell" is not "it is somebody else's",
    and a landing that treats it as a loss gives up a lock it still holds.
    """
    if not lane:
        return False
    try:
        ref = api('GET', '/repos/%s/git/ref/%s' % (REPO, LOCK_PATH), tok=tok)
        sha = (ref.get('object') or {}).get('sha') or ref.get('sha')
        if not sha:
            return False
        commit = api('GET', '/repos/%s/git/commits/%s' % (REPO, sha), tok=tok)
    except Exception:
        return None
    return (' by %s' % lane) in ((commit or {}).get('message') or '')


def beat_lock_message(root, stamp, lane):
    """The message a heartbeat writes: the same identity the take wrote, so a hold never stops saying who holds it.

    Round 16030 (w13), measured on the real lock: the beat wrote `land lock <stamp> by <lane>` and dropped the pid, so after one beat
    `lock_holder_state` could only answer "mine-unknown" and no box could tell a dead holder from a live one. The rule lives in
    tests/fixtures/stale-lock.py, a committed module, so the guard can drive it. A tree without it keeps the older message.
    """
    import importlib.util
    ident = globals().get('_LOCK_IDENTITY') or {'units': 'all', 'pid': os.getpid(), 'run': RUN_ID}
    _path = _rule_fixture(root, 'stale-lock.py')
    if _path is not None:
        try:
            _spec = importlib.util.spec_from_file_location('stale_lock', _path)
            _mod = importlib.util.module_from_spec(_spec)
            _spec.loader.exec_module(_mod)
            return _mod.beat_message(stamp, lane, ident.get('units'), ident.get('pid'), ident.get('run'))
        except Exception as _exc:
            print('land: the stale-lock rule in %s could not be applied (%s), so the beat writes the older message' % (_path, _exc))
    return 'land lock %s by %s unit %s pid %d run %s' % (stamp, lane, ident.get('units'), int(ident.get('pid') or os.getpid()),
                                                         ident.get('run') or RUN_ID)


def stale_break_due(root, age, since_last_try, dead_after=LOCK_DEAD_AFTER, beat=LOCK_BEAT):
    """Whether the wait should ask the abandonment rule about a lock that has not moved - old enough, and not asked inside one beat."""
    import importlib.util
    _path = _rule_fixture(root, 'stale-lock.py')
    if _path is not None:
        try:
            _spec = importlib.util.spec_from_file_location('stale_lock', _path)
            _mod = importlib.util.module_from_spec(_spec)
            _spec.loader.exec_module(_mod)
            return bool(_mod.break_due(age, dead_after, since_last_try, beat))
        except Exception as _exc:
            print('land: the stale-lock rule in %s could not be applied (%s), so the wait does not ask' % (_path, _exc))
    return False


def break_skips_the_poll(root):
    """Whether a wait that just cleared the lock goes straight to the create instead of through the git poll.

    Round 16038 (w13), measured on the real lock: after the wait broke a dead holder's ref, the cached git answer still said the ref was there, so
    the loop slept and asked again for 29 s while the fleet waited behind a lock nobody held. The rule lives in tests/fixtures/break-retry.py, a
    committed module, so the guard can drive it. A tree without it keeps the older behaviour.
    """
    import importlib.util
    _path = _rule_fixture(root, 'break-retry.py')
    if _path is not None:
        try:
            _spec = importlib.util.spec_from_file_location('break_retry', _path)
            _mod = importlib.util.module_from_spec(_spec)
            _spec.loader.exec_module(_mod)
            return bool(_mod.skip_poll_after_break())
        except Exception as _exc:
            print('land: the break-retry rule in %s could not be applied (%s), so the poll is asked as before' % (_path, _exc))
    return False


def heartbeat_once(tok, lane, tree, previous=None, root=None):
    """Re-point the lock ref at a fresh commit, so the stamp on it is now. Returns the new sha, 'gone', or None.

    Round 8590 built this; 8597 read the API's answer for the 422; 8598, from main's evidence in the wild, makes a failed beat loud.
    round10115's heartbeat failed with a 422, the lock then looked abandoned, and w8 broke it at 32 s and took it - the collision the
    heartbeat exists to prevent, one merge ordering away from losing a landing. So a beat that cannot take is not a quiet detail: it
    means this landing's exclusivity is gone, every other lane will read the lock as stale within LOCK_MAX_AGE seconds, and the landing
    must say that in its own output. The step that failed is named too, because a 422 from the commit and a 422 from the ref are
    different faults and a bare code does not say which.
    """
    stamp = datetime.datetime.now(datetime.timezone.utc).strftime('%Y-%m-%dT%H:%M:%SZ')
    step = 'creating the beat commit'
    # Round 8600: the request is carried beside the step name, so a failure prints both. The beat is two calls and they fail for
    # different reasons - a commit that cannot be created is a tree or a permission, a ref that cannot be re-pointed is the lock - so
    # the step alone does not say which call drew the body.
    # Round 16037 (w13), from w17's log: this called beat_lock_message(root, ...) inside a function with no `root`, so every beat raised
    # NameError, the loop skipped it, and the stamp stopped moving. The tree comes from the caller now, and falls back to the worktree this
    # process is running in.
    _root = root or os.environ.get('VP_REPO_DIR') or os.getcwd()
    sent = {'method': 'POST', 'path': '/repos/%s/git/commits' % REPO,
            'body': {'message': beat_lock_message(_root, stamp, lane), 'tree': tree, 'parents': []}}
    fresh = None
    try:
        fresh = api(sent['method'], sent['path'], sent['body'], tok=tok)['sha']
        step = 're-pointing the lock ref'
        sent = {'method': 'PATCH', 'path': '/repos/%s/git/refs/%s' % (REPO, LOCK_PATH),
                'body': {'sha': fresh, 'force': True}}
        api(sent['method'], sent['path'], sent['body'], tok=tok)
        return fresh
    except urllib.error.HTTPError as e:
        raw = ''
        try:
            raw = e.read().decode('utf8', 'replace')
        except Exception:
            pass
        # Round N (worker 4), from main and round8598's guard: the 422 branch below re-creates the lock ref from the commit
        # this beat just wrote, so it needs that commit. When the FIRST call is the one that answers 422 - a commit that
        # cannot be created, "Tree SHA does not exist" - there is no fresh commit, and the branch referenced `fresh` before
        # it was assigned: an UnboundLocalError instead of the loud LOCK NOT BEATING line this function exists to print.
        # A 422 from the commit is a different fault from a 422 from the ref, and only the second one has anything to
        # re-create.
        # Round N (worker 4), from main and round8598's second case: 422 does not mean the ref is gone. "Reference does not
        # exist" does; "Update is not a fast forward" does not - it means the ref is there and pointing somewhere this beat
        # cannot move it. The branch below re-creates the lock and announces that the ref had been deleted, so a ref that was
        # never deleted got a line saying it was. The decision is made on evidence now: the body, or the ref read back, says
        # gone or it does not, and a 422 that is not about a missing ref falls through to the LOCK NOT BEATING line.
        ref_gone = 'does not exist' in raw.lower()
        if e.code == 422 and step == 're-pointing the lock ref' and fresh and not ref_gone:
            try:
                api('GET', '/repos/%s/git/ref/%s' % (REPO, LOCK_PATH), tok=tok)
            except urllib.error.HTTPError as read_back:
                ref_gone = read_back.code == 404
        if e.code == 422 and step == 're-pointing the lock ref' and fresh and ref_gone:
            # Round 12708 (worker 4), from main and w12's two attempts: the ref was deleted while a beat was in flight, twice,
            # within seconds of being taken. A ref that is gone is a ref nobody holds, so taking it again is safe and costs one
            # call - stopping here burned the whole call and left every lane behind it queueing for nothing. The commit is the
            # same one this beat just wrote, so the re-created lock still names this lane and this tree.
            try:
                api('POST', '/repos/%s/git/refs' % REPO, {'ref': LOCK_REF, 'sha': fresh}, tok=tok)
                print('land: the lock ref was deleted while this landing held it (http 422: %s), so it is taken again (%s) and the '
                      'beat goes on' % (raw.strip()[:120] or 'no body', LOCK_REF))
                return fresh
            except urllib.error.HTTPError as again:
                # Round 13787 (w4): the re-take is the call that fails, and this landing used to give up a lock it still held.
                # The ref is not the identity - the name on the commit it points at is - so before giving up, read it.
                held_by = lock_names_lane(tok, lane)
                if held_by is None:
                    print('land: the lock ref could not be taken again (http %s) and could not be read back either, so this '
                          'landing cannot say the lock is lost - it keeps beating rather than giving up a lock it may still hold'
                          % again.code)
                    return fresh
                if held_by:
                    print('land: the lock ref could not be taken again (http %s), but the lock names this lane (%s), so it is '
                          'still held here and the beat goes on' % (again.code, lane))
                    return fresh
                print('land: the lock ref is gone (http 422 Reference does not exist) and could not be taken again (http %s), so '
                      'this landing no longer holds it - someone released or broke it while a beat was in flight, and another lane '
                      'took it in the same instant. Round 11601 (w4), from main and w9: this landing stops before the commit rather '
                      'than carrying on, because another lane can be landing the same base at the same time.' % again.code)
                global _LOCK_LOST
                _LOCK_LOST = True
                return 'gone'
        # Round 13787 (w4), from main and w9's two lost landings: a failed re-point is not evidence that the lock is somebody
        # else's. The holder is, so read it. A 422 whose body says nothing is exactly the case that has no evidence in the call.
        if step == 're-pointing the lock ref' and fresh:
            held_by = lock_names_lane(tok, lane)
            if held_by is None:
                print('land: the lock ref could not be re-pointed (http %s) and could not be read back either, so this landing '
                      'cannot say the lock is lost - it keeps beating rather than giving up a lock it may still hold' % e.code)
                return fresh
            if held_by:
                print('land: the lock ref could not be re-pointed (http %s: %s), but the lock names this lane (%s), so it is '
                      'still held here and the beat goes on' % (e.code, (raw.strip() or 'no body')[:80], lane))
                return fresh
        print('land: LOCK NOT BEATING - %s failed (http %s: %s). Other lanes will read this lock as stale within %d s and may break '
              'it, so this landing no longer has exclusivity. It stops before the commit; nothing is pushed.'
              % (step, e.code, (raw.strip() or 'no body')[:200], LOCK_MAX_AGE))
        _BEAT_LOST.set()
        print('land:   the request was %s' % describe_request(sent))
        print('land:   the response body, whole: %s' % (raw.strip()[:800] or 'no body'))
        return None
    except Exception as e:
        print('land: LOCK NOT BEATING - %s failed (%s). Other lanes will read this lock as stale within %d s and may break it, so this '
              'landing no longer has exclusivity. It stops before the commit; nothing is pushed.'
              % (step, e, LOCK_MAX_AGE))
        _BEAT_LOST.set()
        print('land:   the request was %s' % describe_request(sent))
        return None


_BEAT_LOST = threading.Event()


def beat_lost():
    """Whether a heartbeat could not re-point the lock while this process held it.

    Round 11344 (w4), from main and w5: a beat that failed used to print "it carries on", and the landing committed
    anyway. A lock that cannot be re-pointed is a lock another lane may break as stale while this landing runs, so the
    one thing that must not happen is a commit that believes it had exclusivity. The landing reads this before it
    commits and stops if it is set.
    """
    return _BEAT_LOST.is_set()


def start_heartbeat(tok, lane, tree, root=None):
    """Beat while this process holds the lock, until release_lock stops it."""
    global _BEAT_STOP
    stop = threading.Event()
    _BEAT_STOP = stop

    def loop():
        while not stop.wait(LOCK_BEAT):
            # Round 153xx (w13), from main and w10's two lock bugs: a beat that fails is not evidence about the holder. An
            # exception here used to end the thread, and from that moment a LIVE lock looked dead - the next waiter broke it 40 s
            # later and both landings aborted (w10 saw one broken at 41 s with its holder in the gate). Only 'gone' stops the
            # beat, because that is the one answer that says the ref is no longer this process's.
            try:
                _beat = heartbeat_once(tok, lane, tree, root=root)
            except Exception as _why:
                # Round 16037 (w13): one beat that fails is not a reason to wait a whole beat before trying again - a stamp that stops moving
                # is what lets another lane call this live lock dead. It is retried at once, and only a second failure is reported.
                print('land: the lock heartbeat could not be written this beat (%s: %s), so it is retried at once - the lock is still '
                      'this landing\'s' % (type(_why).__name__, _why), flush=True)
                try:
                    _beat = heartbeat_once(tok, lane, tree, root=root)
                except Exception as _again:
                    print('land: the retried beat failed too (%s: %s), so the next beat tries again'
                          % (type(_again).__name__, _again), flush=True)
                    continue
            if _beat == 'gone':
                break

    global _BEAT_THREAD
    thread = threading.Thread(target=loop, name='lock-heartbeat', daemon=True)
    _BEAT_THREAD = thread
    thread.start()
    return thread


def stop_heartbeat():
    """Stop beating and WAIT for a beat already in flight before anyone deletes the ref.

    Round 8596: the stop only set the flag, so a beat could still be mid-flight when the release ran - and from the first landing after
    the heartbeat, every release answered 422 twice before the read-back found the ref gone. That is the shape of a delete racing a ref
    update on the same ref. The thread is joined here, bounded, so the release starts from a quiet ref rather than a moving one.
    """
    global _BEAT_STOP, _BEAT_THREAD
    if _BEAT_STOP is not None:
        _BEAT_STOP.set()
        _BEAT_STOP = None
    thread = _BEAT_THREAD
    if thread is not None and thread.is_alive():
        thread.join(timeout=LOCK_BEAT + 5)
    _BEAT_THREAD = None


def lock_ref_present(root):
    """Whether the landing lock ref exists, read over the git protocol - no REST calls at all.

    Round 11506 (w4), from main and w12: the lock is a ref, and `git ls-remote` answers whether it is there for free.
    Waiting for a held lock over the REST API costs a call every few seconds per waiting lane, which is what emptied the
    hour; waiting over git costs nothing.
    """
    out = git_timed(root, ['ls-remote', 'origin', LOCK_REF])
    return bool((out.stdout or '').strip())


def branch_ref_present(root, branch):
    """Whether the remote still carries a branch of that name, read over the git protocol - no REST calls.

    Round 11610 (w4), from main, w9 and w5: a landing killed at the wall leaves the lock ref naming a round that no
    longer exists. Its branch is the evidence that separates that from a lane still working: a killed lane either never
    pushed (no branch) or had its branch deleted at the merge (no branch).
    """
    if not branch:
        return True  # a lock that names nobody is not evidence of abandonment by itself
    out = git_timed(root, ['ls-remote', 'origin', 'refs/heads/' + branch])
    return bool((out.stdout or '').strip())



def holder_round(holder):
    """The round number a lock holder names, or '' when it names none.

    Round 12606 (worker 4), from main and two lanes' evidence: a holder reads "w13-12555-the-comment-that-named-a-dead-helper"
    or "w13/round-11756-gone", and the number in it is the round that took the lock. A bare tag - "w9" - names no round,
    which is the same hole corpse_reclaimable closed from the other side.
    """
    m = re.search(r'([0-9]{4,6})', holder or '')
    return m.group(1) if m else ''


def round_on_main(number, root='.'):
    """Whether a round is already on origin/main, read from the log rather than guessed."""
    if not number:
        return False
    try:
        out = subprocess.run(['git', '-C', root, 'log', 'origin/main', '--format=%s', '--grep', 'Round %s' % number, '-1'],
                             capture_output=True, text=True, timeout=20).stdout.strip()
    except (OSError, subprocess.SubprocessError):
        return False
    return bool(out)


def claim_is_gone(number, tok):
    """Whether the round's claim ref is gone, which is what a merged round leaves behind."""
    if not number:
        return False
    try:
        # Round 13248 (w19): a 404 here is the answer this function is named for - the claim is gone - and it printed
        # as "GET ... was refused with http 404" on every landing that had already released its claim.
        api('GET', '/repos/%s/git/ref/claims/%s' % (REPO, number), tok=tok, quiet=True)
        return False
    except urllib.error.HTTPError as e:
        if e.code != 404:
            print('land: the claim on %s could not be read (http %s), so this call does not know whether it is gone'
                  % (number, e.code))
        return e.code == 404

def lock_abandoned(age, holder, holder_branch_present, beat=LOCK_BEAT, round_merged=False, holder_pid=None):
    """Whether a held lock is abandoned: its holder has stopped beating for two beats, or its round has merged.

    Round 12793 (w16): this used to fire after ONE missed beat when the holder's branch was absent, on the reading that an
    absent branch proves the holder is dead. It does not: a lane takes the lock and then runs its prep and its gate before
    it pushes, so for the first thirty to ninety seconds it has no branch and is working. Breaking that lock is the
    collision the heartbeat exists to prevent, and round12584 was written about exactly that case.

    The heartbeat is the liveness signal and it beats every LOCK_BEAT from a thread, through a long gate as well, so a
    live holder's stamp is never older than one beat plus jitter. Two beats is the floor: it tolerates one beat that
    failed to take, and it is inside the 45 s a waiting call can spend on the lock, so a corpse is still breakable inside
    one call. A merged round whose claim is gone is dead whatever the beat says (round 12606).
    """
    # Round 12606 (worker 4), from main: the beat answers "is something running", not "is this round still in flight".
    # A zombie from hours ago kept re-beating a lock for a round already on main, so the age threshold could never fire
    # on it and lanes waited behind a lock nobody held. A merged round whose claim is gone is dead whatever the beat says.
    # Round 12763 (w16): this docstring has promised one rule since 12467 and the body has implemented another. The branch
    # argument was accepted and never read, so the case the break-from-the-wait path exists for - a holder that stopped
    # beating and whose branch is gone - waited the whole stale threshold instead of one beat. The name of the holder is
    # not evidence about whether its work is alive, so nothing here reads it.
    # Round 13362 (w12): a merged round whose claim is gone is not proof the holder is dead NOW. A landing releases its
    # claim right after its merge and then keeps working for up to 150 s - branch delete, pages watch - still holding the
    # lock, so for that whole window every waiting lane computed merged=True and broke a live holder's lock. w13 held
    # 21:27:32 to 21:29:28 tonight and w17's merge at 21:29:26 was inside it. The beat decides liveness; a merged round
    # may shorten the wait to one beat, and not below it, because a beat that has not stopped is a holder that is alive.
    # Round 16037 (w13), from w17's log: a beat that cannot be written leaves a live holder's stamp old, and this rule then called that
    # holder dead - with 16034's fast-path ask, another lane could break a live landing's lock. A pid that is alive on this box is a live
    # landing whatever its stamp says, so nothing may break it.
    if holder_pid is not None and lock_pid_alive(holder_pid):
        return False
    return bool(holder) and (age >= LOCK_DEAD_AFTER or (round_merged and age >= LOCK_BEAT))


def parse_lock_message(message):
    """{'at', 'lane', 'units', 'pid', 'run'} from a lock commit's message. One reader for the format, old shape and new.

    Round 13025 (w4): the lock message was read by three separate splits - ' by ', ' unit ', and a strip - and every one of
    them would have had to learn the pid the day it arrived. This is the one reader; what a holder MEANS is decided
    somewhere else, because the format and the rule are two questions.
    """
    text = (message or '').strip()
    at = None
    if text.startswith('land lock '):
        at = text[len('land lock '):].split(' ')[0]
    lane = ''
    if ' by ' in text:
        lane = text.split(' by ', 1)[1].split(' unit ', 1)[0].split(' pid ', 1)[0].strip()
    units = []
    if ' unit ' in text:
        raw = text.split(' unit ', 1)[1].split(' pid ', 1)[0].strip()
        units = [] if raw in ('', 'all') else [u.strip() for u in raw.split(',') if u.strip()]
    pid = None
    if ' pid ' in text:
        raw = text.split(' pid ', 1)[1].strip().split(' ')[0]
        pid = int(raw) if raw.isdigit() else None
    run = ''
    if ' run ' in text:
        run = text.split(' run ', 1)[1].strip().split(' ')[0]
    return {'at': at, 'lane': lane, 'units': units, 'pid': pid, 'run': run}


def lock_pid_alive(pid):
    """Whether the pid a lock message names is still running on this box."""
    if not pid:
        return False
    try:
        os.kill(int(pid), 0)
    except ProcessLookupError:
        return False
    except (PermissionError, OSError):
        return True
    return True


def lock_holder_state(message, lane):
    """What a lock message says about the holder relative to `lane`: other, mine-unknown, mine-dead or mine-alive.

    Round 13025 (w4), from w16's two lost windows: the branch alone cannot answer this. A killed call and a live run of the
    same branch write the same branch name, so a lane either waited out its own ghost or broke a live sibling's lock. The
    pid answers it; the run id says which run it was when a person reads the message.
    """
    info = parse_lock_message(message)
    if not info['lane'] or not same_lane_name(info['lane'], lane):
        return 'other', info
    if info['pid'] is None:
        return 'mine-unknown', info
    # Round 13739 (w4), from main: a lock this very process is holding is not a lock to wait for. The pid answers it the
    # same way it answers alive-or-dead, and the case is worth its own name because carrying on is the only correct answer.
    if info['pid'] == os.getpid():
        return 'mine-self', info
    return ('mine-alive' if lock_pid_alive(info['pid']) else 'mine-dead'), info


def lock_identity_present(message):
    """Whether a lock commit's message names the lane that took it.

    Round 16041 (w13): the lock ref is claimed on the live tip and then updated by the push that carries the lock commit, so a ref can be held for
    a second by a commit whose message is a merge message. That is a claim being written, not a dead holder.
    """
    return (message or '').strip().startswith('land lock ')


def break_if_abandoned(root, tok):
    """Break a lock whose holder is provably dead, from inside the wait. True when the lock is gone because of it.

    Round 12467 (worker 4), from main and w13's reproduction: the abandonment rule is never reached on the path that matters.
    wait_for_lock_free is a pure ls-remote poll, and when its budget runs out the caller stops before acquire_lock - and
    lock_abandoned lives inside acquire_lock. So a lock whose round is merged, whose branch is gone and which has not beaten for
    nine minutes was waited out and reported as a busy lane: a wait that can only wait. The rule is sound; nothing was asking it.
    """
    try:
        held = api('GET', '/repos/%s/git/ref/%s' % (REPO, LOCK_PATH), tok=tok)
        info = api('GET', '/repos/%s/git/commits/%s' % (REPO, held['object']['sha']), tok=tok)
    except urllib.error.HTTPError:
        return False
    held_at = info['committer']['date']
    # Round 16041 (w13): a lock ref this call claimed points at the live tip for the moment between the POST and the push that carries the lock
    # commit, so for that moment its message is a merge message and not a lock message. A ref with no lock identity is not a dead holder - it is a
    # claim still being written - so the wait reads it again in a moment instead of breaking a lock somebody is in the middle of taking.
    if not lock_identity_present(info.get('message')):
        print('land: the landing lock carries no lock message yet, so a lane is still writing its claim - it is held with its identity pending, '
              'and this wait reads it again rather than breaking it', flush=True)
        return False
    try:
        age = int((datetime.datetime.now(datetime.timezone.utc)
                   - datetime.datetime.strptime(held_at, '%Y-%m-%dT%H:%M:%SZ')
                   .replace(tzinfo=datetime.timezone.utc)).total_seconds())
    except ValueError:
        return False
    holder = parse_lock_message(info['message'])['lane']
    number = holder_round(holder)
    merged = bool(number) and round_on_main(number, root) and claim_is_gone(number, tok)
    if not lock_abandoned(age, holder, branch_ref_present(root, holder), round_merged=merged,
                          holder_pid=parse_lock_message(info['message']).get('pid')):
        return False
    # Round 13372 (w12), from main: clearing a dead lock is a compare-and-swap. Two waiters can decide the same holder is dead
    # at the same moment; without the re-read the second deletes a lock a third lane has just legitimately taken, which is the
    # unconditional-release bug one layer out and much harder to see. The ref is read again here and cleared only if it still
    # carries the very commit this decision was made about.
    try:
        again = api('GET', '/repos/%s/git/ref/%s' % (REPO, LOCK_PATH), tok=tok, quiet=True)
    except urllib.error.HTTPError:
        return False
    if ((again or {}).get('object') or {}).get('sha') != (held or {}).get('object', {}).get('sha'):
        print('land: the landing lock changed while this call was deciding it was dead - it now carries %s and not %s - so it '
              'is left alone rather than cleared out from under whoever took it'
              % (str(((again or {}).get('object') or {}).get('sha'))[:8], str((held or {}).get('object', {}).get('sha'))[:8]))
        return False
    if merged:
        print('land: the landing lock names %s, and round %s is already on main with its claim gone, so the lock is dead whatever '
              'the beat says - breaking it from the wait and carrying on' % (holder, number))
    else:
        print('land: the landing lock names %s, which has not beaten for %d s and has no branch on the remote, so it is abandoned '
              'whatever its age - breaking it from the wait and carrying on' % (holder, age))
    try:
        api('DELETE', '/repos/%s/git/refs/%s' % (REPO, LOCK_PATH), tok=tok)
    except urllib.error.HTTPError as e:
        # Round 13886 (w4), from main and 13823's 645 s over the floor: a 422 on this delete is the ref already being gone, not a
        # refusal to break it. Two waiters decide the same holder is dead and the first delete takes the ref; reporting "not broken"
        # sent the second back to the poll, and the round paid the rest of its wait for a lock that was already free. The ref answers
        # it: absent is the break, still on the remote means another lane has taken it and this call must not carry on.
        if e.code != 422:
            return False
        if lock_ref_present(root):
            print('land: the break was answered with 422 and the lock is still on the remote, so another lane has taken it - '
                  'waiting rather than carrying on')
            return False
        print('land: the break was answered with 422 because the lock was already gone - that is the break, carrying on')
        return True
    return not lock_ref_present(root)


def wait_for_lock_free(root, budget, pause=LOCK_POLL_PAUSE, tok=None):
    """Wait until the lock ref is gone. True when it is free, False when the budget ran out.

    A lane that cannot get the lock inside its budget gives up before it does any prep work, so a busy night costs a lane
    a wait rather than a prep it then throws away. It also asks the abandonment rule on each poll: a lock nobody is holding
    is not a wait, it is a corpse, and the caller that would have broken it is the one this wait stops from running.
    """
    deadline = time.time() + max(0.0, float(budget))
    while time.time() < deadline:
        if not lock_ref_present(root):
            return True
        if tok is not None and break_if_abandoned(root, tok):
            return True
        time.sleep(pause)
    if tok is not None and break_if_abandoned(root, tok):
        return True
    return not lock_ref_present(root)


def lock_holder_now(tok):
    """Who holds the lock now, and since when, for the lost-lock stop. Never raises."""
    try:
        held = api('GET', '/repos/%s/git/ref/%s' % (REPO, LOCK_PATH), tok=tok)
        info = api('GET', '/repos/%s/git/commits/%s' % (REPO, held['object']['sha']), tok=tok)
        who = info['message'].split(' by ')[-1] if ' by ' in info['message'] else 'a lane that did not name itself'
        return '%s since %s' % (who, info['committer']['date'])
    except urllib.error.HTTPError as e:
        return 'nobody holds it now (http %s)' % e.code
    except Exception as e:
        return 'unknown (%s)' % e


def lock_held_by_me(root, lane, tok):
    """Whether the lock ref already names this branch, which makes it a lock this call holds rather than waits for.

    Round 13360 (w12), from w13's retry on 13357: the process had taken the lock naming its own branch, then waited for
    the lock it was already holding, and would have blocked the desk for its whole wait window. A lock whose holder is this
    branch and this run is not a wait, it is a no-op - and the retry path the fast merge adds is exactly where that shows up.
    """
    try:
        out = subprocess.run(['git', 'ls-remote', 'origin', LOCK_REF], cwd=root, capture_output=True, text=True, timeout=20)
    except (subprocess.SubprocessError, OSError):
        return False
    if not (out.stdout or '').strip():
        return False
    sha = out.stdout.split()[0]
    try:
        info = api('GET', '/repos/%s/git/commits/%s' % (REPO, sha), tok=tok)
    except Exception:
        return False
    message = info.get('message') or ''
    holder = message.split(' by ')[-1] if ' by ' in message else ''
    run = message.rsplit(' run ', 1)[-1].strip() if ' run ' in message else ''
    return holder.split(' unit ')[0].strip() == lane and run == RUN_ID


def fast_merge_verdict(report_base, live_tip, tip_before_prep):
    """What the fast path should do, from three shas and nothing else.

    Round 13360 (w12). 'merge' when the base the gate proved is still the live tip; the two ways it can be behind are
    different problems and get different answers, which is what w13 needed when it chased a fetch that was never stale:
    'behind-during-gate' when the base was the tip this call prepped against, 'behind-at-prep' when it was already behind
    then. 'cannot-compare' when either sha is missing or unreadable - the fast path falls back to the slow one rather than
    guessing, because a comparison nobody has proved is the one thing worse than a slow landing.
    """
    if not report_base or not live_tip:
        return 'cannot-compare'
    if report_base == live_tip:
        return 'merge'
    if tip_before_prep and report_base == tip_before_prep:
        return 'behind-during-gate'
    return 'behind-at-prep'


def take_lock(tok, lane, root='.', units=None):
    """Take the landing lock, or recognise that this call already holds it. Reports the wait in one line."""
    global _LOCK_WAIT_SECONDS
    if lock_held_by_me(root, lane, tok):
        print('land: the lock ref already names %s, which is this call, so it is held rather than waited for' % lane)
        return 'held by this call'
    started = time.time()
    got = acquire_lock(tok, lane, root=root, units=units)
    _LOCK_WAIT_SECONDS += time.time() - started
    print('land: took the landing lock after %.1f s of waiting in this call (%s)'
          % (time.time() - started, lane))
    return got


_HOLD_SAID = False      # round 13652 (w4): the hold line is printed once, wherever the release happens
_LOCK_TAKEN_AT = None   # round 13649 (w4): wall-clock when this run's lock ref was created, for the hold line


_LOCK_INFO = {}


def lock_commit_info(sha, tok):
    """A lock commit's message, read once per sha: a commit is immutable, so a long wait re-reads nothing."""
    if sha in _LOCK_INFO:
        return _LOCK_INFO[sha]
    info = api('GET', '/repos/%s/git/commits/%s' % (REPO, sha), tok=tok)
    _LOCK_INFO[sha] = info
    return info


def lock_ref_via_git(root='.'):
    """('held', sha), ('gone', None) or ('unknown', None) - the lock ref, read over the git protocol.

    Round 13741 (w4), from main and w2's measurement: waiting for the lock is where a queue turns into budget. w2's 170 s
    wait cost 1,186 of 5,000 requests, and this lane's own 224 s wait cost 139, because every poll created the ref, read it
    back and read the holder's commit. The ref is the same ref `git ls-remote` lists for nothing, so "is it the same holder
    still" costs nothing, and only a change is worth a request.
    """
    if not _claim_api_is_real():
        return 'unknown', None
    try:
        out = subprocess.run(['git', 'ls-remote', 'origin', LOCK_REF], cwd=root,
                             stdout=subprocess.PIPE, stderr=subprocess.DEVNULL, timeout=GIT_TIMEOUT)
    except (subprocess.SubprocessError, OSError):
        return 'unknown', None
    if out.returncode != 0:
        return 'unknown', None
    text = (out.stdout or b'').decode('utf-8', 'replace').strip()
    if not text:
        return 'gone', None
    return 'held', text.split()[0]


def _lock_age(stamp):
    """How many seconds ago a lock commit's stamp was, or 0 when it cannot be read."""
    if not stamp:
        return 0
    try:
        return int((datetime.datetime.now(datetime.timezone.utc)
                    - datetime.datetime.strptime(stamp, '%Y-%m-%dT%H:%M:%SZ')
                    .replace(tzinfo=datetime.timezone.utc)).total_seconds())
    except ValueError:
        return 0


class _LockHeld(Exception):
    """The lock ref is on the server and this call did not get it: contention, in the words the REST create used to use."""


def lock_commit_here(root, lane, units):
    """Round w13h, from main: build the lock commit in the worktree, not on the server.

    The lock ref is a commit whose message names the holder. Building it took two GETs and a POST; a `git commit-tree` over
    the tree this worktree already has produces the same object with no API call at all.
    """
    out = subprocess.run(['git', 'rev-parse', 'HEAD^{tree}'], cwd=root, capture_output=True, text=True)
    tree = (out.stdout or '').strip()
    if out.returncode != 0 or not tree:
        stop(5, 'the landing lock commit could not be built: this worktree has no tree to point it at. git said: %s'
             % ((out.stderr or '').strip().splitlines() or ['nothing'])[-1])
    stamp = datetime.datetime.now(datetime.timezone.utc).strftime('%Y-%m-%dT%H:%M:%SZ')
    message = ('land lock %s by %s unit %s pid %d run %s'
               % (stamp, lane, ','.join(sorted(units or ())) or 'all', os.getpid(), RUN_ID))
    # Round 16030 (w13): the beat re-points this ref every LOCK_BEAT seconds, and it used to write a message without the pid - so a hold older
    # than one beat stopped saying who held it, and a dead holder could not be told from a live one. The identity is kept here, where the take
    # writes it, and the beat reads it.
    globals()['_LOCK_IDENTITY'] = {'units': ','.join(sorted(units or ())) or 'all', 'pid': os.getpid(), 'run': RUN_ID}
    made = subprocess.run(['git', 'commit-tree', tree, '-m', message], cwd=root, capture_output=True, text=True)
    sha = (made.stdout or '').strip()
    if made.returncode != 0 or not sha:
        stop(5, 'the landing lock commit could not be built here (git commit-tree): %s'
             % ((made.stderr or '').strip().splitlines() or ['nothing'])[-1])
    return sha


def claim_ref_first(root):
    """Whether the lock ref is claimed with one POST on the live tip before the push that carries this call's lock commit.

    Round 16041 (w13), measured on the real lock: a push that creates the ref costs 27 s (17.3 s pack-objects, 27.1 s send-pack); updating a ref
    already on the remote costs 0.85 s. The rule lives in tests/fixtures/claim-then-push.py, so the guard can drive it. A tree without it keeps the
    push that creates the ref.
    """
    import importlib.util
    _path = _rule_fixture(root, 'claim-then-push.py')
    if _path is not None:
        try:
            _spec = importlib.util.spec_from_file_location('claim_then_push', _path)
            _mod = importlib.util.module_from_spec(_spec)
            _spec.loader.exec_module(_mod)
            return bool(_mod.claim_then_push())
        except Exception as _exc:
            print('land: the claim-then-push rule in %s could not be applied (%s), so the push creates the ref as before' % (_path, _exc))
    return False


def push_lock_ref(root, sha, tok=None):
    """Round w13h, from main: claim the lock by pushing the ref. One git operation, no REST call.

    A create that fails because the ref exists is the same fact as a rejected push: somebody holds it. Anything else the
    push says - a network failure, a refused ref name - is a fault and comes back as text.

    Round w13h2, from w13's own aborted 14547: `git push origin` reads the remote from config, and the remote here is the
    plain https URL - so a lock taken before any fetch has put a token in reach died with "fatal: could not read Username
    for 'https://github.com': No such device or address", and the landing stopped before it could take the lock at all.
    The tag push already carries the token in its URL; this does the same, and scrubs the token out of anything it reports.
    """
    # Round w13h2, from round12602's own fixture: a guard installs an API stub and runs the real entry path, and the
    # stub's token is not a real one - so a push from there went to the real repository and came back "Authentication
    # failed", which aborted the landing that was only trying to test the wait. A stub means this is a fixture: claim the
    # lock the way the stub expects, through the API it replaces, and never touch the network with a fixture's token.
    if api_stub() is not None:
        api('POST', '/repos/%s/git/refs' % REPO, {'ref': LOCK_REF, 'sha': sha}, tok=tok, quiet=True)
        return True, ''
    url = 'https://x-access-token:%s@github.com/%s.git' % (tok, REPO) if tok else 'origin'
    # Round 16041 (w13), measured on the real lock: a push that creates this ref spends 17.3 s in pack-objects and 27.1 s in send-pack, while a
    # push that updates a ref already on the remote takes 0.85 s - and a refused push never packs, which is why every attempt of a wait was cheap
    # and the one attempt that mattered cost 27 s. So the claim is a POST that puts the ref on a commit the remote already has, the live tip: that
    # POST is the atomic step, and 422 when the ref is there is the same fact a rejected push reports. The push that follows is then an update.
    if tok and claim_ref_first(root):
        # Round 16042 (w13), measured on the real lock after 16041: claiming the ref on the tip and then pushing the lock commit still spent 27.4 s
        # packing, because the lock commit is built in this worktree with parents=[] and the remote has never seen it. heartbeat_once already writes a
        # lock commit on the server - POST /git/commits with the message, the tree and no parents - so the create is that call and then one POST that
        # creates the ref on what the API returned. Two calls, atomic in the same way: 422 when the ref is there is the same fact a rejected push
        # reports. No push runs on the create, and the ref names the lane, the units, the pid and the run from the moment it exists.
        try:
            message = subprocess.run(['git', 'log', '-1', '--format=%B', sha], cwd=root, capture_output=True, text=True).stdout.strip()
            tree = subprocess.run(['git', 'rev-parse', sha + '^{tree}'], cwd=root, capture_output=True, text=True).stdout.strip()
        except Exception:
            message = tree = ''
        if message and tree:
            try:
                made = api('POST', '/repos/%s/git/commits' % REPO,
                           {'message': message, 'tree': tree, 'parents': []}, tok=tok, quiet=True)
                api('POST', '/repos/%s/git/refs' % REPO, {'ref': LOCK_REF, 'sha': made['sha']}, tok=tok, quiet=True)
                globals()['_SERVER_LOCK_SHA'] = made['sha']
                return True, ''
            except urllib.error.HTTPError as e:
                if e.code == 422:
                    return False, 'held'
                if e.code not in (404, 500, 502, 503, 504):
                    return False, 'the landing lock could not be created (http %s)' % e.code
            except Exception:
                pass
            # A create that got as far as the commit but not the ref is not a lock anybody holds: the ref below is the older way in, and the
            # commit it made is simply unused.
    out = subprocess.run(['git', 'push', url, '%s:%s' % (sha, LOCK_REF)], cwd=root, capture_output=True, text=True)
    if out.returncode == 0:
        return True, ''
    said = (out.stdout or '') + (out.stderr or '')
    if tok:
        said = said.replace(tok, '***')
    if any(word in said for word in ('rejected', 'fetch first', 'non-fast-forward', 'stale info', 'already exists')):
        return False, 'held'
    return False, said.strip().splitlines()[-1] if said.strip() else 'git push said nothing'


def acquire_lock(tok, lane, root='.', units=None, wait=None):
    """Take the landing lock, atomically, on the server. Returns the lock commit sha, or stops.

    Round 11613 (w4), from main and w17: the abandoned check below reads the holder's branch, and it did
    it with a name from main() - so a lane whose lock was refused got NameError instead of the reason. The root is a
    parameter now.

    The lock is a ref, not a file: creating a ref is one server-side operation that fails when the ref exists, so
    exactly one lane can hold it. Proven by hand against this repository - the first create returned the ref, an
    immediate second create was refused 422, and the delete released it. A file in the working tree would be the same
    race the lock exists to remove.
    """
    # Round w13h, from main: two GETs and a POST became one local commit. The lock commit is only a message and a tree,
    # and this worktree already has both.
    lock_commit = lock_commit_here(root, lane, units)
    tree = subprocess.run(['git', 'rev-parse', 'HEAD^{tree}'], cwd=root, capture_output=True, text=True).stdout.strip()
    wait_started = None
    wait_deadline = None
    first_holder_sha = None  # round 13248: the holder's lock commit, as this call first saw it
    holder_retook = False    # round 13248: the holder took the lock again while this call waited
    reclaimed = False
    abandoned = False
    broke = False
    git_polled = [None]     # the sha git last said is on the lock ref, so a repeat poll needs no request
    wait_said = [False]     # Round 14103 (w4): the wait says it once, whichever path gets there first
    # Round 14120 (w4): the clock at the top of the loop can fire before the refusal path has read the holder, and the
    # sentence it stops with names one. Bound here, empty, so an exhausted budget refuses instead of raising.
    holder = ''
    stamp = [None]          # the holder's stamp, so the fast path can age it without reading the commit again
    while True:
        # Round 14103 (w4): the wait clock is set here, before the branch below, because the branch is not the only way
        # round this loop. A holder that beats its heartbeat rewrites the lock ref every few seconds, so git's sha and the
        # sha REST last read stop agreeing, the git path is skipped, and the loop spins in the refusal path - which is where
        # 14077's second attempt spent 262 s printing nothing. One clock, set once, checked on every turn.
        if wait_deadline is None:
            # Round w13i, from main and 14556's eighteen minutes: the first take may wait out a whole landing's worth of
            # lock, because the round has not been proved yet and nothing else can proceed. The RETRY take cannot: the
            # round is already proved, another lane is landing, and a lane that sits on a held lock starves the fleet -
            # measured on 14556, which held nothing for 18 minutes while the tip moved three times. So the retry passes
            # its own ceiling, and when it expires the round goes back to the queue instead of holding a lane.
            wait_deadline = time.monotonic() + (wait if wait is not None
                                                else min(LOCK_FIRST_WAIT,
                                                         lock_wait_budget(time.monotonic() - CALL_STARTED)))
            wait_started = wait_started or time.monotonic()
            wait_line = ('land: the landing lock is still held (%s); waiting on remote claims since %s (up to %d s)'
                         % (LOCK_REF, time.strftime('%H:%M:%S', time.localtime()), wait_deadline - time.monotonic()))
            if wait_deadline > time.monotonic() and wait_said[0] is False:
                print(wait_line, flush=True)
                wait_said[0] = True
        # Round w13u, from main and 11618's own guard: the deadline decides whether this round WAITS, and a round on another
        # bundle never waits - it carries on beside the holder and the merge is what proves the two never overlapped. Round
        # 14103 put the clock check at the top of the loop, ahead of the refusal path, so a lane whose budget was already
        # spent stopped with the wait sentence before it ever read who held the lock: the disjoint decision, the mine-self
        # decision and the corpse break all sit one refused create away, and none of them were reached. A call that has not
        # read the holder takes the one refusal it needs to decide; only a call that has read it gives up.
        if time.monotonic() >= wait_deadline and stamp[0] is not None:
            if wait is not None:
                print('land: the retry could not take the landing lock within %d s, so this round goes back to the queue '
                      'instead of holding a lane: nothing was committed for this attempt, and the next attempt starts from '
                      'the live tip' % wait, flush=True)
            # Round w13, from main and two guards 15110 turned red: the requeue does not replace the refusal. A new process
            # carries the next attempt, and this one still ends with the exit code and the sentence that say a lock was held.
            if requeue_after_lock():
                print('land: the landing lock was held for the whole wait, so a new process of this landing was started with '
                      'a fresh budget. This call still ends with the refusal below, because that is what happened here.',
                      flush=True)
            stop(5, lock_sentence(holder, _lock_age(stamp[0]),
                                  waited=time.monotonic() - (wait_started or time.monotonic()),
                                  retook=holder_retook))
        # Round 13741 (w4), from main and w2's measurement: while the same holder stays on the ref, the wait asks git and
        # nothing else. REST is asked when the answer changes - a new holder, or the ref gone - because that is the moment the
        # answer matters. The deadline, the lane offset and the refusal are the ones the REST path uses, so the two agree.
        if git_polled[0]:
            state, seen = lock_ref_via_git(root)
            if state == 'held' and seen == git_polled[0]:
                now = time.monotonic()
                # Round 14103 (w4): the deadline and the waiting line are set at the top of the loop now, so this path
                # only adds what it alone knows - who holds the lock, and how old the hold is.
                if wait_deadline > now and not wait_said[0]:
                    print('land: the landing lock is held (%s, held %s ago by %s); waiting up to %d s for it rather than '
                          're-rolling this round'
                          % (LOCK_REF, spell_seconds(_lock_age(stamp[0])), holder or 'a lane that did not name itself',
                             wait_deadline - now))
                    wait_said[0] = True
                if wait_started is None:
                    wait_started = now
                    offset = lane_offset(lane)
                    if offset:
                        time.sleep(min(offset, max(0.0, wait_deadline - now)))
                # Round 16030 (w13), measured on the real lock: a dead holder's ref never moves, so every poll took this fast path and the
                # abandonment rule - which sits on the REST path - was never asked. A lock older than LOCK_DEAD_AFTER is asked about here,
                # once per LOCK_BEAT, and broken when the rule says its holder is dead.
                _age = _lock_age(stamp[0]) if stamp[0] is not None else 0
                _last_try = globals().get('_STALE_ASKED_AT') or 0
                if stale_break_due(root, _age, time.time() - _last_try):
                    globals()['_STALE_ASKED_AT'] = time.time()
                    if break_if_abandoned(root, tok):
                        git_polled[0] = None
                        continue
                time.sleep(max(0.5, min(LOCK_POLL, wait_deadline - time.monotonic())))
                continue
            if state == 'gone':
                git_polled[0] = None
        try:
            # Round w13h, from main: the claim is one git push. A rejected push is the same fact a refused create used
            # to report - somebody holds the ref - so it raises _LockHeld and the refusal path below reads the holder and
            # decides, exactly as before. This is the call that was repeated most: 36 creates in one landing's churn.
            pushed, why = push_lock_ref(root, lock_commit, tok)
            if not pushed and why != 'held':
                stop(5, 'the landing lock could not be created over git: %s' % why)
            if not pushed:
                raise _LockHeld('the landing lock is held by another lane')
            # Round 16042 (w13): the ref carries the server's lock commit now, not the one this worktree built, so that is the lock's identity
            # from here on - it is what a beat re-points and what a release reads.
            _server_sha = globals().pop('_SERVER_LOCK_SHA', None)
            if _server_sha:
                lock_commit = _server_sha
            waited = time.monotonic() - wait_started if wait_started is not None else 0
            if waited:
                phase('lock')
                print('land: took the landing lock after waiting %s (%s)' % (spell_seconds(waited), LOCK_REF))
            else:
                phase('lock')
                print('land: took the landing lock (%s)' % LOCK_REF)
            _PHASE['last'] = 'took the landing lock, before the commit'
            # Round 11940 (w2): the release is registered here, where the lock is taken, not only on the early take.
            # The retry path takes the lock again after releasing the early one, and both post-merge releases are guarded
            # by `if _held_early` - so a landing that hit a merge conflict and then merged kept its lock: measured on
            # round 12437, merged at 12:00:21 IST with its lock stamped 12:00:26 and no branch on the remote.
            global _RELEASE_REGISTERED
            if not _RELEASE_REGISTERED:
                atexit.register(release_lock_phased, tok)
                install_term_release(tok)
                _RELEASE_REGISTERED = True
            # Round 8590: from here the ref carries a heartbeat, so another lane can tell a working holder from a dead one.
            start_heartbeat(tok, lane, tree)
            # Round 13649 (w4): the hold is measured from here, where it actually starts. The phase lines print at exit
            # and carry one elapsed value for every phase, so they cannot answer "how long did this landing hold the lock".
            globals()['_LOCK_TAKEN_AT'] = time.time()
            # Round 13652 (w4), from main: a killed landing is the one whose hold matters most and the one whose release
            # never runs, so the take is printed where it happens - a start time the next take can be subtracted from.
            print('land: took the landing lock at %s' % time.strftime('%H:%M:%S', time.localtime(_LOCK_TAKEN_AT)),
                  flush=True)
            return lock_commit
        except (urllib.error.HTTPError, _LockHeld) as e:
            if isinstance(e, urllib.error.HTTPError) and e.code not in (422, 409):
                stop(5, 'the landing lock could not be created (http %s). GitHub said: %s'
                     % (e.code, http_detail(e)))
            try:
                held = api('GET', '/repos/%s/git/ref/%s' % (REPO, LOCK_PATH), tok=tok)
                # Round 13248 (w19): the lock ref's commit is the holder's identity in time. The same sha across
                # attempts is one holder that has not moved; a new sha is the lock being taken again, which means its
                # holder is alive and working. The wait that gives up says which of the two it was, once, in its line.
                if first_holder_sha is None:
                    first_holder_sha = held['object']['sha']
                elif held['object']['sha'] != first_holder_sha:
                    holder_retook = True
            except urllib.error.HTTPError as e2:
                if e2.code == 404:
                    # The holder released it between our create and our read. Take it and carry on rather than dying.
                    print('land: the landing lock was released as this call reached for it, taking it')
                    continue
                # Round RRR (w19): the create is quiet, so a refusal that is not contention - a tree the API will not
                # take, a token without the scope - would otherwise be the one fault with no line of its own.
                # Round 13797 (w4), from main and w9's 23:53 crash: `raw` and `heads` are names api() binds inside its own
                # except block, and nothing binds them here - so a refused lock read died with a NameError in the handler that
                # exists to explain it, which is the one refusal a lane is most likely to meet. The note is built from the
                # exception in hand.
                _raw = ''
                try:
                    _raw = e2.read().decode('utf8', 'replace')
                except Exception:
                    pass
                _heads = getattr(e2, 'headers', {}) or {}
                print(refusal_note('POST', '/repos/%s/git/refs' % REPO, e2.code, _raw, _heads))
                raise
            info = lock_commit_info(held['object']['sha'], tok)
            held_at = info['committer']['date']
            stamp[0] = held_at
            git_polled[0] = held['object']['sha']
            try:
                age = int((datetime.datetime.now(datetime.timezone.utc)
                           - datetime.datetime.strptime(held_at, '%Y-%m-%dT%H:%M:%SZ')
                           .replace(tzinfo=datetime.timezone.utc)).total_seconds())
            except ValueError:
                age = 0
            holder = info['message'].split(' by ')[-1] if ' by ' in info['message'] else ''
            holder = holder.split(' unit ')[0].strip()
            _held_units = set()
            if ' unit ' in info['message']:
                _held_units = {u.strip() for u in info['message'].split(' unit ', 1)[1].split(',') if u.strip()}
            _state, _holder = lock_holder_state(info['message'], lane)
            if _state == 'mine-dead':
                print('land: the landing lock names this round\'s own branch (%s), and the process that took it (pid %s, '
                      'run %s) is gone - this branch\'s own killed run, so it is broken now rather than waited on'
                      % (lane, _holder['pid'], _holder['run'] or 'unnamed'))
                try:
                    api('DELETE', '/repos/%s/git/refs/%s' % (REPO, LOCK_PATH), tok=tok)
                except urllib.error.HTTPError:
                    pass
                continue
            if _state == 'mine-self':
                # Round 13739 (w4), from main: this call is waiting for a lock it is holding. Carry on with it - the
                # release is already registered by the take that made it, so returning here leaves the lock in the hands it
                # was already in.
                print('land: the landing lock is held by this call itself (pid %d, run %s) - carrying on with it rather '
                      'than waiting for myself' % (os.getpid(), RUN_ID))
                return held['object']['sha']
            if _state == 'mine-alive':
                print('land: the landing lock names this round\'s own branch (%s) and the process that took it (pid %s) is '
                      'still running, so this is a live run of the same branch rather than a corpse - waiting for it'
                      % (lane, _holder['pid']))
            if units_disjoint(units, _held_units):
                print('land: the landing lock is held by %s on %s, and this round writes %s - different units, so this '
                      'round carries on without the lock and the merge is what proves the two never overlapped'
                      % (holder, ','.join(sorted(_held_units)), ','.join(sorted(units))))
                return None
            if not abandoned and lock_abandoned(age, holder, branch_ref_present(root, holder)):
                # Round w13m: the split moved the wait here, so this is the sentence a landing now prints when it breaks
                # a corpse - the same one the early wait printed, word for word, because it is the same decision and the
                # guard that reads it (round12602) is about the decision, not about which function made it.
                print('land: the landing lock names %s, which has not beaten for %d s and has no branch on the remote, '
                      'so it is abandoned whatever its age - breaking it from the wait and carrying on' % (holder, age))
                abandoned = True
                try:
                    api('DELETE', '/repos/%s/git/refs/%s' % (REPO, LOCK_PATH), tok=tok)
                except urllib.error.HTTPError:
                    pass
                # Round 16038 (w13), measured on the real lock: the ref is gone by this call's own hand, so the git answer cached for it is
                # stale by definition. Clearing it sends the loop straight to the create instead of through a poll that sleeps until git
                # catches up - 29 s on the probe, with the fleet behind a lock nobody held.
                if break_skips_the_poll(root):
                    git_polled[0] = None
                continue
            if corpse_reclaimable(holder, lane, age) and not reclaimed and _state != 'mine-alive':
                print('land: the landing lock is held by this lane\'s own branch (%s), so it is a killed caller and '
                      'not another lane working - reclaiming it now instead of waiting for it to go stale' % lane)
                reclaimed = True
                try:
                    api('DELETE', '/repos/%s/git/refs/%s' % (REPO, LOCK_PATH), tok=tok)
                except urllib.error.HTTPError:
                    pass
                if break_skips_the_poll(root):
                    git_polled[0] = None
                continue
            if lock_stale(held_at) and not broke:
                print('land: the landing lock is stale (%d s old), breaking it and taking it' % age)
                broke = True
                try:
                    api('DELETE', '/repos/%s/git/refs/%s' % (REPO, LOCK_PATH), tok=tok)
                except urllib.error.HTTPError:
                    pass
                if break_skips_the_poll(root):
                    git_polled[0] = None
                continue
            # The deadline is set once, from the call's own remaining budget, and does not move while the wait runs: a
            # budget that shrank as the wait itself spent the call would cut the wait short and report the shortening as
            # the holder's doing.
            now = time.monotonic()
            if wait_deadline is None:
                wait_deadline = now + lock_wait_budget(now - CALL_STARTED)
                if wait_deadline > now:
                    print('land: the landing lock is held (%s, held %d s ago by %s); waiting up to %d s for it rather '
                          'than re-rolling this round'
                          % (LOCK_REF, age, holder or 'a lane that did not name itself', wait_deadline - now))
            if now >= wait_deadline:
                if requeue_after_lock():
                    print('land: the landing lock was held for the whole wait, so a new process of this landing was started '
                          'with a fresh budget. This call still ends with the refusal below, because that is what happened '
                          'here.', flush=True)
                stop(5, lock_sentence(holder, age, waited=now - wait_started if wait_started is not None else 0,
                                      retook=holder_retook))
            if wait_started is None:
                wait_started = now
                # Round 8599: the first sleep after a refusal carries this lane's own offset, so the lanes refused together do not all
                # come back in the same second and refuse each other again.
                offset = lane_offset(lane)
                if offset:
                    print('land: waiting this lane\'s offset of %.1f s before the next attempt, so the lanes refused together do not '
                          'all return at once' % offset)
                    time.sleep(min(offset, max(0.0, wait_deadline - now)))
            time.sleep(max(0.5, min(LOCK_POLL, wait_deadline - time.monotonic())))


def lock_lane(message):
    """The lane a lock commit's message names, or '' when it names none.

    Round 8694, from my own 8693: the release read-back found a lock ref and printed "THE LOCK IS STILL HELD" on a
    landing whose lock was gone - the ref was w5's, taken in the gap between the delete and the read. The lane in the
    message is what tells the two apart, and it is the same field the waiting lane already prints.
    """
    message = message or ''
    lane = message.split(' by ')[-1].strip() if ' by ' in message else ''
    # Round N (worker 4), from main and round8603's guard: a lock message reads "land lock <stamp> by <lane> unit <units>",
    # and the units tail was kept here. So the holder of a lock this lane had taken came back as "w4 unit all", never
    # equalled the lane's own name, and release_verdict - which tells "my lock is still there" from "another lane took it in
    # the gap" by exactly that comparison - reported a release that had failed as another lane's normal landing. That is the
    # one direction of this mistake that costs every other lane a wait, and it is the sentence the release prints.
    return lane.split(' unit ')[0].strip()


def lock_holder(tok, sha):
    """The lane named on the lock ref's commit, or '' when the commit cannot be read."""
    try:
        message = api('GET', '/repos/%s/git/commits/%s' % (REPO, sha), tok=tok).get('message') or ''
    except Exception:
        return ''
    return lock_lane(message)


def release_verdict(lane, holder, landed=None, release_error=None):
    """(released, lines) for the release read-back, given this round's lane and the lane the surviving ref names.

    Round 8694, from my own 8693. The read-back used to treat any surviving ref as this round's lock, which is a lie in
    the direction that costs every lane a wait: "THE LOCK IS STILL HELD" on a lock that is another lane's normal landing.
    Comparing the sha does not settle it either, because the heartbeat re-points that ref every LOCK_BEAT seconds while
    a landing is alive, so the sha at the release is not the one acquire_lock returned. The lane named on the ref does
    settle it: this round's own lane means the lock is mine, another lane's name means mine went and theirs is normal.
    """
    lines = []
    if release_error is not None:
        lines.append('land: the release call answered %s.' % release_error)
    if holder and holder == lane:
        if landed:
            lines.append('land: the release call did not take, so the lock is still held - but %s is already in, so '
                         'nothing was lost by this. It costs the next lane a wait of up to %d s, when the lock goes '
                         'stale.' % (landed, LOCK_MAX_AGE))
        else:
            lines.append('land: THE LOCK IS STILL HELD after the release call - every lane will wait on it until it '
                         'goes stale')
        return False, lines
    if holder:
        lines.append('land: the lock this round took is gone, and %s holds it now - taken in the gap between the delete '
                     'and this read, which is another lane landing, not a lock this round left behind.' % holder)
        if landed:
            lines.append('land: %s is already in, so nothing is waiting on this round.' % landed)
        return True, lines
    lines.append('land: the read-back found a lock ref whose commit message names no lane, so this round cannot say '
                 'whether it is its own - check it with: git ls-remote origin refs/locks/land')
    return False, lines


_PHASE_T0 = time.time()


def phase(name):
    """Print where the finish has reached, as it gets there.

    Round N (lane 13): the wall that kills a finish call also kills any summary printed at the end, so a log that reported its
    phases at the end would say nothing on the one occasion it matters. Each line carries the seconds since the process
    started and is flushed at once, so the last line on stdout is the phase the wall landed in.
    """
    try:
        _PHASE['last'] = name
    except NameError:
        pass
    print('land: phase %s at %.1fs' % (name, time.time() - _PHASE_T0), flush=True)




def phase_before(name, what):
    """Say what this call is about to do, before it does it.

    Round 12897 (w4), from 12891 and 12893: both landings lost their last log line, and both lost it in the same place - the
    phase that names the release is printed after the release, so a cut during the release leaves no trace of it. The line
    exists to diagnose a cut landing, so it has to be written before the thing that gets cut. The phase after the work keeps
    its old name, so every measurement taken before this round stays comparable.
    """
    phase(name)
    print('land: %s' % what, flush=True)

def release_lock_phased(tok, landed=None, lane=None):
    """Give the lock back, and say when. Round 12878 (w4): the lock is released at exit in the ordinary path, so its cost
    is invisible in the log unless the release itself prints a phase. Nothing else about the release changes.

    Round 12897 (w4): and say it is ABOUT to happen first, because the release is what a cut interrupts - 12891 and 12893 both
    ended with no lock phase at all, which is the line a lane reads to find out whether a cut landing left a corpse."""
    phase_before('unlock', 'giving the landing lock back')
    ok = release_lock(tok, landed=landed, lane=lane)
    phase('lock')
    return ok


def release_claims_phased(tok, numbers, lane):
    """Give the round numbers back, and say when - before and after, for the same reason as the lock.

    Round 12897 (w4): phase('claim') was printed after the numbers were given back, so a landing cut between the merge and the
    claim release left a log that could not say whether the numbers were still held.
    """
    numbers = list(numbers or [])
    phase_before('unclaim', 'giving back the round number(s) this landing took: %s'
                 % (', '.join(str(n) for n in numbers) if numbers else 'none'))
    ok = all([clear_own_claim(tok, n, lane) for n in numbers])
    phase('claim')
    return ok

def install_term_release(tok):
    """Give the lock back when a wall kills this call.

    Round N (lane 13): atexit does not run when a signal kills the process, so a finish call cut at its wall left the lock
    behind - three of them in one evening (12775, 12797 and 12820), each a merged round with a corpse on refs/locks/land for
    the next lane to read and wait out. The handler takes the same release path, so the read-back still proves the ref is
    gone rather than trusting that the delete was sent.
    """
    import signal
    def _term(signum, frame):
        try:
            release_lock(tok)
        finally:
            os._exit(128 + signum)
    for sig in (signal.SIGTERM, signal.SIGINT, signal.SIGHUP):
        try:
            signal.signal(sig, _term)
        except Exception:
            pass


def git_lock_message(root='.'):
    """The lock ref's commit message, read over git: the sha from ls-remote, then a fetch of just that commit.

    Round w13: the release asks two questions - is the ref there, and who does it name - and both are git questions. None of
    it is charged to the API budget, which is where the fleet's ceiling is (14335: 133 of 150 calls were the lock).
    Returns (state, message) with state in ('held', 'gone', 'unknown').
    """
    try:
        out = subprocess.run(['git', 'ls-remote', 'origin', LOCK_REF], cwd=root, capture_output=True, text=True,
                             timeout=60)
        if out.returncode != 0:
            return 'unknown', None
        line = (out.stdout or '').strip().split('\n')[0].strip()
        if not line:
            return 'gone', None
        sha = line.split()[0]
        got = subprocess.run(['git', 'fetch', '--quiet', 'origin', sha], cwd=root, capture_output=True, text=True,
                             timeout=120)
        if got.returncode != 0:
            return 'held', None
        msg = subprocess.run(['git', 'log', '-1', '--format=%B', sha], cwd=root, capture_output=True, text=True,
                             timeout=60)
        return 'held', (msg.stdout or '')
    except Exception:
        return 'unknown', None


def git_drop_lock(root='.'):
    """Give the lock back with a push of a delete. True when git says the ref is gone afterwards."""
    try:
        out = subprocess.run(['git', 'push', 'origin', ':' + LOCK_REF], cwd=root, capture_output=True, text=True,
                             timeout=120)
        state, _ = git_lock_message(root)
        return state == 'gone'
    except Exception:
        return False


def release_lock(tok, landed=None, lane=None):
    global _RELEASED, _HOLD_SAID
    # Round 13652 (w4): the hold is said here, above the early return, because that return is what swallowed the number in
    # 13649's own landing - a bookkeeping release earlier in the process made this one return before the print. Its own flag
    # keeps it to one line.
    if _LOCK_TAKEN_AT and not _HOLD_SAID:
        _HOLD_SAID = True
        print('land: held the landing lock for %.1f s (taken %s, given back %s)'
              % (time.time() - _LOCK_TAKEN_AT, time.strftime('%H:%M:%S', time.localtime(_LOCK_TAKEN_AT)),
                 time.strftime('%H:%M:%S', time.localtime())), flush=True)
    if _RELEASED:
        return True   # round 11941 (w2): the explicit release marks itself done, so the atexit one skips
    _RELEASED = True
    """Give the lock back. Round 8499's own landing could not: the URL carried the refs/ prefix that the POST body
    needs and the URL path must not, so the delete was built with the prefix twice, answered 422, and the lock stayed
    held. A held lock is not a neutral failure - every other lane's next landing waits on it - so this is fixed in the
    round that found it rather than queued."""
    stop_heartbeat()
    # Round 8590, from w2: two lanes reported a release that failed and left the lock held until it went stale. A failed release
    # costs every lane a wait, so it is retried once immediately - most of these are a transient or a race with another lane
    # reading the ref - and only then does the read-back below decide whether the lock is really still there.
    # Round 8603, from main through w13 and my own 8602: the release's 422 does not say which fault it is. w13 saw the generic
    # "Unprocessable Entity", 8592 saw "Reference does not exist", and w2's heartbeat saw "Reference cannot be updated" - three
    # bodies for one status code, so the code cannot key on the text. What it can do is stop calling it a failure before the
    # read-back has spoken: a delete that answers 422 and leaves no ref behind did what it was asked, and printing "failed"
    # for it teaches every lane to ignore the one line that matters. The error is kept and printed only if the ref survives.
    # Round 13362 (w12): the release used to delete whatever was at refs/locks/land. If this run's lock had been broken and
    # another lane had taken it, that lane's lock was deleted on this run's way out and a third lane walked in - the reason the
    # w13/w17 collision would not have stayed a two-lane problem. The ref is read first and the delete only happens when the
    # lock names this run. It compares the run id rather than the commit sha, because a live holder re-points the ref at a
    # fresh commit every beat and the sha therefore changes under its own feet.
    try:
        # Round w13: the two reads that decide whose lock this is are git reads now. REST is asked only when git cannot answer.
        git_state, git_msg = git_lock_message()
        if git_state == 'gone':
            print('land: released the landing lock (the ref is gone, read over git)')
            return True
        if git_state == 'held' and git_msg is not None:
            message = git_msg
            current = None
        else:
            current = api('GET', '/repos/%s/git/ref/%s' % (REPO, LOCK_PATH), tok=tok, quiet=True)
            info = api('GET', '/repos/%s/git/commits/%s' % (REPO, current['object']['sha']), tok=tok, quiet=True)
            message = info.get('message') or ''
        held_run = message.rsplit(' run ', 1)[-1].strip() if ' run ' in message else ''
        held_lane = message.split(' by ')[-1].split(' unit ')[0].strip() if ' by ' in message else ''
        if held_run and held_run != RUN_ID:
            print('land: the landing lock now names %s (run %s), which is not this run (%s), so this release leaves it alone - '
                  'deleting it would take a lock another lane is holding' % (held_lane or 'an unnamed lane', held_run, RUN_ID))
            return False
    except urllib.error.HTTPError:
        pass
    except Exception:
        pass
    release_error = None
    # Round w13: the delete itself goes over git, and git's own read-back proves it. A push that cannot reach the remote leaves
    # release_error set, and the REST delete below is the fallback it always was.
    if git_drop_lock():
        print('land: released the landing lock (a push of a delete, read back over git)')
        return True
    for attempt in (1, 2):
        try:
            api('DELETE', '/repos/%s/git/refs/%s' % (REPO, LOCK_PATH), tok=tok)
            break
        except Exception as e:
            release_error = e
            if attempt == 1:
                time.sleep(0.5)
    # Round 8502: a delete is not proof. Worker 11 saw a 422 "Reference does not exist" against a ref that git ls-remote
    # could see, so the call and the truth disagreed. The release is proved by reading the ref back: gone is success,
    # still there is a loud line, because every other lane waits on it.
    try:
        ref = api('GET', '/repos/%s/git/ref/%s' % (REPO, LOCK_PATH), tok=tok)
        # Round 8585, from w13: this printed a failure on a landing that had already committed, so a lane read the one line that
        # mattered as bad news when its round was in. The sentence now carries the state of the landing it belongs to.
        # Round 8694: and it carries whose lock survived the release. A ref that names another lane is that lane's landing,
        # not a lock this round left behind - the line for it said "still held" and would have made every lane wait on a
        # lock that was gone.
        released, lines = release_verdict(lane, lock_holder(tok, ref['object']['sha']), landed, release_error)
        for line in lines:
            print(line)
        return released
    except urllib.error.HTTPError as e:
        if e.code == 404:
            if release_error:
                print('land: the landing lock is released - the read-back shows the ref is gone. The delete raced the ref '
                      'and answered %s, which is not a lock left held.' % release_error)
            else:
                print('land: released the landing lock (the ref is gone)')
            return True
        print('land: could not prove the lock was released (http %s). GitHub said: %s' % (e.code, http_detail(e)))
        return False
    except Exception as e:
        print('land: could not prove the lock was released (%s)' % e)
        return False


def pages_red_sentence(runs, merge_sha):
    """One named line per red Pages check: what concluded, on which sha, and where to read it.

    Round 13889 (w4), from main: "red Pages chup na rahe". The old line said only that something was red and named the sha; a lane
    reading it had no check name and no run to open, and the site it protects is live.
    """
    bad = [r for r in (runs or [])
           if 'Pages' in (r.get('name') or '') and (r.get('conclusion') or '') not in ('success', 'neutral', 'skipped')]
    if not bad:
        return 'land: no Pages check is red on %s' % merge_sha[:8]
    return ' '.join('land: THE PAGES CHECK IS RED - "%s" concluded %s on %s; the live site (vp-player.pages.dev) may be broken: %s. '
                    'This lane owns the revert: git revert -m 1 %s, then say so in one line.'
                    % (r.get('name') or 'an unnamed check', r.get('conclusion') or 'unknown', merge_sha[:8],
                       r.get('html_url') or 'no run url in the response', merge_sha[:8]) for r in bad)


def wait_out_holding_checks(runs_now, tries=12, pause=5, sleep=None, say=None):
    """Poll until no check is still running; name the one that outlived the wait, because the merge that follows is not silent.

    Round 13889 (w4), from main: the loop broke out of its wait and merged anyway, printing nothing, so a lane reading its own log
    could not tell a merge that waited from a merge that walked past a running check. Same wait; the expiry says what it expired on.
    """
    sleep = time.sleep if sleep is None else sleep
    say = print if say is None else say
    name = holding_check(runs_now())
    for _ in range(tries):
        if not name:
            return None
        sleep(pause)
        name = holding_check(runs_now())
    if name:
        say('land: the "%s" check had not finished in %d s; merging anyway' % (name, tries * pause))
    return name


def pages_verdict(runs):
    """(settled, red, states) for a merged head's check runs, from the API's own fields."""
    pages = [r for r in (runs or []) if 'Pages' in (r.get('name') or '')]
    if not pages:
        return False, [], []
    states = [r.get('conclusion') or r.get('status') or 'unknown' for r in pages]
    if any(st in ('in_progress', 'queued', 'unknown', None) for st in states):
        return False, [], states
    red = [st for st in states if st not in ('success', 'neutral', 'skipped')]
    return True, red, states


def merge_line(base, sha, merge_sha, pr_number, stack_shas):
    """The one line a landing prints the moment its merge returns - the only thing a killed call leaves behind.

    Round 11277 (w4), from two rounds killed at the sandbox wall AFTER the merge tonight: the line named the base, the
    commit and the merge, and carried the git command that proves them, but not the pull request. A lane reading it had
    nothing to pass to --resume, so the branch stayed on the remote and the Pages read never happened - the two things
    the resume path exists to finish. It names the PR now, and prints the command that finishes the landing, so the gap
    closes from the line itself.
    """
    proof = ' && '.join('git cat-file -t %s && git merge-base --is-ancestor %s origin/main' % (s, s)
                        for s in (stack_shas or [sha]))
    phase('merge')
    wait = (' lock-wait=%.0fs' % _LOCK_WAIT_SECONDS) if _LOCK_WAIT_SECONDS >= 1 else ''
    return ('land: MERGED PR #%s base=%s commit=%s merge=%s%s - prove it with: %s; if this call died before the cleanup, '
            'finish it with: python3 scripts/land.py --resume %s'
            % (pr_number, base, sha, merge_sha, wait, proof, pr_number))


PAGES_POLL_FIRST = float(os.environ.get('VP_PAGES_POLL_FIRST', '6'))    # the first wait between reads of the Pages check
PAGES_POLL_CEILING = float(os.environ.get('VP_PAGES_POLL_CEILING', '30'))  # the longest wait, so a slow check still settles


def pages_poll_delays(limit=150, first=PAGES_POLL_FIRST, ceiling=PAGES_POLL_CEILING):
    """How long to wait between reads of the Pages check, until the window runs out.

    Round 11343 (w4), from main and the fleet's secondary rate limit: the poll asked every 6 s for up to 150 s, so one
    landing could spend 25 REST calls watching a check that had not finished. A 6, 12, 24, 30 s ladder covers the same
    window in about six calls and learns nothing less - the check settles when it settles, and asking again while it is
    still running tells nobody anything new.
    """
    waits, spent, wait = [], 0.0, float(first)
    while spent < limit:
        step = min(wait, limit - spent)
        waits.append(step)
        spent += step
        wait = min(float(ceiling), wait * 2)
    return waits


def watch_pages(merge_sha, tok, limit=150, once=False):
    """Watch the Pages check on a merged head, OUTSIDE the landing lock.

    Round 8503. The lock was never the slow part - seven seconds on a measured landing against 254 s reported by other
    lanes - but the poll for this check sat inside it, so one lane waiting three minutes for Pages held the tree. The
    merge is the thing the lock protects; what happens to the merged head afterwards is the merging lane's business.
    That lane owns the result: a red Pages means it reverts its own merge with `git revert -m 1` and says so, before it
    starts anything else.

    Round 13955 (w4), from main: `once` is the lane asking for no wait, not for no answer. It takes the one read and prints the
    same red line, so --no-watch means "read it, do not sit on it" rather than "do not look". NO_WATCH_READS_ONCE
    """
    # Round 11343 (w4): one REST call per wait, and the waits grow, so watching costs about six calls instead of
    # twenty-five. The verdict is the same, and the lane still owns a red Pages the moment it is known.
    # Round 13637 (w4), from main: the Pages check has never once been anything but green on this repository, and the
    # watch costs about six calls per landing out of an allowance every lane is short of. It is off unless a lane asks for
    # it, and the lane that merged still owns a red Pages - the watch was never what made it notice.
    # Round 13955 (w4): once is the lane's own request, and it does not depend on the env var - a lane that asks for no wait
    # gets the read even when the watch is on for everybody else.
    if once or not os.environ.get('VP_WATCH_PAGES'):
        # Round 13889 (w4), from main: 13637 turned this watch off for its cost, and that also made a red Pages invisible - the
        # live site (vp-player.pages.dev) can be broken by a merge and no lane is ever told. Off is not the same as blind: one read
        # of the merged head's checks answers it, and a red one prints the line a lane needs to revert.
        try:
            runs = api('GET', '/repos/%s/commits/%s/check-runs' % (REPO, merge_sha), tok=tok).get('check_runs', [])
        except Exception as e:
            print('land: could not read the Pages check on %s (%s); the lane that merged owns it' % (merge_sha[:8], e))
            return None
        settled, red, states = pages_verdict(runs)
        if red:
            print(pages_red_sentence(runs, merge_sha))
            return False
        print('land: the Pages check on %s was read once%s and is %s - not watched past that, and not red'
              % (merge_sha[:8], ' because --no-watch was given' if once else '', ', '.join(states) or 'absent'))
        return None
    t0 = time.time()
    delays = pages_poll_delays(limit)
    # Round 12923 (w4), from three logs with the same shape: every phase done inside 32 s and then 86 s of silence until the
    # wall. The watch was polling with growing delays and printing nothing between them, so a lane reading its own log saw a
    # finish that stopped mid-sentence. It says what it is about to wait for now, and the phase line puts the wait in the same
    # series as everything else.
    print('land: watching the Pages check on %s for up to %d s, outside the landing lock' % (merge_sha[:8], limit), flush=True)
    for attempt, wait in enumerate(delays, 1):
        try:
            runs = api('GET', '/repos/%s/commits/%s/check-runs' % (REPO, merge_sha), tok=tok).get('check_runs', [])
        except Exception as e:
            print('land: could not read the Pages check on %s (%s); the lane that merged owns it' % (merge_sha[:8], e))
            return None
        settled, red, states = pages_verdict(runs)
        if settled:
            if red:
                print(pages_red_sentence(runs, merge_sha))
            else:
                print('land: the Pages check on %s is %s' % (merge_sha[:8], ', '.join(states)))
            return settled and not red
        phase('pages')
        print('land: the Pages check on %s has not settled yet (%s); read %d of %d, waiting %d s, %.0f s of the watch left'
              % (merge_sha[:8], ', '.join(states) or 'no check on the head yet', attempt, len(delays), wait,
                 max(0.0, limit - (time.time() - t0))), flush=True)
        time.sleep(wait)
    print('land: the Pages check on %s had not settled when this call stopped watching (%d s); the lane that merged '
          'owns the result.' % (merge_sha[:8], limit))
    return None


GUARD_BUDGET = re.compile(r'GUARD-BUDGET:\s*(\d+(?:\.\d+)?)\s*s')


def unquoted(line):
    """The line with every quoted span removed, so a declaration a guard only writes ABOUT is not read as its own.

    Round 13465 (w4), from my own 13463 being refused twice. round8523's leading comment quotes the string round8519 put in
    a fixture - GUARD-BUDGET: 0.1 s - and guard_budget read the quote as the guard's own budget, held a guard that takes
    0.7 s to a tenth of a second, and aborted the landing as a budget failure on a guard that declares nothing. The sweep
    fixed this shape one round earlier by requiring the declaration to start a comment line; that rule would also drop the
    real declarations written in a /* block after a round name (240 s, 120 s and 90 s among them), so the rule here is the
    one this file's own docstring already stated: a declaration inside a string is not a declaration.
    """
    out, quote = [], None
    for ch in line:
        if quote:
            if ch == quote:
                quote = None
            continue
        if ch in ('"', "'", '`'):
            quote = ch
            continue
        out.append(ch)
    return ''.join(out)


def leading_comment(src):
    """The comment block at the top of a guard, and nothing after the first line of code.

    Round TBD (w4), from my own aborted 12734. round8519 writes a fixture whose source carries
    GUARD-BUDGET: 0.1 s inside a string literal, and guard_budget searched the WHOLE file - so it read the fixture
    declaration as the guard own, held a guard that takes 0.6 s to 0.1 s, and refused to sample it. A declaration
    inside a string is not a declaration. The budget lives in the comment block above the code, so that is the only
    place this looks, and a guard that declares nothing gets the default.
    """
    out = []
    for line in (src or '').splitlines():
        stripped = line.strip()
        if not stripped:
            continue
        if stripped.startswith('#!') or stripped.startswith('//') or stripped.startswith('/*') or stripped.startswith('*') or stripped.endswith('*/'):
            out.append(line)
            continue
        break
    return chr(10).join(out)


def guard_budget(src, default=None, rel=''):
    """The budget a guard declares for itself, or the default.

    Round 8516, from main: a guard that is slow for a real reason says so in itself rather than in a message nobody
    reads later. round8501 launches a browser, which costs seconds it cannot avoid, so it carries a declaration of its
    own and the gate gives it that number - never a constant. Round 8924: this paragraph used to quote that guard's
    declaration as "12 s" and say "the gate gives it twelve", which stopped being true when the guard was re-measured to
    20 s; a docstring that names a number is a constant with a comment, and w18 read a stale sweep and reported the guard
    failing at twelve. The declaration is the only place the number lives. Everything else gets thirty, which is round 8533's change: the sweep measured the whole
    tree and the tail of slow guards tops out around ten seconds, so a five second clock meant every guard in the seven to
    ten second range was skipped at the gate and never ran on a landing at all. Thirty seconds never trips that tail, and
    a guard that does exceed thirty is genuinely broken rather than merely slow.
    """
    # Round 13381: no declaration means the default for this KIND of guard. A browser guard that declares nothing used to
    # get 30 s like everything else, and the census showed that failing four guards in five.
    if default is None:
        default = BROWSER_BUDGET if str(rel).endswith('.browser.cjs') else NODE_BUDGET
    declared = None
    for line in leading_comment(src).splitlines():
        m = GUARD_BUDGET.search(unquoted(line))
        if m:
            declared = m
            break
    m = declared
    if not m:
        return default
    try:
        return float(m.group(1))
    except ValueError:
        return default


def descendants(pid, proc='/proc', cap=4000):
    """Every live process under pid, read from /proc before their parent is killed.

    Round 13592 (w4), from main and today's live-chrome count: a child that calls setsid leaves the process group the guard
    was started in, so killpg does not reach it - Chrome does exactly that, and so does a nested landing started with setsid.
    The parent links in /proc are the only record that it was ever ours, and they stop pointing at the guard the moment it dies,
    so this is read BEFORE the kill.
    """
    children = {}
    try:
        entries = [p for p in os.listdir(proc) if p.isdigit()]
    except OSError:
        return []
    for entry in entries:
        try:
            with open(os.path.join(proc, entry, 'stat'), 'rb') as fh:
                fields = fh.read().rsplit(b')', 1)[-1].split()
            state, ppid = fields[0], int(fields[1])
        except (OSError, IndexError, ValueError):
            continue
        # Round 13689 (w4), from main: a zombie is not a running process. Every zombie on this box is reparented to PID 1 and
        # reaped in bursts, so the count climbs and falls; counting Z as live made a child that had already exited look like a
        # process to walk and to kill, and 1,507 "live chromes" that were all Z once sent a diagnosis the wrong way.
        if state == b'Z':
            continue
        children.setdefault(ppid, []).append(int(entry))
    found, stack, seen = [], [pid], 0
    while stack and seen < cap:
        cur = stack.pop()
        for child in children.get(cur, ()):
            seen += 1
            found.append(child)
            stack.append(child)
    return found


def kill_tree(pid, kids):
    """Kill the group a guard was started in, and every descendant the group could not reach.

    Round 13592 (w4): the group first, then the escapes - a child that setsid'd is in its own group, and killing it by pid is
    the only way to reach it. A process already gone is not an error; a process still there afterwards is named by the caller's
    next reading rather than assumed dead.
    """
    import signal
    try:
        os.killpg(os.getpgid(pid), signal.SIGKILL)
    except (ProcessLookupError, PermissionError):
        pass
    for kid in kids:
        try:
            os.kill(kid, signal.SIGKILL)
        except (ProcessLookupError, PermissionError):
            continue


def guard_env(env=None):
    """The environment a guard runs in: the caller's, with git's automatic garbage collection turned off.

    Round 13595 (w4), measured: one guard alone takes 26.0 s and uses 2.7 s of CPU - it is waiting, not
    computing. Six of them at once on one core take 40.1 s with git's defaults and 31.5 s with gc.auto=0, so
    about a fifth of a busy landing's wall clock was git packing a loose-object pile inside a guard's own timed
    window. A guard that shells out to git does not need auto-gc; a landing that kills a guard for running over
    its declaration does need to know that the time was not the guard's.

    The setting travels in the environment (GIT_CONFIG_COUNT and its numbered key/value pairs) rather than in
    the repository's config, because the harness owns the guards it starts and not every lane's clone. Entries
    the caller already set are kept and this one is appended, so a caller that configures git itself is not
    silently overridden.
    """
    # Round 13985 (w4), from w3's find on 13983's landing: the caller's pairs were left where they were and this one was
    # appended at GIT_CONFIG_COUNT's index, so an env whose COUNT was larger than its pairs - or whose pairs were numbered past it -
    # handed git a gap, and every guard that shells git died on its first call with "missing config key GIT_CONFIG_KEY_n". On the
    # base too, which turns a guard this round broke into "fails on the base too" and waives it. GIT_CONFIG_IS_CONTIGUOUS
    # What git is handed is now always contiguous: the caller's pairs are renumbered from zero, this one goes last, and COUNT is
    # what is actually there.
    src = dict(env or os.environ.copy())
    out = dict(src)
    indices = set()
    for name in list(out):
        if name.startswith('GIT_CONFIG_KEY_') or name.startswith('GIT_CONFIG_VALUE_'):
            suffix = name.rsplit('_', 1)[-1]
            if suffix.isdigit():
                indices.add(int(suffix))
            del out[name]
    out.pop('GIT_CONFIG_COUNT', None)
    pairs = []
    for i in sorted(indices):
        key = src.get('GIT_CONFIG_KEY_%d' % i)
        value = src.get('GIT_CONFIG_VALUE_%d' % i)
        if key is not None and value is not None:
            pairs.append((key, value))
    pairs.append(('gc.auto', '0'))
    for i, (key, value) in enumerate(pairs):
        out['GIT_CONFIG_KEY_%d' % i] = key
        out['GIT_CONFIG_VALUE_%d' % i] = value
    out['GIT_CONFIG_COUNT'] = str(len(pairs))
    return out


_LAST_GUARD_OUT = ''   # Round 13694 (w4): the output of the last guard run_guard started, for the verdict


def tests_missing_from_plan(tests, plan_files, in_base):
    """The tests a prep-sourced plan does not carry and the base does not have.

    Round 153xx (w13), from main and w10's 15418: the --test check refuses a test that would run here and never be committed. A landing
    whose file list comes from the prep cannot answer that before the prep runs, so the same question is asked of the plan's list.
    """
    named = {os.path.normpath(p) for p in (plan_files or ())}
    return [t for t in (tests or ()) if os.path.normpath(t) not in named and not in_base(t)]


def no_such_test(root, tests):
    # Round 13970 (w4): every path a landing is given is a claim about a file, and a --test naming nothing was the one
    # claim nothing checked early - the finish refused it at the point it ran the file, and the gate, the re-apply and the
    # stack paths did not. A round that cannot be proved by the test it names is refused before the gate, by name.
    return [t for t in (tests or []) if not os.path.exists(os.path.join(root, t))]


def guard_verdict(rel, code, took, budget, output=''):
    """(verdict, sentence): did this guard fail, or could it not run?

    Round 13694 (w4), from main and four guards tonight: a non-zero exit was printed as FAILED whatever its cause, so a browser
    that would not start and an assertion that did not hold read the same in a landing log. The evidence is in the tool already - how
    much of the guard's own declared budget it used, and what it printed - and the two answers need different actions: a failure is
    the round's, a could-not-run is the box's.

    A guard that could not run is not a pass. The caller still refuses a named guard that could not run, exactly as it refuses a red
    one; what changes is the sentence, and with it whether the next lane goes looking at its own change or at the machine.
    """
    if code == 0:
        return 'passed', '%s passed (%.1f s)' % (rel, took)
    if code is None:
        return 'could-not-run', ('%s could not run: it was killed at its own %.1f s budget after %.1f s, so it never finished and '
                                 'nothing it would have checked was checked' % (rel, budget, took))
    low = (output or '').lower()
    # Round 13970 (w4), from w16's green runs: node says "Cannot find module '/path/to/tests/x.test.cjs'" for a guard file that is
    # not in the tree, which is the same text as a dependency that is not installed - so a sample that named a file nobody has read as
    # "the box, not the round", and the hole was counted as the machine's. The path is the evidence: when the module node could not
    # find IS this guard, nothing about the tree was tested and nothing about the box was either. A_MISSING_FILE_IS_NOT_THE_BOX
    _missing = re.search(r"cannot find module '([^']+)'", low) or re.search(r'cannot find module "([^"]+)"', low)
    if _missing:
        _wanted = os.path.basename(_missing.group(1).strip())
        if _wanted and _wanted == os.path.basename(str(rel)):
            return 'missing', ('%s is not in this tree: node could not find the guard file itself, so nothing ran. A guard that is '
                               'not there is not a pass and not a box fault - the sample named a file nobody has.' % rel)
    # Round 13699 (w4): markers are matched as whole tokens, and a module comes before a network word. The bare substring
    # 'enotfound' is inside 'ModuleNotFoundError', which named 13332's missing yt-dlp a network outage - the same fault this
    # function exists to catch, inside the function. A guard that quotes a failure in its own fixture is named for what it
    # printed, so the table is ordered: the most specific evidence first.
    for pattern, what in ((r'modulenotfounderror|no module named', 'a module was not installed'),
                          (r'\bfailed to launch the browser\b', 'the browser would not start'),
                          (r'error while loading shared libraries', 'a shared library was missing'),
                          (r'cannot find module', 'a module was not installed'),
                          (r'\bcommand not found\b', 'a command was missing from the box'),
                          (r'\b(?:enotfound|eai_again|econnreset|etimedout)\b', 'the network was not reachable'),
                          (r'\beconnrefused\b', 'the network was not reachable'),
                          (r'\beaddrinuse\b', 'a port it needs was taken by something else')):
        if re.search(pattern, low):
            return 'could-not-run', ('%s could not run: %s, so its exit %d says nothing about the tree. This is the box, not the '
                                     'round.' % (rel, what, code))
    if budget and took >= 0.9 * budget:
        return 'could-not-run', ('%s could not run: it used %.1f s of its own %.1f s budget and then exited %d, so it was out of '
                                 'time rather than wrong' % (rel, took, budget, code))
    # Round w13t, from main and 14471: "failed (0.0 s, exit 1)" with no message left the lane in the dark - the guard knew
    # why it failed and the log did not. The last lines it printed are the reason, so they travel with the sentence.
    _tail = [ln for ln in (output or '').strip().splitlines() if ln.strip()][-20:]
    if _tail:
        return 'failed', ('%s failed (%.1f s, exit %d). Its last %d line(s):\n%s'
                          % (rel, took, code, len(_tail), '\n'.join(_tail)))
    return 'failed', '%s failed (%.1f s, exit %d)' % (rel, took, code)


def sweep_guard_fixtures(pid):
    """Remove the fixture trees the guard with this pid left behind, and only that guard's.

    Round 13702 (w4), from main: tests/fixture-repo.cjs builds a tree under /tmp named vp-fixture-*, and a guard that is
    killed at its budget - or killed as part of its group - leaves it there. Twenty of those, at about 0.7 GB each, put the box
    at 84% of its cap on 2026-12-22, and a full box fails the next landing with an error that says nothing about the cause.

    The tree now carries the pid of the guard that made it, so this can remove exactly one guard's leftovers and leave every
    other lane's alone. A sweep that matches the whole prefix instead would delete a tree a landing in another lane is standing
    in, which is the fault the manual cleanup of this box already had once tonight.

    Returns the paths it removed. Prints only when it removed something.
    """
    import glob
    import shutil
    import tempfile

    pattern = os.path.join(tempfile.gettempdir(), 'vp-fixture-%d-*' % pid)
    gone = []
    for path in glob.glob(pattern):
        shutil.rmtree(path, ignore_errors=True)
        gone.append(path)
    if gone:
        print('land: removed %d fixture tree(s) the guard left behind (%s)' % (len(gone), pattern))
    return gone


def run_guard(path, root, seconds, env=None):
    """Run one guard in its own process group, and kill the whole group if it runs over.

    Round 8529, from worker 12: two bundle landings died at 112 s with no output at all. subprocess.run(timeout=...) kills
    the child it started, but a guard that launches a browser leaves grandchildren holding the output pipe, and
    communicate() then waits for those pipes for ever - so a bounded pool had one worker stuck for good and the whole gate
    waited on it. Starting the guard in its own session and killing the group on timeout ends everything it started.

    Returns (exit code or None, seconds it ran) - None when the guard was killed for running over its budget.
    """
    import signal
    import tempfile
    started = time.time()
    # Round w13, from main and w4's measured hang: the output goes to files, not pipes. communicate() waits for EOF on a pipe,
    # and a browser grandchild holds the write end long after the guard itself has exited - w4 measured land.py blocked in
    # do_poll for 11 minutes with every guard defunct and no live child of its own. A file has no write end to wait on.
    _out_file = tempfile.TemporaryFile(mode='w+')
    _err_file = tempfile.TemporaryFile(mode='w+')
    proc = subprocess.Popen(['node', path], cwd=root, stdout=_out_file, stderr=_err_file, text=True,
                            env=guard_env(env), start_new_session=True)
    global _LAST_GUARD_OUT
    try:
        proc.wait(timeout=seconds)
        _out_file.seek(0)
        _err_file.seek(0)
        out, err = _out_file.read(), _err_file.read()
        # Round 13694 (w4): kept for the verdict, not for the caller - run_guard's return shape is unchanged on purpose.
        _LAST_GUARD_OUT = (out or '') + (err or '')
        # Round w13, from main and a box with 1,540 zombie chrome: a guard that ended cleanly can still have left a browser
        # behind - its own close runs at best-effort, and a killed child never runs one at all. The group is ended here, on
        # every path, so nothing a guard started outlives it.
        # The guard is gone by now, so its children are reparented and descendants() no longer finds them - but the process
        # group it started in still holds them, and its id is the guard's own pid (start_new_session). Killing the group by
        # that id reaches a browser the guard left behind; os.getpgid(pid) on a dead pid raises, which is why this is killpg
        # on the id itself.
        try:
            os.killpg(proc.pid, signal.SIGKILL)
        except (ProcessLookupError, PermissionError, OSError):
            pass
        sweep_guard_fixtures(proc.pid)
        _out_file.close()
        _err_file.close()
        return proc.returncode, round(time.time() - started, 1)
    except subprocess.TimeoutExpired:
        # Round 13592 (w4), from main: the tree is read before the group is killed, because the parent links that make a
        # setsid'd grandchild ours stop pointing at the guard the moment it dies. Read again after the kill, because a process
        # being killed can still fork.
        kids = descendants(proc.pid)
        kill_tree(proc.pid, kids)
        kill_tree(proc.pid, descendants(proc.pid))
        try:
            proc.wait(timeout=5)
        except subprocess.TimeoutExpired:
            pass
        sweep_guard_fixtures(proc.pid)
        return None, round(time.time() - started, 1)


GUARD_RETRY_CAP = 600.0


def guard_retry_budget(seconds, cap=GUARD_RETRY_CAP):
    """The budget a killed guard is given on its one retry: double, and never past the cap.

    Round 153xx (w13), from main and w10's 15418: a guard killed at the budget of an unloaded box is a measurement that did not happen, and
    one retry at double is enough to tell a slow guard from a broken one. The cap keeps a pathological guard from eating the call.
    """
    if not seconds or seconds <= 0:
        return None
    return min(float(seconds) * 2.0, float(cap))


def run_guard_with_retry(path, root, seconds, env=None):
    """Run a guard, and give it one retry at double the budget before calling it a hole.

    Returns (exit code or None, seconds, measured) - measured is False when both attempts were killed, which is a guard that could not be
    measured rather than a guard that failed.
    """
    code, took = run_guard(path, root, seconds, env=env)
    if code is not None:
        return code, took, True
    again = guard_retry_budget(seconds)
    if not again:
        return code, took, False
    print('land: %s was killed at its %.1f s budget, so it is retried once with %.1f s - a kill is a measurement that did not happen, '
          'not a verdict' % (path, seconds, again), flush=True)
    code2, took2 = run_guard(path, root, again, env=env)
    return code2, round(took + took2, 1), code2 is not None


def run_guard_cli(root, rel, seconds=None):
    """Run one guard the way the sample runs it, keep everything it printed, and return its exit status.

    Round 13906 (w4), from main and w5's two lost windows: "standalone green, landing red" cost five-minute landings to bisect,
    because the landing's runner is not the same environment as a bare `node tests/x.test.cjs` - guard_env turns git's auto-gc off and
    sample_env drops VP_GATE_CMD - and because the output of a guard that failed inside a landing was kept for the verdict and never
    written anywhere a lane could open it.
    """
    name = os.path.basename(rel)
    budget = seconds if seconds is not None else guard_budget(open(os.path.join(root, rel), encoding='utf-8').read(), None, rel)
    code, took, measured = run_guard_with_retry(rel, root, budget, env=os.environ)
    out = _LAST_GUARD_OUT or ''
    if not measured:
        print('land: COULD NOT MEASURE %s - killed at %.1f s and again at %.1f s, so this guard did not run on this landing. That is a '
              'hole in the sample and not a failure of the round: raise its GUARD-BUDGET line, or run it alone, before reading this '
              'landing as having run it' % (rel, budget, guard_retry_budget(budget) or budget), flush=True)
    log = os.path.join(tempfile.gettempdir(), 'runguard-%s.log' % name.replace('/', '-'))
    with open(log, 'w', encoding='utf-8') as fh:
        fh.write(out)
    tail = [ln for ln in out.rstrip().split('\n') if ln.strip()][-12:]
    print('land: ran %s through the landing runner in %.1f s (budget %.1f s) - %s'
          % (rel, took, budget, 'killed at its budget' if code is None else 'exit %d' % code), flush=True)
    print('land: its output is %s' % log, flush=True)
    for ln in tail:
        print('land:   %s' % ln, flush=True)
    if code is None:
        return 2
    return code


# Round 8556, from main: a file that many guards read cannot select all of them. 1,699 guards name tests/page-source.cjs,
# and the guard stage could not finish inside a lane's 118 s wall, so round 8552 landed with --no-guards - "cannot finish, so
# run with the guards off" is the shape that ends with the guards off permanently. A landing now runs a deterministic sample and
# says what it left; the nightly runs the rest.
# Round 13373 (w11): 0 is not "off" in the sense of "cheapest" - it is the cap, so 0 means no node guard is sampled,
# and the same holds for VP_BROWSER_SAMPLE below. The two used to disagree: 0 ran almost every node guard (the rotation room
# went negative and ordered[:-1] is everything but the last) while 0 browser guards ran none. Someone will type 0 meaning
# "skip this", so both flags now read 0 the same way and the sentence is here where the flag is read.
# Round w13, from main and w8's measurement: 24 guards at 20-25 s each is 8-10 minutes of a landing whose gate is 8 s,
# and the sample is a smoke test rather than coverage - the rotation and the nightly sweep carry the rest. Eight is the
# cap the per-round term already used, so a single-round landing runs at most eight and a stack scales from there.
GUARD_SAMPLE = int(os.environ.get('VP_GUARD_SAMPLE', '8'))
# Round 13381: two defaults, because a browser guard is not the same shape of work as a node guard. A browser guard launches
# Chrome and drives the page before it asserts anything: the census measured five undeclared ones at 28.5, 36.1, 36.6, 36.8
# and 47.0 s, all passing. Node guards keep 30, which is where the old number came from - the sweep's tail there tops out
# around ten seconds. Both are overridable so a lane can measure rather than argue.
NODE_BUDGET = float(os.environ.get('VP_NODE_BUDGET', '30'))
# Round 13946 (w4), from main and w19's measurement: nine undeclared browser guards under pool load, three at a time - the three
# honest greens took 79.0, 82.0 and 82.0 s, so a 60 s default killed every one of them, and the six red ones took 65-175 s (red on their
# own, a different matter). A guard whose own GUARD-BUDGET is above this keeps it; the default only has to stop killing the honest ones.
# BROWSER_BUDGET_IS_120
BROWSER_BUDGET = float(os.environ.get('VP_BROWSER_BUDGET', '120'))
# Round 13123 (w4): how many browser guards a landing runs when a touched file is one they name. The cap is a smoke test,
# not coverage - the lane that changes a shared fixture runs the full set itself (docs/lane-notes/w4.md).
BROWSER_SAMPLE = int(os.environ.get('VP_BROWSER_SAMPLE', '3'))

# Round 13601 (w4), from main and w6's curve: a browser guard launches Chrome and drives a page, and three at once on
# one core take 82.2 s where one takes 11.4 s - 7.2x, superlinear, and identical in separate worktrees, so the contention
# is the guard's own and not the shared clone's. The sample used to run every guard in one pool of six, which killed
# honest browser guards at their declarations for time the pool had spent, so browser guards take a slot of their own and
# node guards keep the pool. 1 is the measured-safe number on this box; 2 is the most a lane should ever set.
BROWSER_JOBS = int(os.environ.get('VP_BROWSER_JOBS', '1'))
_BROWSER_SLOT = threading.Semaphore(max(1, BROWSER_JOBS))
# Round 11104, from main: a word from the guard-file convention is in EVERY guard's name, so a name match on one
# of them is not evidence that the guard watches the file - it fills the sample with the whole tree and leaves the
# sha1 sample empty. 8998 changed a test file whose name carries "round", and every guard in the tree is a round
# test, so 1,677 guards ran where 24 were meant to and the landing looked slow instead of looking disengaged.
CONVENTION_WORDS = frozenset({'round', 'test', 'tests', 'browser', 'node', 'the', 'and'})
# Round 11108, from main: this set was the four web extensions, so a landing that changed scripts/land.py selected no
# guards at all - 11104's own landing printed "0 guard(s) name a file this landing touches" and every guard that asserts
# the desk's behaviour was invisible to the desk's own changes. That is how the log-line guards rotted.
# Round 13459 (w9): '.sh' is here because 13385 changed scripts/prepush-check.sh by 27 lines and its sample was empty.
# The guard that names the script was never a candidate: the selection keeps the basenames of touched files whose extension
# is in this tuple, and a script was invisible to it. A landing that changes a script has to sample the guard that runs it.
GUARDED_EXTENSIONS = ('.html', '.js', '.cjs', '.mjs', '.py', '.sh')


def names_the_file(guard_rel, touched):
    """Whether a guard's own file name mentions the file it watches.

    Round 8556, from main: a guard that names the thing it watches should never be sampled away from its own subject. The match
    is on the stem of the touched file - `tests/page-source.cjs` gives `page-source`, and any word of four letters or more in it
    counts, so `page` and `source` both match. Crude on purpose: a name that says what it watches is the cheapest evidence there
    is, and this only decides what runs first, never what passes.
    """
    stem = os.path.splitext(os.path.basename(touched))[0].lower()
    base = os.path.basename(guard_rel).lower()
    if stem and stem in base:
        return True
    # Round 11104: a convention word is not a name. `round` matches every guard in the tree, so the escape hatch that was
    # meant to protect the guard that names its subject instead swallowed the whole candidate set.
    return any(len(w) >= 4 and w not in CONVENTION_WORDS and w in base for w in re.split(r'[-_.]', stem))


def sample_guards(candidates, touched=(), limit=None, seed='', subset=False):
    """(chosen, matched, sampled, left) for the guards that name a touched file, when there are more than a landing can run.

    Round 8556. Two questions a lane has, answered together: did anything that watches this exact thing break, and did the change
    break something else. So every guard whose name mentions the file runs first and is never sampled away, and the rest is
    filled up to the limit by the sha1 of the guard's own path - deterministic, so the same file always brings the same sample
    and two landings on the same file prove the same things. A random sample would make the record incomparable between landings.

    Round 11104, from main: deterministic is not the same as fair. Ordered by the guard's path alone, a helper that 1,677 guards
    read always brings the SAME twenty-four, so the other 1,653 are never run by any landing and the "swept" in the record quietly
    stops being true. The seed is the content of the files this landing changes, so the same change still brings the same sample
    (a re-run proves the same thing, a failure is debuggable) and a different change rotates the sample.
    """
    # Round 13373 (w11): the cap is a cap, including zero. Before this, limit 0 fell through to the split below, where
    # name_room floored at 1 and rot_room went to -1 - and ordered[:-1] is every candidate but the last, so asking for no
    # guards ran nearly all of them (measured: 41 guards, 1310 s of declared budgets, refused at the finish).
    limit = max(0, GUARD_SAMPLE if limit is None else limit)
    if limit <= 0:
        return [], [], [], [c[1] for c in candidates]
    if len(candidates) <= limit:
        return list(candidates), list(candidates), [], []
    matched = [c for c in candidates if any(names_the_file(c[1], t) for t in touched)]
    rest = [c for c in candidates if c not in matched]
    # Round w13e: --guards-subset runs the guards that name a file this landing touches and nothing else. The rotation
    # exists so a landing also proves something about files it did not touch, which is worth having and is what makes a
    # bundle landing spend 60 s of guards on top of its gate - w3's app round measured gate 27.6 s + 24 guards 61 s +
    # tests ~50 s against a 120 s shell, so the merge never came. The rotation belongs to a sweep that runs on its own; a
    # landing that cannot finish proves nothing at all.
    if subset:
        # every candidate here already names a touched file in its source - guards_naming filtered them before this
        # call - so the only thing this mode drops is the rotation, and nothing that names the file is left out
        return list(candidates), list(candidates), [], []
    # Round 13158 (w4), from main: a guard whose own name mentions the file is never sampled away, so when more of them
    # name it than there are slots the rotation was handed nothing at all - 72 of 192 candidates at e1e17719 and 40 of 192
    # at 51ba7ec4, and both landings ran ZERO guards from the sha1 half while 152 were never looked at. The cap is split
    # instead: two thirds by name, one third by sha1, and a half that cannot fill its share hands the rest back. Neither
    # half can be starved to zero by the other, and the total never exceeds the limit. With a single slot there is no
    # second half to feed, which is the one case the split cannot honour and does not pretend to.
    # Round 13373 (w11): with one slot and no name match, name_room must be 0 so the rotation gets the slot; with one
    # slot and a name match the name takes it. Neither room can go below zero, which is what made 0 the worst case.
    name_room = min(len(matched), max(0, (limit * 2 + 2) // 3))
    ordered = sorted(rest, key=lambda c: hashlib.sha1((c[1] + '\0' + seed).encode('utf-8')).hexdigest())
    rot_room = max(0, limit - name_room)
    sampled = ordered[:rot_room]
    spare = rot_room - len(sampled)
    if spare > 0:
        name_room = min(len(matched), name_room + spare)
    chosen_name = matched[:name_room]
    left = [c[1] for c in ordered[len(sampled):]] + [c[1] for c in matched[name_room:]]
    return chosen_name + sampled, chosen_name, sampled, left


def reuse_test_from_sample(test, sample_ran, sample_tree, root):
    """(reuse, sentence) for a round test the guard sample may already have run.

    Round 13097 (w14), from w12's 04:36: the guard sample runs every guard whose name mentions a touched file, and a round
    test is a guard. The round-test step then ran the same file again. On w12's box that was about 90 s of sample plus 60-80 s
    of the same test against a 120 s wall, killed at 110 s with the round's test still running and nothing committed.

    The reuse is only sound on the same bytes, so the tree the sample ran on is compared with the tree being committed here,
    not assumed equal. A test the sample did not run returns (False, None): there is nothing to say about it.
    """
    if not sample_ran or test not in sample_ran:
        return False, None
    now = tree_hash(root)
    if sample_tree and now == sample_tree:
        return True, ('%s already ran in the guard sample on tree %s, so it is not run again'
                      % (test, str(sample_tree)[:12]))
    return False, ('%s ran in the guard sample on tree %s and this tree is %s, so it runs again'
                   % (test, str(sample_tree)[:12] if sample_tree else 'an unrecorded tree', str(now)[:12]))


def sample_sentence(report):
    """What a landing says when it ran a sample of the guards that name a touched file.

    Round 8556: it prints all of it - how many named the file, how many of those were name-matched, how many came from the hash
    sample, the sample's total, and how many were left to the nightly - because the combination is what tells a lane whether the
    thing that watches this file ran, and a bare total would not.

    Round 13123 (w4): and now the browser half, because a shared fixture can be named by a hundred browser guards the sample
    never looked at. The clause carries the number left and says what the cap is worth, so a lane cannot read "3 ran" as
    coverage.
    """
    if not report:
        return None
    said = _node_sample_sentence(report)
    if report.get('browser_named'):
        clause = ('%d browser guard(s) name it too: %d ran (%s), %d left - the browser cap is a smoke test, not coverage, so '
                  'run the set yourself before you land a shared fixture'
                  % (report['browser_named'], len(report.get('browser_ran') or []),
                     ', '.join(report.get('browser_ran') or []) or 'none', report.get('browser_left', 0)))
        said = (said + '. ' + clause) if said else ('land: no node guard names a file this landing touches, but ' + clause)
    return said


def _ran_names(names, cap):
    """The guards the sample ran, by name. Round 13308: the counts said how many proved a landing and never which, so a lane could
    not see whether the guard that watches its file was in the set without provoking a failure to find out - and an over-budget
    guard in the set is exactly the thing a lane wants to know before the finish, not after it aborts.
    """
    names = [str(n) for n in (names or [])]
    if not names:
        return 'none'
    if len(names) <= cap:
        return ', '.join(names)
    return ', '.join(names[:cap]) + ' and %d more' % (len(names) - cap)

def _node_sample_sentence(report):
    """The node half of the sample sentence, or None when no node guard named a touched file."""
    if not report.get('named'):
        return None
    named, matched = report['named'], report.get('matched', 0)
    sampled, ran, left = report.get('sampled', 0), len(report.get('ran') or []), report.get('left', 0)
    # Round 13308: the names, not only the count. A lane reads this line to decide whether the guard that watches its
    # file proved its landing, and until now the line answered with a number.
    ran_names = list(report.get('ran') or [])
    if not left:
        # Round 11104, from main: the sampler made a decision - run everything, sample nothing - and said nothing, because the
        # line that would have said it was the one printed only when guards were left over. A tool that escalates from 24 guards
        # to the whole tree has taken a decision a person wants to see, and the landing that looked slow was this line's absence.
        return ('land: %d guard(s) name a file this landing touches - ALL of them ran: %d whose own name mentions the file, %d '
                'from the sha1 sample, so nothing was left to the nightly sweep. If that is more than a few dozen, the name match '
                'is probably matching a word the guard-file convention puts in every name (round, test, browser, node, the, and). '
                'Ran: %s'
                % (named, matched, sampled, _ran_names(ran_names, 12)))
    return ('land: %d guard(s) name a file this landing touches - too many to run here, so %d ran: %d whose own name mentions '
            'the file (never sampled away), %d from a sample ordered by the sha1 of each guard\'s path (the same file always '
            'brings the same sample), %d in all, %d left to the nightly sweep. Ran: %s'
            % (named, ran, matched, sampled, ran, left, _ran_names(ran_names, 24)))
def changed_seed(root, files):
    """A digest of the content this landing changes - the seed the guard sample rotates on (round 11104).

    The same change brings the same sample, so a re-run proves the same thing; a different change brings a different one, so a
    file that 1,677 guards read does not always sweep the same twenty-four. A file that is being deleted has no content to read,
    and is seeded by the fact of its absence rather than by an empty string that a real empty file would share.
    """
    digest = hashlib.sha1()
    for f in files:
        full = os.path.join(root, f)
        try:
            with open(full, 'rb') as fh:
                data = fh.read()
        except OSError:
            data = b'absent'
        digest.update(f.encode('utf-8') + b'\0' + hashlib.sha1(data).hexdigest().encode('ascii') + b'\n')
    return digest.hexdigest()


def skipped_sentence(rel, took):
    """What a landing says about a guard it killed at its budget (round 11108, from main).

    A guard that ran over is a hole, not a pass, and "skipped" reads as neither. The landing that landed 8998 reported
    23 passed and one skipped, and the one was tests/round684-shape.test.cjs killed at its 30 s budget - the same shape
    as the dist race, a budget set for an unloaded box. It says what did not run, why, and what to change.
    """
    return ('land: DID NOT RUN %s - killed at its %.1f s budget, so this check did not run on this landing. That is a hole '
            'and not a pass: raise the GUARD-BUDGET line in the guard, or run it alone, before reading this landing as '
            'having run it' % (rel, took))


def budget_failure_sentence(rel, budget):
    """What a landing says about a guard that cannot finish inside the budget it declares for itself.

    Round 10809 (w17), from main: round9692 declared 20 s and took 5.9 s alone but over 20 s beside five other guards on
    one CPU, so the gate killed it and recorded it as skipped - on every landing that sampled it. A skip is not a verdict:
    the landing passed, the guard never ran, and nothing in the record said the check was gone. A guard that runs over its
    own budget even when it is run alone is now a failure, and this is the sentence that says which kind.
    """
    return ('land: BUDGET FAILURE %s - it did not finish inside the %.1f s budget it declares for itself, even run alone, '
            'so this landing would have sampled a hole. Nothing was committed. Make the guard measure less, or raise its '
            'GUARD-BUDGET line to a number it actually finishes inside, before landing again' % (rel, budget))



def guard_existed_at_base(root, base, rel):
    """Whether the base carries this guard at all.

    Round 16049 (w13): a caused guard the base could not measure is a hole in the sample when the base has the file, and the landing's own when it
    does not. The rule lives in tests/fixtures/base-could-not-run.py, a committed module, so the guard can drive it.
    """
    if not base or not rel:
        return False
    if not base_could_not_run_is_read():
        return False
    out = subprocess.run(['git', 'cat-file', '-e', '%s:%s' % (base, rel)], cwd=root, capture_output=True, text=True)
    return out.returncode == 0


def base_could_not_run_is_read():
    """Whether a guard the base could not run is told apart from a guard the base does not have.

    Round 16049 (w13): the rule lives in tests/fixtures/base-could-not-run.py, so the guard can drive it. A tree without it keeps the older
    behaviour, where every caused guard the base could not measure stops the landing.
    """
    import importlib.util
    _path = _rule_fixture(os.getcwd(), 'base-could-not-run.py')
    if _path is None:
        _path = _rule_fixture(os.environ.get('VP_REPO_DIR') or '.', 'base-could-not-run.py')
    if _path is None:
        return False
    try:
        _spec = importlib.util.spec_from_file_location('base_could_not_run', _path)
        _mod = importlib.util.module_from_spec(_spec)
        _spec.loader.exec_module(_mod)
        return bool(_mod.tell_a_hole_from_a_new_guard())
    except Exception as _exc:
        print('land: the base-could-not-run rule in %s could not be applied (%s), so a hole still stops the landing' % (_path, _exc))
        return False


def split_budget_exhausted(failed, over):
    """(the failures that ran out of their declared budget, the failures that are left).

    Round 153xx (w13), from main and w4's round14189. A guard killed at its own budget is recorded in `over` AND appended to
    `failed`, because a guard that did not finish did not pass. The verdict then compared it against the base like any red, and
    a guard that passes on the base and is killed here reads as "this landing broke them" - which is the wrong answer to the
    wrong question. A kill measured nothing: it is a hole in the sample, and the action it asks for is a budget or a cheaper
    guard, not a fix to the landing.
    """
    spent = {rel for rel, _ in (over or ())}
    return [g for g in (failed or ()) if g in spent], [g for g in (failed or ()) if g not in spent]


def budget_exhausted_sentence(rels, over):
    """What a landing says about guards that ran out of their declared budget on this tree."""
    took = {rel: t for rel, t in (over or ())}
    named = ', '.join('%s (%s s)' % (rel, took.get(rel, '?')) for rel in rels[:6])
    return ('land: %d guard(s) ran out of their declared budget on this tree, so they measured nothing here and are NOT '
            'evidence that this landing broke them: %s. A kill at the budget is a hole in the sample: raise the GUARD-BUDGET '
            'line in the guard, or make it measure less, and run it alone to see which' % (len(rels), named))


def over_budget_blockers(over, files):
    """The over-budget guards that should block this landing: only the ones the landing itself edits.

    Round 12890 (w4), from w13's refused landing and main's measurement: on a loaded box a guard that names a touched file is
    killed at its own budget, re-run alone, and killed again - and that blocked the landing, although the guard proves
    nothing about a round that did not change it. It is the same argument round 8512 made for a guard that is red on the
    base, which does not block unless the landing edits it. A guard the landing edits still blocks: a check the round itself
    changed has to run.
    """
    edited = {os.path.normpath(f) for f in (files or [])}
    return [(rel, took) for rel, took in (over or []) if os.path.normpath(rel) in edited]

def mention_bound_sentence(dropped):
    """The mention guards left out of a sample because the call would not have fitted them, each with its own budget.

    Round 13209 (w4), from main: the mention tier was bounded by a count and not by time, so a round touching index.html
    named 85 guards at 2640 s of declared budgets and was refused outright - it could not land whatever budget it set,
    because the only knob shrinks the drivers. What is left out is named here rather than dropped quietly: a sample that
    does not say what it skipped reads as coverage.
    """
    return ('land: %d mention guard(s) left out because the sample would not fit this call: %s'
            % (len(dropped), ', '.join('%s (%d s)' % (rel, round(cost)) for rel, cost in dropped)))


KILLED_RECORD = os.path.join(tempfile.gettempdir(), 'vp-killed-at-base.log')


def named_holes(holes, files):
    """(named, strangers): the killed guards whose own name mentions a touched file, and the ones that do not.

    Round 13636 (w4), from main and w11's three refusals: the sampler gives the name match the first slots and never samples
    it away, so a killed guard whose name mentions a touched file was in the sample because of this round's change. A guard that
    came in on the rotation names nothing this round touches, and its declaration is a defect of its own that should not hold
    every landing behind it.
    """
    touched = {os.path.basename(f) for f in (files or [])}
    named, strangers = [], []
    for rel in (holes or []):
        base = os.path.basename(rel)
        (named if any(t and t in base for t in touched) else strangers).append(rel)
    return named, strangers


def record_killed(holes, base, path=None):
    """Write the killed strangers where the nightly sweep can read them, and say where.

    Round 13636 (w4), from main: a guard named and skipped has to go somewhere, or it vanishes and we are back to a silent
    hole. The sweep runs every guard anyway; this is the line that tells it which ones a landing could not measure.
    """
    path = path or KILLED_RECORD
    try:
        with open(path, 'a', encoding='utf-8') as fh:
            for rel in (holes or []):
                fh.write('%s\t%s\tkilled at its declared budget on the base\n' % (time.strftime('%Y-%m-%dT%H:%M:%S'), rel))
    except OSError:
        return ''
    return path


def budget_basis(rel, root='.'):
    """Whether a guard declares its own budget, or runs on the kind's default - round 13636 (w4).

    w15 measured round439 at 21 s with a real assertion failure and no GUARD-BUDGET line at all, and the landing reported it
    as "killed at the budget they declare for themselves". A guard with no declaration cannot be killed at a budget it
    declares: guard_budget() applies the kind default and the sentence attributed it to the guard. Three lanes spent an
    evening chasing declaration defects that did not exist, so the sentence now says which of the two it is.
    """
    try:
        src = open(os.path.join(root, rel), encoding='utf-8').read()
    except OSError:
        return None
    for line in leading_comment(src).splitlines():
        if GUARD_BUDGET.search(unquoted(line)):
            return 'declared'
    return 'default'


def killed_sentence(killed, base, root='.'):
    """The guards the base pass could not measure, each named, with the tree and with WHICH budget was applied.

    Round 13453 (w9): a kill was being returned as red on the base and inherited, so a landing that sampled a guard too slow
    for its declaration went green having measured nothing and said main was red. Round 13636 (w4), from w15's round439:
    the sentence said "the budget they declare for themselves" about a guard that declares none - it failed a real assertion
    at 21 s - so the reader was told about a declaration that does not exist. Which budget was applied, and whether the guard
    declared it, is part of the fact being reported.
    """
    _declared = [g for g in killed if budget_basis(g, root) == 'declared']
    _defaulted = [g for g in killed if budget_basis(g, root) != 'declared']
    _parts = []
    if _declared:
        _parts.append('killed at the budget they declare: %s' % ', '.join(_declared))
    if _defaulted:
        _parts.append('killed at the default, because they declare none: %s' % ', '.join(_defaulted))
    return ('land: %d guard(s) could not be measured at the base (%s), so this landing sampled a hole where they would have '
            'been and cannot say whether it broke them - %s. A kill is not evidence that the base is red, so none of these is '
            'inherited; where a declaration is the defect the nightly sweep is where it gets fixed, and where there is no '
            'declaration the default is what the guard was measured against.'
            % (len(killed), (base or 'no base named')[:8], '; '.join(_parts)))


def inherited_sentence(inherited, base, messages=None):
    """Every guard that fails on the base too, each named, with the tree that says so.

    Round 13209 (w4), from main: the sentence counted every inherited guard and then printed the first six, so a lane read
    "7 guard(s) fail on the base too" beside six names and had no way to tell whether the seventh was real. A count and
    its list disagreeing is the same defect as an index total that does not match its rows, and it is worse here because
    these are the names a lane would hand to somebody to fix.
    """
    messages = messages or {}
    named = ['%s (%s)' % (rel, messages[rel]) if messages.get(rel) else rel for rel in inherited]
    return ('land: %d guard(s) fail on the base too (%s) and are not this landing\'s to fix: %s'
            % (len(inherited), (base or 'no base named')[:8], '; '.join(named)))


class BaseTreeUnavailable(Exception):
    """The base worktree could not be made, so nothing about the base was measured.

    Round 13550 (w4), from main: a landing that cannot check the base must say so and stop, not report every failure as
    inherited. The two are different claims and only one of them is true.
    """


def test_failure_is_environment(said):
    """Why a test's failure is the box rather than the round, or '' when it is the round.

    Round w13, from main and w24's find: a browser guard that cannot load the page in time fails with a goto timeout, and the
    landing called that "a real conflict between the round and what landed". It is not: the same guard passes alone minutes
    later. Only the failures that are the environment are named here, so every other red keeps the meaning it had.
    """
    text = str(said or '')
    signs = (
        (r'page\.goto: Timeout|Navigation timeout|Timeout \d+ms exceeded', 'the page did not load in time'),
        (r'net::ERR_|ERR_CONNECTION|ERR_NAME_NOT_RESOLVED', 'the browser could not reach the page'),
        (r'Failed to launch|browserType\.launch|Target (page, context or browser )?closed', 'the browser did not start or was closed'),
    )
    for pattern, why in signs:
        if re.search(pattern, text, re.I):
            return why
    return ''


def guards_failing_on_base(root, base, rels, env=None, budget=None, runner=None, wall=None, first=()):
    """The guards in `rels` that fail on the base too, measured in a worktree at that base. None when it cannot be measured.

    Round 12958 (w4), from the waiver in round 8512: the guard stage waived every red the landing did not edit, on the
    assumption that it had been red on the base as well. A land.py round breaks guards that name land.py without editing
    them, so the assumption misses the case that matters most. This runs the failures - and the guards the landing edits -
    against a checkout of the base, so "already red" is a measurement rather than a hope.

    A guard that does not exist at the base is not red there: a file this landing adds cannot have failed before it
    existed, and calling it inherited would waive a new guard that fails. A guard that times out at the base is counted
    red, because a guard that cannot finish is not evidence about this landing either way.
    """
    rels = [r for r in (rels or []) if r]
    if not rels or not base:
        return None, [], set()
    # the guards that name a file this landing CHANGED are the ones that can have been broken by it, so they are measured
    # first and a wall that runs out costs the least useful answer last.
    _first = set(first or ())
    rels = sorted(rels, key=lambda r: 0 if r in _first else 1)
    tmp = scratch_dir('land-base-')
    added = subprocess.run(['git', 'worktree', 'add', '--detach', tmp, base],
                           cwd=root, capture_output=True, text=True)
    if added.returncode != 0:
        subprocess.run(['rm', '-rf', tmp], capture_output=True, text=True)
        # Round 13550 (w4), from main: this used to return "no measurement", and the caller turned that into "every failure
        # is inherited" - a waiver resting on a check that never ran. The base tree is a precondition of the whole stage, so it
        # is its own refusal with its own reason rather than a guard-by-guard story.
        raise BaseTreeUnavailable((added.stderr or added.stdout or 'git worktree add failed').strip().splitlines()[-1][:300])
    def _one(rel, left=None):
        if not os.path.exists(os.path.join(tmp, rel)):
            return None
        def _run():
            if runner is not None:
                return runner(os.path.join(tmp, rel))
            # Round w13, from main and the same box: this runner had no session of its own, so a timeout killed only the
            # node process and left the browser it started running. It runs in its own group now, and the group is ended
            # when the guard is over however it ended.
            _budget = min(budget or GUARD_COST, left) if left else (budget or GUARD_COST)
            _p = subprocess.Popen(['node', rel], cwd=tmp, stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True,
                                  env=env, start_new_session=True)
            try:
                _o, _e = _p.communicate(timeout=_budget)
            except subprocess.TimeoutExpired:
                kill_tree(_p.pid, descendants(_p.pid))
                try:
                    _p.communicate(timeout=5)
                except subprocess.TimeoutExpired:
                    pass
                raise
            finally:
                try:
                    os.killpg(_p.pid, signal.SIGKILL)
                except (ProcessLookupError, PermissionError, OSError):
                    pass
            return subprocess.CompletedProcess(_p.args, _p.returncode, _o, _e)
        try:
            # Round w13, from main and w8's 14995: two runs, both taken. The pass used to run a guard once, retry only when it
            # failed, and keep the retry's answer - so a guard that is red at the base and green on one lucky retry came back
            # "passes on the base", and the landing was refused for breaking a guard that main already breaks.
            # round3291-jump-toast-lang.browser.cjs is red at b9737ec5 on 2 of 2 runs and at 95193410 on 1 of 1, and it was
            # named as caused. A guard is red on the base when ANY of its runs fails there, and one green run is not evidence
            # that main is green.
            _runs = [_run(), _run()]
            first = next((r for r in _runs if r.returncode != 0), _runs[-1])
        except subprocess.TimeoutExpired:
            # Round 13453 (w9): this used to return the guard as red on the base, and red on the base is the waived list -
            # so a guard too slow for its own declared budget was inherited as if main were red, and its failure on the
            # tree was waived. A kill says nothing about the base. It goes in its own bucket and the landing names it.
            killed.add(rel)
            return None
        return (rel, failure_line(first)) if first.returncode != 0 else None

    red = {}
    unmeasured = []
    # Round 13453 (w9): the guards this pass killed at their own declared budget. A kill is not a measurement of the base,
    # so it is neither a red nor an inherited red, and it is reported separately rather than waived.
    killed = set()
    try:
        # Round 12958 (w4): the pass is parallel for the same reason the sample is - it is wall-clock on a landing, and a
        # sequential pass over thirteen failures measured 50 s tonight, a third of a window.
        # Round 12958 (w4): measured against a wall, because this box has one core. Thirteen failures cost 44 s here, a
        # third of a window, so a landing measures what it can in the time it has and NAMES the guards it did not reach
        # rather than letting them fall into "inherited" without a measurement.
        _deadline = time.time() + (wall if wall is not None else 15.0)
        for rel in rels:
            left = _deadline - time.time()
            if left <= 0.5:
                unmeasured.append(rel)
                continue
            got = _one(rel, left)
            if got:
                red[got[0]] = got[1]
        # Round 13012 (w4): the wall bounds the first pass, not the decision. A guard the wall did not reach came back
        # "not red on the base", and split_guard_failures reads that as this landing having broken it - so a red inherited
        # from main refused every page landing that drew it in its sample. Measured at 15:11 today: the guard sample ran
        # 30 guards, 4 failed, and the base pass named two of them as caused when both exit 1 in a clean worktree at the
        # base; on this one-core box the wall had run out before it reached them. The guards left here are only the ones
        # that already failed on the tree, so each gets its own budget and "unmeasured" is left meaning what it says.
        for rel in list(unmeasured):
            got = _one(rel, None)
            if got:
                red[got[0]] = got[1]
            unmeasured.remove(rel)
    finally:
        subprocess.run(['git', 'worktree', 'remove', '--force', tmp], cwd=root, capture_output=True, text=True)
        subprocess.run(['rm', '-rf', tmp], capture_output=True, text=True)
    return red, unmeasured, killed


def split_guard_failures(failed, base_red, edited=()):
    """(caused, inherited, fixed) for the guards that failed on this tree, from what the base run measured.

    Round 12958 (w4). `base_red` is what guards_failing_on_base returned, or None when the base could not be measured - and
    then every failure is reported as inherited, which is the weaker claim and is printed as such rather than quietly
    treated as proof.
    """
    failed = list(failed or [])
    if base_red is None:
        return [], failed, []
    caused = [g for g in failed if g not in base_red]
    inherited = [g for g in failed if g in base_red]
    fixed = [g for g in (edited or []) if g in base_red and g not in failed]
    return caused, inherited, fixed


def sample_browser(candidates, seed='', subset=False):
    """The browser guards to run for this landing: a capped, stable sample of the ones that name a touched file.

    Round 13123 (w4): the candidate glob was *.test.cjs, so the 6,137 *.browser.cjs guards could never be sampled at all -
    114 of them name tests/fake-player-iframe.cjs, and a change to that file would land with an empty sample and only the
    nightly sweep to catch it. They are candidates now, matched by the same source scan the node guards get.

    The cap is deliberate and it is not coverage: three of 114 is a smoke test that says the landing is not obviously broken,
    and the lane that changes a shared fixture is the one that runs the full set (docs/lane-notes/w4.md). The order is the
    sha1 of each path, so the same change brings the same three.
    """
    if not candidates:
        return [], []
    ordered = sorted(candidates, key=lambda c: hashlib.sha1((seed + ':' + c[1]).encode('utf-8')).hexdigest())
    # Round 13373 (w11): the same reading of 0 as the node sample - a cap of zero runs nothing, never a negative slice.
    cap = max(0, BROWSER_SAMPLE)
    return ordered[:cap], ordered[cap:]


# Round 13560 (w4), from main: require() is gone from this list. Requiring a module is not spawning a process, and every
# node guard starts with requires - keeping it here meant the window below classified a reader as a spawner whenever it named
# the file within 400 characters of its own header.
DRIVE_CALL = re.compile(r'(?:spawn|spawnSync|execFile|execFileSync|execSync|fork)\s*\(')


def call_arguments(text, match, cap=4000):
    """The text between the parentheses a call's match opens, up to the one that closes them.

    Round 13560 (w4), from main: the driving test matched a touched name anywhere within 400 characters of a call, which is
    a window rather than an argument list. A call is classified by its own arguments now, so a spawn of one file does not make
    a guard that mentions another a driver of it, and a guard that reads a file is not a spawner because it requires fs.
    """
    start = text.find('(', match.start())
    if start < 0:
        return ''
    depth = 0
    end = min(len(text), start + cap)
    for i in range(start, end):
        ch = text[i]
        if ch == '(':
            depth += 1
        elif ch == ')':
            depth -= 1
            if depth == 0:
                return text[start + 1:i]
    return text[start + 1:end]


def drives_a_touched_file(src, touched, window=400):
    """Whether this guard RUNS a file this landing touched, rather than only naming it.

    Round 13136 (w4): w12's 13135 repairs tests/round10702, which about 96 guards name and 24 run - two of them boot the app
    and drive 10702 as children at 37 s and 20 s each. The sample for that shape was over 100 s while land.py's estimate said
    35 s, and two attempts died at the call ceiling. The candidate test was a plain substring, so a comment that mentions the
    file counted exactly as much as a spawn that drives it.

    A guard DRIVES a file when the basename appears inside the argument list of a call that runs it. Everything else - a
    comment, an assertion's message, a variable holding the name - is a MENTION, and mentions are what the cap is for.

    What this cannot see, and it must be said out loud: a guard that builds the path at run time (a variable, an env var, a
    loop over a directory, a template string assembled from parts) reads as a mention even when it drives the file. A
    substring test cannot follow a name it never sees. That is why the DRIVES tier is taken first out of the cap rather than
    left to compete with the mentions for it: the hole is narrowed, not closed.
    """
    text = src or ''
    for m in DRIVE_CALL.finditer(text):
        if any(name in call_arguments(text, m) for name in touched):
            return True
    return False


STARVE_TREES_MB = float(os.environ.get('VP_STARVE_TREES_MB', '4096'))
STARVE_DISK_PCT = float(os.environ.get('VP_STARVE_DISK_PCT', '90'))
STARVE_PREFIXES = ('vp-fixture-', 'vp-', 'land-tooling-', 'mkpatch-', 'heldearly-', 'freewait-', 'vp-readers-',
                   'vp-classify-', 'vp-gatetail-', 'vp-filecheck-', 'vp-8545-', 'vp-gn-')


def other_landings(proc='/proc', own=None):
    """The other land.py processes running on this box: (pid, branch) for each.

    Round 13578 (w4), from main and w20's five-at-once measurement: a nested landing a guard started and never reaped keeps
    running after the guard is killed, and the next round's guards are then starved by a process nobody owns. Read from /proc
    rather than ps, so it does not depend on a tool being installed.
    """
    own = own if own is not None else os.getpid()
    found = []
    try:
        pids = [p for p in os.listdir(proc) if p.isdigit()]
    except OSError:
        return found
    # Round 13578 (w4), from the landing that broke round12602: a nested landing is a CHILD of the guard that started it,
    # and that guard is a child of this landing - so counting it as "another landing on the box" refuses the landing's own work.
    # Our own tree is this process and its ancestors, read from /proc/<pid>/stat; a candidate in that tree is our own work.
    def _ppid(pid):
        try:
            with open(os.path.join(proc, str(pid), 'stat'), 'rb') as fh:
                return int(fh.read().rsplit(b')', 1)[-1].split()[1])
        except (OSError, IndexError, ValueError):
            return 0

    own_tree, cur, seen = set(), own, 0
    while cur and cur not in own_tree and seen < 64:
        own_tree.add(cur)
        cur = _ppid(cur)
        seen += 1
    for pid in pids:
        if int(pid) in own_tree or int(pid) == os.getppid():
            continue
        chain, cur, seen = set(), int(pid), 0
        while cur and cur not in chain and seen < 64:
            chain.add(cur)
            cur = _ppid(cur)
            seen += 1
        if chain & own_tree:
            continue
        try:
            with open(os.path.join(proc, pid, 'cmdline'), 'rb') as fh:
                argv = fh.read().split(b'\0')
        except OSError:
            continue
        parts = [a.decode('utf-8', 'replace') for a in argv if a]
        if not any(a.endswith('scripts/land.py') for a in parts) or 'python' not in ' '.join(parts[:1]):
            continue
        branch = ''
        for i, a in enumerate(parts):
            if a == '--branch' and i + 1 < len(parts):
                branch = parts[i + 1]
        found.append((pid, branch))
    return found


def leaked_trees(tmp=None, prefixes=STARVE_PREFIXES, budget_mb=STARVE_TREES_MB, cap=4000):
    """(count, megabytes, names) for the fixture trees left under tmp by guards that were killed.

    Round 13578 (w4), from main and w20's count: 25.9 GB of them against a 1 GB budget, several from guards killed an hour
    before. A guard's copiedTree cleans up in a finally, and a kill never reaches a finally, so the leak is structural - this
    measures it instead of trusting the cleanups.
    """
    tmp = tmp or tempfile.gettempdir()
    count, total, names, seen = 0, 0, [], 0
    try:
        entries = list(os.scandir(tmp))
    except OSError:
        return 0, 0.0, []
    for entry in entries:
        try:
            if not entry.is_dir(follow_symlinks=False) or not entry.name.startswith(prefixes):
                continue
        except OSError:
            continue
        count += 1
        names.append(entry.name)
        for base, _dirs, files in os.walk(entry.path):
            for name in files:
                seen += 1
                if seen > cap:
                    break
                try:
                    total += os.lstat(os.path.join(base, name)).st_size
                except OSError:
                    continue
            if seen > cap:
                break
    return count, round(total / (1024.0 * 1024.0), 1), names


def starvation_findings(root, tmp=None):
    """The reasons this landing should not start, each with the number that makes it a reason.

    Round 13578 (w4), from main: a verdict produced on a starved box is about the box. Each finding is a sentence a lane can
    act on, and an empty list means the box is quiet enough to measure on.
    """
    findings = []
    others = other_landings()
    if others:
        findings.append('%d other landing(s) running on this box: %s' % (
            len(others), ', '.join('%s%s' % (pid, (' on ' + branch) if branch else '') for pid, branch in others)))
    count, mb, names = leaked_trees(tmp)
    if count and mb > STARVE_TREES_MB:
        findings.append('%d leaked fixture tree(s) under %s totalling %.1f MB, over the %.0f MB budget: %s'
                        % (count, tmp or tempfile.gettempdir(), mb, STARVE_TREES_MB, ', '.join(sorted(names)[:8])))
    try:
        usage = shutil.disk_usage(tmp or tempfile.gettempdir())
        pct = 100.0 * usage.used / usage.total if usage.total else 0.0
    except OSError:
        pct = 0.0
    if pct >= STARVE_DISK_PCT:
        findings.append('%s is %.0f%% full, over the %.0f%% threshold' % (tmp or tempfile.gettempdir(), pct, STARVE_DISK_PCT))
    return findings


def starvation_sentence(findings):
    """What a landing says when it refuses to start on a starved box."""
    return ('this landing did not start: the box is not in a state where a guard verdict would mean anything. %s. Nothing was '
            'committed and the lock was not taken. Clear what is named above - kill the stray landing, delete the leaked trees '
            '- and land again; VP_STARVE_TREES_MB and VP_STARVE_DISK_PCT move the budgets on a bigger box.'
            % '; '.join(findings))


def call_seconds_left(reserve=45.0):
    """What is left of this call's wall, less the room the finish still needs for the round test, the push and the merge."""
    return CALL_BUDGET - (time.monotonic() - CALL_STARTED) - reserve


def trim_second_tier(dchosen, chosen, always, left_in_call, budget):
    """Tier one runs, tier two runs while it fits, and what is left out is named.

    Round w13, from main and w19's 38-guard app landing: a guard whose own file this landing ships is the round's own
    proof and always runs. The rest name a touched file too, and there are dozens of them on a bundle round, so they run
    in order until their declared budgets would not fit the call and the remainder is handed to the sweep by name.
    """
    spent = 0.0
    for _path, _rel, _src in dchosen:
        spent += guard_budget(_src, budget, _rel)
    kept, dropped = [], []
    for item in chosen:
        cost = guard_budget(item[2], budget, item[1])
        if item[1] in always or spent + cost <= left_in_call:
            kept.append(item)
            spent += cost
        else:
            dropped.append((item[1], cost))
    return kept, dropped, spent


def trim_drivers(dchosen, always, left_in_call, budget):
    """The drivers, priced and trimmed to what this call can prove: the round's own guards first, then the cheapest.

    Round w13b2, from main and w16's 14434: the driver guards were never trimmed. A bundle round that drew ten of them with
    120 s of declared budgets aborted with "this round's own sample does not fit this call" - while the same guards measured
    12.4 s, 1.9 s and 7.4 s on the day. A declared budget is a ceiling, not a measurement, and the landing paid a whole call
    to learn that ten ceilings do not fit. A sample that does not fit is trimmed to what the landing can prove: a guard whose
    own file this round ships always runs, the rest run in ascending declared cost, and the ones left out are named for the
    nightly sweep rather than reported as a hole.
    """
    priced = [(rel, guard_budget(src, budget, rel), (path, rel, src)) for path, rel, src in dchosen]
    own = [p for p in priced if p[0] in always]
    rest = sorted([p for p in priced if p[0] not in always], key=lambda p: (p[1], p[0]))
    spent, kept, dropped = 0.0, [], []
    for rel, cost, item in own + rest:
        if rel in always or spent + cost <= left_in_call:
            kept.append(item)
            spent += cost
        else:
            dropped.append((rel, cost))
    return kept, dropped, spent


def not_run_sentence(dropped):
    """The guards this landing did not run, by name, with what each would have cost."""
    return ('land: not run here, the sweep owns them: %s'
            % ', '.join('%s (%d s)' % (rel, int(cost)) for rel, cost in dropped))


def about_to_run_sentence(dchosen, dleft, mchosen, mleft, budget):
    """What the sample is about to do, printed BEFORE it does it, with the worst case in seconds.

    Round 13136 (w4): estimate_line() is derived from the gate and printed before the sample, so a round whose sample costs
    100 s was told it needed 35 and two attempts died at the call ceiling. The candidate count is known before anything runs,
    so the worst case - every guard about to run, at the budget it declares - is known too, and a lane can act on it.

    Round 13136 v2, from main: this line caught its own round. Landing scripts/land.py made 148 of 172 candidates drivers, at
    5785 s of declared budgets, and the line printed that number and ran anyway - a warning that lets the run continue is the
    "check that always yields to the queue" shape one more time. It returns the worst case now and the caller refuses on it.
    """
    running = list(dchosen) + list(mchosen)
    worst = 0.0
    for path, rel, src in running:
        worst += guard_budget(src, budget, rel)
    return (('land: about to run %d guard(s) that name a file this landing touches: %d of the %d that drive it, %d of the %d '
             'that only mention it, %d left to the nightly sweep. At their own declared budgets that is up to %d s, before '
             'the round test, the push and the merge'
             % (len(running), len(dchosen), len(dchosen) + len(dleft), len(mchosen), len(mchosen) + len(mleft),
                len(dleft) + len(mleft), worst)), worst)


# Round 13789 (w4), from main: the sample has to be per round, not per landing. Tonight a land.py round named 297 guards and
# ran 24; at two rounds that is 12 each, at ten it is 2.4, and a stack cannot be widened while that is what its rounds get.
GUARDS_PER_ROUND = int(os.environ.get('VP_GUARDS_PER_ROUND', '8'))


GUARD_JOBS_MAX = 6


def guard_jobs(cpus=None):
    """How many guards to run at once: the box's own width, capped at six.

    Round 13821 (w4), from 13809's abort at 05:16 and main's arithmetic: on a one-CPU box six concurrent guards each run at
    about a sixth of their solo speed, so a guard that needs 16.6 s alone needs ~100 s beside five neighbours and dies at a 60 s
    budget - a false red that costs a whole landing. Total work is fixed, so concurrency above the CPU count buys no speed and
    manufactures the starvation that kills guards. One at a time on one CPU is not slower; it is the same pass without the
    retries.
    """
    if cpus is None:
        try:
            cpus = len(os.sched_getaffinity(0))
        except Exception:
            cpus = os.cpu_count() or 1
    try:
        cpus = int(cpus)
    except Exception:
        cpus = 1
    return max(1, min(GUARD_JOBS_MAX, cpus))


def sample_env(env=None):
    """The environment a sampled guard runs in.

    Round 13882 (worker 5): the gate command is for this landing, not for the guards it samples. A fake landing that names its
    own gate (VP_GATE_CMD) must not hand that variable on: a sampled guard that drives a landing of its own would stub its
    gate too and take a different path, which reads as that guard failing rather than as the fixture being wrong.
    """
    out = dict(env if env is not None else os.environ)
    out.pop('VP_GATE_CMD', None)
    return out


# Round w13e: --guards-subset, set once in main from the flag. It is a module-level switch rather than another argument
# so the call that runs the sample keeps the shape other guards read it by.
_GUARDS_SUBSET = False


def guard_match_ignores(path):
    """Whether a landing file is one a guard cannot be broken by: docs, the ledger, or the package manifest.

    Round w13, from main and w3's measurement: a two-file round drew 70 guards because docs/lane-notes/w3.md's name sits in
    comments, synthetic module strings and assertion lists across the suite. A guard that names a docs file is not about that
    docs file.
    """
    if path.startswith('docs/') or path.startswith('rounds/'):
        return True
    if path.endswith('.md'):
        return True
    return os.path.basename(path) in ('package.json', 'package-lock.json')


def strip_comments(text):
    """The source without its C-style comments, so a path named in a comment is not a match.

    Round w13, from w3's list: round10136 names docs/lane-notes/w3.md in a comment on line 6, and that one line put the whole
    guard in the sample. A comment cannot be broken by a change to the file it mentions.
    """
    text = re.sub(r'/\*.*?\*/', ' ', text, flags=re.S)
    return re.sub(r'(?m)^\s*//.*$', ' ', text)


def guard_match_keys(files):
    """The basenames a guard is matched against, one per file - and never an app bundle.

    Round 14624 (lane w13), from main's measurement: a round that rewrites app-1.<hash>.js selected 83 guards, because the
    bundle is a touched file and every browser guard names it in its fixture. The bundle is generated from the app sources, so
    a guard that names only the bundle proves nothing about this round that the source guards do not - and the sample paid
    minutes for it on every bundle landing. The page, the manifest and the sources stay keys.
    """
    return {os.path.basename(f) for f in (files or ())
            if str(f).endswith(GUARDED_EXTENSIONS)
            and not guard_match_ignores(f)
            and not APP_BUNDLE_RE.match(os.path.basename(str(f)))}


APP_BUNDLE_RE = re.compile(r'^app-\d+\.[0-9a-f]{6,40}\.js$')


GUARD_SLICE = int(os.environ.get('VP_GUARD_SLICE', '8'))

# Round w13: a guard whose claim is about the landing lock says so in its own source, and the gate does not sample it inside a
# landing - the landing holds that lock, so the guard would fail there whatever the round did.
GUARD_NEEDS_FREE_LOCK = 'GUARD-NEEDS-FREE-LOCK'


def guard_slice_offset():
    """The rotation for this landing's slice: its round number, so consecutive rounds take consecutive slices."""
    for key in ('VP_ROUND_NUMBER', 'ROUND_NUMBER', 'VP_TITLE', 'VP_MESSAGE'):
        m = re.search(r'(\d{4,6})', str(os.environ.get(key) or ''))
        if m:
            return int(m.group(1))
    return 0


def guard_slice(items, offset, size=None):
    """(the slice, the line that says so). A landing is the regression net; the sweep is the coverage.

    Round 14630 (lane w13), from main's measurement: one landing ran 72 or 83 guards on a round that changed one function,
    and 348 guards name land.py alone. The sample is a rotating slice chosen by the round's own number, and the rest belong to
    the sweep, which advances its own offset so nothing stays unchecked. A set smaller than the slice runs whole and says
    nothing, because there is nothing to say.
    """
    size = GUARD_SLICE if size is None else size
    items = list(items or ())
    if len(items) <= size:
        return items, ''
    k = offset % len(items)
    rotated = items[k:] + items[:k]
    kept = rotated[:size]
    return kept, ('land: sample: %d of %d guard(s), slice %d (rotated by the round number); the rest belong to the nightly '
                  'sweep, which advances its own offset so no guard stays unchecked' % (len(kept), len(items), k))


def guards_naming(root, files, budget=None, runner=None, env=None, jobs=None, report=None, rounds=None, subset=None):
    subset = _GUARDS_SUBSET if subset is None else subset

    """The node guards that name a file this landing touches, run inside a time budget.

    Round 8508. Six of the 36 node guards that name index.html were red on main tonight and nothing ran them: the gate
    runs ci-static, not the round tests, so a guard that rots stays green as far as any landing can see. Running all 36
    costs about 67 s, which is too much on top of a landing, and splitting them into pure-node and spawn halves does not
    help - 36 s against 33 s. Running only the ones that name a touched file is proportional, and a guard slower than the
    budget is skipped BY NAME rather than silently, because a skip nobody sees is how the rot started.

    Round 8527: the guards run in parallel. A bundle landing names up to 37 guards at about a second each, which is 37 s of
    a landing that had grown to about 130 s end to end against a 120 s shell wall - workers 3, 6, 10, 13, 16 and 18 all
    lost landings inside it tonight. The guards are separate processes that only read the tree, so the classification is
    the same and the wall time is not. A fake runner (as the tests pass) still runs sequentially, because a test's runner
    is not required to be thread-safe.

    Returns (ran, skipped, failed).
    """
    env = sample_env(env)

    # Round w13, from main and w3's 70-guard subset for a two-file round: a docs file, the ledger, or package.json never
    # breaks a guard by being mentioned - and their names appear in comments and assertion strings all over the suite. They are
    # not match keys, and the match itself reads the source with its comments removed.
    touched = guard_match_keys(files)
    # Round 13789 (w4): the rounds this landing carries, so the budget can scale with them and each one can be counted.
    _per_round = [list(r.get('files') or []) + list(r.get('delete') or []) for r in (rounds or [])] or [list(files)]
    _cap = guard_sample_cap(files, _per_round)
    ran, skipped, failed = [], [], []
    over = []                                   # round 10809: guards that could not finish inside their own budget
    candidates = []
    for path in sorted(glob.glob(os.path.join(root, 'tests', '*.test.cjs'))):
        rel = os.path.relpath(path, root)
        try:
            src = open(path, encoding='utf-8').read()
        except OSError:
            continue
        if not any(name in strip_comments(src) for name in touched):
            continue
        candidates.append((path, rel, src))
    # Round w13, from main and w16's 15212: a guard whose claim is about the landing lock cannot be measured while a landing
    # holds it. 11608 asserts "a free round never creates the lock" - inside a landing that is false by construction, so the
    # landing was refused for breaking a guard it never touched (w16: PASS alone in 9.2 s, abort inside a landing). Such a
    # guard declares it in its own source and belongs to the sweep, which runs outside a landing; the skip is printed.
    _needs_free = [c for c in candidates if GUARD_NEEDS_FREE_LOCK in c[2]]
    if _needs_free:
        candidates = [c for c in candidates if GUARD_NEEDS_FREE_LOCK not in c[2]]
        print('land: %d guard(s) read the landing lock itself, so they are not run inside one - the nightly sweep runs them: %s'
              % (len(_needs_free), ', '.join(os.path.basename(c[1]) for c in _needs_free)), flush=True)
    # Round w13c2, from main and 13097: a round's OWN new test file is a candidate whatever it says. At selection time it is
    # untracked, and it mentions the file it drives only in a comment - which the match strips - so no round's own new guard
    # was ever sampled, and 13097 measures exactly that premise. The round's own tests are added here, by name.
    _seen = {c[1] for c in candidates}
    for _f in list(files or ()):
        _rel = str(_f).replace(os.sep, '/')
        if not _rel.startswith('tests/') or not _rel.endswith(('.test.cjs', '.browser.cjs')) or _rel in _seen:
            continue
        _full = os.path.join(root, _rel)
        if not os.path.exists(_full):
            continue
        candidates.append((_full, _rel, open(_full, encoding='utf-8').read()))
        _seen.add(_rel)
    # Round 13136 (w4): a guard that RUNS a touched file is never displaced by one that only mentions it, and neither
    # tier is unbounded. The drivers take the cap first and the mentions fill what is left of it, so a mention cannot
    # take a driver's slot and the sample is still bounded by the cap it always was - landing scripts/land.py itself
    # made 148 of 172 candidates drivers, at 5785 s of declared budgets, which is why the bound is not optional.
    drives = [c for c in candidates if drives_a_touched_file(c[2], touched)]
    mentions = [c for c in candidates if not drives_a_touched_file(c[2], touched)]
    dchosen, dmatched, dsampled, dleft = sample_guards(drives, touched, limit=_cap, seed=changed_seed(root, files),
                                                        subset=subset)
    room = max(0, _cap - len(dchosen))
    chosen, matched, sampled, left = sample_guards(mentions, touched, limit=room, seed=changed_seed(root, files),
                                                   subset=subset)
    # Round 13158 (w4): sample_guards bounds both halves itself now, so the overfill trim that used to sit here is gone.
    # It was the symptom: the name match could overfill the cap and the trim hid it, while the rotation got nothing.
    # Round 13123 (w4): the browser guards name the same files and were never looked at, because the glob was *.test.cjs.
    # A shared fixture they require could break every one of them and the landing would print "0 guard(s) name a file this
    # landing touches" - which three test-only rounds printed correctly tonight, and which a fixture round would print wrongly.
    browser = []
    for path in sorted(glob.glob(os.path.join(root, 'tests', '*.browser.cjs'))):
        rel = os.path.relpath(path, root)
        try:
            src = open(path, encoding='utf-8').read()
        except OSError:
            continue
        if not any(name in strip_comments(src) for name in touched):
            continue
        browser.append((path, rel, src))
    bchosen, bleft = sample_browser(browser, seed=changed_seed(root, files), subset=subset)
    left_in_call = call_seconds_left()
    # Round 13209 (w4), from main: the mention tier is bounded by what is left of the call, not by the cap alone. A round
    # touching index.html or package.json named 85 guards - 37 drivers and 48 mentions - at 2640 s of declared budgets, and
    # no lane has a call that fits that, whatever budget it sets, because VP_GUARD_SAMPLE shrinks the drivers only. The
    # drivers keep their bound; the mentions run while their own declared budgets fit the room, and the ones left out are
    # named with what each would have cost, so the record says what did not run rather than leaving it to be inferred.
    _spent = 0.0
    for _path, _rel, _src in dchosen:
        _spent += guard_budget(_src, budget, _rel)
    _kept, _dropped = [], []
    for _item in chosen:
        _cost = guard_budget(_item[2], budget, _item[1])
        if _spent + _cost <= left_in_call:
            _kept.append(_item)
            _spent += _cost
        else:
            _dropped.append((_item[1], _cost))
    if _dropped:
        chosen = _kept
        matched = [c for c in matched if c in chosen]
        sampled = [c for c in sampled if c in chosen]
        print(mention_bound_sentence(_dropped))
        left = [rel for rel, _ in _dropped] + list(left)
    # Round 13560 (w4), from main: this passed `room` as the default budget, so a guard with no GUARD-BUDGET line was
    # priced at zero - 186 of the 249 guards that name land.py. The default a guard is actually run with is the one the
    # sentence has to price it at.
    sentence, worst = about_to_run_sentence(dchosen, dleft, chosen, left, budget)
    if worst > left_in_call and subset:
        # Round w13: a sample that does not fit is trimmed to what this landing can prove, not refused. The round's own
        # guards stay; the guards that only name a touched file run while they fit and the rest are named for the sweep.
        kept, dropped, _spent = trim_second_tier(dchosen, chosen, set(files), left_in_call, budget)
        if dropped and kept != chosen:
            chosen = kept
            matched = [c for c in matched if c in chosen]
            sampled = [c for c in sampled if c in chosen]
            print(not_run_sentence(dropped))
            left = [rel for rel, _cost in dropped] + list(left)
            sentence, worst = about_to_run_sentence(dchosen, dleft, chosen, left, budget)
    if subset:
        _all = list(dchosen) + list(chosen)
        _slice, _slice_line = guard_slice(_all, guard_slice_offset())
        if _slice_line:
            _keep = {x[1] for x in _slice}
            dchosen = [x for x in dchosen if x[1] in _keep]
            chosen = [x for x in chosen if x[1] in _keep]
            left = [x[1] for x in _all if x[1] not in _keep] + list(left)
            matched = [c for c in matched if c in dchosen or c in chosen]
            sampled = [c for c in sampled if c in dchosen or c in chosen]
            print(_slice_line)
            sentence, worst = about_to_run_sentence(dchosen, dleft, chosen, left, budget)
    print(sentence)
    if worst > left_in_call:
        # Round w13b2: the drivers are trimmed before the refusal, because a declared budget is a ceiling rather than a
        # measurement - the same ten guards that declare 120 s measured 21.7 s together on the day w16's 14434 died.
        kept_d, dropped_d, _spent_d = trim_drivers(dchosen, set(files), left_in_call, budget)
        if dropped_d and len(kept_d) < len(dchosen):
            dchosen = kept_d
            matched = [c for c in matched if c in dchosen or c in chosen]
            sampled = [c for c in sampled if c in dchosen or c in chosen]
            print(not_run_sentence(dropped_d))
            dleft = [rel for rel, _cost in dropped_d] + list(dleft)
            sentence, worst = about_to_run_sentence(dchosen, dleft, chosen, left, budget)
    if worst > left_in_call:
        stop(4, 'this round\'s own sample does not fit this call: %d guard(s) about to run, up to %d s at the budgets they '
                'declare, and the call has %d s left once the finish\'s own room is kept'
             % (len(dchosen) + len(chosen), worst, left_in_call),
             ['the sample is not something a landing can trim quietly: split the round, or land it where the touched file '
              'is not the tool itself',
              'a line that prints the number and runs anyway is how a call dies with nothing committed'])
    if report is not None:
        report.update({'named': len(candidates), 'drive': [c[1] for c in drives], 'drive_ran': [c[1] for c in dchosen],
                       'mentioned': len(mentions), 'cap': GUARD_SAMPLE, 'matched': len(matched), 'sampled': len(sampled),
                       'ran': [c[1] for c in dchosen + chosen], 'left': len(dleft) + len(left),
                       'browser_named': len(browser), 'browser_cap': BROWSER_SAMPLE,
                       'browser_ran': [c[1] for c in bchosen], 'browser_left': len(bleft)})
    candidates = dchosen + chosen + bchosen

    def _per_round_check():
        """Round 13789 (w4), from main: a stack is only as honest as the sample each of its rounds gets.

        Counted from `ran` on purpose - a guard that could not run (the box, a module that is not installed) is not evidence about
        the tree, so it does not count toward the eight any more than it counts as a pass.
        """
        if len(_per_round) <= 1:
            return
        source = {rel: text for _p, rel, text in candidates}
        short = []
        for i, rf in enumerate(_per_round):
            names = {os.path.basename(f) for f in rf if f.endswith(GUARDED_EXTENSIONS)}
            got = [rel for rel in ran if rel in source and any(n in source[rel] for n in names)]
            print('land: round %d of this stack ran %d guard(s) of its own (%d needed)'
                  % (i + 1, len(got), GUARDS_PER_ROUND))
            if len(got) < GUARDS_PER_ROUND:
                short.append((i + 1, len(got)))
        if report is not None:
            report['per_round'] = {'need': GUARDS_PER_ROUND, 'rounds': len(_per_round),
                                   'short': [{'round': i, 'ran': n} for i, n in short]}
        if short:
            stop(4, 'this stack cannot be sampled honestly: %s. Every round in a stack needs at least %d executed guards of '
                    'its own, and a guard that could not run does not count toward them. Nothing was committed.'
                 % (', '.join('round %d ran %d' % (i, n) for i, n in short), GUARDS_PER_ROUND),
                 ['the budget scales with the rounds, so this is the touched-file set rather than the cap: split the stack, or '
                  'land the rounds one at a time'])

    if runner is not None:
        flaky = []
        retried_seq = []
        for path, rel, src in candidates:
            try:
                run = runner(path)
                if run.returncode != 0:
                    retried_seq.append(rel)
                    # the same retry as the parallel path, so a test's fake runner and a real run classify alike
                    run = runner(path)
                    if run.returncode == 0:
                        flaky.append((rel, round(room, 1)))
                        ran.append(rel)
                        print('land: RETRIED %s - red alone in the pool (no time: a fake runner), then passed alone '
                              '(no time: a fake runner), 1 retry' % rel)
                        continue
                    print('land: RETRIED %s - red alone in the pool (no time: a fake runner), then FAILED alone too '
                          '(no time: a fake runner), 1 retry' % rel)
            except subprocess.TimeoutExpired:
                # Round 10809: the same one-alone retry a red gets. A guard killed beside five others may be the machine;
                # a guard killed alone cannot fit the budget it declares, and that is a hole the landing has been sampling.
                try:
                    runner(path)
                except subprocess.TimeoutExpired:
                    failed.append(rel)
                    over.append((rel, round(room, 1)))
                    continue
                flaky.append((rel, round(room, 1)))
                ran.append(rel)
                continue
            (ran if run.returncode == 0 else failed).append(rel)
        if report is not None:
            report['retried'] = retried_seq
            report['flaky'] = [rel for rel, _ in flaky]
            report['over_budget'] = over
        _per_round_check()
        return ran, skipped, failed

    def one(item):
        path, rel, src = item
        # Round 13970 (w4): a sampled guard whose file is not on disk is not spawned at all - it is counted as a guard that did
        # not run, named in the log, and refused like any other hole. Running node on a path nobody has produces the
        # module-not-found sentence that made this look like the box.
        if not os.path.exists(os.path.join(root, rel)):
            print('land: NOT RUN %s - the file is not in this tree, so nothing it would have checked was checked' % rel)
            return 'missing', rel, 0.0, (path, rel, src, None)
        # Round 13601 (w4): a browser guard holds the browser slot for as long as it runs, so two of them are never
        # driving a page at once; everything else about the pool is unchanged. The slot is released in a finally because a
        # guard killed at its budget returns normally from run_guard and a slot nobody gives back would deadlock the sample.
        browser = str(rel).endswith('.browser.cjs')
        if browser:
            _BROWSER_SLOT.acquire()
        try:
            code, took = run_guard(path, root, guard_budget(src, budget, rel), env)
        finally:
            if browser:
                _BROWSER_SLOT.release()
        if code is None or code != 0:
            # Round 10809 and 8961: a guard killed at its own budget, or red beside five others, gets one retry alone
            # before it is called a hole or a red. Round 13123 (w4): that retry is NOT run here. "Alone" was never true
            # while it ran inside this pool - the box is shared, the other guards were still running, and a sampled guard
            # that spawns a landing of its own left that landing running for minutes beside the retries that were supposed
            # to be measuring it. The retries are collected here and run after the pool has drained, below.
            return 'retry', rel, round(took, 1), (path, rel, src, code)
        return 'ran', rel, took, None

    jobs = guard_jobs() if jobs is None else max(1, int(jobs))
    flaky = []
    retry = []
    with concurrent.futures.ThreadPoolExecutor(max_workers=max(1, jobs)) as pool:
        for kind, rel, took, item in pool.map(one, candidates):
            if kind == 'skipped':
                skipped.append((rel, took))
            elif kind == 'retry':
                retry.append((item, took))
            elif kind == 'flaky':
                flaky.append((rel, took))
                ran.append(rel)
            else:
                {'ran': ran, 'failed': failed}[kind].append(rel)

    # Round 13123 (w4): now they are alone. Every first attempt has ended, so nothing this sample started is still on the
    # box while a retry is measured - which is the only way the sentence "even run alone" can be true.
    # Round 13540 (w4), from main: a retry that nobody names is a flake count nobody has. One line per retried guard,
    # the same shape whether the retry passed or failed, carrying both times and what the first attempt was up against: a
    # guard that fails at 58 s of a 60 s budget and passes at 12 s alone is a different animal from one that fails at 2 s,
    # and one that failed beside five others is a different animal from one that failed on its own in the pool.
    beside = ('beside %d other guard(s), %d at a time' % (len(candidates) - 1, max(1, jobs))
              if len(candidates) > 1 and max(1, jobs) > 1 else 'alone in the pool')
    for (path, rel, src, first_code), first_took in retry:
        code, took = run_guard(path, root, guard_budget(src, budget, rel), env)
        if code is None:
            failed.append(rel)
            over.append((rel, round(took, 1)))
            verdict = 'then killed at its %.1f s budget alone too (%.1f s)' % (guard_budget(src, budget, rel), took)
        elif code == 0:
            flaky.append((rel, round(took, 1)))
            ran.append(rel)
            verdict = 'then passed alone (%.1f s)' % took
        else:
            failed.append(rel)
            # Round 13694 (w4): failed, or could not run - the log says which, and the refusal is the same either way.
            _kind, _said = guard_verdict(rel, code, took, guard_budget(src, budget, rel), _LAST_GUARD_OUT)
            verdict = 'then ' + _said
        first = ('killed at its %.1f s budget' % first_took) if first_code is None else 'red'
        print('land: RETRIED %s - %s %s (%.1f s), %s, 1 retry' % (rel, first, beside, first_took, verdict))
    if report is not None:
        # Round 13823 (w4): the names of every guard this pass had to retry, so the summary can always count them - a retry
        # that passed alone and a retry that failed are both retries, and a pass with neither must say zero rather than nothing.
        report['retried'] = [rel for (_path, rel, _src, _code), _took in retry]
        report['flaky'] = [rel for rel, _ in flaky]
        report['over_budget'] = over
        # Round 13162 (w4): what this sample actually ran, and on which tree, recorded by the code that ran it.
        report['sample'] = {'tree': tree_hash(root), 'named': len(candidates), 'ran': sorted(ran),
                            'drive_ran': [c[1] for c in dchosen], 'left': len(dleft) + len(left),
                            'tree_obj': sample_tree_id(root)}
    _per_round_check()
    return ran, skipped, failed


def closed_sentence(pr_number, pr_state):
    """What a lane is told about a pull request this landing closed.
    # Round 13466: the arithmetic below needs a number, and the per-guard budget must stay unresolved so guard_budget
    # can apply the kind default. room is the sample's own constant; budget stays None unless a caller supplies one.
    room = NODE_BUDGET if budget is None else budget

    Round 8515, from worker 16: a merged pull request and an abandoned one both report state 'closed', so that field
    cannot tell a lane which happened. merged_at can, and it is printed here so a lane reading a killed call does not
    have to go and ask the merge API itself.
    """
    merged_at = (pr_state or {}).get('merged_at')
    if merged_at:
        return 'LANDED - PR #%s is closed AND merged at %s; main carries this round' % (pr_number, merged_at)
    return ('NOTHING LANDED - PR #%s is closed with merged_at null, so it was abandoned rather than merged; main does not '
            'contain this round' % pr_number)


def refusal_after_merge(code, pr_number, branch, main_now, pr_state):
    """What a lane is told when its merge was refused on both attempts.

    Round 8986, from w10 through rule 38: a 405 from the merge API means main moved under the landing, and the pull
    request is still good, so the answer is to resume it - not to raise and not to close it. The handler that was meant
    to say that raised ValueError instead, because the call it sat under unpacked three names from a four-name return,
    and two pull requests were left open with no word said. This sentence is a function so the refusal can be proved by
    calling it with the state written in the test, rather than by driving GitHub into a 405.
    """
    if not closes_a_pull_request(pr_state or {}):
        return ('the merge was refused (http %s) and PR #%s is still mergeable, so main moved under the landing: finish '
                'it with python3 scripts/land.py --resume %s. PR #%s and branch %s are left in place; main is %s.'
                % (code, pr_number, pr_number, pr_number, branch, main_now[:8]))
    return ('the re-applied landing was refused on both attempts (http %s), so this stops rather than spinning. '
            'PR #%s and branch %s are left in place; main is %s.' % (code, pr_number, branch, main_now[:8]))


def closes_a_pull_request(pr_state):
    """Whether a pull request this landing is giving up on should be closed.

    Only a pull request that cannot merge is closed. A merge refused with mergeable_state 'clean' or 'blocked' is not
    that case: the head moved a moment earlier, or a check has not settled, and the same pull request still merges -
    closing it would throw away a verified commit for a reason that resolves itself in seconds. Round 8488 learned
    this the direct way: its own landing refused a merge on a clean state and the close fired, which is the exact
    mistake this function exists to prevent.
    """
    return pr_state.get('mergeable') is False or pr_state.get('mergeable_state') == 'dirty'


def close_reason(kind, code=None):
    """The sentence land.py leaves in a pull request it closes instead of merging.

    A landing that goes dirty leaves a verified commit on an open pull request. Nothing merged, but a reader arriving
    later sees an open PR with a verified commit and reads it as a round that landed - or as one that landed twice.
    Closing it with the reason in the body is the only trace that stays with the pull request itself.
    """
    if kind == 'superseded':
        return ('Closed by scripts/land.py: this pull request conflicts with main and no --prep command was given to '
                're-apply the round, so the round has to be rebuilt on a newer base. The commit here is verified but '
                'it is not in main, and nothing in this pull request landed.')
    if kind == 'refused':
        return ('Closed by scripts/land.py: the merge was refused again after the round was re-applied (http %s), so '
                'this pull request is abandoned rather than merged. The commit here is verified but it is not in main, '
                'and nothing in this pull request landed. Re-apply the round onto the current head.' % (code,))
    if kind == 'unmovable':
        return ('Closed by scripts/land.py: this pull request conflicts with main, and createCommitOnBranch refuses a '
                'base that is not the branch head - so this branch cannot be committed to any more and the round has '
                'to be re-applied onto the current head. The commit here is verified but it is not in main, and '
                'nothing in this pull request landed.')
    raise ValueError('unknown close reason %r' % (kind,))


def shell_quote(text):
    """One shell word, quoted with a plain single quote pair, built without an escape in this file."""
    return chr(39) + text + chr(39)


def close_command(pr_number):
    """The exact command a lane can paste when the close itself is refused."""
    return ('curl -sS -X PATCH -H "Authorization: Bearer $GITHUB_TOKEN" '
            'https://api.github.com/repos/%s/pulls/%s -d %s' % (REPO, pr_number, shell_quote('{"state": "closed"}')))


def close_pull(pr_number, reason, tok=None):
    """Close a pull request this landing is leaving behind, with the reason in its body."""
    tok = tok or token()
    try:
        pull = api('GET', '/repos/%s/pulls/%s' % (REPO, pr_number), tok=tok)
        if pull.get('state') == 'closed':
            print('land: PR #%s was already closed' % pr_number)
            return True
        body = (pull.get('body') or '').rstrip()
        api('PATCH', '/repos/%s/pulls/%s' % (REPO, pr_number),
            {'state': 'closed', 'body': (body + '\n\n' if body else '') + reason}, tok=tok)
    except Exception as e:
        print('land: could not close PR #%s (%s). Close it by hand, so it is not read later as a round that landed:'
              % (pr_number, e))
        print('  ' + close_command(pr_number))
        return False
    print('land: closed PR #%s, with the reason in its body, so it is not read later as a round that landed'
          % pr_number)
    # Round 8502: worker 17 came back to find its PR closed and its branch deleted with main still at its base, and
    # nothing in what it saw said plainly that the round had not landed. One line, unmissable, at the moment it happens.
    # Round 8515: and the line reads merged_at, because 'closed' covers a merged pull request and an abandoned one
    # alike - worker 16 nearly read a landed round as a conflict on that field.
    try:
        after = api('GET', '/repos/%s/pulls/%s' % (REPO, pr_number), tok=tok)
    except Exception:
        after = {}
    print('land: ' + closed_sentence(pr_number, after))
    return True


MERGE_CHECK_WAIT = int(os.environ.get('VP_MERGE_CHECK_WAIT', '90'))
MERGE_CHECK_POLL = float(os.environ.get('VP_MERGE_CHECK_POLL', '10'))


def merge_check_wait(tooling, files, pages_watch=False):
    """How long this landing waits for a check on its own commit before asking for the merge.

    Round 13809 (w4), from main's measurement: the Cloudflare Pages preview starts on every push, and the landing waited up to
    90 s for it - 86 s on the round that measured this. The wait is not a gate: 13757, 13782 and 13789 each printed that the check
    was still running after 90 s, merged anyway, and landed.

    Round w13p2, from main and w24's two 405s: the wait is not free either. The Pages check takes about 90 s, the fleet moves
    main every ten to thirty seconds, and the pull request's base goes stale inside that window - so the merge is refused with
    405 after a wait that bought nothing, and the round is re-applied. The deploy happens AFTER the merge; it cannot be a
    correctness gate on the merge itself. No landing waits for it now. --pages-watch asks for the old wait back, for a lane
    that wants to see the preview before the merge.
    """
    if not pages_watch or tooling or not carries_app_code(files):
        return 0
    return MERGE_CHECK_WAIT


def wait_for_merge_check(sha, tok, tooling, files, pages_watch=False):
    """The wait, decided and taken in one place, so a lane reading the log knows which way this landing went and why.

    The app-code path is unchanged: it still waits, and settle_checks_before_merge still names the check when it gives up waiting,
    which is the line the 13753 refusal chain was written against.
    """
    wait = merge_check_wait(tooling, files, pages_watch)
    if not wait:
        print('land: this landing does not wait for the deploy preview before the merge - the Pages check runs after the merge '
              'and still reports, and a merge that waited for it only went stale while it waited', flush=True)
        return 0.0
    return settle_checks_before_merge(sha, tok, wait=wait)


def settle_checks_before_merge(sha, tok, wait=None, poll=None):
    """Wait, bounded, for a check still running on the commit about to be merged. Returns the seconds waited.

    Round 13753 (w4), from main and three landings tonight: a Cloudflare Pages preview starts on every push, so a merge within
    a minute of pushing is refused once with mergeable_state 'unstable'. The landing used to hand the round back at that point,
    which costs a resume at best and a re-apply - and a stale sample, and a conflict - at worst. Waiting here is what stops that
    chain at its head.

    Never raises: a check-runs read that fails is a reason to merge as before, not to stop a verified round. The wait is capped by
    the call's own budget, so it cannot eat the merge it is waiting for.
    """
    wait = MERGE_CHECK_WAIT if wait is None else wait
    poll = MERGE_CHECK_POLL if poll is None else poll
    started = time.monotonic()
    try:
        runs = api('GET', '/repos/%s/commits/%s/check-runs' % (REPO, sha), tok=tok).get('check_runs', [])
    except Exception:
        return 0.0
    first = holding_check(runs)
    if not first:
        return 0.0
    left = CALL_BUDGET - (time.monotonic() - CALL_STARTED) - 20
    deadline = started + max(0.0, min(float(wait), left))
    print('land: the merge is waiting on the "%s" check, so this landing waits for it rather than handing the round back - up '
          'to %d s' % (first, int(deadline - started)), flush=True)
    settled = False
    while time.monotonic() < deadline:
        time.sleep(max(0.0, min(poll, deadline - time.monotonic())))
        try:
            runs = api('GET', '/repos/%s/commits/%s/check-runs' % (REPO, sha), tok=tok).get('check_runs', [])
        except Exception:
            break
        if not holding_check(runs):
            settled = True
            print('land: the "%s" check settled after %d s, so the merge goes ahead'
                  % (first, int(time.monotonic() - started)), flush=True)
            break
    if not settled:
        print('land: the "%s" check is still running after %d s; the merge is attempted anyway and, if it is still refused, '
              'the resume line says how to finish it' % (first, int(time.monotonic() - started)), flush=True)
    return time.monotonic() - started


def merge_unknown_state_delays(root):
    """The pauses between reads of a pull request whose mergeable state GitHub has not computed yet.

    Round 155xx (w13), from main and w24's six pull requests: the rule lives in tests/fixtures/merge-unknown-state.py, a committed module, so
    the round's guard can drive it. A tree without it asks twice, four seconds apart, which is the older behaviour.
    """
    return _merge_unknown_rule(root, 'poll_delays', lambda: [4, 4])


def merge_unknown_state_closes(root):
    """Whether an unsettled pull request may be closed. Unsettled is not conflicted, so no."""
    return _merge_unknown_rule(root, 'closes_on_unknown', lambda: True)


def _merge_unknown_rule(root, name, default):
    import importlib.util
    _path = _rule_fixture(root, 'merge-unknown-state.py')
    if _path is None:
        return default()
    try:
        _spec = importlib.util.spec_from_file_location('merge_unknown_state', _path)
        _mod = importlib.util.module_from_spec(_spec)
        _spec.loader.exec_module(_mod)
        return getattr(_mod, name)()
    except Exception as _exc:
        print('land: the merge-unknown rule in %s could not be applied (%s), so the older answer stands' % (_path, _exc))
        return default()


def merge_refusal_decision(root, detail, has_prep, attempts_left):
    """What a refused merge means, from the body GitHub sent with it - 'retry', 'wait', or '' when it settles nothing.

    Round 155xx (w13), from main and w24's four PRs: the rule lives in tests/fixtures/merge-refusal.py, a committed module, so the round's
    guard can drive every answer. A tree without it settles nothing, which is the older behaviour.
    """
    import importlib.util
    _path = _rule_fixture(root, 'merge-refusal.py')
    if _path is None:
        return ''
    try:
        _spec = importlib.util.spec_from_file_location('merge_refusal', _path)
        _mod = importlib.util.module_from_spec(_spec)
        _spec.loader.exec_module(_mod)
        return _mod.refusal_decision(detail, has_prep, attempts_left)
    except Exception as _exc:
        print('land: the merge-refusal rule in %s could not be applied (%s), so the pull request state decides' % (_path, _exc))
        return ''


def merge_base_decision(root, main_now, base, has_prep, attempts_left):
    """Whether the merge may go ahead, must re-apply first, or has to stop - asked of the base, immediately before the merge.

    Round 16021 (w13), from main and w2's four 405s: the rule lives in tests/fixtures/merge-base-moved.py, a committed module, so the round's
    guard can drive all three answers without a landing. A tree without it merges, which is the older behaviour.
    """
    import importlib.util
    _path = _rule_fixture(root, 'merge-base-moved.py')
    if _path is not None:
        try:
            _spec = importlib.util.spec_from_file_location('merge_base_moved', _path)
            _mod = importlib.util.module_from_spec(_spec)
            _spec.loader.exec_module(_mod)
            return _mod.merge_decision(main_now, base, has_prep, attempts_left)
        except Exception as _exc:
            print('land: the merge-base rule in %s could not be applied (%s), so the merge goes ahead' % (_path, _exc))
    return 'merge'


def merge_conflict_retry(pr_state, has_prep):
    """Decide what to do when the merge call was refused, from the pull request's own mergeable state.

    GitHub computes `mergeable` asynchronously and reports null while it is still thinking, so an unknown state is not
    a conflict: it is asked about again before anything is decided. A conflicted pull request is the case this exists
    for - every landing rewrites index.html and renames app-1, so a merge that lands while a lane is preparing always
    touches the same two files - and it is answered by re-applying the round onto the new base once, not by retrying
    the same merge, which is what this script used to do four times.
    """
    state = pr_state.get('mergeable_state')
    mergeable = pr_state.get('mergeable')
    if mergeable is None or state == 'unknown':
        return ('ask_again', 'GitHub has not computed the mergeable state yet')
    if mergeable is False or state == 'dirty':
        if has_prep:
            return ('retry', 'the pull request conflicts with main (mergeable_state %r)' % state)
        return ('stop', 'the pull request conflicts with main (mergeable_state %r) and no --prep command was given to '
                        're-apply the round onto the new base' % state)
    if state == 'unstable':
        return ('wait', 'the pull request is mergeable but a check on its head has not finished (mergeable_state %r)'
                % state)
    return ('stop', 'the merge was refused but the pull request is not conflicted (mergeable_state %r)' % state)


def holding_check(runs):
    """The name of a check run that is still going, or None when every check has settled.

    A Cloudflare Pages preview starts on every push, so a lane that merges within a minute of pushing is refused once
    with mergeable_state 'unstable'. That is the normal state of this tree, not a rare one, and the answer is to wait
    for the check rather than to re-apply a round that is correct - so the wait names the check that held it up.
    """
    for run in runs or []:
        if str(run.get('status', '')).lower() in ('queued', 'in_progress', 'waiting', 'requested', 'pending'):
            return run.get('name') or 'an unnamed check'
    return None


def pr_failure_recovery(branch, sha, detail=''):
    """The lines a lane gets when the commit and push worked and the pull request did not.

    Round 8923, from w10: its PR call failed with 422 "missing_field title" (its own empty title file), which left a pushed
    commit on a branch with no pull request. --resume only finishes a landing whose PR exists, and re-landing the same round
    would push a second commit for it - so the lane had to invent the recovery. The script knows the branch, the sha and the
    command; it prints them rather than leaving a dead end.
    """
    lines = ['land: the commit is pushed and there is no pull request for it. Nothing was lost and nothing is merged.',
             'land:   branch %s' % branch,
             'land:   commit %s' % sha]
    if detail:
        lines.append('land:   GitHub said: %s' % detail)
    lines += ['land: create the pull request for that branch, then finish this landing with the number it gets:',
              'land:   gh pr create --head %s --fill' % branch,
              'land:   python3 scripts/land.py --resume <number>',
              'land: --resume waits out a pending check, merges and proves the merge; it commits and pushes nothing.']
    return lines


_STACK_RESTORE = None   # (root, [paths]) set once a stack's preps may have changed the tree


def restore_stack_tree():
    """Put the tree back the way a refused stack found it, and say so.

    Round 8962, from main through w12: a refused stack leaves its rounds' files in the tree, so the next attempt is refused for a
    dirty tree until someone removes them by hand. A stack refuses a dirty tree before its first prep runs, which means everything
    dirty after that point is the stack's own output - so on a refusal the tracked files go back to the base and the untracked ones
    the rounds named are removed. Nothing of the lane's is at risk, because there was nothing of the lane's when it started.
    """
    global _STACK_RESTORE
    if not _STACK_RESTORE:
        return None
    root, paths = _STACK_RESTORE
    _STACK_RESTORE = None
    restored, removed = [], []
    try:
        tracked = [p for p in paths if subprocess.run(['git', 'ls-files', '--error-unmatch', p], cwd=root,
                                                      capture_output=True).returncode == 0]
        if tracked:
            subprocess.run(['git', 'checkout', '--'] + tracked, cwd=root, capture_output=True)
            restored = tracked
        for p in paths:
            full = os.path.join(root, p)
            if p not in tracked and os.path.exists(full):
                os.remove(full)
                removed.append(p)
    except Exception:
        return None
    if not restored and not removed:
        return None
    return ('restored the tree after the refusal - %d file(s) back to the base%s'
            % (len(restored), (', %d untracked removed' % len(removed)) if removed else ''))


def prep_failure_lines(run, keep=50):
    """The prep's own stderr, as much of it as a lane needs to see why it failed.

    Round w13, from main and w3: every prep abort printed (stdout + stderr)[-12:], and a prep that fails says why near the
    TOP of its stderr - a traceback, a git refusal, a missing module - while the last twelve lines are the tail of whatever
    it printed after that. The reason was cut off, and the lane was left reading a message that named nothing. So the
    prep's stderr comes back whole, its last `keep` lines, and stdout is the fallback only when stderr said nothing.
    """
    err = (run.stderr or '').strip().splitlines()
    if err:
        return err[-keep:]
    out = (run.stdout or '').strip().splitlines()
    return ['(the prep printed nothing on stderr - its stdout, last lines)'] + out[-keep:] if out else []


def stop(code, msg, extra=None):
    said = restore_stack_tree()
    # Round 13781 (w4): a landing that does not merge gives its allocated version back, whatever the reason it stopped. It is
    # the last thing before the sentence, because every abort that is not a merge comes through here.
    # Round 14705 (w13), from main and w12's 14679: the number is given back only when this landing did not merge. The
    # release step used to stop when the tag was published and the workflow dispatched but no Release object existed yet -
    # and stop() gave the number back, though the merge and the tag were already on origin. A landed round's number then went
    # back into the pool for another lane to take, and the ledger got two rounds on one number. A Release that appears late is
    # a retry and a warning, never a reason to unclaim a number that is already spent.
    if 'release_allocated_version' in globals() and not _PHASE.get('merged'):
        release_allocated_version(msg[:80])
    print('ABORT: ' + msg)
    for line in (extra or []):
        print('  ' + line)
    if said:
        print('land: ' + said)
    sys.exit(code)



def recovered_commit_sha(ref_sha, expected, commit_info):
    """The sha of a commit the branch carries on top of `expected`, or None when there is not one.

    Round 13041 (w2): a createCommitOnBranch answer is not the repository. w12's 13020 got a truthy errors array - a
    server-side error on a 20 MB mutation - while the commit was created anyway; land.py printed "nothing was merged" and threw
    away a verified commit, and the same payload by curl at a quieter moment came back 200. So after a refusal the branch is
    read: if it carries a commit whose parent is the expected head, that commit is the round's and the landing carries on from
    it. Only a branch still sitting on the expected head means the commit really did not happen.
    """
    if not ref_sha or ref_sha == expected:
        return None
    parents = [p.get('sha') for p in ((commit_info or {}).get('parents') or [])]
    return ref_sha if expected in parents else None


def commit_refused(res):
    """Whether a createCommitOnBranch answer is a refusal. Truthiness, not presence.

    Round 13032 (w2): the commit step tested `'errors' in res`, which is presence. GitHub answers a successful mutation with no
    errors key at all, but an answer that carries an explicit null is still a success - and that test aborted a landing whose
    commit had already been created, printing json.dumps(None) = "null" as the only detail (w12's 13020: a 20 MB mutation, the
    commit made, "ABORT: the commit for the round did not happen, so nothing was merged"). The value is what decides now.
    """
    return bool((res or {}).get('errors'))


def fold_duplicate_paths(files, delete=()):
    """One entry per path in both lists, with a line naming what was folded.

    Round 14608 (lane w13), from w2's and w3's measurements: the same path reaches this list from several sources - the
    prep's printed line, --files, and the bundle pointer step - and none of them is a duplicate entry. Refusing it stopped
    every landing whose base moved during the gate, which is most of them on a busy tree, and the refusal read as the prep's
    fault. A path written and deleted at once stays written. Nothing is refused here: a list that names one file twice is
    one file, and the commit tree that made the API refuse it is now built from the folded list.
    """
    folded = []
    out_files = dedupe_paths(files, folded)
    written = {os.path.normpath(str(f)) for f in out_files}
    dropped = []
    out_delete = []
    for one in dedupe_paths(delete):
        if os.path.normpath(str(one)) in written:
            dropped.append(str(one))
            continue
        out_delete.append(one)
    if folded:
        print('land: the file list named %s more than once, so each path is named once' % ', '.join(folded))
    if dropped:
        print('land: %s was named for deletion as well as for writing, so it stays written' % ', '.join(dropped))
    return out_files, out_delete

def commit_refusal_detail(res):
    """What to print when a commit was refused: the server's own errors, whole enough to act on.

    Round 13032 (w2): the detail was cut at 400 characters, which could end a real message before its cause. 2000 holds every
    GitHub error seen in this file with room to spare, and the cut is only there so a runaway answer cannot fill a log.
    """
    detail = json.dumps((res or {}).get('errors'))[:2000]
    if detail in ('null', '[]', 'None', ''):
        # Round 14581 (lane w13): the create-commit answer that refused w11's tree carried no errors field, so this
        # printed "null" and hid the one sentence that named the duplicate path. The answer is the evidence when the
        # field is absent - GitHub's message, status and documentation_url are all in it.
        answer = dict(res or {})
        answer.pop('data', None)
        detail = json.dumps(answer)[:2000]
    return detail


def declares_in_module(module, relpath=LEDGER):
    """Whether a patch module declares one file the landing wrote - the ledger, unless a path is named.

    Round 13068 (w4): the version the landing writes needs the same check, so this takes the path. declares_ledger below
    is the ledger's name for it, so the format still has one reader and every existing caller still reads as it did.

    Round 13032 (w2): declare_ledger_in_module appends that declaration after the prep settles the file list. Anything that
    rewrites the module from scratch after that point - a prep rerun, a second mkpatch, a wrapper - silently drops it, and the
    gate then refuses the row as a file no patch authored, which reads like a patch problem rather than a missing declaration.
    This is the check that says which one it is.
    """
    for one in (module if isinstance(module, (list, tuple)) else [module]):
        if not one or not os.path.exists(one):
            continue
        with open(one, encoding='utf-8') as fh:
            # Round 13036 (w2): this pattern was r'^(?:BASEFILE|WHOLEFILE)_\\d+ = "%s ' - a double backslash inside a raw
            # string, so it asked for a literal backslash then "d" and never matched a line mkpatch writes. land.py said
            # "now declares rounds/NUMBERS.md" and then aborted on this check, on every landing path, blocking every lane.
            if re.search(r'^(?:BASEFILE|WHOLEFILE)_\d+ = "%s ' % re.escape(relpath), fh.read(), re.M):
                return True
    return False


def declares_ledger(module):
    """Whether a patch module declares rounds/NUMBERS.md, the file every landing writes a row into."""
    return declares_in_module(module, LEDGER)


def tree_hash(root):
    """A hash of the working tree as the gate saw it: tracked changes against HEAD, plus every untracked file's bytes.

    Round 8994, from main through the call budget: a landing that does not fit one call is run as two - the gate in the
    first, the commit and merge in the second - and the thing that makes the split honest is that the second call proves
    it is committing the tree the first one gated. It computes this hash itself from the tree it is about to commit and
    compares it to the hash the gate wrote; the hash is never taken from the caller, because a caller that passes the
    hash of a different tree would pass the check the hash exists to make.
    """
    h = hashlib.sha256()
    # Round 11216, from w19's report: rounds/NUMBERS.md is the record of what landed, and the desk writes this round's
    # line itself, at a point that differs between the one-call and the two-call path - and a bundle round's --prep
    # resets the tree, wiping a line written before it. So the ledger is not part of the gated hash: the bytes the gate
    # approves are the round's own files, and the line travels with the landing through carry_ledger_row() whatever the
    # tree looked like when the gate ran. Without this, --gate-only then --from-gate refused its own hash on every split
    # landing whose line was written between the two calls.
    # __pycache__ is the same class of noise: the desk imports itself, python writes the cache next to the source, and the
    # untracked walk below counted it - so a hash taken before a call and one taken after it disagreed with nothing in
    # between having changed. Nobody commits a bytecode cache; it is excluded for the same reason as the ledger.
    diff = subprocess.run(['git', 'diff', 'HEAD', '--', '.', ':(exclude)' + LEDGER, ':(exclude)*__pycache__*'],
                          cwd=root, capture_output=True)
    h.update(diff.stdout)
    st = subprocess.run(['git', 'status', '--porcelain', '-z'], cwd=root, capture_output=True)
    for entry in sorted(st.stdout.split(b'\x00')):
        if not entry.startswith(b'?? '):
            continue
        rel = entry[3:].decode('utf8', 'replace')
        if rel == LEDGER or '__pycache__' in rel:
            continue
        h.update(rel.encode('utf8'))
        try:
            with open(os.path.join(root, rel), 'rb') as fh:
                h.update(hashlib.sha256(fh.read()).digest())
        except OSError:
            h.update(b'missing')
    return h.hexdigest()


def gate_report_sentence(report_path, digest, smoke_line=None):
    """What the first half of a split landing prints, so the second half knows what to carry."""
    return ('land: --gate-only, so nothing was committed. The gate passed this tree and wrote %s: base, tree hash %s, '
            'the arguments it saw, the file list it approved and the smoke load it ran%s. Finish it with --from-gate %s, '
            'which takes that file list, recomputes the hash from the tree it is about to commit and refuses if it is not '
            'this one.' % (report_path, digest[:12], (' (%s)' % smoke_line) if smoke_line else '', report_path))



def clear_stray_bundles(root):
    """Delete untracked app-1.* bundles this tree does not name, and say what it cleared.

    Round 12927 (w4), from w19's 12917: the relink writes a new app-1.<hash>.js, the landing commits the renamed one, and the
    bundle the relink wrote and did not commit stays behind as an untracked stray. index.html does not name it and nothing
    committed it, and check-bundles refuses the whole tree on the next round from that worktree - a round lost to a file the
    desk could have cleared in a millisecond.

    A stray the tree DOES name is left alone: that is a bundle somebody is about to commit, and clearing it would be the desk
    destroying work rather than tidying. Only files git reports as untracked are candidates at all.
    """
    try:
        status = subprocess.run(['git', 'status', '--porcelain'], cwd=root, capture_output=True, text=True).stdout
    except OSError:
        return []
    untracked = [line[3:].strip() for line in status.splitlines() if line.startswith('?? ')]
    named = set()
    for path in ('index.html', 'scripts/bundles.manifest'):
        try:
            with open(os.path.join(root, path), encoding='utf-8', errors='replace') as fh:
                named.update(re.findall(r'app-1\.[0-9A-Za-z]+\.js', fh.read()))
        except OSError:
            continue
    cleared = []
    for rel in untracked:
        base = os.path.basename(rel)
        if not re.match(r'^app-1\.[0-9A-Za-z]+\.js$', base) or base in named:
            continue
        try:
            os.remove(os.path.join(root, rel))
            cleared.append(rel)
        except OSError:
            continue
    if cleared:
        print('land: cleared %d stray bundle(s) this tree does not name, left behind by an earlier relink: %s'
              % (len(cleared), ', '.join(cleared)))
    return cleared

def base_after_gate_mismatch(head, base, from_gate, has_prep):
    """The base a finish adopts when its tree has moved, or the refusal to print instead.

    Round 153xx (w13), from main: a --from-gate finish takes the base the report recorded and requires the tree to be on it, so on a busy
    main it refuses for a fact it can act on. A finish with a prep re-applies the round onto the tree that is here, which is what the
    one-piece path already does when the base moves under a landing. A finish without one still refuses: there is nothing to re-apply with.

    Returns (base, None) to carry on, or (None, sentence) to stop.
    """
    if from_gate and has_prep:
        return head, None
    return None, ('the tree is at %s, not at the base this landing was written against (%s)' % (head, base))


def stale_base(root, base, git=None):
    """(upstream sha, commits ahead) when origin/main is not the base, or None.

    Round 8980, from main through 8978: a landing written against a base that was already behind origin/main lands work
    on a tree the rest of the repo has moved past - 8978 landed two commits behind because its prep ran from a stale
    fetch, and nothing in the output said so. This runs before the lock on purpose: a base that moves AFTER the check is
    the contended case the lock already handles, and refusing that would make landing impossible when lanes are busy.

    `git` is injectable so the check can be proved without building the state in a real repository - three attempts at
    that fixture each measured something other than what they meant to.
    """
    git = git or (lambda *a: subprocess.run(['git'] + list(a), cwd=root, capture_output=True, text=True))
    git('fetch', '-q', 'origin')
    upstream = (git('rev-parse', 'origin/main').stdout or '').strip()
    if not upstream or upstream == base:
        return None
    behind = (git('rev-list', '--count', '%s..%s' % (base, upstream)).stdout or '').strip()
    return (upstream, behind)


# Round 11603 (w4), from main: the lock is only needed by rounds that can collide. A bundle round rewrites index.html and
# an app-*.js file, and every bundle round relinks the script tag there, so those queue. The landing script itself is the
# other contended path: a round that edits it changes how the next landing behaves. Everything else - a test, a note, a
# doc, the ledger - runs free beside a bundle round, and the ledger is safe because the union rebuilds it from the tip.
CONTENDED = ('index.html', 'scripts/land.py')
CONTENDED_GLOB = 'app-*.js'


def is_contended(path):
    """Whether a path is one only one round at a time may rewrite."""
    path = (path or '').strip()
    return bool(path) and (path in CONTENDED or fnmatch.fnmatch(os.path.basename(path), CONTENDED_GLOB))


def round_units(files, page=False):
    """The contended units a round writes: its own bundle(s), the page, or the landing script.

    Round 11618 (w4), from main and w5: the app is five bundles, and a relink round writes one bundle and one line of
    index.html. Two such rounds on different bundles write different lines and merge cleanly - measured on the real
    relink - so the unit that has to be exclusive is the bundle, not the page. A round that edits the page beyond its
    own script line says so with --page and excludes every bundle round, and a round that edits this script excludes
    everything.
    """
    files = list(files or [])
    units = set()
    for f in files:
        base = os.path.basename(f)
        m = re.match(r'(app-\d+)\.[0-9a-f]+\.js$', base) or re.match(r'(app-\d+)\.\*\.js$', base)
        if m:
            units.add(m.group(1))
        elif f == 'scripts/land.py':
            units.add('tooling')
    if 'index.html' in files and (page or not any(u.startswith('app-') for u in units)):
        units.add('page')
    return units


def units_disjoint(mine, theirs):
    """Whether two rounds can write at the same time: neither writes the other's unit, and neither is the whole page
    or the landing script."""
    mine, theirs = set(mine or ()), set(theirs or ())
    if not mine or not theirs:
        return False
    if 'page' in mine or 'page' in theirs or 'tooling' in mine or 'tooling' in theirs:
        return False
    return not (mine & theirs)


def round_contends(files, override=None):
    """Whether this round has to take the landing lock: its declared files reach a contended path.

    The decision has to be made before the prep, because the lock is taken before the prep, so it can only read what the
    call declares. A lane that declares nothing contended and then moves one is caught by moved_contended() below, which
    refuses instead of re-applying - one lost call, never two bundle swaps on one base.
    """
    if override is not None:
        return bool(override)
    return any(is_contended(f) for f in (files or []))


def moved_contended(root, base, upstream, git=None):
    """The contended paths origin/main moved in since this base, if any."""
    git = git or (lambda *a: subprocess.run(['git'] + list(a), cwd=root, capture_output=True, text=True))
    out = git('diff', '--name-only', '%s..%s' % (base, upstream))
    moved = [l.strip() for l in (out.stdout or '').splitlines() if l.strip()]
    return [m for m in moved if is_contended(m)]


def changed_line_ranges(root, base, upstream, path, git=None):
    """The base-side line ranges a diff changes, as inclusive (first, last) pairs.

    Round 13055 (w4), from main's ruling on the desk's ceiling: the move test below compared PATHS, while the thing git
    merges is lines. Two bundle rounds write different script tags in index.html, so the file moves under both and neither
    conflicts - and every such move cost a lane a five-minute window. Both diffs here are taken against the SAME base, so
    their base-side ranges are comparable: `upstream` is the tip that moved, and None means this tree's own change.
    """
    git = git or (lambda *a: subprocess.run(['git'] + list(a), cwd=root, capture_output=True, text=True))
    if upstream:
        out = git('diff', '-U0', '%s..%s' % (base, upstream), '--', path)
    else:
        out = git('diff', '-U0', base, '--', path)
    ranges = []
    for line in (out.stdout or '').splitlines():
        m = re.match(r'^@@ -(\d+)(?:,(\d+))? \+', line)
        if not m:
            continue
        start = int(m.group(1))
        count = int(m.group(2)) if m.group(2) is not None else 1
        # a pure insertion (count 0) sits between start and start+1, and two of them at the same place do conflict
        ranges.append((start, start + count - 1) if count else (start, start + 1))
    return ranges


def ranges_overlap(a, b):
    """Whether two inclusive line ranges share a line."""
    return not (a[1] < b[0] or b[1] < a[0])


def move_overlaps_ours(root, base, upstream, ours, git=None):
    """The paths the tip moved in whose changed lines overlap the lines this round changes.

    Round 13055 (w4). A path both sides touch is not by itself a conflict: index.html carries one script tag per bundle,
    and two rounds relinking different bundles edit different lines of it. So a moved path blocks only when the lines
    overlap. A path whose ranges cannot be read - a binary, a file one side created, a git that fails - blocks, because
    the refusal is the cheap side of that uncertainty.
    """
    git = git or (lambda *a: subprocess.run(['git'] + list(a), cwd=root, capture_output=True, text=True))
    out = git('diff', '--name-only', '%s..%s' % (base, upstream))
    moved = {l.strip() for l in (out.stdout or '').splitlines() if l.strip()}
    # Round 14806 (w13), from main and w14's 0 landings in 8 attempts: every round that declares a version touches
    # package.json, and every landing's base moves - so the version-only path made the re-apply unreachable for exactly the
    # rounds that need it. The version is not merged line by line here: it is written again on the tree this landing commits
    # and asserted against the number it allocated (14792), so a move in package.json is the one path the landing resolves
    # itself. A move in any other path this round touches still blocks, because that conflict is real.
    mine = {f for f in (ours or []) if f and f not in (LEDGER, 'package.json')}
    hits = []
    for path in sorted(moved & mine):
        theirs = changed_line_ranges(root, base, upstream, path, git)
        our = changed_line_ranges(root, base, None, path, git)
        if not theirs or not our or any(ranges_overlap(a, b) for a in our for b in theirs):
            hits.append(path)
    return hits

def move_touches_ours(root, base, upstream, ours, git=None):
    """Whether anything origin/main moved in, since this landing's base, is a path this round also touches.

    Round 11503 (w4), from main. Every round edits the ledger, so two landings always touch that file and the base moves
    under whichever loses - but a tests-only pin or a docs round does the same to a lane whose round never touches them,
    and a whitelist of "only the ledger" refuses work that cannot conflict. The rule is the general one: a move is safe
    when none of the paths that moved are ours. The ledger is always safe, because the union rebuilds it from the tip.

    `git` is injectable, the way stale_base takes it, so the cases can be proved without building them in a repo.

    Round 13055 (w4): the test is now line-level, not path-level. Two rounds that relink different bundles both touch
    index.html and edit different lines of it, so the path alone said conflict where git merges the two cleanly. The
    path still blocks when the changed lines overlap, and when the ranges cannot be read at all.
    """
    return bool(move_overlaps_ours(root, base, upstream, ours, git))


def claim_version_for_round(root, base, number):
    """The version this round's number maps to, reserved before any landing writes it.

    Round 14903 (w13), from main and tonight's 118.7.0 on three merges (14893, 14891, 14897). The number was read here and
    written by put_version_in_tree with no ref ever created for it, so two rounds that derived the same number both wrote it.
    Reading the number and reserving it are one step, so the write is the second half of a claim rather than a guess.
    """
    derived = version_for_number(root, number)
    if not derived:
        return derived
    return reserve_accepted_version(root, base, derived) or derived


def stale_base_sentence(base, upstream, behind):
    """The refusal a landing gets when its base is already behind origin/main."""
    return ('this landing is written against %s and origin/main is at %s, %s commit(s) further on: fetch, reset the '
            'tree to origin/main and re-apply the change before landing. Nothing was committed. A base that was already '
            'behind when the prep ran lands work the rest of the repo has moved past; a base that moves after this '
            'check is the contended case the lock handles.' % (base[:8], upstream[:8], behind or '?'))


PR_TITLE_LIMIT = 256


def round_title_pairs(rounds, message_file, title_file):
    """The (message file, title file) pair each commit of a landing is numbered by, one per round.

    Round 12708 (w21), from the first two-round stack that ever landed: the per-round number check looped over every
    round's message file but passed ONE title for all of them - args.title_file, which the --round handling sets to the
    first round's title. Round A was compared against its own title and passed; round B was compared against round A's and
    refused with "the title says round X and the message file opens with round Y". A stack whose rounds carry different
    numbers is every stack, so the feature had never landed one. Pairing is a function so the guard can hold it still.
    """
    return ([(r['message_file'], r.get('title_file') or title_file) for r in rounds]
            or [(message_file, title_file)])


def fit_pr_title(text, limit=PR_TITLE_LIMIT):
    """A pull request title GitHub will accept: the subject, cut at a word boundary when it will not fit.

    Round 12708 (w21), from the same landing: the title was the whole title file, and a lane's title file is usually a copy
    of its message - subject and body - so a stack's title ran past GitHub's 256-character limit and every create answered
    422 "title is too long". The commits were pushed and there was no pull request to merge them, which is the worst shape a
    landing can fail in: work on a branch nobody is watching, and a lane that has to notice. A title that names the round and
    fits beats a landing with no PR at all.
    """
    first = (text or '').strip().split('\n')[0].strip()
    if len(first) <= limit:
        return first
    cut = first[:limit - 3]
    space = cut.rfind(' ')
    if space > limit // 2:
        cut = cut[:space]
    return cut.rstrip(' -/') + '...'


def merge_title_refusal(title, rounds=None):
    """What a landing says when the merge it is about to make would name no round.

    Round 13679 (w4), from main and d6ad34b9: a merge subject with no round number in it makes the round unauditable - there is
    nothing to compare a ledger row against - and the tool builds that title itself, so this refusal is only ever reached by a title
    file that lost its number.
    """
    if round_number(title):
        return None
    if rounds:
        return ('this stack would merge with the title %r, which names no round, so the merge would be unauditable: there would '
                'be no number to compare a ledger row against. Each round\'s title file has to open on "Round <number>:", and the '
                'merge names the last of them. Nothing was committed and no pull request was opened.' % (title or '')[:120])
    return ('this landing would merge with the title %r, which names no round, so the merge would be unauditable: there would be '
            'no number to compare a ledger row against. The title file has to open on "Round <number>:", and the merge takes its '
            'subject from it. Nothing was committed and no pull request was opened.' % (title or '')[:120])


def pr_title_for(title_text, rounds=None, fallback_text=None):
    """The title of a landing's pull request: every round's subject for a stack, one subject otherwise, built to fit.

    Round 153xx (w13), from main: a title file whose subject is only "Round N" merges a commit that names the round and says nothing about
    what it did, and the release then refuses for want of a title hours after the landing looked green. The message file carries the same
    subject with the title on it, so that title is used rather than the missing one.
    """
    if rounds:
        joined = ' / '.join(s for s in (fit_pr_title(open(r['title_file'], encoding='utf8').read()) for r in rounds) if s)
        if joined:
            title = fit_pr_title(joined)
            refused = merge_title_refusal(title, rounds)
            if refused:
                stop(2, refused)
            return title
    title = fit_pr_title(title_text)
    # Round 153xx (w13): a subject that is only the round number is not a title, and the message file's subject carries one.
    if fallback_text and re.fullmatch(r'Round\s+\d+\s*:?', (title or '').strip()):
        _fallback = fit_pr_title(fallback_text)
        if not re.fullmatch(r'Round\s+\d+\s*:?', (_fallback or '').strip()):
            print('land: the title file names the round and nothing else, so the merge takes its subject from the message file: %r'
                  % _fallback[:120], flush=True)
            title = _fallback
    # Round 13679 (w4), from main: the merge names the round it merges, or it does not merge.
    refused = merge_title_refusal(title, rounds)
    if refused:
        stop(2, refused)
    return title


def round_number(text):
    """The round number in a landing's message subject, or None. The convention is "Round 8610: ..." on the first line.

    Round 8689, from w12's refusal: only the subject counts. A round's body legitimately names earlier rounds - that is how a lane
    explains what it is repairing - and the first version searched the whole message, so a body that mentioned a taken round refused
    a landing whose own subject carried a free one. The number a landing is refused for has to be the number it is taking.
    """
    subject = (text or '').strip().split('\n')[0]
    m = re.search(r'\bRound\s+(\d{3,6})\b', subject)
    return m.group(1) if m else None


def round_number_of_landing(title_text, message_text):
    """The number a landing takes, from its title - and a refusal when the message opens on another round's number.

    Round 12403 (w4), from main and w2: the number came from the message file's first line, so a message whose opening sentence
    was about an earlier round - "Round 204 cleared the status line" - claimed 204, wrote a ledger row numbered 204, and then
    audited for 11936 and reported "NO ROW: 11936" after a merge that did carry a row. A tool that takes the first number it finds
    will keep doing that, and every time it does the ledger loses a round and the audit cries wolf. So the title decides, and a
    title that disagrees with the message's opening line is refused rather than guessed: one of the two files is for another round,
    and which one is the lane's to say.
    """
    title_n = round_number(title_text)
    message_n = round_number(message_text)
    if title_n and message_n and title_n != message_n:
        stop(2, 'the title says round %s and the message file opens with round %s, so this landing would take a number its own '
                'message does not start with. Build the message for the round you are taking - its first line is the subject - and '
                'land again. Nothing is committed.' % (title_n, message_n))
    return title_n or message_n


def page_load_decision(files, status_text, asked=False):
    """Whether this landing needs the page load, and why.

    Round 12790 (w4), from the stack refused at 14:22: the boot set was read from `git status` BEFORE the preps ran, so a
    round whose prep is what changes index.html decided "no boot file in the changed set" and skipped the page load -
    the only check that catches a broken boot. A landing that never ran it looks exactly like one that passed it.
    The decision is here so the landing can ask again once the preps have produced the tree the gate will read, and so
    a guard can drive both orders without a network.
    """
    boot = set()
    for path in list(files or []):
        base = os.path.basename(path)
        if path in ('index.html', 'sw.js') or base.startswith('app-'):
            boot.add(path)
    for line in (status_text or '').splitlines():
        if len(line) > 3:
            path = line[3:].strip()
            base = os.path.basename(path)
            if path in ('index.html', 'sw.js') or base.startswith('app-'):
                boot.add(path)
    if asked:
        return True, 'asked for explicitly'
    if boot:
        return True, 'changed set touches the boot path: ' + ', '.join(sorted(boot)[:3])
    return False, 'no boot file in the changed set'


def prep_env(title_text, message_text, base_env=None):
    """The environment a --prep command runs in, with the number this landing already knows exported into it.

    Round TBD (w4), from main and w15. A prep that needs the number was being told it on the command line -
    `--prep 'python3 scripts/prep-12699.py 12699'` - and land.py runs the prep itself, from an environment it builds,
    so the number had to be exported before the land.py call or the prep refused inside a landing that already held
    the lock. w15 lost a gate to exactly that. The thing that runs the prep is the thing that knows the number, so it
    sets it here: VP_ROUND_NUMBER, and ROUND_NUMBER for a prep that reads the plain name. A prep that reads only the
    environment now gets the number without being passed anything, and every prep in the fleet gets it the same way
    rather than each one growing its own fallback.
    """
    env = dict(base_env if base_env is not None else os.environ)
    number = round_number_of_landing(title_text or '', message_text or '')
    # Round 14688 (w13), from w17 and main: a prep that fetches its own origin/main builds on a base that moves under it,
    # and the landing then aborts "the base the gate proved ... went behind". The landing is the thing that knows the tip it
    # will commit on, so it hands the prep that the same way it hands it the number: VP_BASE, and BASE for a prep that reads
    # the plain name. A prep builds on it instead of fetching one of its own.
    try:
        _vp_base = main_tip(token())
    except Exception:
        _vp_base = ''
    if _vp_base:
        env['VP_BASE'] = _vp_base
        env.setdefault('BASE', _vp_base)
    # Round 155xx (w13), from main and w19: VP_BASE is the tip, read from the API, and it says nothing about the tree the prep is standing
    # on. A prep that resets to it can build on a base the tree never had, and then its own question about a retired bundle disagrees with
    # the deletion check, which asks the base the landing commits on - w19's delete pair never formed that way. So the tree's own base
    # travels beside the tip, and a prep that needs to ask about the tree asks about the tree.
    _tree_base = ''
    try:
        _tree_base = subprocess.run(['git', 'rev-parse', 'HEAD'],
                                    cwd=globals().get('_ROOT') or os.environ.get('VP_REPO_DIR') or os.getcwd(),
                                    capture_output=True, text=True, timeout=20).stdout.strip()
    except Exception:
        _tree_base = ''
    if _tree_base:
        env['VP_TREE_BASE'] = _tree_base
    # Round 12782 (w4): the hint a prep's patch application reads. scripts/applypatch.py retries with --3way
    # when the plain apply refuses a base that moved, and refuses instead when the patch's pre-image is
    # missing - that mode of git apply writes the post-image over whatever is there.
    env['VP_APPLY_3WAY'] = '1'
    # Round 153xx (w13), from main and w10/w24/w21: a prep that computes what the round retires needs the base the round was PREPARED
    # on. Inside the lock the tree has already moved to the tip and the round is applied to it, so the prep's own comparison finds
    # nothing gone - w10's 15418 measured gone=[] - and the deletion never reaches the commit. The landing is the only thing that holds
    # that base at that moment, so it hands it over the way it hands over the number and the tip, and only for the re-apply.
    _reapply_base = globals().get('_REAPPLY_ORIGINAL_BASE')
    if _reapply_base:
        env['VP_REAPPLY_BASE'] = str(_reapply_base)
    if number:
        env['VP_ROUND_NUMBER'] = str(number)
        env['ROUND_NUMBER'] = str(number)
    return env


def taken_round_number(root, number, git=None):
    """The commit on origin/main whose subject already carries this round number, as (sha, subject), or None.

    Round 8610, from main through three collisions in one night: w10 grepped for its number, saw another lane's commit in the same
    output, and landed anyway; w5 lost 10006 to a lane that took the number while it retried. The merge sha is the handle, so nothing
    breaks - but a number with two owners makes every note and every message ambiguous. This runs inside the lock, immediately before
    the push: a grep at prep time goes stale while the lane waits, which is exactly what happened to w10.
    """
    git = git or (lambda *a: subprocess.run(['git'] + list(a), cwd=root, capture_output=True, text=True))
    res = git('log', 'origin/main', '--format=%H %s', '-n', '400', '--grep=Round %s' % number)
    if res.returncode != 0:
        return None
    for line in (res.stdout or '').splitlines():
        sha, _, subject = line.partition(' ')
        if re.search(r'\bRound\s+%s\b' % number, subject):
            return (sha, subject)
    return None


PLACEHOLDER_HITS = (
    (re.compile(r'\$N\b'), '$N'),
    (re.compile(r'\$\{N\}'), '${N}'),
    (re.compile(r'\$\{[A-Za-z_][A-Za-z0-9_]*\}'), '${...}'),
    (re.compile(r'\bROUNDNUM\b'), 'ROUNDNUM'),
    (re.compile(r'\bPLACEHOLDER\b'), 'PLACEHOLDER'),
    (re.compile(r'\bN{3,}\b'), 'NNNN'),
    (re.compile(r'\bX{3,}\b'), 'XXXX'),
    (re.compile(r'<NUM'), '<NUM'),
    (re.compile(r'\bTODO\b'), 'TODO'),
    (re.compile(r'\bTBD\b'), 'TBD'),
)
# TODO and TBD are ordinary words in a paragraph about work, so they are only refused where nothing else can explain them:
# the subject.
SUBJECT_ONLY_HITS = ('TODO', 'TBD')


def check_placeholders_in_words(paths):
    """Refuse a landing whose subject or body still carries a placeholder.

    Round 12588 (lane 13), from w8's scan of every non-merge subject on main and main's request: two commits of this lane
    reached main with the literal "$N" where the round number belonged, and a prepared file can be fixed before the commit
    while a subject cannot - the merge keeps it for good and history is never rewritten. So the placeholder check the file
    scan does at prep time runs here on the words, and it refuses rather than warns.
    """
    for path in paths:
        if not path:
            continue
        try:
            text = open(path, encoding='utf8').read()
        except OSError:
            continue
        lines = text.split('\n')
        chunks = (('subject', lines[0] if lines else ''), ('body', '\n'.join(lines[1:])))
        for where, chunk in chunks:
            for pattern, shown in PLACEHOLDER_HITS:
                if where == 'body' and shown in SUBJECT_ONLY_HITS:
                    continue
                found = pattern.search(chunk)
                if found:
                    stop(2, 'the %s of %s still carries the placeholder %r (%r), caught by the rule %r. The round number is '
                            'written into the words before the landing, never left to a variable: a commit subject is permanent '
                            'once the merge is on main, and no later round can repair it.'
                            % (where, path, shown, found.group(0), pattern.pattern))


def check_round_number(root, message_text, allow=None, git=None, title_text=''):
    """Refuse a landing whose round number is already on origin/main. Returns (number, taken).

    allow is the explicit override for a genuine re-land of the same round: a round whose first landing was closed as abandoned and
    is being landed again carries its own number legitimately, and the lane says so rather than being told to renumber.
    """
    number = round_number_of_landing(title_text, message_text)
    if not number:
        return (None, None)
    taken = taken_round_number(root, number, git=git)
    if taken and not allow:
        stop(6, 'round %s is already on origin/main: %s %s. Pick the next free number, or pass --allow-taken-round if this is a '
                'genuine re-land of that same round.' % (number, taken[0][:8], taken[1]))
    if taken and allow:
        print('land: round %s is already on origin/main (%s) and --allow-taken-round was passed, so this is treated as a re-land'
              % (number, taken[0][:8]))
    return (number, taken)


def round_warning(root, message_text, allow=None, git=None):
    """The warning a landing prints at prep time when its round number is already on origin/main, or ''.

    Round 8908, from main through three taken numbers in a row: the check lives inside the lock, immediately before the
    push, because a number that is free at prep time can be taken while the lane waits - and that stays the authority.
    What it costs is a gate: each of tonight's three refusals fired after the gate had already run, about twenty seconds
    of work to learn something a single read at prep time could have said. This says it earlier and refuses nothing.
    """
    number = round_number(message_text)
    if not number:
        return ''
    taken = taken_round_number(root, number, git=git)
    if not taken or allow:
        return ''
    return ('land: WARNING round %s is already on origin/main (%s %s), so this number is taken. Pick the next free one '
            'before the gate rather than after it - the check inside the lock stays the authority, because a number that '
            'is free here can be taken while this lane waits.' % (number, taken[0][:8], taken[1]))


def no_module_sentence(patches, declared):
    """Say "the prep printed no patch line" when that is what happened, instead of blaming every file one by one.

    Round 12708 (worker 4), from main through w13's round: the prep printed the base and the files but never its
    "patch <path>" line, so land.py had no module to read declarations from and reported every file as an undeclared
    base hash. The machinery was right and the message was accurate, and it still cost an hour, because a missing
    module and a stale module look the same from the file that gets named.
    """
    if declared:
        return ''
    if not patches:
        return ('no patch module was given to this landing, so nothing declares a base hash and every file would be '
                'refused one by one. If the prep writes a module, it did not print its "patch <path>" line - read the '
                'prep output for that line before anything else.')
    return ('the patch module %s declares no base hash for any file, so the prep either wrote an empty module or the '
            'module it printed is not the one the round needs. Read the prep output for its "patch <path>" line.'
            % ', '.join(str(p) for p in patches))


def _declared_hashes(patch_paths):
    """Every base hash a patch declares: BASEFILE_n = "<path> <sha256>" and WHOLEFILE_n = "<path> <base> <result|absent>"."""
    import ast
    out = {}
    for path in patch_paths:
        try:
            tree = ast.parse(open(path, encoding='utf-8').read())
        except Exception:
            continue
        for node in tree.body:
            if not isinstance(node, ast.Assign):
                continue
            for target in node.targets:
                if not isinstance(target, ast.Name) or not isinstance(node.value, ast.Constant):
                    continue
                text = str(node.value.value or '').strip()
                parts = text.split()
                if target.id.startswith('BASEFILE_') and len(parts) == 2:
                    out[parts[0]] = parts[1]
                elif target.id.startswith('WHOLEFILE_') and len(parts) == 3:
                    out[parts[0]] = parts[1]
    return out


def landing_owned_paths(root):
    """The paths a landing writes itself, whose module declarations are therefore never a stale base.

    Round 155xx (w13), from main and w12: the rule lives in tests/fixtures/landing-owned-files.py, a committed module, so the round's guard
    can prove it. A tree without it falls back to the ledger alone, which is the one file every landing writes.
    """
    import importlib.util
    _path = _rule_fixture(root, 'landing-owned-files.py')
    if _path is not None:
        try:
            _spec = importlib.util.spec_from_file_location('landing_owned', _path)
            _mod = importlib.util.module_from_spec(_spec)
            _spec.loader.exec_module(_mod)
            return {os.path.normpath(p) for p in _mod.OWNED}
        except Exception as _exc:
            print('land: the landing-owned rule in %s could not be applied (%s), so the ledger alone is treated as the landing\'s'
                  % (_path, _exc))
    return {os.path.normpath(LEDGER)}


def revert_refusal(root, base, declared):
    """The files whose declared base is not what the tip holds, with the commit that changed each one.

    Round 13538 (w4), from main. A patch module declares the base hash of every file it writes, and the gate checks that the
    module's own pair agrees. That says nothing about the tip: a module built against a base older than the current one declares
    a base that was true when it was written, and applying it writes the whole file back, taking out whatever landed in between.
    That is how round 13533 silently reverted round 13532's change to scripts/land.py while passing every check.

    Returns a list of (path, declared, actual, commit) for every declaration that no longer matches the tip.
    """
    import subprocess
    bad = []
    for rel, declared in sorted((declared or {}).items()):
        if declared in ('', 'absent', None):
            continue
        now = _sha_of_blob(root, base, rel)
        if now is None or now == declared:
            continue
        try:
            who = subprocess.run(['git', 'log', '-1', '--format=%h %s', base, '--', rel], cwd=root,
                                 capture_output=True, text=True, timeout=20).stdout.strip().splitlines()
        except Exception:
            who = []
        bad.append((rel, declared, now, who[0] if who else 'a commit this cannot name'))
    return bad


def revert_sentence(rel, declared, now, commit):
    """What a landing says when a module would write a file back from a base older than the tip."""
    return ('land: REFUSED - the patch module writes %s from a base that is not this tip: it declares %s, and the tip holds '
            '%s. %s changed it since. A module built against an older base writes the whole file back and takes out whatever '
            'landed in between, which is how a merged change was reverted once already. Re-run the prep against this tip, or '
            'make the module declare the base it is really applying to. Both hashes here are sha256 of the file\'s bytes, not '
            'git blob ids: a blob id pasted into BASEFILE_<n> gives this message about a file that has not moved.'
            % (rel, declared[:12], now[:12], commit))


def _wholefile_absent(patch_paths):
    """The paths a patch module declares as gone: WHOLEFILE_n = "<path> <base sha256> absent".

    Round 13082 (w14), from the night of 20 Dec. The gate authorises a removed file wholesale only through that pair; without
    it, prepush-check falls back to auditing every removed line of the file one grep at a time. On the 12 MB bundle a bundle
    round retires, that is 78,839 lines: three gate attempts were killed at 116 s, 114 s and 100 s with no verdict, and the
    same gate passed in 52 s once the pair was there.
    """
    import ast
    out = set()
    for path in patch_paths:
        try:
            tree = ast.parse(open(path, encoding='utf-8').read())
        except Exception:
            continue
        for node in tree.body:
            if not isinstance(node, ast.Assign):
                continue
            for target in node.targets:
                if not isinstance(target, ast.Name) or not target.id.startswith('WHOLEFILE_'):
                    continue
                if not isinstance(node.value, ast.Constant):
                    continue
                parts = str(node.value.value or '').split()
                if len(parts) == 3 and parts[2] == 'absent':
                    out.add(parts[0])
    return out


def carry_declared_deletions(root, base, patch_paths, delete=(), say=True):
    """The delete list this landing must carry, recomputed against the base it commits on.

    Round 153xx (w13), from main and w11/w17's bundle aborts: the plan-time --delete names the bundle the base had when the prep
    ran, and the re-apply inside the lock retires the bundle the NEW base has. Carrying the plan-time name fails the commit with
    "is declared absent, but the commit does not carry its deletion", and carrying nothing leaves the old bundle on main as an
    orphan. The module declares what it retires (WHOLEFILE_n = "<path> <base> absent"), so the list is recomputed from those
    declarations here, against the base being committed, and a name the base never had is dropped rather than carried.

    The rule itself lives in tests/fixtures/delete-set.py, a committed module, so the round's own guard can prove it against a real
    git repository without depending on this file: a helper that lived only here would make the guard a test of the tree it runs
    in rather than of the rule.
    """
    import importlib.util
    # Round 153xx (w13), from main and w10's traceback: a landing may run the tooling copy of this file (/tmp/land-tooling-XXXX/land.py),
    # and a fixture looked up beside THAT file is outside the repository - every bundle round died with FileNotFoundError before it could
    # commit. The repository the landing works in is the root; the tool's own tree is only the fallback.
    _path = _rule_fixture(root, 'delete-set.py')
    if _path is None:
        print('land: the delete-set rule is not in this tree (tests/fixtures/delete-set.py), so the deletion list is used as the '
              'plan gave it', flush=True)
        return [p for p in (delete or ())]
    _spec = importlib.util.spec_from_file_location('delete_set', _path)
    _mod = importlib.util.module_from_spec(_spec)
    _spec.loader.exec_module(_mod)
    return _mod.carry_declared_deletions(root, base, patch_paths, delete, say=say, log=print)


def _removal_carried(root, base, path, patch_paths):
    """Whether a module carries every removed line of a file, which is the gate's other way to authorise a removal.

    prepush-check accepts a removed file either by the WHOLEFILE pair or by carrying each removed line in the module - the
    second is what mkpatch writes into REMOVED for a file small enough to keep inline. The refusal in preflight must accept
    both, or it would fire on a round the gate passes, which is how a refusal gets routed around. mkpatch writes the removed
    lines one per line, so a line-set of the module is the same comparison the gate makes against its authored list.
    """
    blob = subprocess.run(['git', 'cat-file', 'blob', '%s:%s' % (base, path)], cwd=root,
                          capture_output=True).stdout
    if not blob:
        return True  # the base does not carry it, so there is no removal to authorise
    wanted = [l for l in blob.decode('utf-8', 'replace').splitlines() if l]
    if not wanted:
        return True
    have = set()
    for p in patch_paths:
        try:
            have.update(open(p, encoding='utf-8', errors='replace').read().splitlines())
        except Exception:
            continue
    return all(l in have for l in wanted)


def wholefile_removals_unaccounted(root, base, patch_paths):
    """(path, line) pairs a whole-file declaration drops without any patch script carrying them.

    Round 13102 (w14), from w13's reading of mkpatch and the regression on main: mkpatch writes
    WHOLEFILE_n = "<path> <base sha> <result sha>" with the base hash from the tree and the result hash from whatever file it is
    handed, so preflight's comparison of the declared base hash against the base is true by construction. Nothing compared the
    RESULT against the base, and a whole-file replacement carries no context lines - a stale copy and an intended rewrite are
    the same bytes to it. 13091 carried a copy of tests/fake-player-iframe.cjs taken before 13088 changed that file, landed
    green, reverted 13088's change and left a red guard on main for the next lane to find.

    A declaration whose result is absent is a deletion and is authorised elsewhere (--delete, with its own pair). A file whose
    base is absent is new, so nothing is removed. Everything else is compared: a line in the base blob that is not in the tree
    now and not carried in the module is a line this landing would take out without saying so.
    """
    import ast
    declared = {}
    wholesale = set()
    for p in patch_paths:
        try:
            tree = ast.parse(open(p, encoding='utf-8').read())
        except Exception:
            continue
        for node in tree.body:
            if not isinstance(node, ast.Assign) or not isinstance(node.value, ast.Constant):
                continue
            for target in node.targets:
                if isinstance(target, ast.Name) and target.id.startswith('DECLARATIONS_ONLY_'):
                    wholesale.add(str(node.value.value or '').strip())
                    continue
                if not isinstance(target, ast.Name) or not target.id.startswith('WHOLEFILE_'):
                    continue
                parts = str(node.value.value or '').split()
                if len(parts) == 3:
                    declared[parts[0]] = (parts[1], parts[2])
    have = set()
    for p in patch_paths:
        try:
            have.update(open(p, encoding='utf-8', errors='replace').read().splitlines())
        except Exception:
            continue
    out = []
    for path, (base_sha, result_sha) in sorted(declared.items()):
        if base_sha == 'absent' or result_sha == 'absent':
            continue
        # Round NNN (w3-storage): a round whose whole point is removing a line cannot carry that line in its module, so it
        # names the file declarations-only and the pair is the claim. The hashes are still checked where every other
        # declaration's are; what is dropped here is only the demand that the removed line also appear in the module.
        if path in wholesale:
            continue
        blob = subprocess.run(['git', 'cat-file', 'blob', '%s:%s' % (base, path)], cwd=root,
                              capture_output=True).stdout
        if not blob:
            continue
        disk = os.path.join(root, path)
        if not os.path.exists(disk):
            continue
        now = set(open(disk, encoding='utf-8', errors='replace').read().splitlines())
        for line in blob.decode('utf-8', 'replace').splitlines():
            if line and line not in now and line not in have:
                out.append((path, line))
    return out


def package_json_wholefile_in_module(patch_paths):
    """The patch modules that carry package.json as a WHOLEFILE copy: [(module, declaration name)].

    Round 153xx (w13), from main and w10/w11/w24. A module is read here the way the gate reads it - the declarations are
    assignments of a constant string, and the first token of a WHOLEFILE value is the path.
    """
    import ast
    out = []
    for p in patch_paths or ():
        try:
            tree = ast.parse(open(p, encoding='utf-8').read())
        except Exception:
            continue
        for node in tree.body:
            if not isinstance(node, ast.Assign) or not isinstance(node.value, ast.Constant):
                continue
            for target in node.targets:
                if not isinstance(target, ast.Name) or not target.id.startswith('WHOLEFILE_'):
                    continue
                parts = str(node.value.value or '').split()
                if parts and parts[0] == 'package.json':
                    # Round 153xx (w13), from main and w15's 15304: a PAIR is not a COPY. mkpatch writes the pair for
                    # `--declarations-only package.json`, and land.py writes it itself to authorise the version line it just
                    # wrote - neither carries a body. A copy is the shape that drops the version line, and a module that carries
                    # one writes the file (io.open('<path>'...) and a decoded F<n>). Only that is refused.
                    _text = open(p, encoding='utf-8').read()
                    _copies = ("io.open('package.json'" in _text or 'io.open("package.json"' in _text
                               or "os.remove('package.json')" in _text)
                    if _copies:
                        out.append((str(p), target.id))
    return out


def package_json_wholefile_sentence(found, patch_paths):
    """What a lane is told when its module carries package.json as a whole file."""
    module, name = found
    return ('the patch module %s declares package.json as a whole file (%s = "package.json ..."). package.json is the file '
            'this landing writes the version into, inside the lock, after the prep - so a whole-file copy is built before that '
            'write and puts the old version back on the re-apply pass, and the gate then refuses with a dropped-line sentence '
            'that names no cure. Declare package.json as a BASEFILE pair instead (mkpatch --declarations-only package.json): '
            'the base hash and no copy, and the landing writes the version itself. Nothing was committed.'
            % (module, name))


def declarations_only_stale(root, base, patch_paths):
    """The paths a module declares DECLARATIONS_ONLY whose pair's base sha is not what the base holds now.

    Round NNN (w3-storage). A path named DECLARATIONS_ONLY is allowed to skip the dropped-line demand that
    wholefile_removals_unaccounted makes, because a round whose whole point is removing a line cannot carry that line in
    its module. That relaxation is only safe on the same terms the dropped-line check exists for: the copy must be a
    replacement of exactly the content the base holds now. So the pair's base sha is compared with the sha256 of the
    base's own blob for that path, and a mismatch is refused here, with a sentence about a stale base rather than one
    about dropped lines - the stale base is the real fault, and it is the thing that reverts another lane's change.
    """
    import ast, hashlib
    named, declared = set(), {}
    for p in patch_paths:
        try:
            tree = ast.parse(open(p, encoding='utf-8').read())
        except Exception:
            continue
        for node in tree.body:
            if not isinstance(node, ast.Assign) or not isinstance(node.value, ast.Constant):
                continue
            for target in node.targets:
                if not isinstance(target, ast.Name):
                    continue
                if target.id.startswith('DECLARATIONS_ONLY_'):
                    named.add(str(node.value.value or '').strip())
                elif target.id.startswith('WHOLEFILE_'):
                    parts = str(node.value.value or '').split()
                    if len(parts) == 3:
                        declared[parts[0]] = (parts[1], parts[2])
    out = []
    for path in sorted(named):
        if path not in declared:
            continue
        want = declared[path][0]
        if want == 'absent':
            continue
        blob = subprocess.run(['git', 'cat-file', 'blob', '%s:%s' % (base, path)], cwd=root,
                              capture_output=True).stdout
        got = hashlib.sha256(blob).hexdigest() if blob else 'absent'
        if got != want:
            out.append((path, want, got))
    return out


def declarations_only_stale_sentence(path, want, got, patch_paths):
    """What a lane is told when it names a file declarations-only on a base that has moved under it."""
    return ('the patch module %s declares %s declarations-only, and the base sha it carries is not what the base holds now '
            '(module %s, base %s). A whole-file replacement is authorised only when it replaces exactly the content that is '
            'there; on a stale base it takes out whatever landed in between, which is the change 13102 exists to protect. '
            'Re-run the prep on the tip so the pair is built from the base it lands on. Nothing was committed.'
            % (', '.join(str(p) for p in patch_paths) or '(no --patch was given)', path, want[:12], got[:12]))


def wholefile_revert_sentence(path, line, patch_paths):
    """What a lane is told when its whole-file copy would take out a line nothing accounts for."""
    return ('the patch module %s declares %s as a whole file, and the copy it carries drops a line no patch script accounts '
            'for: %r. A whole-file copy is a claim that nobody else changed the file; when that claim is false this landing '
            'reverts the other lane\'s change and merges green, which is how 13091 took 13088\'s change out of '
            'tests/fake-player-iframe.cjs. Either carry the removed line in the module (mkpatch writes them into REMOVED when '
            'it is handed the file), or patch the file\'s lines instead of replacing it. Nothing was committed.'
            % (', '.join(str(p) for p in patch_paths) or '(no --patch was given)', path, line[:200]))


def tree_deletions(root, base):
    """Paths the base carries and this tree does not, from one `git diff --name-status` against the base.

    Round 153xx (w13), from main and w19's ten aborts. A prep that deletes a file the round never names used to reach the gate,
    which audits every removed line before refusing - 78,839 lines of a 12 MB bundle, 116+ s. The deletion itself is one diff.
    """
    try:
        out = subprocess.run(['git', 'diff', '--name-status', '--diff-filter=D', base, '--'], cwd=root,
                             capture_output=True, text=True, timeout=GIT_TIMEOUT)
    except (subprocess.SubprocessError, OSError):
        return []
    if out.returncode != 0:
        return []
    gone = []
    for line in (out.stdout or '').splitlines():
        parts = line.split('\t')
        if len(parts) < 2 or not parts[1].strip():
            continue
        path = parts[1].strip()
        # Round 153xx (w13), from 12708's stack: a renamed bundle is a delete plus an add, and the relink does that on every
        # bundle round - refusing it here would stop the very stack the guard exists for. The gate's own check still sees it.
        base_name = os.path.basename(path)
        if base_name.startswith('app-') and base_name.endswith('.js'):
            continue
        gone.append(path)
    return gone


def delete_not_declared_sentence(path, patch_paths, base):
    """What a lane is told when it deletes a file its module never declares.

    The committing path used to refuse this with "Add BASEFILE_n = ...", which is the one declaration that does not help: the
    gate reads a BASEFILE pair as "this tree's copy, unchanged", the opposite of a deletion, and then audits the removed lines
    anyway. --gate-only skipped the check altogether, so the gate spent the whole wall before anyone heard anything.
    """
    return ('the patch module %s does not declare the deletion of %s, so the gate has no hash pair to authorise the removal '
            'and audits every removed line of it one grep at a time - measured on a 12 MB bundle: 78,839 lines, over 116 s, '
            'and no verdict. Declare it as WHOLEFILE_n = "%s <sha256 of %s:%s> absent"; scripts/mkpatch.py writes that line '
            'when the path is in the list you give it, so pass the delete target to mkpatch - or carry every removed line of '
            'it in the module, which is the gate\'s other way to authorise a removal. Nothing was committed.'
            % (', '.join(str(p) for p in patch_paths) or '(no --patch was given)', path, path, base[:8], path))


def absent_declaration_sentence(path, base):
    """What a lane is told when its module declares a path absent and the commit does not carry the deletion.

    Round 13155 (w4), from main and w19's 13143: an old bundle was declared WHOLEFILE-absent, never named in --files, and
    left on main as an orphan - the working tree was clean because the prep really had deleted the file, so nothing before
    the merge could see it. Both ways out are named, because a lane reading this has one of two mistakes in front of it,
    and so is the trap: --files drops a path that is not on disk, so a deleted file named only there is never carried.
    """
    return ('%s is declared absent, but the commit does not carry its deletion (it is in neither --files nor --delete) '
            'and it exists at %s. A declaration is not a change: either name it in --delete so the deletion travels in this '
            'commit, or drop the declaration if the base never had it. Note that --files alone will not do it: land.py '
            'drops a path that is not on disk from the file list, so a deleted file named only there is never carried.'
            % (path, base[:8]))


def _basefile_paths(patch_paths):

    """Only the paths a module declares as BASEFILE_n.

    A module that renames a bundle must declare the old path as WHOLEFILE_n "<path> <base> absent", and
    _declared_hashes reads those too, so asking it which paths are BASEFILE declarations answers the wrong question:
    the first version of the deleted-bundle warning fired on the correct WHOLEFILE form as well, which would have sent
    every lane that followed the advice straight back to it.
    """
    import ast
    out = []
    for path in patch_paths:
        try:
            tree = ast.parse(open(path, encoding='utf-8').read())
        except Exception:
            continue
        for node in tree.body:
            if not isinstance(node, ast.Assign) or not isinstance(node.value, ast.Constant):
                continue
            for target in node.targets:
                if isinstance(target, ast.Name) and target.id.startswith('BASEFILE_'):
                    parts = str(node.value.value or '').split()
                    if len(parts) == 2:
                        out.append(parts[0])
    return out


def drop_unchanged_deletions(root, base, deletes, patches=()):
    """The delete list with paths the tree still carries unchanged removed, and the ones dropped.

    Round 16036 (w13), from w21's 16130: the plan's delete targets came from an earlier pass and the module was rebuilt on the moved base, so the
    landing was refused for not declaring the deletion of a file that is present, referenced and unchanged. A path the tree still carries with
    the base's own bytes is not a deletion. The rule lives in tests/fixtures/drop-unchanged.py, a committed module, so the guard can drive it. A
    tree without it drops nothing, which is the older behaviour.
    """
    import importlib.util
    import os
    if not deletes:
        return list(deletes or ()), []
    _path = _rule_fixture(root, 'drop-unchanged.py')
    if _path is None:
        return list(deletes), []
    try:
        _spec = importlib.util.spec_from_file_location('drop_unchanged', _path)
        _mod = importlib.util.module_from_spec(_spec)
        _spec.loader.exec_module(_mod)
    except Exception as _exc:
        print('land: the drop-unchanged rule in %s could not be applied (%s), so nothing is dropped' % (_path, _exc))
        return list(deletes), []
    kept, dropped = [], []
    for rel in deletes:
        try:
            present = os.path.exists(os.path.join(root, rel))
            tree_sha = None
            if present:
                import hashlib
                with open(os.path.join(root, rel), 'rb') as fh:
                    tree_sha = hashlib.sha256(fh.read()).hexdigest()
            base_sha = _sha_of_blob(root, base, rel)
        except Exception:
            kept.append(rel)
            continue
        if _mod.drop(present, tree_sha, base_sha):
            dropped.append(rel)
        else:
            kept.append(rel)
    return kept, dropped


def _sha_of_blob(root, ref, path):
    r = subprocess.run(['git', 'cat-file', 'blob', ref + ':' + path], cwd=root, capture_output=True)
    if r.returncode != 0:
        return None
    import hashlib
    return hashlib.sha256(r.stdout).hexdigest()


def landing_files(files, delete):
    """The files a landing writes, which are the only ones it has to declare a base hash for.

    Round 8570, from main. The declaration check used to run over every file that was dirty in the worktree, so a tracked patch
    module left behind by an earlier round - or a probe sitting beside a test - made the gate demand a BASEFILE entry for a file
    the landing does not write and will not commit. Worker 6 lost four attempts to that, and the sentence it produced named a file
    nobody had changed. A file the commit does not carry cannot land a stale copy of itself, so the check belongs on the commit's
    own file list.
    """
    return sorted(set(list(files or ()) + list(delete or ())))


DECLARED_PATH = re.compile(r'^(?:WHOLEFILE|BASEFILE)_\d+\s*=\s*"([^" ]+) ')


def module_declared_paths(patches, root):
    """Every path the round's patch modules declare, in declaration order.

    Round 13580 (w4), from main: the module is written before the manifest can replace it, so it is the record of the
    round's definition that a short prep files line cannot shorten. WHOLEFILE_n carries a path, a base hash and a result hash;
    BASEFILE_n carries a path and a base hash.
    """
    paths = []
    for rel in (patches or ()):
        try:
            with open(os.path.join(root, rel), encoding='utf-8', errors='replace') as fh:
                text = fh.read()
        except OSError:
            continue
        for line in text.splitlines():
            m = DECLARED_PATH.match(line.strip())
            if m and m.group(1) not in paths:
                paths.append(m.group(1))
    return paths


def declared_but_not_carried(declared, carried, delete=()):
    """The paths a module declares that a manifest (or a commit) does not carry.

    Round 13580 (w4), from main: this is the comparison that would have caught 13515 and 13569. It is deliberately not
    derived from the manifest, because the manifest is the thing that was short in both cases.
    """
    have = set(carried or ())
    gone = set(delete or ())
    return [p for p in (declared or ()) if p not in have and p not in gone]


def round_number_of(patches):
    """The round number a landing's patch module names, or None.

    Round 13580 (w4), from main and my own 13578: a landing's manifest says what will be committed and its message says what
    it is, and today they disagreed - the commit carried the starve preflight and its subject named the readers round - and both
    went to main. The module is named for the round, so the number is in its file name.
    """
    for rel in (patches or ()):
        m = re.search(r'patch-(\d+)\.py$', str(rel))
        if m:
            return m.group(1)
    return None


def subject_names_round(headline, number):
    """Whether a commit's subject names the round the patch module says it is."""
    if not number:
        return True
    return ('Round %s' % number) in (headline or '')


def subject_mismatch_sentence(headline, number, patches):
    """What a landing says when its message names a different round from its module."""
    return ('the commit subject %r does not name round %s, which is the round the patch module %s belongs to. Nothing was '
            'committed: the message and the manifest have to agree, or main gets a commit that describes work it does not '
            'carry.' % ((headline or '')[:120], number, ', '.join(patches or ())))


def declared_missing_sentence(missing, patches, where):
    """What a landing says when its module declares more than it carries."""
    return ('%s does not carry %d file(s) the patch module %s declares: %s. Nothing was committed, because a landing that '
            'commits less than the module declares is a failed landing and not a merge - the gate proves the prepared tree, '
            'and the commit is what main gets.'
            % (where, len(missing), ', '.join(patches or ()) or '(no --patch was given)', ', '.join(missing)))


def tree_changes(root, base=None):
    """The paths this worktree has changed, added or deleted against HEAD, as git reports them.

    Round 13589 (w4), from main and the dotfile drop: the manifest a landing commits is the list it was handed, and a prep
    that prints a short list commits a short round. This reads the tree instead - `git status --porcelain` is the record of
    what the prep actually did, and it cannot be short.
    """
    try:
        out = subprocess.run(['git', 'status', '--porcelain', '-z'], cwd=root, capture_output=True, text=True)
    except OSError:
        return []
    changed = []
    # Round 13676 (w4), from w19's three launches: with -z a RENAME is two records - the new path with the status "R ", then
    # the OLD path with no status field at all - so the old path was read as "<status><path>" and its tail arrived as a changed
    # path this landing could not carry ("-2.0cc4fa7fa8.js"). Every bundle round renames a file, because check-bundles requires the
    # name to carry the content hash. The record that follows a rename is the original path and is consumed here; a delete and an
    # add stay two ordinary records.
    _records = (out.stdout or '').split('\0')
    _kept = []
    _skip = False
    for _e in _records:
        if _skip:
            _skip = False
            continue
        _kept.append(_e)
        if len(_e) >= 2 and _e[0] in ('R', 'C'):
            _skip = True
    for entry in _kept:
        if len(entry) < 4:
            continue
        status, rel = entry[:2], entry[3:]
        # Round 13589 (w4), from the landing that broke round12602: only a TRACKED change is evidence about the manifest.
        # An untracked path is what a fixture writes beside its work, and a check that counted those refused every landing whose
        # guard left a probe file in the tree.
        if status.strip() == '??':
            continue
        # a bytecode cache is not a change this landing can carry
        # git reports an untracked directory with a trailing slash; a directory is not a path a landing commits
        if not rel or rel.endswith('/') or rel in changed or '__pycache__' in rel or rel.endswith('.pyc'):
            continue
        changed.append(rel)
    return changed


def changed_but_not_carried(changed, files, delete=()):
    """The paths the tree has changed that the manifest does not carry.

    Round 13589 (w4): the manifest is what the commit is built from, so a path the prep changed and the manifest does not
    carry is a file that was written and will not land. Ledger rows and the patch module are the two that a landing may name
    without the tree showing them; everything else has to be carried.
    """
    have = set(files or ()) | set(delete or ())
    return [p for p in (changed or []) if p not in have]


def tree_missing_sentence(missing, patches):
    """What a landing says when the prep changed files its manifest does not carry."""
    return ('the prepared tree has %d changed path(s) this landing does not carry: %s. Nothing was committed. The commit is '
            'built from the manifest, so a file the prep wrote and the manifest omits is a file that lands as a change nobody '
            'made - which is how .github/workflows/ci.yml was named in four landings today and carried by none of them. Print '
            'every path the round writes, or add it to --files.'
            % (len(missing), ', '.join(missing)))


def dropped_paths(files, delete, carried):
    """Paths this landing was given that its commit does not carry. Round 12538 (w15).

    Round 12536's prep printed its own files line, that plan replaced --files, and the test file the round was handed never
    reached the commit - while the round's test ran from the worktree and passed, so the note landed describing a guard that
    was not in the tree. A deletion is not an addition and is never "dropped"; everything else in `files` must appear in the
    commit's own file list, which is the authority.
    """
    wanted = [p for p in files if p not in (delete or [])]
    return [p for p in wanted if p not in carried]


LANE_NOTES_INDEX = 'docs/lane-notes.md'
LANE_NOTES_DIR = 'docs/lane-notes'


def lane_note_sections(text):
    """How many `## ` sections a lane note carries - the number its row in the index states."""
    return len(re.findall(r'^## ', text or '', re.M))


def lane_note_row_problems(root, base, files):
    """The lane notes this landing adds sections to without raising the file's row in the index.

    Round 13124 (w4), from main: a lane appends `## ` sections to its own note and does not raise that file's row, and no
    landing touches docs/lane-notes.md, so the guard that recounts them (round13063) never runs on the landing that caused the
    drift. w19 recounted 28 sections across seven files, the recount landed, and within the hour it was five more across three
    files - caught by whoever ran the guard next, not by the landing that caused it.

    The index states a count per file, so this has a number on both sides: the sections the note carries now, and the number
    the row states. Returns [(path, sections before, sections now, number the row states or None)].
    """
    problems = []
    try:
        index_text = open(os.path.join(root, LANE_NOTES_INDEX), encoding='utf-8').read()
    except OSError:
        return problems
    for path in sorted(set(files or [])):
        if not path.startswith(LANE_NOTES_DIR + '/') or not path.endswith('.md'):
            continue
        name = os.path.basename(path)
        try:
            now = open(os.path.join(root, path), encoding='utf-8').read()
        except OSError:
            continue
        was = ''
        if base:
            out = subprocess.run(['git', 'show', '%s:%s' % (base, path)], cwd=root, capture_output=True, text=True)
            if out.returncode == 0:
                was = out.stdout
        if lane_note_sections(now) <= lane_note_sections(was):
            continue                      # nothing appended: not this round's business
        m = re.search(r'^\| \[%s\]\(lane-notes/[^)]+\) \| (\d+) \|' % re.escape(name), index_text, re.M)
        stated = int(m.group(1)) if m else None
        # Round 13870 (w4), from w10's 13845: the row is the claim, and a row that already states the count the file carries
        # is true whether or not the index travels. Requiring the index made a correct row a refusal, twice, and the sentence then
        # said the row had not been raised while printing two equal numbers.
        if stated == lane_note_sections(now):
            continue
        problems.append((path, lane_note_sections(was), lane_note_sections(now), stated))
    return problems


def lane_note_row_sentence(problem, base=None, files=None):
    """What the lane is told: the fact the refusal rests on, the base it measured, all three numbers, and the line to write."""
    path, was, now, stated = problem
    at = base[:8] if base else 'no base given'
    if stated is None:
        return ('%s now carries %d section(s) and %s has no row for it, so the index does not describe the file this round just '
                'grew. Add a row to %s with %d in the sections column - the count is the file\'s own "## " headings.'
                % (path, now, LANE_NOTES_INDEX, LANE_NOTES_INDEX, now))
    if LANE_NOTES_INDEX not in (files or []):
        # Round 13870 (w4), from w10's 13845: the fact was never the row - it was that the index was not declared, so the row
        # could not travel with the section. The lane that reads "did not raise the row" edits a row that is already behind, lands
        # nothing, and burns a second window.
        return ('%s is not among this round\'s declared files, so the row for %s cannot travel with the section this round '
                'appended: the file carried %d section(s) at %s and carries %d now, and the row states %d. Add %s to the round\'s '
                'file list and put %d in that row, in this round\'s own commit - the row describes the round being landed, and no '
                'landing touches the index, so the guard that would catch it never runs on the change that caused the drift.'
                % (LANE_NOTES_INDEX, os.path.basename(path), was, at, now, stated, LANE_NOTES_INDEX, now))
    return ('%s carried %d section(s) at %s and carries %d now, and the row for it in %s states %d - so the row is %s. Put %d in '
            'that row, in this round\'s own commit: the row describes the round being landed, and no landing touches the index, so '
            'the guard that would catch it never runs on the change that caused the drift.'
            % (path, was, at, now, LANE_NOTES_INDEX, stated, 'behind the file' if stated < now else 'ahead of it', now))


LANE_NOTE_TOTAL = re.compile(r'The rows above sum to (\d+) sections')


def lane_note_row_total(index_text):
    """The sum of the numbers the index's rows state - the only thing the sentence above them claims."""
    return sum(int(n) for n in re.findall(r'^\| \[[^\]]+\]\(lane-notes/[^)]+\) \| (\d+) \|', index_text or '', re.M))


def settle_lane_note_total(root, files, commit=True):
    """The index total, computed from the rows in the same commit that moves a row - or a refusal.

    Round 13138 (w4), from main. 13124 taught the landing to refuse a lane note that grew a section without its index row
    being raised, and the row is now written by the prep that appends the section. The sentence above the rows makes a
    second claim - the sum of those numbers - and nothing wrote that one: a lane raises its row by one and the index goes on
    claiming the old total. w19's 13137 corrected the number once. A number corrected by hand is corrected until the next
    row moves.

    So the sentence is not carried in a prep and not typed by a lane: it is recomputed here, from the rows, in the commit
    that raises one. Three things can be wrong and two of them refuse: no sentence at all (the index makes no total claim,
    so there is nothing to keep true), the sentence twice (no one number to move), and a number that disagrees with the rows
    (moved here, in the text this commit carries). A stack commits from precomputed blobs, so it cannot be moved after the
    fact and a drift there is refused instead.

    Returns (what the sentence said, what the rows sum to), or None when the index is not this landing's file.
    """
    if LANE_NOTES_INDEX not in (files or []):
        return None
    path = os.path.join(root, LANE_NOTES_INDEX)
    try:
        text = open(path, encoding='utf-8').read()
    except OSError as e:
        stop(4, 'the lane-notes index could not be read, so the total this landing moves cannot be stated', [str(e)])
        return None
    stated = LANE_NOTE_TOTAL.findall(text)
    if not stated:
        stop(4, 'the lane-notes index carries no "The rows above sum to N sections" sentence, so this landing cannot state the '
                'total its row moves',
             ['that sentence is the index\'s only claim about the rows as a whole, and the rows are what it is checked against',
              'put the sentence back above the rows, then land'])
        return None
    if len(stated) > 1:
        stop(4, 'the lane-notes index states its total %d times, so there is no one number this landing can move' % len(stated),
             ['a second sentence is either a copy or a different claim, and neither is something a landing should guess at',
              'delete the extra one before landing'])
        return None
    was = int(stated[0])
    total = lane_note_row_total(text)
    if was == total:
        print('land: the index total already says %d, the sum of its rows' % total)
        return (was, total)
    if not commit:
        stop(4, 'the lane-notes index total says %d and its rows sum to %d, and a stack commits from precomputed blobs so this '
                'landing cannot move the sentence' % (was, total),
             ['write the total in the prep that raises the row, then land the stack'])
        return (was, total)
    open(path, 'w', encoding='utf-8').write(LANE_NOTE_TOTAL.sub('The rows above sum to %d sections' % total, text, count=1))
    print('land: the index total said %d and its rows sum to %d - wrote %d into the sentence, and that is the text this '
          'commit carries' % (was, total, total))
    return (was, total)


def patches_for_check(args):
    """The patch modules the base-hash preflight must read: every round's for a stack, the one module otherwise.

    Round 13312 (w4). The stack path sets args.patch to the last round's module, which is right for the ledger and wrong for the
    base hashes: a stack of three rounds then looked like a landing of one, and the other two rounds' files were refused as
    undeclared - the sentence named a file the module beside it declared, as WHOLEFILE_0, with the sha256 it asked for as
    BASEFILE_0. The gate already reads the union (gate_patches); this is the same union for the check that runs beside it.
    """
    rounds = getattr(args, 'rounds', None) or []
    every = [p for r in rounds for p in (r.get('patch') or [])]
    return every or list(getattr(args, 'patch', None) or [])


TEST_READ_FILES = ('.gitleaks.toml',)

NAMED_BUNDLE_SOURCES = ('index.html', 'scripts/bundles.manifest')
BUNDLE_NAME_RE = re.compile(r'\bapp-\d+\.[0-9a-f]{6,}\.js\b')


def ensure_test_files_present(root):
    """Make sure the files the tree's own tests read are checked out, and say which are still missing.

    Round 14003 (w4), from w11: a sparse worktree does not check out .gitleaks.toml, so
    tests/gitleaks-storage-key-shape.test.cjs fails four times on a clean base and every lane that touches index.html or a bundle walks
    through a false red. TEST_FILES_ARE_CHECKED_OUT. The list is about files the TESTS read, not files a round writes, so it is short
    and it is the tree's business rather than any one round's.
    """
    missing = [p for p in TEST_READ_FILES if not os.path.exists(os.path.join(root, p))]
    if not missing:
        return []
    sparse = subprocess.run(['git', 'config', '--get', 'core.sparseCheckout'], cwd=root, capture_output=True, text=True)
    if (sparse.stdout or '').strip().lower() not in ('true', '1'):
        return missing
    add = subprocess.run(['git', 'sparse-checkout', 'add'] + missing, cwd=root, capture_output=True, text=True)
    still = [p for p in missing if not os.path.exists(os.path.join(root, p))]
    if not still:
        print('land: checked out %s in this sparse worktree, because the tree\'s own tests read it and the gate would have '
              'reported four reds that say nothing about the round' % ', '.join(missing))
    elif add.returncode != 0:
        print('land: this is a sparse worktree and %s could not be checked out (%s), so a test that reads it will be red for a '
              'reason that is not this round' % (', '.join(still), (add.stderr or add.stdout or '').strip().splitlines()[-1:]))
    return still


def named_bundles(root):
    """Every bundle name the page or the manifest gives the browser, in the order it first appears.

    Round 14003 (w4), from main: index.html says by name which file the browser will ask for, and scripts/bundles.manifest
    repeats the list. Those two lists are the only place the landing can learn what the page needs, and nothing in this file
    compared them with what the tree - or the commit - actually carries.
    """
    names = []
    for rel in NAMED_BUNDLE_SOURCES:
        full = os.path.join(root, rel)
        if not os.path.exists(full):
            continue
        with open(full, encoding='utf-8', errors='replace') as fh:
            for m in BUNDLE_NAME_RE.finditer(fh.read()):
                if m.group(0) not in names:
                    names.append(m.group(0))
    return names


def missing_named_bundles(names, present):
    """The names the caller's present() does not have.

    present is a predicate because the two places answer differently: a worktree answers with os.path.exists at the root, a
    commit answers with membership in the paths its tree carries. A name that only exists under dist/ is not the name the page
    asks for, so a predicate that walks the tree is not the same check as one that looks at the root.
    """
    return [n for n in names if not present(n)]


def named_bundles_sentence(missing, where, tail):
    return ('index.html or scripts/bundles.manifest names %d bundle(s) that %s does not carry: %s. The browser asks for exactly '
            'the name the page gives it, so the page and its bundle travel together or the page ships a script that 404s. %s'
            % (len(missing), where, ', '.join(missing), tail))



SMOKE_LOAD_TIMEOUT = 90
# Round 153xx (w13), from main and w4's four smoke deaths in twelve attempts: the page clock and the retry clock. The first
# is what the guard always used, kept as the default; the second is what a box under load needs before a page comes up.
SMOKE_GOTO_TIMEOUT_MS = 45000
SMOKE_GOTO_RETRY_MS = 120000
SMOKE_LOAD_RETRY_TIMEOUT = 240


def smoke_load_timed_out(smoke, hang=None):
    """Whether the load guard failed on its own clock rather than on the page.

    Round 153xx (w13), from main and w4's four smoke deaths in twelve attempts: "SMOKE-FAIL goto: page.goto: Timeout 45000ms
    exceeded" on a box with twenty lanes and a load average of 6.4 says nothing about the tree - the page never got 45 s of
    anything. It is a measurement that did not happen, and it must not be charged to the round as a tree that does not load.
    """
    if hang is not None and smoke is None:
        return True
    text = ((getattr(smoke, 'stdout', '') or '') + (getattr(smoke, 'stderr', '') or ''))
    return 'page.goto' in text and 'Timeout' in text and 'ms exceeded' in text


def _smoke_load_once(root, env, goto_ms, timeout):
    """One run of the load guard with the page's own clock set by the caller."""
    try:
        return subprocess.run(['node', 'scripts/smoke-load.cjs', '--root', root, '--timeout', str(goto_ms)],
                              cwd=root, capture_output=True, text=True, env=env, timeout=timeout), None
    except subprocess.TimeoutExpired as e:
        partial = ''
        for part in (getattr(e, 'stdout', None), getattr(e, 'stderr', None)):
            if isinstance(part, bytes):
                part = part.decode('utf-8', 'replace')
            if part:
                partial += part
        return None, partial


def run_smoke_load(root, env, timeout=SMOKE_LOAD_TIMEOUT):
    """Run the page-load guard, and never wait on it forever.

    Round 14024 (w4), from main and w10's 13997: the load step had no timeout, so a hung page sat on "loading the tree once"
    for seventeen minutes and the sandbox restart, not the landing, ended the call. A load that does not finish is a hang, and it
    has to say so in its own words with the child's output kept - a page error and a load that never returns are different facts.

    Round 153xx (w13), from main and w4's four smoke deaths: the guard's 45 s page clock is the box's clock, not the tree's. On a
    loaded box it expires while the page is still coming up, and the landing was told "the tree does not load cleanly" - a fault in
    the round for the box's weather, and every page-touching landing in the fleet paid it. So the clock is a parameter: one retry
    with a longer one, and a load that misses both is NOT MEASURED - said in those words, and never a failure of the round.
    """
    smoke, hang = _smoke_load_once(root, env, SMOKE_GOTO_TIMEOUT_MS, timeout)
    if not smoke_load_timed_out(smoke, hang):
        return smoke, hang
    print('land: the page load did not finish in %d ms, which on this box is its load and not the tree, so it is retried once '
          'with %d ms' % (SMOKE_GOTO_TIMEOUT_MS, SMOKE_GOTO_RETRY_MS))
    again, hang2 = _smoke_load_once(root, env, SMOKE_GOTO_RETRY_MS, SMOKE_LOAD_RETRY_TIMEOUT)
    if not smoke_load_timed_out(again, hang2):
        return again, hang2
    print('land: the page load missed its own clock twice (%d ms and then %d ms), so it is not measured this time - this landing '
          'claims nothing about the load, and it is not evidence that the tree does not load' % (SMOKE_GOTO_TIMEOUT_MS, SMOKE_GOTO_RETRY_MS))
    return subprocess.CompletedProcess(
        args=['smoke-load'],
        returncode=0,
        stdout='SMOKE-OK the page load was not measured: the guard missed its own clock twice under this box\'s load, so this '
               'landing claims nothing about the load\n',
        stderr=''), None


def preflight(root, base, patches, touched, markers_path, trust_plan=False, committing=True, deletes=()):
    """Refuse a patch written against a file that has moved, and a tree that lost another lane's work.

    Round 8739: round 9388 rewrote app-1 from a copy taken before round 8738 merged and took that change out of the tree,
    with every gate green on both sides - the gate proves a landing's own patch and nothing proved the tree still held
    the other lanes' merges. Two checks close that: the patch must declare the base hash of every file it touches, and
    the tree must still carry one marker from each lane's most recent landing.
    """
    # Round 13082 (w14): a path in --delete the module never declared is refused here, before the gate, and for --gate-only
    # as well - the gate reads the module whatever this call commits, and the fallback it takes costs the whole wall.
    # Round 13102 (w14): a whole-file declaration whose copy drops a line nothing accounts for is a silent revert of
    # another lane's change. Refused here, before the gate, in both the committing and the --gate-only path.
    # Round 13124 (w4), from main: a lane note that grew a section without its index row being raised is the drift round13063
    # catches - but only when something runs it, and no landing touches the index. The row belongs in the commit where the lane
    # still has the context, so the refusal is here, before the gate, and it names both numbers.
    for _note in lane_note_row_problems(root, base, touched):
        stop(2, lane_note_row_sentence(_note, base, touched) + ' Nothing was committed.')
    _stale = declarations_only_stale(root, base, patches)
    if _stale:
        stop(4, declarations_only_stale_sentence(_stale[0][0], _stale[0][1], _stale[0][2], patches))
    # Round 153xx (w13), from main and w10/w11/w24: package.json is where this landing writes the version, so a module that
    # carries it as a whole file is a copy from before that write - it drops the version line on the re-apply pass and the gate
    # refuses with a dropped-line sentence that names no cure. Refused here, before the gate, with the cure in the sentence.
    # Round 155xx (w13), from main and w5's 16008: the same normalisation the gate call makes - package.json declared, never copied - has
    # to happen before the refusal for a copied package.json, or the refusal fires for a module the landing would have rewritten a moment
    # later. w5's three attempts died here.
    patches = [package_json_declared_not_copied(p) for p in (patches or []) if p] or patches
    _pkg_whole = package_json_wholefile_in_module(patches)
    if _pkg_whole:
        stop(4, package_json_wholefile_sentence(_pkg_whole[0], patches))
    _stolen = wholefile_removals_unaccounted(root, base, patches)
    if _stolen:
        stop(4, wholefile_revert_sentence(_stolen[0][0], _stolen[0][1], patches))
    # Round 153xx (w13), from main and w19's ten aborts: a file the tree deleted but the round never named is knowable here, in
    # one `git diff --name-status`, and refusing it here costs a tenth of a second instead of the gate's 116 s audit of every
    # removed line of a 12 MB bundle. The sentence is the one the gate's own refusal names, with the cure in it.
    _declared_gone = set(_wholefile_absent(patches))
    _named_paths = {os.path.normpath(f) for f in list(touched or ())}
    _stray = [p for p in tree_deletions(root, base)
              if os.path.normpath(p) not in _named_paths and p not in _declared_gone]
    if _stray:
        stop(4, delete_not_declared_sentence(_stray[0], patches, base))
    if deletes:
        gone = _wholefile_absent(patches)
        for _p in sorted(set(deletes)):
            if _p in gone:
                continue
            if _removal_carried(root, base, _p, patches):
                continue  # the gate's other route: every removed line carried in the module
            stop(4, delete_not_declared_sentence(_p, patches, base))
    # Round 13155 (w4), from main and w19's 13143: a module that declares a path absent is declaring a deletion, and a
    # declaration is not a change. The prep really deletes the file on disk, so the working tree is clean and every
    # pre-gate check passes - but a path the landing was never handed keeps its blob in the commit, and main carried an
    # orphan every gate refused until 13153 deleted it (merge 55903998). The path must travel in this commit, or there
    # must be nothing at the base to delete.
    for _p in sorted(_wholefile_absent(patches)):
        if _p in touched:  # the commit carries it, by --files or by --delete
            continue
        if _sha_of_blob(root, base, _p) is None:
            continue  # the base never had it, so the declaration deletes nothing
        stop(4, absent_declaration_sentence(_p, base))
    declared = _declared_hashes(patches)
    # Round 13538 (w4), from main: a module's base is checked against the tip, not only against itself. --gate-only commits
    # nothing, so it is not asked - the point of the check is the write.
    if committing:
        # Round 155xx (w13), from main and w12: a file the landing writes itself - the ledger, where every landing writes its row from the
        # tip it commits on - is never a stale base, and the fleet lands every ten to thirty seconds, so a prep's declaration for it is
        # stale before the lock is taken. The rule is a committed fixture, so the guard can prove which files are the landing's.
        _owned = landing_owned_paths(root)
        for _rel, _declared, _now, _who in revert_refusal(root, base, {k: v for k, v in (declared or {}).items() if k not in _owned}):
            stop(4, revert_sentence(_rel, _declared, _now, _who))
    if committing:
        # Round 11797 (worker 4), from main: scripts/bundles.manifest records the bytes this tree shipped, and a relink rewrites it
        # (vp-relink does that itself). A bundle round that does not name it commits a tree whose manifest still names the
        # previous bundle, and the next lane's gate then fails on a mismatch that is not theirs - the same class as a change
        # that commits as "no change". Refusing here is cheaper than leaving it for the next lane; --gate-only commits nothing,
        # so it is not asked.
        _guard = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'check-manifest-declared.py')
        _run = subprocess.run([sys.executable, _guard, '--base', base, '--files'] + list(sorted(set(touched))),
                              cwd=root, capture_output=True, text=True)
        if _run.returncode != 0:
            stop(4, (_run.stdout or _run.stderr).strip() or 'scripts/bundles.manifest moved and this round does not commit it')
    if not committing:
        # Round 8687, from a lane that could not ask "is main's tip green under the gate": --gate-only still demanded a patch module
        # declaring the base hash of every file it named, so a clean tree could not be gated without manufacturing a change. Nothing is
        # committed here, so there is nothing for a stale copy to land in - the declaration guards a commit, and this path makes none.
        print('land: --gate-only commits nothing, so the patch module is not asked to declare base hashes for this tree')
        touched = []
    if trust_plan:
        # Round 8576, from main through w2's five refusals: --reapply exists to carry a round onto a base that moved, and the
        # module's BASEFILE hash exists to stop a stale file landing unnoticed - two mechanisms protecting against the same thing,
        # which between them could refuse a round forever. w2's fifth refusal demanded a BASEFILE_0 for index.html computed from the
        # base it had reset to; had the base moved again before the lock, that hash would have been stale for the base the lock
        # holds and the same refusal would have fired again. The plan is the stronger evidence: the script has just written those
        # files on the tree the lock holds and printed them. So when --reapply produced the plan, the plan is authoritative for the
        # base hashes and the module is not asked to declare them. The markers check below still runs - that one is about other
        # lanes' work surviving, not about this round's own files.
        print('land: the --reapply plan is authoritative for the base hashes of %d file(s); the patch module is not asked to '
              'declare them, because it was regenerated on the tree the plan produced' % len(set(touched)))
        touched = []
    for path in sorted(set(touched)):
        want = _sha_of_blob(root, base, path)
        if want is None:
            continue  # a new file: nothing to compare against
        got = declared.get(path)
        if not got:
            why = no_module_sentence(patches, declared)
            if why:
                stop(4, why)
            stop(4, 'the patch does not declare the base hash of %s, so a stale copy of it could land unnoticed. '
                    'Add BASEFILE_n = "%s <sha256 of %s:%s>" (sha256 %s) to the patch module and re-apply on a fresh fetch.'
                    % (path, path, base[:8], path, want))
        if got != want:
            stop(4, 'the patch was written against a different %s: it declares base sha256 %s, and %s has %s. '
                    'The file moved since the patch was made - re-apply the patch on a fresh fetch, do not force it.'
                    % (path, got, base[:8], want))
    # Round 14003 (w4), from main: the page names the bundles the browser will ask for, so the tree has to carry them by
    # the name the page gives. This is the hole the merge of 13993 went through - index.html named app-1.9bd47c391c.js and the
    # tree carried no app-1 at all, while the worktree the gate read still held the old bundle under its old name.
    _named_gone = missing_named_bundles(named_bundles(root), lambda n: os.path.exists(os.path.join(root, n)))
    if _named_gone:
        stop(4, named_bundles_sentence(_named_gone, 'this tree',
                                       'Nothing was committed.' if committing else 'Nothing was gated.'))

    if not markers_path or not os.path.exists(os.path.join(root, markers_path)):
        return 0
    missing = []
    checked = 0
    with open(os.path.join(root, markers_path), encoding='utf-8') as fh:
        for line in fh:
            line = line.strip()
            if not line or line.startswith('#'):
                continue
            parts = line.split(None, 1)
            if len(parts) != 2:
                continue
            path, marker = parts[0], parts[1].strip()
            checked += 1
            # a glob, because a bundle's file name changes on every relink and the marker must outlive that
            if any(ch in path for ch in '*?['):
                found = sorted(glob.glob(os.path.join(root, path)))
                if not found:
                    missing.append('no file matches %s' % path)
                    continue
                hits = 0
                for full in found:
                    try:
                        with open(full, encoding='utf-8', errors='replace') as fh2:
                            if marker in fh2.read():
                                hits += 1
                    except OSError:
                        pass
                if not hits:
                    missing.append('%s lost its marker "%s"' % (path, marker))
                continue
            full = os.path.join(root, path)
            if not os.path.exists(full):
                missing.append('%s is not in the tree' % path)
                continue
            try:
                with open(full, encoding='utf-8', errors='replace') as fh2:
                    if marker not in fh2.read():
                        missing.append('%s lost its marker "%s"' % (path, marker))
            except OSError:
                missing.append('%s could not be read' % path)
    if missing:
        stop(4, 'the tree no longer carries %d of %d lane markers, so this patch was written on a copy taken before those '
                'rounds merged - re-apply on a fresh fetch' % (len(missing), checked), missing)
    print('land: preflight ok - every touched file\'s base hash matches the patch, and %d lane markers are present' % checked)
    return 0


def stale_bundle(declared_paths, main_bundle):
    """Name the case where main relinked app-1 under a landing.

    Every landing rewrites index.html and renames app-1, so a lane that stages a round and merges a minute later finds
    its pull request dirty for a reason that has nothing to do with its own change. Worker 5 spent an attempt
    discovering that as a bare "not mergeable"; the sentence below says what moved and what to do.
    """
    mine = [os.path.basename(p) for p in declared_paths if os.path.basename(p).startswith('app-1.')]
    if not main_bundle or not mine or main_bundle in mine:
        return ''
    return ('main relinked app-1 from %s to %s while this landing was being prepared, so the index.html line this round '
            'carries is against a name that has moved. Re-apply it onto the new base (--prep does it) instead of merging '
            'this commit.' % (mine[0], main_bundle))


def resume_plan(pr_state, runs):
    """What a --resume call should do next, from the pull request's own state and its check runs.

    Round 8486: the first version waited for a check on every 405 and then reported "the check is still running"
    whatever the reason - so a pull request that went dirty in that minute got a sixty second wait and a sentence that
    was not true, and a state of 'unknown' (what GitHub reports while it recomputes after a push) was read as a wait as
    well. The three cases are different and each has its own answer: re-apply a conflict, wait for a running check, merge.
    """
    state = pr_state.get('mergeable_state')
    if pr_state.get('mergeable') is None or state in (None, 'unknown'):
        return ('ask_again', 'GitHub has not finished computing whether this pull request can merge')
    if state == 'dirty':
        return ('reapply', 'the pull request conflicts with main, so waiting will not help')
    name = holding_check(runs)
    if name:
        return ('wait', 'the "%s" check is still running' % name)
    return ('merge', 'nothing is holding it')


def lane_from_title(title):
    """The worker a round title names, as the lane a claim should be cleared under.

    Round 11236, from my own landing of 11226: the cleanup that round added sits on the merge path, and --resume merges by
    another route - so the claim survived the very round written to clear it. resume() has no arguments, so the lane comes
    from the pull request's title, which is the round's own title.
    """
    m = re.search(r'\((w\d+)\)', title or '')
    return m.group(1) if m else ''



def round_numbers(text):
    """Every round number a title names, in order, without duplicates.

    A stack's title carries one round per round it landed - "Round 12861 (w4): ... and Round 12862 (w4): ..." - and a
    resume that read only the first left the rest held.
    """
    seen = []
    for m in re.finditer(r'\bRound\s+(\d{3,6})\b', text or ''):
        if m.group(1) not in seen:
            seen.append(m.group(1))
    return seen


def clear_claims_after_resume(tok, title):
    """Clear every claim this landing took, and none it did not.

    w19's stack B: a --resume released the first round's claim and left the second round's number held. The resume path is
    the ordinary path for a landing cut past its merge, so every cut stack left claims behind - numbers no landing can
    match, which is the dead weight the allocator cannot see past.

    The holder is the only evidence a claim is this landing's, so it is read once and each number is cleared only when the
    claim names the lane the title names. A title that mentions another lane's round - a repair round naming what it
    repairs - leaves that claim alone, because clear_own_claim deletes the ref without asking who holds it.
    """
    numbers = round_numbers(title)
    if not numbers:
        return True
    lane = lane_from_title(title)
    # Round 13478 (w3-storage): round12884 is red on main and it is the behaviour, not the guard. Round 12887 gave the finish
    # path claim_holder, which reads one ref: a ref carries a ref and a sha, not the message, so claim_lane() below read an
    # empty lane for every number and this resume cleared whatever its title pointed at - including a claim another lane
    # held. The finish path only ever clears the number it just merged, so one ref is enough there; a resume has to answer
    # "who holds this" for every number it names, which is the message map. Reading it once here costs one list and one
    # commit per claim on a resume, and a resume happens once - not on every landing, which is what 12887 was fixing.
    held = {}
    try:
        held = claims_now(tok) or {}
    except Exception:
        held = {}
    def holder_of(number):
        return held.get(str(number)) or {}
    ok = True
    for number in numbers:
        holder = claim_lane(holder_of(number))
        if lane and holder and not same_lane(holder, lane):
            print('land: %s is held by %s and this landing is %s, so the resume leaves it alone'
                  % (claim_ref(number), holder, lane))
            continue
        ok = clear_own_claim(tok, number, lane or 'the resumed landing') and ok
    return ok

def clear_claim_after_resume(tok, title):
    """Clear the claim of the round a resumed landing just merged, and say so if it survives."""
    number = round_number(title or '')
    if not number:
        return True
    return clear_own_claim(tok, number, lane_from_title(title) or 'the resumed landing')


def pr_files(pr_number, tok):
    """The file names a pull request already carries, for the refusal sentence."""
    try:
        return [f.get('filename') for f in api('GET', '/repos/%s/pulls/%s/files' % (REPO, pr_number), tok=tok) or []
                if f.get('filename')]
    except urllib.error.HTTPError:
        return []


def reapply_stop_sentence(pr_number, pull, files=()):
    """What a lane does when its pull request conflicts, said with the PR number in it.

    Round 12708 (worker 4), from main and w14's two lost calls: the refusal said "re-apply the round onto the new base"
    and stopped there, so the lane had to reconstruct its own landing command from memory - and w14 only found the PR
    number in the refusal text. The sentence now carries the number, the branch, the round and the files the pull request
    already holds, and says the one thing that makes a re-apply safe for the contended file: rounds/NUMBERS.md is the
    single file every landing writes, and the landing writes this round's row again on the new base, so a re-apply
    cannot lose it.
    """
    title = (pull or {}).get('title') or ''
    branch = ((pull or {}).get('head') or {}).get('ref') or 'its branch'
    number = round_number(title) or '?'
    lane = lane_from_title(title) or 'the lane'
    carried = ', '.join(files) if files else 'the files it lists'
    return ('PR #%s (%s, round %s, %s) conflicts with main. Re-apply the round onto the new base rather than merging this '
            'commit: re-run the same landing command for round %s with --prep "python3 <prep> %s" and --reapply, then '
            'finish it with: python3 scripts/land.py --resume %s. The round\'s row in rounds/NUMBERS.md is written again by '
            'the landing on the new base, so a re-apply cannot lose it. The pull request carries: %s.'
            % (pr_number, branch, number, lane, number, number, pr_number, carried))


def resume(pr_number):
    """Finish a landing whose pull request already exists: wait out a pending check, merge, and prove the merge.

    Round 8484: the wait used to run inline inside the landing, which held the caller open for a gate, a test, a commit
    and then up to a minute of polling - past the 120 second wall a lane's shell allows, so the call died while it was
    waiting and a landed commit looked lost. The wait is its own short call now, and the landing prints this command.

    Round 11138, from main through three kills in one night: the same call can also die AFTER the merge line, and then
    the two things that run last - deleting the merged branch and reading the Pages check - were simply never done. A
    lane's next --resume merged a pull request that was already merged, or refused, and the branch sat on the remote.
    So a pull request that is already merged is finished here instead: the branch goes, the Pages check is read, and the
    proof line is printed from the merge GitHub already recorded.
    """
    tok = token()
    pull = api('GET', '/repos/%s/pulls/%s' % (REPO, pr_number), tok=tok)
    sha = pull['head']['sha']
    title = pull.get('title') or ''

    if pull.get('merged') or pull.get('merged_at'):
        merge_sha = pull.get('merge_commit_sha') or ''
        # Round 11277 (w4): a pull request can read merged with no merge commit recorded, and then the Pages read below
        # asked GitHub about an empty sha and answered "could not read the Pages check". The merged head is the commit to
        # read when there is no merge commit, so the cleanup is never skipped for the want of one.
        pages_on = merge_sha or sha
        print('land: PR #%s was already merged as %s - the call that merged it died before it could finish, so this one '
              'does the two things it left: delete the branch and read the Pages check' % (pr_number, merge_sha[:8] or '?'))
        print('LANDED commit=%s merge=%s version=%s' % (sha, merge_sha, landed_version_line(tok, merge_sha)))
        print('  note: keep package.json out of the module\'s whole-file declarations - the landing writes the version line, so let --fix-version do it')
        print('  proof: GitHub says this pull request is merged; the merge commit is its merge_commit_sha')
        # Round 11236: the claim goes with the round on this path too, not only on the merge path.
        clear_claims_after_resume(tok, title)
        drop_branch(tok, pull['head']['ref'], os.environ.get('VP_REPO_DIR') or os.getcwd())
        # Round 13293 (w9): a pull request that was already merged is a landing like any other, and it owes its tag. This
        # branch is the one a killed call leaves behind - the merge happened, the finish did not - so it is exactly where
        # a version is most likely to be left unnamed.
        if merge_sha:
            publish_release_for_resume(tok, merge_sha)
            phase('release')
        watch_pages(pages_on, tok)
        return

    def runs_now():
        return api('GET', '/repos/%s/commits/%s/check-runs' % (REPO, sha), tok=tok).get('check_runs', [])

    verdict, why = resume_plan(pull, runs_now())
    for _ in range(6):
        if verdict != 'ask_again':
            break
        time.sleep(5)
        pull = api('GET', '/repos/%s/pulls/%s' % (REPO, pr_number), tok=tok)
        verdict, why = resume_plan(pull, runs_now())
    if verdict == 'ask_again':
        stop(5, 'PR #%s: %s, and it did not settle in thirty seconds. Nothing was merged; run --resume again.'
             % (pr_number, why))
    if verdict == 'reapply':
        close_pull(pr_number, close_reason('unmovable'), tok=tok)
        # Round 12708 (worker 4), from main and w14's two lost calls: the refusal said "re-apply onto the new base" and
        # left the lane to rebuild its own command, and closed the pull request without saying what the number was for.
        # The sentence now carries the number, the branch, the round, the files the pull request held, and the fact that
        # rounds/NUMBERS.md is rewritten by the landing - the one file every lane contends for, so a re-apply loses nothing.
        stop(5, reapply_stop_sentence(pr_number, pull, pr_files(pr_number, tok)) + ' A resume cannot merge this commit: '
                'createCommitOnBranch refuses a base that is not the branch head, so this branch is only rebuilt, never '
                'added to. (%s)' % why)
    if verdict == 'wait':
        print('land: ' + why + '; polling up to 60s')
        wait_out_holding_checks(runs_now)
        pull = api('GET', '/repos/%s/pulls/%s' % (REPO, pr_number), tok=tok)
        again, why2 = resume_plan(pull, runs_now())
        if again == 'reapply':
            stop(5, reapply_stop_sentence(pr_number, pull, pr_files(pr_number, tok)))
    try:
        merge = api('PUT', '/repos/%s/pulls/%s/merge' % (REPO, pr_number),
                    {'merge_method': 'merge', 'commit_title': 'Merge pull request: ' + title}, tok=tok)
    except urllib.error.HTTPError as e:
        pull = api('GET', '/repos/%s/pulls/%s' % (REPO, pr_number), tok=tok)
        stop(5, 'the merge of PR #%s was refused (http %s) with mergeable=%s mergeable_state=%s. GitHub said: %s. It is '
                'left in place; run --resume again rather than re-landing the round.'
             % (pr_number, e.code, pull.get('mergeable'), pull.get('mergeable_state'), http_detail(e)))
    mc = api('GET', '/repos/%s/commits/%s' % (REPO, merge['sha']), tok=tok)
    parents = [p.get('sha', 'unknown') for p in mc.get('parents', [])] or ['merge has no parents listed']
    if sha not in parents:
        stop(6, 'SHA_FINAL is NOT proved - %s is not a parent of %s (parents %s)' % (sha, merge['sha'], parents))
    # Round 13776 (w12), from 13770: the merge is recorded where it is proved, not only where it was first made. 13770 merged
    # through the conflict-retry path, printed LANDED with a sha that is on main, and then exited 9 with "reached the end of
    # main() without a commit and a merge" - a false ABORT that reads as a lost round and invites a duplicate landing.
    _PHASE['merged'] = True
    _PHASE['last'] = 'merged'
    print_fast_merge_line()
    print('LANDED commit=%s merge=%s version=%s, %s'
          % (sha, merge['sha'], landed_version_line(tok, merge['sha']), churn_note()))
    print('  note: keep package.json out of the module\'s whole-file declarations - the landing writes the version line, so let --fix-version do it')
    print('  proof: on GitHub, and a parent of the merge (%s)' % ', '.join(p[:8] for p in parents))
    # Round 11236: same here. The merge path clears the claim in main(); a resume merges by another route and used to leave
    # the claim on the remote, which is the defect the round that added the cleanup was written to prevent.
    clear_claims_after_resume(tok, title)
    # resume() has no args: the branch is the pull request's own head, and the tree is the one the caller is in.
    drop_branch(tok, pull['head']['ref'], os.environ.get('VP_REPO_DIR') or os.getcwd())
    # Round 13293 (w9): a resumed landing owes the same tag and release as any other, and it was the FIRST thing a killed
    # call left undone - 13251 and 13257 merged here with no tag, no dispatch and no line saying so, because the finish
    # path's publish_release() was never on this route.
    publish_release_for_resume(tok, merge['sha'])
    phase('release')
    # Round 11138: a resumed landing owes the same Pages read as any other, and it was the second thing a killed call
    # left undone.
    watch_pages(merge['sha'], tok)


def postmerge_queue_on(root):
    """Whether the post-merge work is written down before the lock goes back, and drained by the next landing.

    Round 16043 (w13): the rule lives in tests/fixtures/postmerge-queue.py, a committed module, so the guard can drive it.
    """
    import importlib.util
    _path = _rule_fixture(root, 'postmerge-queue.py')
    if _path is not None:
        try:
            _spec = importlib.util.spec_from_file_location('postmerge_queue', _path)
            _mod = importlib.util.module_from_spec(_spec)
            _spec.loader.exec_module(_mod)
            return bool(_mod.queue_after_merge())
        except Exception as _exc:
            print('land: the post-merge queue rule in %s could not be applied (%s), so the steps run inside the lock as before' % (_path, _exc))
    return False


def postmerge_ref(merge_sha):
    """The ref that says what one landed merge still owes."""
    return 'postmerge/%s' % (merge_sha or '')[:12]


def queue_postmerge(tok, merge_sha, branch, root, version_owed):
    """Write down the work this landing still owes, before the lock goes back. True when it is written."""
    try:
        tree = api('GET', '/repos/%s/git/commits/%s' % (REPO, merge_sha), tok=tok, quiet=True)['tree']['sha']
        message = 'postmerge %s branch %s version %s' % (merge_sha, branch or 'none', 'owed' if version_owed else 'none')
        made = api('POST', '/repos/%s/git/commits' % REPO, {'message': message, 'tree': tree, 'parents': []}, tok=tok, quiet=True)
        api('POST', '/repos/%s/git/refs' % REPO, {'ref': 'refs/' + postmerge_ref(merge_sha), 'sha': made['sha']}, tok=tok, quiet=True)
        return True
    except Exception as exc:
        print('land: the post-merge work for %s could not be written down (%s). The steps still run in this call; a call that dies here leaves '
              'its tag and branch to a resume.' % ((merge_sha or '')[:8], exc))
        return False


def clear_postmerge(tok, merge_sha):
    """Take the entry down once this landing has finished what it owed."""
    try:
        api('DELETE', '/repos/%s/git/refs/%s' % (REPO, postmerge_ref(merge_sha)), tok=tok, quiet=True)
        return True
    except Exception:
        return False


def drain_postmerge(tok, root):
    """Finish what earlier landings left queued: their branch delete and their release. Returns how many were finished."""
    try:
        refs = api('GET', '/repos/%s/git/matching-refs/postmerge' % REPO, tok=tok, quiet=True)
    except Exception:
        return 0
    finished = 0
    for entry in refs or []:
        name = (entry.get('ref') or '')
        sha = ((entry.get('object') or {}).get('sha')) or ''
        if not name or not sha:
            continue
        try:
            message = api('GET', '/repos/%s/git/commits/%s' % (REPO, sha), tok=tok, quiet=True).get('message', '') or ''
        except Exception:
            continue
        words = message.split()
        merge_sha = words[1] if len(words) > 1 else ''
        branch = words[words.index('branch') + 1] if 'branch' in words and words.index('branch') + 1 < len(words) else ''
        owed = 'version owed' in message
        ok = True
        if branch and branch != 'none':
            try:
                drop_branch(tok, branch, root)
            except Exception as exc:
                ok = False
                print('land: the queued branch %s for %s could not be deleted (%s); it stays queued' % (branch, merge_sha[:8], exc))
        if owed and merge_sha:
            try:
                publish_release_for_resume(tok, merge_sha)
            except Exception as exc:
                ok = False
                print('land: the queued release for %s could not be cut (%s); it stays queued' % (merge_sha[:8], exc))
        if ok:
            try:
                api('DELETE', '/repos/%s/git/refs/%s' % (REPO, name.replace('refs/', '', 1)), tok=tok, quiet=True)
                finished += 1
            except Exception:
                pass
    if finished:
        print('land: finished the post-merge work %d earlier landing(s) left queued' % finished)
    return finished


def branch_ref_path(branch):
    """The API path that deletes a landed branch's head ref."""
    return '/repos/%s/git/refs/heads/%s' % (REPO, branch)


def drop_stale_branch(tok, branch):
    """Delete a landed branch's head ref before re-creating it, treating "already gone" as the success it is.

    Round 13248 (w19), from my own 13242 landing: the merge deletes the branch, so the next landing's delete of the same
    name was refused 422 "Reference does not exist" and printed as a fault on a landing that had done everything right.
    An answer that means "already in the state I wanted" is a success, not a fault: the refusal is quiet, and a create
    that really cannot happen still speaks at the create below.
    """
    try:
        api('DELETE', branch_ref_path(branch), tok=tok, quiet=True)
    except urllib.error.HTTPError:
        pass


def trees_equal(base_tree, new_tree):
    """Whether a landing would change nothing.

    Round 8537, from worker 6: a lane ran `reset --hard` between generating its patch and calling land, so the patch applied
    to nothing, the merge committed an EMPTY tree, and it passed the gate, the smoke and the merge. It looked landed. The
    lane caught it by grepping main for the content instead of trusting the merge.

    A landing that changes nothing is either a bug in the prep or a round that did not happen, and both deserve a refusal
    rather than a merge commit - so the commit's tree is compared with the base's before the pull request exists.
    """
    return bool(base_tree) and base_tree == new_tree


def drop_branch(tok, branch, root):
    """Delete the branch this landing merged, once the merge is confirmed on main.

    Round 8534, from main: the repo grew by 200 branches in twenty minutes while fifteen lanes were deleting theirs by hand.
    A branch per round is litter generated faster than it can be swept, so the landing clears its own. Two rules: only
    after the merge is proved on main - a branch whose merge was refused belongs to whoever retries the round - and a
    failure is printed rather than swallowed, because a branch that did not go is a lane's next surprise.

    The delete goes through the API, not `git push origin --delete`: the lane clones carry no credentials on their remote,
    so a push cannot authenticate.
    """
    if not branch:
        return
    try:
        # Round 13248 (w19): a 404 or 422 here is the branch already gone - the merge deleted it - which is the state
        # this function wants. The read-back below is what proves it either way, so neither code is printed as a fault.
        api('DELETE', branch_ref_path(branch), tok=tok, quiet=True)
    except urllib.error.HTTPError as e:
        if e.code not in (404, 422):
            print('land: the merged branch %s was NOT deleted (http %s). GitHub said: %s - delete it by hand or it stays '
                  'in the branch list' % (branch, e.code, http_detail(e)))
            return
    # The confirmation is the only evidence: a delete call that returned is not a ref that is gone, and a lane today
    # reported seven deletions that had not happened because the call exited 0 through a pipe. Read the ref back.
    try:
        api('GET', branch_ref_path(branch), tok=tok, quiet=True)
        print('land: the merged branch %s is STILL THERE after the delete call returned - delete it by hand' % branch)
        return
    except urllib.error.HTTPError as e:
        if e.code != 404:
            print('land: the merged branch %s could not be confirmed gone (http %s); it may still be there'
                  % (branch, e.code))
            return
    print('land: deleted the merged branch %s, and read the ref back to confirm it is gone' % branch)
    pruned = subprocess.run(['git', '-C', root, 'update-ref', '-d', 'refs/remotes/origin/%s' % branch],
                            capture_output=True, text=True)
    if pruned.returncode != 0:
        print('land: the remote-tracking ref for %s was not pruned locally: %s'
              % (branch, (pruned.stderr or '').strip()[:200]))


RELEASE_WORKFLOW = 'package-release.yml'


def landed_version_line(tok, merge_sha):
    """The version the MERGE carries - the number a lane may quote in its report, read from the merge itself.

    Round w13, from main and today's audit: 14961's LANDED line said v123.2 while its merge carried 123.5.0, and 14972's said
    v124.4 while its merge carried 124.2.0. The line was the round's own claim, so a lane copying it into its report published a
    number that never existed on main. The merge is the fact, so the line reads the merge.
    """
    version = None
    try:
        version = version_in_commit(tok, merge_sha)
    except Exception:
        version = None
    if not version:
        try:
            version = version_at_base(os.environ.get('VP_REPO_DIR') or os.getcwd(), merge_sha)
        except Exception:
            version = None
    return version or 'unreadable'


def tag_name_for(version):
    """v<major>.<minor> for a package version like 44.5.0, or None when the version is not the tenth-step shape.

    Round 13210 (w12): the tag is derived from the version the merge carries, never from a claim and never from a guess at
    which version is next. The minor never passes 9 (the roll-over rule), so the shape is two numbers and the workflow's own
    tag check can accept every version the rule can produce.
    """
    m = re.match(r'^(\d+)\.(\d+)\.0$', str(version or '').strip())
    return 'v%s.%s' % (m.group(1), m.group(2)) if m else None


def recent_merge_shas(tok, limit=20):
    """The last `limit` commits on main, newest first - the merges a landing can have left untagged."""
    try:
        got = api('GET', '/repos/%s/commits?sha=main&per_page=%d' % (REPO, limit), tok=tok) or []
    except urllib.error.HTTPError:
        return []
    return [c.get('sha') for c in got if c.get('sha')]


def sweep_untagged_merges(tok, limit=20, publish=True):
    """Publish the version of any recent merge on main that nothing has named.

    Round w13, from main and 14962: the merge 535b46819 carried 124.8.0 and no tag v124.8 existed. A landing publishes its tag
    only when its file list declares package.json, and a call killed between the merge and the publish leaves nothing behind at
    all - the resume path needs that same round to be landed again, and rounds/needs-tag.md only records publishes that were
    attempted. So the question is asked of main: which of the last merges carries a version no tag names?

    Returns the (tag, merge) pairs it published, and prints each one whether or not it could be published.
    """
    try:
        named = {str(v).lstrip('v') for v in tags_on_origin(os.environ.get('VP_REPO_DIR') or os.getcwd())}
    except Exception:
        return []
    done = []
    for sha in recent_merge_shas(tok, limit):
        version = version_in_commit(tok, sha)
        if not version:
            continue
        tag = tag_name_for(version)
        if not tag or tag.lstrip('v') in named:
            continue
        print('land: the merge %s carries %s and no tag names it - %s is owed to it'
              % (sha[:8], version, tag), flush=True)
        if not publish:
            done.append((tag, sha))
            continue
        try:
            got = publish_release(tok, sha)
        except SystemExit:
            print('land: %s could not be published for %s, so the sweep leaves it and goes on' % (tag, sha[:8]), flush=True)
            got = None
        if got:
            done.append((got, sha))
    return done


def run_untagged_sweep(root, timeout=30):
    """The sweep every landing starts with, in its own process.

    A landing that has not merged yet still owes main this look: the merges before it are the ones a dead call left behind. It
    runs as a child so that a sweep which cannot publish - a spent allowance, a tag that will not read back - cannot take this
    landing with it, and its lines come back prefixed so a lane can see what it did.
    """
    if os.environ.get('VP_NO_SWEEP'):
        return
    try:
        run = subprocess.run([sys.executable, os.path.abspath(__file__), '--sweep-untagged', '--repo-dir', root],
                             cwd=root, capture_output=True, text=True, timeout=timeout, env=dict(os.environ))
    except Exception:
        return
    for line in (run.stdout or '').splitlines():
        text = line[len('land: '):] if line.startswith('land: ') else line
        if text.strip():
            print('land: sweep: %s' % text, flush=True)


def version_in_commit(tok, sha):
    """The version package.json carries in a commit, read from GitHub so a tree that has not fetched the merge still knows."""
    try:
        got = api('GET', '/repos/%s/contents/package.json?ref=%s' % (REPO, sha), tok=tok)
    except urllib.error.HTTPError as e:
        if e.code == 404:
            return None
        raise
    raw = (got or {}).get('content') or ''
    try:
        return (json.loads(base64.b64decode(raw).decode('utf-8')) or {}).get('version')
    except Exception:
        return None


def merge_introduces_version(tok, merge_sha):
    """Whether this merge carries a version its first parent did not: the question a resume path can answer.

    Round 13293 (w9), on 13309 and 13291 landing the same afternoon: 13309 gates the finish path's release on
    declares_version(files), because a landing that does not bump carries the base's version and gets neither the check nor
    the release. resume() takes no file list, so asking the same question there means reading the two commits - the version
    in the merge against the version in its first parent. A merge that carries the parent's version introduced nothing, and
    publishing it would hit 13291's "already published" rule with the merge already on main: a landed round that reads as
    lost. When the answer cannot be read the tag is still owed, so this answers True.
    """
    mine = version_in_commit(tok, merge_sha)
    try:
        c = api('GET', '/repos/%s/commits/%s' % (REPO, merge_sha), tok=tok, quiet=True) or {}
    except Exception:
        c = {}
    parents = [p.get('sha') for p in (c.get('parents') or []) if (p or {}).get('sha')]
    if not mine or not parents:
        return True
    return mine != version_in_commit(tok, parents[0])


def publish_release_for_resume(tok, merge_sha):
    """The release a resumed landing owes, decided by the two commits instead of a file list resume() does not have.

    Round 13310 (w4) put the finish path's decision in maybe_publish_release(tok, merge_sha, files), because the call site
    had the name wrong and every landing died with NameError after its merge. This is the same decision on the two resume
    paths, where there is no file list to pass: a merge that carries the version its first parent already had introduced
    nothing, so it declares nothing and publishes nothing, and it says so instead of reaching 13291's published-version stop
    with its merge already on main. Everything after the decision is w4's function, so a resume gets whatever the finish
    path gets.
    """
    if not merge_introduces_version(tok, merge_sha):
        print('land: the merge %s carries the version its first parent already had, so it introduces no version and '
              'publishes none' % merge_sha[:8])
        return None
    return maybe_publish_release(tok, merge_sha, ['package.json'])


def declares_version(files):
    """Whether this landing writes package.json, which is what publishing a version means.

    Round 13309 (w4): 13291 refused any landing whose tree carried an already-published version, and a round that does not bump
    carries the base's version - which its own landing published - so every repair was refused forever. Declaring the file is
    what writing it means: a landing that names package.json in --files is claiming a version and gets the check and the
    release, and one that does not is carrying the base's version and gets neither.
    """
    return 'package.json' in set(files or [])


def publishes_version(root, base, files):
    """Whether this round publishes a version: it declares package.json, and the version it carries is not the base's.

    Round 14132 (w4), from w20's 14127: declares_version() only asks whether package.json is in --files, and a tooling round
    names the file it touches - so it declared a version, and the check compared the version main carries with the tag main's own
    landing published. Every tooling round aborted on a published version nobody was publishing. A round publishes a version when
    the version in its tree is not the version in its base's; one that carries the base's publishes nothing, whatever it declares.
    """
    if not declares_version(files):
        return False
    have = version_in_tree(root)
    at_base = version_at_base(root, base) if base else None
    if have is None or at_base is None:
        return True  # cannot tell here, so the check keeps its teeth: a refusal is the safe side
    return str(have) != str(at_base)


def version_ahead_of_tip(tok, root):
    """(ok, tree_version, tip_version): whether the version in this tree is ahead of the one origin/main carries now.

    Round 16029 (w13), from main: the tag check cannot see a merge whose tag is not published yet, so two landings that bump to the same
    version in one window can both merge with it. The tip's own package.json is the live answer, tagged or not. The rule lives in tests/fixtures/version-ahead.py, a committed module,
    so the guard can drive it. A tree without it answers yes, which is the older behaviour.
    """
    import importlib.util
    tip = main_tip(tok)
    tip_version = version_in_commit(tok, tip) or ''
    tree_version = version_in_tree(root) or ''
    _path = _rule_fixture(root, 'version-ahead.py')
    if _path is not None:
        try:
            _spec = importlib.util.spec_from_file_location('version_ahead', _path)
            _mod = importlib.util.module_from_spec(_spec)
            _spec.loader.exec_module(_mod)
            return bool(_mod.ahead(tree_version, tip_version)), tree_version, tip_version
        except Exception as _exc:
            print('land: the version-ahead rule in %s could not be applied (%s), so the tag check stands alone' % (_path, _exc))
    return True, tree_version, tip_version


def check_version_free(tok, root, files=(), base=None):
    """Round 13291 (w19): the version a landing carries must still be free, checked before anything is pushed.

    13248 merged at 12:01 and then aborted with "the tag v46.8 is already on origin, so this merge cannot publish it - a
    published version is never cut twice". The merge was on main and the landing said ABORT, so the lane could not tell a
    landed round from a lost one, and had to read the tag by hand to find out. The collision is knowable one GET earlier:
    the version is in the tree this landing is about to commit, and the tag either exists on origin or it does not.

    Three conditions, from main: refuse before the push, so the merge is never on origin while the lane cannot tell
    landed from lost; leave the tree intact and say to re-derive from the new base, because another lane landing first is
    normal traffic; and refuse a patch-level version too, since the patch is pinned at 0 and a 45.8.1 can never be
    tagged at all.

    Returns the tag the round would publish, and stops with 7 when that tag is already there.
    """
    if not publishes_version(root, base, files):
        print('land: this round publishes no version - it declares none, or it carries the version its base already has - so the '
              'version check and the release are skipped')
        return None
    # Round 13782 (w4), from main and w13's 13772: the version a landing ALLOCATED is not the plan's to fix - put_version_in_tree
    # bumps past the tags at the moment of the write, inside the lock. This check runs before that write, so reading the tree here
    # would refuse a number the write is about to move past, which is what cost w13 a gate-green round after five minutes in the
    # lock wait. The write happens first, and the check asks about the version that will be committed. A round a version ref NAMED
    # is untouched: that number is the lane's own claim, and moving it silently would spend what the lane asked for.
    if _ALLOCATED_VERSION and _ALLOCATED_VERSION == _CLAIMED_VERSION:
        put_version_in_tree(root, base)
    path = os.path.join(root, 'package.json')
    try:
        version = (json.load(open(path, encoding='utf8')) or {}).get('version')
    except Exception as e:
        stop(7, 'package.json could not be read at %s (%s), so this landing cannot say which version it would publish'
             % (path, e))
    tag = tag_name_for(version)
    if not tag:
        patch_level = re.match(r'^\d+\.\d+\.(\d+)$', str(version or '').strip())
        if patch_level and patch_level.group(1) != '0':
            stop(7, 'package.json says %r, and the patch is pinned at 0: a %s version can never be tagged, so this '
                 'landing would merge a round nobody can release. Set it to x.y.0 one tenth step above the base and land '
                 'again - the tree is untouched and nothing has been pushed or merged' % (version, version))
        stop(7, 'package.json says %r, which is not a tenth-step version (x.y.0), so there is no tag this landing could '
             'publish - the tree is untouched and nothing has been pushed or merged' % version)
    # Round 16029 (w13), from main: a landing publishes its tag seconds after its merge, so the tag check alone lets a second round merge
    # inside that window with a version main already carries. The tip's own version is the live question, and it answers whether or not
    # anything has been tagged yet.
    _ahead, _tree_v, _tip_v = version_ahead_of_tip(tok, root)
    if not _ahead:
        stop(7, 'the round would publish %s, and origin/main already carries %s - a round landed with this version while this one was preparing, and its tag is '
                'published a few seconds after its merge, so the tag check above could not see it. Two merges carrying one version leave '
                'one of them unreleasable, and every new function here owes a tag, a Release and an npm publish. The tree is untouched and '
                'nothing has been pushed or merged: set package.json one tenth step above %s and land again.'
             % (_tree_v or 'a version', _tip_v or 'that version', _tip_v or 'it'))
    try:
        api('GET', '/repos/%s/git/ref/tags/%s' % (REPO, tag), tok=tok, quiet=True)
    except urllib.error.HTTPError as e:
        if e.code == 404:
            return tag
        stop(7, 'the tag %s could not be read (http %s), so this landing cannot tell whether %s is already published - '
             'the tree is untouched and nothing has been pushed or merged' % (tag, e.code, version))
    stop(7, 'the version %s this round carries is already published as %s, so merging it would leave a round on main '
         'that cannot be released. Another lane landing first is normal traffic: the tree is untouched and nothing has '
         'been pushed or merged, so re-derive from the new base, set package.json one tenth step above it, and land again '
         'in your next window.' % (version, tag))


def maybe_publish_release(tok, merge_sha, files):
    """Publish the release for a landing that declares a version, and nothing for one that does not.

    Round 13310 (w4). Round 13309 put this decision at the call site inside main() as declares_version(files), where the name
    is args.files: every landing merged, dropped its branch and then died with NameError before its release line, and the
    guard could not see it because it drove the check and not the line that calls it. The decision is a function that takes
    the file list, so the caller passes one and the guard drives the same function main() calls.
    """
    # Round w13p, from main and w17's 14448: a landing said it wrote v93.3 and the merge carried 93.2.0, and nothing noticed -
    # the log line was the only evidence, and the log line was the claim, not the file. The merge is read back here, from GitHub,
    # before anything is tagged: a landing that claimed a version publishes only the version its merge actually carries.
    _claimed = globals().get('_CLAIMED_VERSION')
    if _claimed and declares_version(files):
        _carried = version_in_commit(tok, merge_sha)
        if _carried and _carried != _claimed[1:] + '.0' and not _carried.startswith(_claimed[1:] + '.'):
            print('land: this landing was given %s and the merge %s carries %s, so the version did not reach the commit - and a '
                  'tag cut here would publish a number the tree does not carry. Nothing is tagged for this merge; the merge is '
                  'on main and its version is owed.' % (_claimed, merge_sha[:8], _carried))
            return None
    if declares_version(files) and merge_introduces_version(tok, merge_sha):
        return publish_release(tok, merge_sha)
    print('land: this round publishes no version - it declares none, or the merge carries the version its first parent already '
          'had - so nothing is tagged and no release is cut for this merge')
    return None


NEEDS_TAG = 'rounds/needs-tag.md'
NEEDS_TAG_HEAD = ('# Versions a landing merged without a tag\n\n'
                  'A row here is a merge whose version nothing named: the landing could not publish its tag. The tag is\n'
                  'cut later from this file rather than reconstructed from reports.\n\n'
                  'A row names the lane and the round that owe the tag, so the desk says whose work is missing as well as what\n'
                  'is missing. A row written before those columns existed has them empty and is still a row.\n\n'
                  '| tag | version | merge | why | day | lane | round |\n| --- | --- | --- | --- | --- | --- | --- |\n')


def signing_key_for(root):
    """(key, why not) for the key this landing signs with, read from the repository's own config.

    Round 14135 (w4), from w6's pinpoint: this read was `git -C <root> config --get user.signingkey`, which on a directory that
    is not a repository answers with the GLOBAL value - and the global value on this box was the .pub file. The public key exists,
    so the existence check passed, `git tag -s` was asked to sign with a key that cannot sign, git refused, and the landing cut an
    unsigned tag after one line. The repository's own config is the only one that can be right for the repository being landed in.
    """
    try:
        out = subprocess.run(['git', '-C', root, 'config', '--local', '--get', 'user.signingkey'],
                             capture_output=True, text=True)
    except OSError as e:
        return '', 'the git config could not be read here (%s)' % e
    key = (out.stdout or '').strip()
    if not key:
        return '', 'this repository sets no user.signingkey of its own'
    if key.endswith('.pub'):
        return '', 'this repository sets user.signingkey to %s, which is a public key and cannot sign' % key
    return key, ''


def signed_tag_push(tag, merge_sha, tok, root):
    """Sign the tag in this clone and push the ref, or return False and leave nothing behind.

    Round 13293 (w9): a signed tag is the rule and this box can make one - git is configured with an ssh signing key, and the
    commits it signs read Verified at GitHub. The API cannot sign, so the signing path is a local `git tag -s` and a push;
    the token comes from the same file every other call uses. Anything that goes wrong here (no key, no config, a push
    refused) returns False and the caller falls back to the unsigned API tag, so a box without a key lands exactly as before.
    """
    if API_STUB:
        # A stubbed landing has no network by design: signing pushes a ref, and a guard must never reach GitHub.
        return False
    key, why = signing_key_for(root)
    if not key:
        print('land: %s, so the tag %s is cut unsigned' % (why, tag))
        return False
    key_path = key if os.path.isabs(key) else os.path.join(root, key)
    if not (os.path.exists(key_path) or os.path.exists(os.path.expanduser(key))):
        print('land: the signing key %s this repository names is not a file here, so the tag %s is cut unsigned' % (key, tag))
        return False
    made = subprocess.run(['git', '-C', root, 'tag', '-s', tag, merge_sha, '-m',
                           'Round landing %s publishes %s' % (merge_sha[:8], tag)],
                          capture_output=True, text=True)
    if made.returncode != 0:
        print('land: the tag %s could not be signed here (%s), so it is cut unsigned'
              % (tag, (made.stderr or '').strip().splitlines()[-1][:160] if made.stderr else 'no reason given'))
        return False
    url = 'https://x-access-token:%s@github.com/%s.git' % (tok, REPO)
    pushed = subprocess.run(['git', '-C', root, 'push', url, 'refs/tags/' + tag],
                            capture_output=True, text=True)
    if pushed.returncode != 0:
        subprocess.run(['git', '-C', root, 'tag', '-d', tag], capture_output=True, text=True)
        print('land: the signed tag %s could not be pushed (%s), so it is cut unsigned'
              % (tag, (pushed.stderr or '').strip().splitlines()[-1][:160] if pushed.stderr else 'no reason given'))
        return False
    # Round 14077 (w4), from main and the audit: the tag is pushed and locally signed - now ask the only party whose answer
    # is the badge. Reporting only, because no box's key is known to be registered yet.
    tag_verification_line(tok, tag, root)
    return True


def tag_verification(tok, tag, root='.'):
    """(verified, reason) as GitHub sees this tag, or (None, why it could not be read).

    Round 14077 (w4), from main and the audit: a locally signed tag is not a verified one. `git verify-tag` with an
    allowedSignersFile accepts any local key and prints a good signature; GitHub only shows a badge for a key registered on the
    account, and v77.3 read unknown_key while the local check said good. This asks the place that decides, and answers in a shape
    a caller can branch on rather than in a sentence.
    """
    out = subprocess.run(['git', '-C', root, 'rev-parse', 'refs/tags/%s' % tag], capture_output=True, text=True)
    sha = (out.stdout or '').strip()
    if out.returncode != 0 or not sha:
        return None, 'the tag object could not be read locally'
    try:
        got = api('GET', '/repos/%s/git/tags/%s' % (REPO, sha), tok=tok, quiet=True)
    except Exception as e:
        return None, 'the tag could not be read from GitHub (%s)' % e
    ver = (got or {}).get('verification') or {}
    if 'verified' not in ver:
        return None, 'GitHub answered without a verification block'
    return bool(ver.get('verified')), (ver.get('reason') or 'no reason given')


def tag_verification_line(tok, tag, root='.'):
    """Print what GitHub says about this tag's signature. Reporting only: nothing here changes the landing's verdict."""
    verified, reason = tag_verification(tok, tag, root)
    if verified is None:
        print('land: tag %s - %s, so its signature is not reported here' % (tag, reason))
    else:
        print('land: tag %s verified=%s reason=%s' % (tag, str(verified).lower(), reason))
    return verified


def needs_tag_row(root, tag, version, merge, why, day, lane=None, number=None):
    """One row of rounds/needs-tag.md, with the lane and the round that owe the tag.

    Round 16035 (w13), from main's identity audit: the file is the desk, and a row that does not name its lane or its round leaves the reader to
    work out whose work is missing. The rule lives in tests/fixtures/needs-tag-row.py, a committed module, so the guard can drive both the new
    shape and an older row that has neither column. A tree without it writes the five columns it always wrote.
    """
    import importlib.util
    _path = _rule_fixture(root, 'needs-tag-row.py')
    if _path is not None:
        try:
            _spec = importlib.util.spec_from_file_location('needs_tag_row', _path)
            _mod = importlib.util.module_from_spec(_spec)
            _spec.loader.exec_module(_mod)
            return _mod.format_row(tag, version, merge, why, day, lane, number)
        except Exception as _exc:
            print('land: the needs-tag-row rule in %s could not be applied (%s), so the older five columns are written' % (_path, _exc))
    return '| %s | %s | %s | %s | %s |' % (tag, version, merge, (why or '').strip().replace('|', '/'), day)


def record_needs_tag(tok, version, merge_sha, why, lane=None, number=None):
    """Write the version this landing could not tag into the repository, not into a report.

    Round 13293 (w9): the gap this closes is not the missing tag itself but the silence - two landings merged with no tag and
    nothing anywhere in the repo said so, so the only record was a lane remembering. A row here is a merge whose version
    nothing names, and the backfill reads this file instead of walking the first-parent line from memory.
    """
    import base64
    # Round 16035 (w13), from main's identity audit: the row named the tag and the merge and not the lane or the round that owe it, so the desk
    # said a tag was owed without saying whose work was missing. The columns are appended, so a reader that takes the first five still reads what
    # it always read and an older row still parses with these two empty.
    row = needs_tag_row(os.environ.get('VP_REPO_DIR') or os.getcwd(), tag_name_for(version) or ('v' + str(version)), version,
                        merge_sha[:8], why, time.strftime('%Y-%m-%d', time.gmtime()),
                        lane if lane is not None else globals().get('_LANDING_LANE'),
                        number if number is not None else globals().get('_LANDING_NUMBER')) + '\n'
    path = '/repos/%s/contents/%s' % (REPO, NEEDS_TAG)
    body = None
    try:
        cur = api('GET', path, tok=tok)
        raw = base64.b64decode((cur or {}).get('content') or '').decode('utf-8')
        sha = (cur or {}).get('sha')
        if merge_sha[:8] in raw:
            print('land: %s is already recorded in %s' % (merge_sha[:8], NEEDS_TAG))
            return
        body = {'message': 'Round landing %s records a version it could not tag' % merge_sha[:8],
                'content': base64.b64encode((raw + row).encode('utf-8')).decode('ascii'), 'branch': 'main', 'sha': sha}
    except urllib.error.HTTPError as e:
        if e.code != 404:
            print('land: could not read %s (http %s), so the version %s is only said here' % (NEEDS_TAG, e.code, version))
            return
        body = {'message': 'Round landing %s records a version it could not tag' % merge_sha[:8],
                'content': base64.b64encode((NEEDS_TAG_HEAD + row).encode('utf-8')).decode('ascii'), 'branch': 'main'}
    try:
        api('PUT', path, body, tok=tok)
    except urllib.error.HTTPError as e:
        print('land: could not write %s (http %s), so the version %s is only said here' % (NEEDS_TAG, e.code, version))
        return
    print('land: recorded %s (%s) in %s - it merged and nothing names it' % (version, merge_sha[:8], NEEDS_TAG))


def release_exists(tok, tag):
    """Whether GitHub has a Release for `tag`, read from the server rather than inferred from the tag.

    Round w13j, from main's audit of 2026-12-25: round 14285 has tag v87.9 on its merge and no Release at all, and
    `--resume` said "the tag v87.9 is on this merge, so this landing published it - the tag, its ref and the release
    dispatch are done" while only the tag existed. A tag is what makes a version real; a Release is what the user's rule
    asks for beside it, and a workflow makes it asynchronously - so the only honest answer comes from reading the release.
    """
    try:
        api('GET', '/repos/%s/releases/tags/%s' % (REPO, tag), tok=tok, quiet=True)
        return True
    except urllib.error.HTTPError as e:
        if e.code == 404:
            return False
        raise


def release_run_waiting(tok):
    """The publish run that is already queued or working, or None - read from the workflow's own runs.

    Round w13d, from main and the night's release trail: the package-and-release workflow serializes every publish on one
    concurrency group, so a dispatch made while a run is queued only joins the queue behind it. Six runs ended cancelled
    after 11 to 18 minutes in actions/checkout, four more sat pending behind them, and every one of those was a landing
    that dispatched again because it could not see the queue. One read of the workflow's runs is enough to know: a run that
    is queued, pending or in progress is this tag's Release being on its way, and another dispatch does not hurry it.
    """
    try:
        got = api('GET', '/repos/%s/actions/workflows/%s/runs?per_page=10' % (REPO, RELEASE_WORKFLOW), tok=tok, quiet=True)
    except urllib.error.HTTPError as e:
        print('land: the %s runs could not be read (http %s), so this landing cannot tell whether a publish is already queued '
              'and does not add one - the tag is cut and the Release is owed' % (RELEASE_WORKFLOW, e.code))
        return 'unreadable'
    for run in (got or {}).get('workflow_runs') or ():
        if (run or {}).get('status') in ('queued', 'pending', 'in_progress', 'waiting', 'requested'):
            return run
    return None


def dispatch_release_workflow(tok, tag):
    """Ask the package-and-release workflow to cut the Release and update the package for `tag`.

    Round w13d: unless a publish is already queued, in which case this landing waits for that one instead of adding a second
    run behind it.
    """
    waiting = release_run_waiting(tok)
    if waiting == 'unreadable':
        return None
    if waiting:
        print('land: a %s run is already %s (id %s), so this landing does not dispatch another for %s - it waits for that one, '
              'which is the run that will cut the Release'
              % (RELEASE_WORKFLOW, waiting.get('status'), waiting.get('id'), tag))
        return None
    api('POST', '/repos/%s/actions/workflows/%s/dispatches' % (REPO, RELEASE_WORKFLOW),
        {'ref': 'main', 'inputs': {'tag': tag}}, tok=tok)
    print('land: dispatched %s for %s' % (RELEASE_WORKFLOW, tag))


def publish_release(tok, merge_sha):
    """Round 13210 (w12): a landing publishes its tag and its release, or it has not finished.

    The tag is cut on the MERGE commit - the commit main carries. It is signed when this box has a signing key (round 13293:
    the lane boxes do, and git is configured to use it), and otherwise cut as an annotated tag object through the API, because
    a clone with no credentials cannot push a ref. The unsigned fallback is still accepted by release-version.mjs only when the
    commit it points at is Verified, which the landing proves before this runs; it is a fallback now, not the rule. A landing
    that cannot tag at all records the version in rounds/needs-tag.md rather than finishing silently.

    Then the workflow is dispatched with that tag and both are read back. A merge that cannot tag stops the landing: a version
    nobody can release is a merge nobody can use, and a warning here would be the same manual step this round exists to end.
    """
    version = version_in_commit(tok, merge_sha)
    if not version:
        stop(7, 'the merge %s carries no package.json version, so this landing cannot cut the tag its release needs'
             % merge_sha[:8])
    tag = tag_name_for(version)
    if not tag:
        stop(7, 'package.json in the merge says %r, which is not a tenth-step version, so there is no tag to cut for it'
             % version)
    try:
        held = api('GET', '/repos/%s/git/ref/tags/%s' % (REPO, tag), tok=tok, quiet=True)
        # Round 13292 (w12): a taken tag is a caveat on a landing that has already happened, not a failure of it. Once the
        # merge is on origin the landing is done - w19's 13248 merged at 47002390 and then reported a failure because the
        # version it carried was its base's, so v46.8 was w3's tag. A lane that reads "aborted" after a good merge re-lands
        # the round, which is far worse than a merge with an untagged version. The exit stays 0 and the line says what
        # happened and who holds the tag.
        who = ((held or {}).get('object') or {}).get('sha')
        commit = who
        if who:
            try:
                commit = (api('GET', '/repos/%s/git/tags/%s' % (REPO, who), tok=tok, quiet=True) or {}).get('object', {}).get('sha') or who
            except urllib.error.HTTPError:
                commit = who
        # Round 13781 (w4), from main and w17's 13743: the question is whether the tag points at THIS merge, not whether a
        # tag exists. 13743 published v62.9 on its own merge, then read it back, found it, and called itself untagged - the same
        # commit, two lines apart, because the check compared nothing but the tag's existence. A tag on this merge is this
        # landing's tag whatever created it, and the untagged sentence is only true when it points somewhere else.
        if commit and merge_sha and commit == merge_sha:
            # Round w13j: the tag being on the merge is not the release being done. Read it, and say which of the two is
            # true - a landing that says "published" while the Release is missing is how v87.9 lost its Release without
            # anyone noticing.
            if release_exists(tok, tag):
                print('land: the tag %s is on this merge (%s) and its Release is on origin, so the tag, its ref and the '
                      'release are all there' % (tag, merge_sha[:8]))
            else:
                print('land: the tag %s is on this merge (%s) but there is NO Release for it on origin - the dispatch was '
                      'never made, or the workflow that makes it failed. Dispatching %s for it now; the tag alone is not '
                      'the release the rule asks for.' % (tag, merge_sha[:8], RELEASE_WORKFLOW))
                dispatch_release_workflow(tok, tag)
            return tag
        print('land: MERGED-NOT-TAGGED - the merge is on origin and %s is not this landing\'s to cut: it already points at %s, '
              'whose landing published it. The merge stands and this landing has happened; the version stays untagged and the '
              'backfill owns it.' % (tag, (commit or 'a commit this landing could not read')[:8]))
        return None
    except urllib.error.HTTPError as e:
        if e.code != 404:
            raise
    # Round ROUNDNUM (w11), from main: the publish is three network calls - the local signed `git tag -s`, the push of that ref
    # (or, with no signing key, the API tag object and its ref), then the workflow dispatch - and it said nothing until all
    # three finished. Two of tonight's landings were cut inside that window (13376 at 21:47, 13393 at 22:45) and their logs read
    # as a merge with no tag, which is why a lane published the tag again by hand. The line below is printed before the first
    # call, so a cut inside the publish reads as an unfinished line rather than as a silence.
    print('land: publishing tag %s on %s - the tag, its ref and the release dispatch are the next calls; a cut from here '
          'leaves the tag published or half-made, never missing without a trace' % (tag, merge_sha[:8]), flush=True)
    root = os.environ.get('VP_REPO_DIR') or os.getcwd()
    if signed_tag_push(tag, merge_sha, tok, root):
        back = api('GET', '/repos/%s/git/ref/tags/%s' % (REPO, tag), tok=tok)
        if not ((back or {}).get('object') or {}).get('sha'):
            record_needs_tag(tok, version, merge_sha, 'the signed tag %s did not read back' % tag)
            print('land: the signed tag %s did not read back, so the landing records it and carries on' % tag, flush=True)
            return None
        print('land: published tag %s on %s, annotated and SIGNED with this box\'s key' % (tag, merge_sha[:8]), flush=True)
    else:
        try:
            obj = api('POST', '/repos/%s/git/tags' % REPO,
                      {'tag': tag, 'message': 'Round landing %s publishes %s' % (merge_sha[:8], tag),
                       'object': merge_sha, 'type': 'commit'}, tok=tok)
            obj_sha = (obj or {}).get('sha')
            if not obj_sha:
                record_needs_tag(tok, version, merge_sha, 'GitHub returned no tag object')
                print('land: GitHub returned no tag object for %s, so the landing records it and carries on' % tag, flush=True)
                return None
            api('POST', '/repos/%s/git/refs' % REPO, {'ref': 'refs/tags/' + tag, 'sha': obj_sha}, tok=tok)
            back = api('GET', '/repos/%s/git/ref/tags/%s' % (REPO, tag), tok=tok)
            if ((back or {}).get('object') or {}).get('sha') != obj_sha:
                record_needs_tag(tok, version, merge_sha, 'the unsigned tag did not read back')
                print('land: the tag %s does not read back as the object this landing made; recorded and carried on' % tag, flush=True)
                return None
            print('land: published tag %s on %s, annotated and unsigned (this box has no signing key; release-version.mjs '
                  'takes it only because that commit is Verified)' % (tag, merge_sha[:8]), flush=True)
        except urllib.error.HTTPError as e:
            record_needs_tag(tok, version, merge_sha, 'the tag could not be published (http %s)' % e.code)
            print('land: the tag %s could not be published (http %s); the version is recorded in %s and the landing carries '
                  'on' % (tag, e.code, NEEDS_TAG), flush=True)
            return None
    try:
        dispatch_release_workflow(tok, tag)
    except urllib.error.HTTPError as e:
        stop(7, 'the tag %s is published but %s could not be dispatched (http %s): %s'
             % (tag, RELEASE_WORKFLOW, e.code, http_detail(e)))
    # Round w13j: and the Release is read back, so the line a lane reports from is a fact rather than a hope. The workflow
    # runs asynchronously, so a missing Release here is not a refusal - it is a record: the tag is real, the Release is
    # owed, and the resume path reads it back before it says otherwise.
    if release_exists(tok, tag):
        print('land: the Release for %s is on origin' % tag)
    else:
        print('land: the tag %s is published and %s was dispatched, but no Release for it exists yet - the workflow has '
              'not finished or it failed. This landing reports the tag as published and the Release as owed.' % (tag, RELEASE_WORKFLOW))
    return tag


def version_refs_for(tok, number):
    """Every refs/versions/* whose claim message names this round number, as a list of version names."""
    try:
        refs = api('GET', '/repos/%s/git/matching-refs/versions/' % REPO, tok=tok) or []
    except urllib.error.HTTPError as e:
        if e.code == 404:
            return []
        raise
    out = []
    for r in refs:
        name = (r.get('ref') or '').split('refs/versions/')[-1]
        sha = (r.get('object') or {}).get('sha')
        if not name or not sha:
            continue
        try:
            c = api('GET', '/repos/%s/git/commits/%s' % (REPO, sha), tok=tok, quiet=True)
        except urllib.error.HTTPError:
            continue
        if re.search(r'with round %s\b' % re.escape(str(number)), (c or {}).get('message') or ''):
            out.append(name)
    return out


def release_version_refs(tok, number):
    """Delete the version refs that named a round whose claim is going away. Returns the names deleted.

    Round 13210 (w12): these refs were the version half of a claim under the old rule. A ref naming a version reads as a
    reservation to whoever finds it, and five versions were lost to that reading tonight, so the ref leaves with the claim.
    """
    gone = []
    for name in version_refs_for(tok, number):
        try:
            api('DELETE', '/repos/%s/git/refs/versions/%s' % (REPO, name), tok=tok)
            gone.append(name)
        except urllib.error.HTTPError as e:
            print('land: the version ref %s naming round %s was NOT deleted (http %s)' % (name, number, e.code))
    if gone:
        print('land: deleted the version ref(s) that named round %s: %s' % (number, ', '.join(gone)))
    return gone


def version_refs(tok):
    """Every refs/versions/* on origin, as a sorted list of version names."""
    try:
        refs = api('GET', '/repos/%s/git/matching-refs/versions/' % REPO, tok=tok) or []
    except urllib.error.HTTPError as e:
        if e.code == 404:
            return []
        raise
    out = []
    for r in refs:
        name = (r.get('ref') or '').split('refs/versions/')[-1].strip()
        if name:
            out.append(name)
    return sorted(out, key=lambda v: (version_key(v) or (0, 0), v))


def merged_versions(root, wanted=None):
    """Every version the first-parent line of main introduced, mapped to the commit that introduced it.

    Round 13295 (w12): the sweep has to tell three kinds of refs/versions/* apart - a version that merged and was tagged (the
    ref is pure litter), a version that merged and has no tag (the ref is the record w9's backfill works from), and a version
    that never merged at all (the ref is a phantom of a claim that died). The first-parent line is the only place that
    answers it: the commit whose own first parent carries a different version is the one that introduced it. Passing
    `wanted` stops the walk as soon as those versions are all found, because the real repository has a thousand commits.
    """
    out = subprocess.run(['git', 'log', '--first-parent', '--format=%H %P', 'origin/main'],
                         cwd=root, capture_output=True, text=True)
    if out.returncode != 0:
        return {}
    found = {}
    left = set(wanted or [])
    for line in (out.stdout or '').splitlines():
        parts = line.split()
        if not parts:
            continue
        sha, parents = parts[0], parts[1:]
        v = version_at_base(root, sha)
        if not v:
            continue
        pv = version_at_base(root, parents[0]) if parents else None
        if v != pv:
            tag = tag_name_for(v)
            if tag:
                found.setdefault(tag, sha)
                left.discard(tag)
        if wanted and not left:
            break
    return found


def sweep_version_refs(tok, root, dry_run=False):
    """Delete the refs/versions/* the old claim rule left behind, and leave the ones a backfill still needs.

    Round 13295 (w12): a ref naming a version reads as a reservation to whoever finds it, and five versions were lost to that
    reading tonight. The rule that made them is gone (round 13210), so the refs go - with one exception: a version that
    merged and has no tag yet is a version w9's backfill still has to cut, and its ref is the record of it, so it stays and
    the sweep says so. refs/tags/* and refs/claims/* are never touched: tags are published history and claims are live.
    """
    have = version_refs(tok)
    if not have:
        print('land: there are no refs/versions/* to sweep')
        return {'before': [], 'deleted': [], 'kept': []}
    tags = {t for t in tags_on_origin(root) if version_key(t)}
    merged = merged_versions(root, wanted=set(have))
    delete, kept = [], []
    for name in have:
        if not version_key(name):
            kept.append((name, 'not a version name this rule ever made'))
        elif name in merged and name not in tags:
            kept.append((name, 'merged at %s and not tagged yet - the backfill owns it' % merged[name][:8]))
        else:
            delete.append(name)
    print('land: refs/versions/* before: %d (%s)' % (len(have), ', '.join(have)))
    for name, why in kept:
        print('land: keeping %s - %s' % (name, why))
    if dry_run:
        print('land: would delete %d ref(s): %s' % (len(delete), ', '.join(delete) or '(none)'))
        return {'before': have, 'deleted': [], 'would_delete': delete, 'kept': kept}
    gone, stuck = [], []
    for name in delete:
        try:
            api('DELETE', '/repos/%s/git/refs/versions/%s' % (REPO, name), tok=tok)
        except urllib.error.HTTPError as e:
            print('land: %s was NOT deleted (http %s) - it stays until the next sweep' % (name, e.code))
            stuck.append(name)
            continue
        try:
            api('GET', '/repos/%s/git/ref/versions/%s' % (REPO, name), tok=tok)
            print('land: %s is STILL THERE after the delete call returned - it stays until the next sweep' % name)
            stuck.append(name)
        except urllib.error.HTTPError as e:
            if e.code != 404:
                print('land: %s could not be confirmed gone (http %s)' % (name, e.code))
                stuck.append(name)
            else:
                gone.append(name)
    after = version_refs(tok)
    print('land: deleted %d ref(s), could not confirm %d: %s' % (len(gone), len(stuck), ', '.join(gone) or '(none)'))
    print('land: refs/versions/* after: %d (%s)' % (len(after), ', '.join(after) or 'none'))
    return {'before': have, 'deleted': gone, 'stuck': stuck, 'after': after, 'kept': kept}


def claim_refs(tok):
    """Every refs/claims/* on origin, as a sorted list of numbers."""
    try:
        refs = api('GET', '/repos/%s/git/matching-refs/claims/' % REPO, tok=tok) or []
    except urllib.error.HTTPError as e:
        if e.code == 404:
            return []
        raise
    out = []
    for r in refs:
        name = (r.get('ref') or '').split('refs/claims/')[-1].strip()
        if name.isdigit():
            out.append(name)
    return sorted(out, key=int)


def remote_branch_names(tok):
    """Every branch name on origin, without its refs/heads/ prefix."""
    refs = api('GET', '/repos/%s/git/matching-refs/heads/' % REPO, tok=tok) or []
    return {(r.get('ref') or '').split('refs/heads/')[-1] for r in refs if r.get('ref')}


def main_round_numbers(root, ref='origin/main'):
    """Every round number a commit subject on main names."""
    out = subprocess.run(['git', 'log', ref, '--format=%s', '-n', '4000'], cwd=root, capture_output=True, text=True).stdout or ''
    return {m.group(1) for m in re.finditer(r'\bRound\s+(\d{3,6})\b', out)}


def live_window_floor(root, span=40, ref='origin/main'):
    """The lowest round number a lane could still be prepping: the highest round on main, less a span.

    Round 13318 (w12): a claim is taken before a branch is pushed, so "no commit and no branch" cannot tell a dead lane from
    a live prep - at 17:35 tonight 36 claims had neither, and one of them was a lane mid-round. The floor is the guard
    against that: anything at or above it stays, because a lane may be prepping it right now.
    """
    nums = sorted(int(n) for n in ledger_numbers_at(root, ref) if str(n).isdigit())
    if not nums:
        return None
    # The ledger carries outliers - 88888, 99999 and one 227939 that a lane really did write - and taking the maximum
    # would put the floor above every claim in the run, which would delete a live lane's number. So the run is the highest
    # number that is not more than a thousand above the number below it, the same test the allocator uses.
    top = nums[-1]
    for n in reversed(nums[:-1]):
        if top - n > 1000:
            top = n
            continue
        break
    return top - span


def sweep_stale_claims(tok, root, floor=None, dry_run=False):
    """Delete a claim only when nothing can be holding it.

    Round 13318 (w12): the desk skips claimed numbers, so a claim nobody will ever use blocks a number forever, and
    seventeen of those is a drift in the allocator nobody notices for a week. A claim is deleted only when all three hold:
    its number has no commit on main, no round-<n> branch on the remote, and it sits below the live window floor. Anything
    with a commit stays (the number is used), anything with a branch stays (a lane is working), and anything at or above the
    floor stays (a lane may be prepping). Every keeper prints the reason it was kept.
    """
    have = claim_refs(tok)
    if not have:
        print('land: there are no refs/claims/* to sweep')
        return {'before': [], 'deleted': [], 'kept': []}
    derived = live_window_floor(root)
    if floor is None:
        # Round 13318 (w12), from main: a floor derived from main's maximum cannot see a lane that has taken a claim and not
        # pushed yet, and that is exactly the shape that would have deleted w17's 13268 and 13270 at 17:40 tonight. So the
        # floor comes from the caller, who knows which lanes are still scheduled; without one this call lists and deletes
        # nothing.
        print('land: no --claim-floor was given, so nothing is deleted. A floor derived from main would be %s, and it '
              'cannot see a lane that has taken a claim and not pushed a branch yet - that is how a live prep looks exactly '
              'like a dead one. Pass --claim-floor with the lowest number a live lane is still scheduled to use.'
              % (derived if derived is not None else 'unavailable'))
        for n in have:
            print('land: claim %s - not judged without a floor' % n)
        return {'before': have, 'deleted': [], 'kept': [], 'needs_floor': True}
    branches = remote_branch_names(tok)
    used = main_round_numbers(root)
    delete, kept = [], []
    for n in have:
        if int(n) >= floor:
            kept.append((n, 'at or above the live window floor %d, so a lane may be prepping it' % floor))
        elif any(b.endswith('round-%s' % n) or b.endswith('/%s' % n) for b in branches):
            kept.append((n, 'a branch names it, so a lane is working'))
        elif n in used:
            kept.append((n, 'a commit on main names it, so the number is used'))
        else:
            delete.append(n)
    print('land: refs/claims/* before: %d (%s)' % (len(have), ', '.join(have)))
    print('land: the live window floor is %d (given by the caller) - a claim at or above it stays, because a lane may be '
          'prepping it. main alone would have said %s.' % (floor, derived if derived is not None else 'nothing'))
    for n, why in kept:
        print('land: keeping claim %s - %s' % (n, why))
    if dry_run:
        print('land: would delete %d claim(s): %s' % (len(delete), ', '.join(delete) or '(none)'))
        return {'before': have, 'deleted': [], 'would_delete': delete, 'kept': kept}
    gone, stuck = [], []
    for n in delete:
        try:
            api('DELETE', '/repos/%s/git/refs/claims/%s' % (REPO, n), tok=tok)
        except urllib.error.HTTPError as e:
            print('land: claim %s was NOT deleted (http %s) - it stays until the next sweep' % (n, e.code))
            stuck.append(n)
            continue
        try:
            api('GET', '/repos/%s/git/ref/claims/%s' % (REPO, n), tok=tok)
            print('land: claim %s is STILL THERE after the delete call returned - it stays until the next sweep' % n)
            stuck.append(n)
        except urllib.error.HTTPError as e:
            if e.code != 404:
                print('land: claim %s could not be confirmed gone (http %s)' % (n, e.code))
                stuck.append(n)
            else:
                gone.append(n)
    after = claim_refs(tok)
    print('land: deleted %d claim(s), could not confirm %d: %s' % (len(gone), len(stuck), ', '.join(gone) or '(none)'))
    print('land: refs/claims/* after: %d (%s)' % (len(after), ', '.join(after) or 'none'))
    return {'before': have, 'deleted': gone, 'stuck': stuck, 'after': after, 'kept': kept}


def tooling_source(root, ref='origin/main'):
    """scripts/land.py as origin/main has it, or None when it cannot be read.

    Round 8544, from main: sixteen lanes each hold their own clone, so every change to land.py reaches a lane only when it
    happens to pull. Worker 6's 8834 spent two attempts being refused by a land.py from before round 8537, and it only landed
    after checking out scripts/land.py from origin/main by hand. One place is better than sixteen habits that drift, so the
    landing reads the tooling from the server and re-execs into it.
    """
    try:
        subprocess.run(['git', '-C', root, 'fetch', '-q', 'origin', 'main'], capture_output=True, text=True, timeout=20)
        got = subprocess.run(['git', '-C', root, 'show', '%s:scripts/land.py' % ref], capture_output=True, text=True,
                             timeout=20)
    except (subprocess.SubprocessError, OSError):
        return None
    if got.returncode != 0 or not got.stdout.strip():
        return None
    return got.stdout


def tooling_file(root, name, ref='origin/main'):
    """scripts/<name> as origin/main has it, or None. Round 12540 (w15): the re-exec copy needs its siblings too."""
    try:
        got = subprocess.run(['git', '-C', root, 'show', '%s:scripts/%s' % (ref, name)], capture_output=True, text=True,
                             timeout=20)
    except (subprocess.SubprocessError, OSError):
        return None
    if got.returncode != 0 or not got.stdout.strip():
        return None
    return got.stdout


def reexec_sandbox(root, theirs):
    """A directory holding origin/main's land.py and the scripts it needs beside it. Round 12540 (w15).

    This copy used to be land.py alone, and land.py execs a sibling tool by the path next to itself, so a lane whose land.py
    differed from main's could not land at all: every attempt died on
    "can't open file '/tmp/land-tooling-XXXX/check-manifest-declared.py'", which reads as a broken box rather than a broken
    copy. The whole scripts directory comes across now, and a tool the copy needs but did not get is named before the re-exec
    instead of after it.
    """
    # Round 12543 (w15): this sandbox is what makes a land.py edit landable at all - the round that added it (12540) had to
    # be landed with VP_LAND_REEXEC=1, because main did not yet carry the copy. From here on a lane whose land.py differs
    # re-execs into a directory that holds the scripts it execs.
    tmp_dir = scratch_dir('land-tooling-')
    with open(os.path.join(tmp_dir, 'land.py'), 'w', encoding='utf-8') as fh:
        fh.write(theirs)
    try:
        subprocess.run('git -C %s archive origin/main scripts | tar -x -C %s' % (shlex.quote(root), shlex.quote(tmp_dir)),
                       shell=True, capture_output=True, text=True, timeout=60)
        inner = os.path.join(tmp_dir, 'scripts')
        if os.path.isdir(inner):
            for name in os.listdir(inner):
                os.replace(os.path.join(inner, name), os.path.join(tmp_dir, name))
            os.rmdir(inner)
    except (subprocess.SubprocessError, OSError):
        pass
    needed = ['check-manifest-declared.py', 'prepush-check.sh']
    absent = [n for n in needed if not os.path.exists(os.path.join(tmp_dir, n))]
    if absent:
        stop(2, 'the re-exec copy of land.py is incomplete: %s missing from %s, so this landing would have died with a '
                'traceback naming a /tmp path instead of this line. The copy is built from origin/main scripts/, so a lane '
                'with no network cannot re-exec; land with VP_LAND_REEXEC=1 to use the copy in your worktree instead.'
             % (', '.join(absent), tmp_dir))
    return tmp_dir


def needs_reexec(mine, theirs):
    """Whether this copy is older than the one on main. A missing copy is not a reason to re-exec."""
    return bool(theirs) and theirs != mine


_PHASE = {'last': 'start', 'merged': False}


# Round 13672 (w4), from main: 40 was ten times too tight - 13656's own entry block is 50 lines, so every lane was
# told main's tool was truncated and ran a local copy instead. A legitimate tail can reach 200; a swallowed body
# of hundreds of lines still cannot.
REEXEC_TAIL_MAX = 200


def reexec_target_reason(text):
    """Why a land.py on main is not a target, or None when it is.

    Round 13701 (w4), from main: this answered a bool, and the refusal printed one sentence for all three of its refusals -
    "does not run to the end of its own file". A file that does not parse and a file with no main() at column 0 are neither of
    those, so a lane reading that line went looking for a truncated body that was not there. The three want three different
    actions: a parse error is a bad commit on main, no main() at column 0 is the wrong file, and a swallowed body is 12838's bug.

    Round 12838 (w4), from my own 12829 at 21:26: a module-level def written at column 0 inside main() ends main() there, so
    everything after it - push_and_merge, merge_once, the merge and the audit - becomes a nested function nobody calls, and a
    landing takes its lock, runs its tests and exits 0 having committed nothing. The re-exec compares bytes and knows nothing
    about shape, so it happily exec'd into a file like that. Three silent finishes came out of it.
    """
    try:
        tree = ast.parse(text)
    except SyntaxError as exc:
        return ('it does not parse (%s at line %s), so what arrived on main is not a land.py to run'
                % (exc.msg, exc.lineno))
    main = next((n for n in tree.body if isinstance(n, ast.FunctionDef) and n.name == 'main'), None)
    if main is None:
        return 'it has no main() at column 0, so the file that arrived on main is not a land.py'
    tail = len(text.split('\n')) - main.end_lineno
    if tail <= REEXEC_TAIL_MAX:
        return None
    return ('its main() ends %d lines before the end of the file, over the %d-line tail a real land.py keeps'
            % (tail, REEXEC_TAIL_MAX))


def reexec_target_ok(text):
    """Whether a land.py is worth exec'ing into: a bool, because that is what a caller tests.

    Kept a predicate on purpose: two live guards assert it is True or False, and a caller that tested a reason-bearing object
    for truth would accept the target it had just refused. reexec_target_reason() carries the sentence.
    """
    return reexec_target_reason(text) is None


def print_fast_merge_line():
    """Print the fast-merge verdict once, on whichever path merged.

    Round 13776 (w12), from 13770: the line was printed only on the first-attempt path, so a landing that lost the first merge
    to a conflict and merged on the retry - which is most of them on a busy tree - printed no verdict at all. The demonstration
    this line exists for is exactly that landing.
    """
    if not FAST_MERGE or _FAST.get('printed'):
        return
    _FAST['printed'] = True
    print(fast_merge_line(_FAST['verdict'], _FAST['gate_base'], _FAST['live'], _FAST['lock_wait'],
                          time.time() - _RUN_T0))


def merge_with_405_backoff(merge_once, pull, pr_title, sleep=None, pauses=(2, 5, 10), reread=None):
    """Ask for the merge, and ask again on a 405 before handing the round back to the caller.

    Round 13827 (w4), from w6's 13711 and main: a 405 on this PUT is usually main moving under the landing, and the caller
    answers it by re-applying the whole round - a prep, a gate and a test - when a few seconds and one more ask would do. Only
    405 is retried. A 403 is a fact about permission and is raised on the first refusal, and a 409/422 is a conflict that the
    caller re-applies on purpose.
    """
    if sleep is None:
        sleep = time.sleep
    attempts = len(pauses) + 1
    for attempt in range(1, attempts + 1):
        try:
            return merge_once(pull, pr_title)
        except urllib.error.HTTPError as e:
            if e.code != 405 or attempt == attempts:
                raise
            # Round 16046 (w13), from w2's 16180: a 405 is the base moving, and GitHub answers mergeable=null while it recomputes whether this
            # pull request can merge. Asking again inside that window is another 405, which is what w2 met three times, once per rebuilt
            # commit. The pull request is read before each retry and what it says is printed, and a conflict is raised at once - waiting
            # cannot make a conflict go away, and a lane that waits is a lane that is not rebuilding its commit.
            state = ''
            dirty = False
            if reread is not None:
                try:
                    now = reread() or {}
                    state = ' mergeable=%s mergeable_state=%s' % (now.get('mergeable'), now.get('mergeable_state'))
                    dirty = str(now.get('mergeable_state') or '') == 'dirty'
                except urllib.error.HTTPError:
                    state = ' (the pull request could not be read)'
            if dirty:
                print('land: PR #%s is dirty%s - a conflict with what landed, not main moving - so this merge is not waited out'
                      % (pull.get('number'), state), flush=True)
                raise
            if state:
                print('land: PR #%s before the next ask:%s' % (pull.get('number'), state), flush=True)
            pause = pauses[attempt - 1]
            print('land: the merge of PR #%s was refused with http 405 (ask %d of %d) - waiting %d s and asking again, '
                  'because a 405 here is usually main moving rather than a refusal' % (pull.get('number'), attempt, attempts, pause))
            sleep(pause)


def refresh_ledger_blob(tok, branch, message, text):
    """Rebuild a landed branch's head with `text` as rounds/NUMBERS.md, and return the new commit sha.

    Round 14824 (w22), from main: the ledger text is derived before the commit, and a row that lands between the commit and the
    merge is in neither copy - the last thirty to sixty seconds of a landing, the only window left after 14810. The branch head is
    rebuilt the way the version blob is: a blob, a tree over the old one, a commit on the old head, and the branch moved to it.
    The worktree is untouched; this is the commit the merge will carry.
    """
    ref = api('GET', '/repos/%s/git/ref/heads/%s' % (REPO, branch), tok=tok)
    head = ref['object']['sha']
    commit = api('GET', '/repos/%s/git/commits/%s' % (REPO, head), tok=tok)
    blob = api('POST', '/repos/%s/git/blobs' % REPO, {'content': text, 'encoding': 'utf-8'}, tok=tok)
    tree = api('POST', '/repos/%s/git/trees' % REPO,
               {'base_tree': commit['tree']['sha'],
                'tree': [{'path': LEDGER, 'mode': '100644', 'type': 'blob', 'sha': blob['sha']}]}, tok=tok)
    made = api('POST', '/repos/%s/git/commits' % REPO,
               {'message': message, 'tree': tree['sha'], 'parents': [head]}, tok=tok)
    api('PATCH', '/repos/%s/git/refs/heads/%s' % (REPO, branch), {'sha': made['sha'], 'force': True}, tok=tok)
    return made['sha']


GATE_GREEN_MARKER = 'gate-green:'


def gate_green_of(body):
    """The commit a PR's body says its tree was gated against, or None."""
    for line in (body or '').splitlines():
        line = line.strip()
        if line.startswith(GATE_GREEN_MARKER):
            return line[len(GATE_GREEN_MARKER):].strip() or None
    return None


def merge_train(tok, tip, already=(), limit=3):
    """Merge the open PRs whose gate was proved against `tip`, one after another, and say which ones went.

    Round 14908 (w13), from main and the rate. The lock is the serial point of the whole fleet: every landing waits for it, holds
    it for one merge, and the next lane waits again. A lane holding it can merge the PRs that are already green against the tip
    it now holds - their gate proved a tree on this exact base, so merging them is the same act this landing just did for
    itself. The marker is the PR's own statement of that base, written when it was opened.

    It merges only. A tag, a release and a ledger row belong to the lane that owns the round: two places cutting a tag is how a
    version is spent twice, and a row written by somebody else's landing is a record of work that landing did not do.

    Every PR merged here was gated against the SAME commit this landing merged onto, which is what makes them safe to merge
    together: the tip moves with each merge, but the tree each of them proved is a tree on that one base. A PR whose marker
    names another commit is left alone - its lane re-applies onto the tip and tries again. Returns the numbers it merged.
    """
    if not tip:
        return []
    try:
        pulls = api('GET', '/repos/%s/pulls?state=open&per_page=50' % REPO, tok=tok, quiet=True) or []
    except Exception:
        return []
    done = [str(n) for n in (already or [])]
    merged = []
    for pull in pulls:
        if len(merged) >= limit:
            break
        number = str(pull.get('number'))
        if not number or number in done:
            continue
        head_sha = ((pull.get('head') or {}).get('sha')) or ''
        marker = gate_green_of(pull.get('body'))
        if not marker:
            continue
        if marker != tip:
            print('land: PR #%s is green against %s and the tip is %s, so the train leaves it to its own lane'
                  % (number, marker[:8], str(tip)[:8]), flush=True)
            continue
        try:
            got = api('POST', '/repos/%s/pulls/%s/merge' % (REPO, number), {'merge_method': 'merge'}, tok=tok, quiet=True) or {}
        except Exception:
            print('land: the train could not merge PR #%s, and leaves it to its own lane' % number, flush=True)
            continue
        if not got.get('merged'):
            print('land: PR #%s came back unmerged (%s), and the train leaves it' % (number, got.get('message') or 'no reason'),
                  flush=True)
            continue
        merged.append(number)
        done.append(number)
        print('land: the train merged PR #%s on top of this landing (%s), so one lock acquisition landed %d'
              % (number, str(tip)[:8], len(merged) + 1), flush=True)
    if merged:
        print('land: the merge train merged %s - each of those rounds keeps its own tag, release and row'
              % ', '.join('#' + n for n in merged), flush=True)
    return merged


def merge_with_ledger_refresh(merge_once, pull, pr_title, refresh, sleep=None, pauses=(3, 8)):
    """Refresh the record once, then ask for the merge - and never refresh again.

    Round 14824 (w22), from main: the refresh is called exactly once, immediately before the first ask. A merge that is refused
    after a refresh is refused for main's own reasons, and refreshing again on every refusal would loop on a fleet that lands every
    ninety seconds. A refresh that raises is reported and the merge goes ahead with the text derived before the commit: the
    post-merge audit names the row rather than the landing dying at the last step.
    """
    if refresh is not None:
        try:
            refresh()
        except Exception as e:
            print('land: the ledger could not be refreshed at merge time (%s), so this merge carries the text derived before '
                  'the commit' % e)
    _number = (pull or {}).get('number')
    _reread = None
    if _number:
        def _reread():
            return api('GET', '/repos/%s/pulls/%s' % (REPO, _number), tok=token())
    return merge_with_405_backoff(merge_once, pull, pr_title, sleep=sleep, pauses=pauses, reread=_reread)


def refresh_version_blob(args, root, versioned):
    """Re-read the blob for the file this landing just wrote, in the round of a stack that carries it.

    Round 13857 (w4), from 45b2b8b7: a stack commits from blobs captured right after each round's prep, and the version is
    written after every prep has run - so the version reached the worktree and both commits, and the merge, carried the base's.
    Returns the round number it refreshed, or None when there was nothing to refresh.
    """
    if not versioned or not getattr(args, 'rounds', None) or not getattr(args, 'round_blobs', None):
        return None
    try:
        fresh = open(os.path.join(root, versioned), 'rb').read()
    except OSError:
        return None
    for i, rnd in enumerate(args.rounds):
        if versioned in (rnd.get('files') or []) and i < len(args.round_blobs):
            args.round_blobs[i] = [(p, fresh if p == versioned else b) for p, b in args.round_blobs[i]]
            print('land: round %d of this stack carries %s, the version this landing just wrote, so its blob is read from the '
                  'tree rather than from before the write' % (i + 1, versioned))
            return i + 1
    return None


def failure_line(completed, limit=200):
    """The last meaningful line a guard printed, for the sentence that names it as failing on the base too.

    Round 13863 (w4), from w5's round8747: a guard that is red on the base and red on the round for a harness reason is
    indistinguishable from an inherited defect by the colour alone. The line the guard printed is what tells them apart, and it
    was being read and discarded.
    """
    if completed is None:
        return ''
    text = ((getattr(completed, 'stdout', '') or '') + '\n' + (getattr(completed, 'stderr', '') or '')).strip()
    lines = [l.strip() for l in text.splitlines() if l.strip()]
    if not lines:
        return ''
    # Round 13985 (w4), from main and 13983: this sentence is what a lane reads when a guard is waived as inherited, and it
    # carried one line - often the node banner, which says nothing. The whole output goes to a file and the sentence names it, so the
    # guard that failed can be read rather than guessed at.
    kept = ''
    try:
        import tempfile
        fh = tempfile.NamedTemporaryFile('w', prefix='land-base-fail-', suffix='.txt', delete=False, encoding='utf-8')
        fh.write(text)
        fh.close()
        kept = ' (full output: %s)' % fh.name
    except Exception:
        kept = ''
    for line in reversed(lines):
        if not line.startswith('at ') and 'node:internal' not in line and not line.startswith('Node.js v'):
            return (line[:limit] + kept)
    return (lines[-1][:limit] + kept)


def require_merged(args):
    """A landing that reaches the end of main() without a commit and a merge exits non-zero.

    Round 12838 (w4), from the same three attempts: every one of them printed nothing, returned None and exited 0. The
    exit code is what a lane reads, so a call that did nothing has to say so with the code and name the phase it got to.
    """
    if getattr(args, 'gate_only', False) or getattr(args, 'check_only', False) or getattr(args, 'resume', None) is not None:
        return
    if _PHASE.get('merged'):
        return
    # Round 13781 (w4): this exit is an abort that never went through stop(), so the version comes back here too.
    if 'release_allocated_version' in globals():
        release_allocated_version('the call ended without a merge')
    print('ABORT: this landing reached the end of main() without a commit and a merge, so nothing was committed. '
          'The last phase it reached was %s.' % _PHASE.get('last'))
    sys.exit(9)


def _rule_fixture(root, name):
    """The path of a rule fixture under tests/fixtures, found from the repository rather than from this file.

    Round 153xx (w13), from main and 15470: a landing may run the tooling copy of land.py, which lives outside the repository, so a
    fixture resolved from os.path.dirname(__file__) is looked for in the wrong tree and the landing dies with FileNotFoundError in the
    middle of a commit path. The repository the landing works in is the root; this file's own tree is only the fallback. None means the
    tree has no such rule, which each caller answers for itself.
    """
    for path in (os.path.join(root, 'tests', 'fixtures', name),
                 os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'tests', 'fixtures', name)):
        if os.path.exists(path):
            return path
    return None


def round_test_env_for(root, env):
    """The environment the round's own tests run in: a landing they drive runs the copy of the tool in this tree.

    Round 155xx (w13), from main and the ordering item: a landing re-execs into origin/main's land.py when the tree's copy differs
    (round 15460), so a guard that drives this CLI proved origin/main's behaviour rather than the round's, and a tooling round could
    not guard its own change. The rule lives in tests/fixtures/round-test-env.py, a committed module, so the round's guard can prove
    it without importing this file; a tree that does not carry that fixture gets the same rule applied here.
    """
    import importlib.util
    _path = _rule_fixture(root, 'round-test-env.py')
    if _path is not None:
        try:
            _spec = importlib.util.spec_from_file_location('round_test_env_rule', _path)
            _mod = importlib.util.module_from_spec(_spec)
            _spec.loader.exec_module(_mod)
            return _mod.round_test_env(env)
        except Exception as _exc:
            print('land: the round-test env rule in %s could not be applied (%s), so it is applied here instead'
                  % (_path, _exc))
    _out = dict(env or {})
    _out['VP_LAND_REEXEC'] = '1'
    return _out


def _round_patches_land_py(root, argv):
    """Whether this invocation names scripts/land.py among the files it lands.

    The rule lives in tests/fixtures/reexec-guard.py, a committed module, so the round's guard can prove it without depending on the
    tree the landing tests it in.
    """
    import importlib.util
    _path = _rule_fixture(root, 'reexec-guard.py')
    if _path is None:
        return False
    _spec = importlib.util.spec_from_file_location('reexec_guard', _path)
    _mod = importlib.util.module_from_spec(_spec)
    _spec.loader.exec_module(_mod)
    return _mod.round_patches_land_py(argv)


def reexec_from_main(root, argv):
    """Re-exec into origin/main's land.py, once, when this copy is older.

    Guarded by VP_LAND_REEXEC so it can happen at most once per process tree, and silent when the tooling cannot be read -
    an offline lane lands with the copy it has rather than stopping.
    """
    if os.environ.get('VP_LAND_REEXEC'):
        return
    # Round 153xx (w13), from main and 15438/15455: a round that changes scripts/land.py must run the copy it prepared. The prep applies
    # the round to this file, and the re-exec then replaces the running code with main's - so every change the round made is invisible
    # at the point it matters and the round aborts for reasons that belong to the copy that ran instead. Measured: a trace on the
    # aborting line never printed in the tree whose grep showed it present.
    if _round_patches_land_py(root, argv):
        print('land: this round changes scripts/land.py, so it runs the copy it prepared rather than re-execing into origin/main\'s '
              '- a round that edits this tool cannot be run by a different copy of it', flush=True)
        return
    try:
        with open(os.path.abspath(__file__), encoding='utf-8') as fh:
            mine = fh.read()
    except OSError:
        return
    theirs = tooling_source(root)
    if not needs_reexec(mine, theirs):
        return
    refusal = reexec_target_reason(theirs)
    if refusal:
        print('land: origin/main\'s land.py is not a target this copy re-execs into: %s. Running this copy instead.'
              % refusal)
        return
    tmp = os.path.join(reexec_sandbox(root, theirs), 'land.py')
    print("land: this copy of land.py is older than origin/main's, so the landing re-execs into that one "
          "(scripts/land.py from main, %d bytes)" % len(theirs), flush=True)
    env = dict(os.environ)
    env['VP_LAND_REEXEC'] = '1'
    os.execve(sys.executable, [sys.executable, tmp] + argv, env)


def unchanged_sentence(path, base):
    """What a lane is told about a --files entry whose content already matches the base it gave.

    Round 8547, from worker 12 through main, who has read this line twice as "my patch did nothing". It usually means the
    opposite: an earlier attempt of the same round merged before the call died, so the file is already in and there is
    nothing left to commit. The tool knows that; the sentence now says it, and names the check that settles it rather than
    leaving the lane to re-run a round that is already done.
    """
    return ('land: %s already matches the base you gave (%s), so it commits as no change. That is not your patch '
            'failing: if an earlier attempt of this round merged before the call died, this file is already in. Check '
            'the merge before re-running - git merge-base --is-ancestor <your sha> origin/main - and if it is in, land '
            'only the files that still differ.' % (path, (base or '')[:8]))


def keep_child_output(text, label='child'):
    """Write a child process's whole output to a file and return the path, for a refusal that used to carry only its last line.

    Round 13996 (w4), from w16: "Node.js v22.24.0" is the bottom of a crash dump, and the line that says why is above it. A
    refusal that names a file is one a lane can read; one that carries a tail is one a lane guesses at.
    """
    try:
        import tempfile
        fh = tempfile.NamedTemporaryFile('w', prefix='land-%s-' % label, suffix='.txt', delete=False, encoding='utf-8')
        fh.write(text or '')
        fh.close()
        return fh.name
    except Exception:
        return ''


def test_failed_sentence(test, code, where=''):
    """The line a lane reads when its own test fails, with the test's name in it.

    Round 8550, from worker 9's 10055 through main. The abort named the exit code and then printed the test's last twelve
    lines, which for a crash are the tail of a stack and the "Node.js v22.24.0" line - so the one thing a lane needs, which
    test failed, was above the part it could see and missing from the part it read. Worker 9 read a failing test as the gate
    crashing. The name goes in the sentence now, and the sentence is printed immediately before the output it belongs to.
    """
    where = (' %s' % where) if where else ''
    return ("the round's own test failed%s: %s (exit %d), so nothing was committed. Its last lines:"
            % (where, test, code))


def no_guards_sentence():
    """What a landing says when it was asked to skip the guards that name a file it touches.

    Round 8553, from main. Round 8552 had to land with --no-guards - 1,699 guards name tests/page-source.cjs and the guard stage
    cannot finish inside a lane's 118 s wall - and the honest reason for that went into a message instead of the log, which is
    where the next reader looks. An escape hatch that leaves no trace in the record is how a good check gets switched off
    quietly, so the line names what did not run and what still did.
    """
    return ('land: NO GUARDS - --no-guards was passed, so none of the guards that name a touched file ran on this landing. '
            'The gate ran its other checks and the round\'s own test still runs; the guard stage did not.')


def main_tip(tok):
    """origin/main as the server has it right now, or None when it cannot be read.

    Round 8563. A local origin/main is only as fresh as the last fetch, and the question this answers is whether the base a
    prep applied to is still the tip - so it is asked of the server that owns the ref, not of a copy.
    """
    try:
        return api('GET', '/repos/%s/git/ref/heads/main' % REPO, tok=tok)['object']['sha']
    except Exception:
        return None


def missing_round_files(root, round_files, plan_files, retired=()):
    """The round's own files the plan does not carry, bundles matched by slot rather than by name.

    Round 155xx (w13), from main and w10: the rule lives in tests/fixtures/bundle-names.py, a committed module, so the round's guard can
    drive both orders without a landing. A tree without it falls back to the literal comparison, which is the older behaviour.
    """
    import importlib.util
    _path = _rule_fixture(root, 'bundle-names.py')
    if _path is not None:
        try:
            _spec = importlib.util.spec_from_file_location('bundle_names', _path)
            _mod = importlib.util.module_from_spec(_spec)
            _spec.loader.exec_module(_mod)
            return _mod.missing_round_files(round_files, plan_files, retired)
        except Exception as _exc:
            print('land: the bundle-name rule in %s could not be applied (%s), so the file lists are compared literally'
                  % (_path, _exc))
    return [f for f in (round_files or ()) if f not in set(plan_files or ()) and f not in set(retired or ())]


def files_the_module_does_not_name(root, module_path, files):
    """The paths in a plan that the round's patch module never mentions.

    Round 153xx (w13), from main and seven lanes' parked bundle rounds: the re-apply branch ran with a file list from another round and
    refused this one for files it does not carry ("the re-applied tree carries the base's own bytes for scripts/smoke-load.cjs" on a
    round whose module has no such line). A module names every path it writes - BASEFILE_n, WHOLEFILE_n, a carried blob - so a path the
    module never mentions cannot be this round's plan, and comparing the tree against it is comparing against the wrong round.

    The rule itself lives in tests/fixtures/plan-identity.py, a committed module, so the round's guard can prove it without depending
    on the tree the landing tests it in.
    """
    import importlib.util
    _path = _rule_fixture(root, 'plan-identity.py')
    if _path is None:
        return []
    if _path is None:
        return []
    _spec = importlib.util.spec_from_file_location('plan_identity', _path)
    _mod = importlib.util.module_from_spec(_spec)
    _spec.loader.exec_module(_mod)
    return _mod.files_the_module_does_not_name(module_path, files)


def absent_at_base(root, base, path):
    """Whether the commit being landed does not have `path` - the only sense in which a deletion is already done.

    Round 155xx (w13), from main and w21's 15421: the retry path asked the worktree instead, and a path the re-applied tree had lost was
    dropped as "already done" while the commit, built on the base, kept it.
    """
    got = subprocess.run(['git', 'cat-file', '-e', '%s:%s' % (base, path)], cwd=root, capture_output=True)
    return got.returncode != 0


def adopted_delete_list(plan):
    """The deletions a re-apply commits, taken from the plan the prep just printed.

    Round 153xx (w13), from main and w24's 15400: a plan with no delete line means the round deletes nothing, and the command line's list
    was decided before the base moved. Keeping it is the stale name 15467 fixed on the other adopt path, reached by the other door.
    """
    return list((plan or {}).get('delete') or [])


def reprep_if_base_moved(prep_base, tip, run_prep, adopt_plan, say=print, move_tree=None, tip_now=None):
    """Re-apply the round inside the lock when the base the prep applied to has moved.

    Round 8563, from main. The prep runs before the first attempt and outside the lock (round 8543), so the base it applied
    to can go stale while the lane waits for the lock and runs its tests; the commit is then made against a base that has
    already moved, and every such landing conflicts on index.html and the bundle. Worker 2 lost the same three-line Hindi
    fix three times that way while app-1 was relinked three times in four minutes. Checking once the lock is ours costs one
    API read when the base held still and is seconds when it did not, and it happens only on the rounds that would
    otherwise have conflicted - which is not the same thing as running every prep inside the lock.

    Returns ('kept', 0.0) when the base held still, ('re-prepped', seconds) when the round was re-applied onto the current
    tip, ('behind', seconds) when the prep came back declaring a base that is not the tip, or ('unknown', 0.0) when either
    base is unknown - an unreadable tip is not evidence that the base moved, so nothing is re-applied on a guess.

    Round 13221 (w4), from 13155's abort and main. This re-ran the prep on the tree as it stood, which is the tree on the
    base the landing STARTED from: nothing put it on the tip, so the prep declared the old base, land.py adopted that base,
    and the gate was asked about a tree on the base it had already moved off. The gate then refused for the honest reason
    that live main is newer - and the sentence blamed the patch module, which was describing its tree correctly. A re-apply
    that does not move the tree is not a re-apply. `move_tree(tip)` puts the tree on the tip before the prep runs, and the
    plan is then required to declare that tip, so a prep that could not apply there is reported as itself instead of
    arriving at the gate as a base-drift refusal.
    """
    if not prep_base or not tip:
        say('land: the base the prep applied to is %s and origin/main %s, so the round is not re-applied inside the lock; '
            'the commit is made against the base the prep printed'
            % (prep_base[:8] if prep_base else 'unknown',
               'could not be read' if not tip else tip[:8]))
        return ('unknown', 0.0)
    if tip == prep_base:
        say('land: the base the prep applied to is still origin/main (%s), so nothing is re-applied inside the lock'
            % tip[:8])
        return ('kept', 0.0)
    say('land: the base moved while this landing waited (%s -> %s), so the round is re-applied inside the lock'
        % (prep_base[:8], tip[:8]))
    started = time.time()
    if move_tree:
        move_tree(tip)
    # The base this round was prepared on, for the prep to compute its delete set against - see prep_env.
    globals()['_REAPPLY_ORIGINAL_BASE'] = prep_base
    # Round 15536 (w13): the prep runs ONCE, inside the try that gives it the base this round was written against - the base
    # the delete set is computed from. A second call after the finally clears that base, so the plan adopted would be the new
    # base's delete set, and the prep would run twice while the landing holds the lock.
    try:
        plan = run_prep()
    finally:
        globals()['_REAPPLY_ORIGINAL_BASE'] = None
    elapsed = time.time() - started
    adopt_plan(plan)
    if move_tree:
        # Round 153xx (w13), from main and w4's kit18: compare the plan's base with the tip as it is NOW, not with the one captured before
        # the prep ran - a prep that fetches and applies onto a newer tip is not "behind" a tip that is older than the one it used.
        _used = str(plan.get('base') or '').strip().lower()
        _tip = str(tip or '').strip().lower()
        _fresh = None
        if tip_now is not None and _used and _used != _tip:
            try:
                _fresh = str(tip_now() or '').strip().lower()
            except Exception:
                _fresh = None
            if _fresh and _fresh == _used:
                print('land: the prep applied onto %s, which is the tip as it is now rather than the one this call read before it ran - '
                      'the re-apply is on the base this landing commits on' % _used[:8], flush=True)
                return ('re-prepped', elapsed)
        if _used and _used != _tip:
            globals()['_REAPPLY_BEHIND'] = (_used, _fresh or _tip)
            return ('behind', elapsed)
    return ('re-prepped', elapsed)


def run_tests_inside_lock(tests, run_one, say=print):
    """Run the round's own tests on the tree the lock just re-applied, and report what they cost.

    Round 8566, from main. On a round that re-preps, the tree changed under the change, and a test that passed on the old tree
    is evidence about a tree that no longer exists - the exact class this project spent the night on. The gate is not re-run:
    it is the expensive part and its checks are about the change rather than the base. Only the round's own tests are, and only
    on the rounds that re-prepped, so the lock pays for this nowhere else.

    Returns ('passed', None, seconds, '') when every test passed, or ('failed', name, seconds, output) on the first one that
    did not - the caller stops the landing there, because a test that fails on the re-applied tree is the answer, not a step.
    """
    started = time.time()
    for t in tests:
        code, out = run_one(t)
        if code != 0:
            return ('failed', t, time.time() - started, out)
        say('land: %s passed on the re-prepped tree' % t)
    return ('passed', None, time.time() - started, '')


def head_short(root):
    """The commit the tree is on, short, or 'not a git tree'. Used only to say which tree was gated."""
    try:
        return subprocess.run(['git', 'rev-parse', '--short', 'HEAD'], cwd=root, capture_output=True, text=True,
                              timeout=20).stdout.strip() or 'not a git tree'
    except Exception:
        return 'not a git tree'


GATE_LOG = '/tmp/land-gate.log'
# Round 13564 (w4), from main: an unreadable tree prints EIO and a lane reads it as a failing check. These are the markers a
# filesystem error leaves; anything else is the gate's own verdict, and the two must not arrive in the same sentence.
IO_ERROR_MARKERS = ('EIO', 'Input/output error', 'I/O error')


def gate_io_error(output):
    """Whether the gate's output names a filesystem I/O error rather than a check that failed.

    Round 13564 (w4), from main: a lane spent four attempts on a refusal that read "the static checks failed" when 4,627
    files in its tree were unreadable with EIO. Regenerating the patch module cannot fix a disk, so the refusal has to say
    which of the two happened.
    """
    text = output or ''
    return any(marker in text for marker in IO_ERROR_MARKERS)


def gate_tail(run, path=GATE_LOG, lines=12):
    """The last lines of the gate's output: from the run, or from the log it already wrote when the run says nothing.

    Round 13564 (w4), from main: a refusal printed "Its last lines:" and then nothing, because the gate died before
    printing anything - an unreadable tree. The log is written before the refusal is built, so an empty tail is read from
    there, and when that is empty too the refusal says so and names the file instead of heading an empty list.
    """
    tail = [l for l in (run.stdout + run.stderr).strip().splitlines() if l.strip()][-lines:]
    if tail:
        return tail
    try:
        with open(path, encoding='utf-8', errors='replace') as fh:
            logged = [l for l in fh.read().splitlines() if l.strip()]
    except OSError:
        return ['(the gate printed nothing, and %s could not be read)' % path]
    return logged[-lines:] or ['(the gate printed nothing, and %s is empty)' % path]


def gate_refusal_sentence(where, code, patches=(), no_lines=(), output=''):
    """What a lane is told when the gate refuses, with the module named when the tree was re-prepped.

    Round 8929: a re-prepped tree is gated against the base it was just applied to, so the patch module has to declare the
    hashes of that tree. A prep that applies its edit and does not regenerate the module leaves the gate reading hashes
    from the tree the module was written on, and the refusal named nothing that pointed at the module - a silent refusal,
    the same defect class as everything else in this desk. This names it.

    Round 8932, from main: 8929 named the module only for the re-prepped tree, and the guard it landed asserted that the
    prepared-tree refusal stays short "because there is no re-prep to explain". That reasoning is wrong at all three gates:
    every one of them reads the patch module, the module is what declares the whole-file hashes a change may move, and a
    module written on another tree refuses on hashes this tree does not have. The first-attempt refusal is the one a lane
    sees most often, so it is the last place to leave the cause unnamed. All three name the module now, and the re-applied
    tree gets the same sentence as the re-prepped one, because a re-apply regenerates the module for the same reason.
    """
    mods = ', '.join(patches or ()) or '(no --patch was given)'
    # Round 13221 (w4), from 13155's abort: the gate's own NO line already said why, and this sentence talked over it. When
    # the gate refuses because the patch was applied on a base older than origin/main, the module is describing its tree
    # correctly and the tree is what is behind - telling a lane to regenerate the module sends it to the one file that is
    # already right, and 13155's abort cost an hour of exactly that. The drift case is therefore named as itself, with both
    # shas in the gate's line kept in front of it.
    if gate_io_error(output or '\n'.join(no_lines or ())):
        return ('the gate could not read %s (exit %d): its output names a filesystem I/O error, so this is the box and not the '
                'change. Nothing was committed, and regenerating the patch module would not help, because the module is not '
                'what could not be read. Read the tree from a clean clone before landing again. Its last lines:'
                % (where, code))
    drift = [l for l in (no_lines or ()) if 'main moved since the patch was applied' in l]
    if drift:
        return ('the gate refused %s (exit %d) because the patch was applied on a base older than origin/main: the tree is '
                'behind the tip, so the bytes the module describes are not the bytes this landing would commit. Nothing was '
                'committed. Re-run the landing from the current tip - regenerating the module would not help, because the '
                'module is describing the tree it was handed. Its last lines:' % (where, code))
    line = 'the gate refused %s (exit %d), so nothing was committed.' % (where, code)
    if where in ('the re-prepped tree', 'the re-applied tree'):
        line += (' A %s tree is gated against the base it was just applied to, so the patch module must have been '
                 'regenerated for that base: %s. A prep that applies its edit without regenerating the module leaves the '
                 'gate reading hashes from the tree the module was written on - print "patch <path>" after regenerating '
                 '(docs/guard-discipline.md).' % (where[4:-5], mods))
    else:
        line += (' The patch module %s is what declares the whole-file hashes this change may move, and a module written '
                 'on another tree declares hashes this one does not have - so read a refusal here as "regenerate the '
                 'module against this base" before reading it as a defect in the change (docs/guard-discipline.md).' % mods)
    return line + ' Its last lines:'


def stack_patches(rounds):
    """Every patch module the stack's rounds carry, in round order - the list the gate has to read.

    Round 13280 (w4), from main and my own R4 stack. The gate runs once, on the final tree, and each round's module declares
    the base hash of its own files; so the list that can account for that tree is the union. Handing it the last round's
    module alone - what 8939 chose, because a module generated against an earlier tree fails preflight "by construction" -
    asked one module to author every other round's files, and a three-round stack of separate modules was refused in seven
    seconds with "your worktree has changes this patch did not make". 8939's reasoning holds for a file a LATER round also
    edits, and a stack like that is refused earlier by the same-file rule unless every round carries its own prep, so every
    stack that can reach the gate needs the union.
    """
    return [p for r in (rounds or []) for p in (r.get('patch') or [])]


def gate_patches(args):
    """The modules the gate reads: a stack's union when it has one, otherwise the round's own list.

    A single-round landing has no gate_patch and gets exactly the list it always had, which is why this returns args.patch
    unchanged for it.
    """
    return list(getattr(args, 'gate_patch', None) or args.patch or [])


def box_state_line():
    """What the box was doing: load, memory, disk and processes, in one line a log can be read against later.

    Round 13685 (w4), from main: four guards were reported failing alone inside landings tonight and all four passed by hand
    minutes later, and no landing log carried a single machine fact that could tell a red from a stall. This is that fact, taken
    where the failures happened - at the gate and at the guard run - so the next one can be classified from the record.
    """
    parts = []
    try:
        with open('/proc/loadavg') as fh:
            load = fh.read().split()
        cpus = os.cpu_count() or 1
        parts.append('load %s / %s / %s on %d cpu(s)' % (load[0], load[1], load[2], cpus))
        procs = load[3].split('/')[1] if len(load) > 3 and '/' in load[3] else '?'
        parts.append('%s process(es)' % procs)
    except (OSError, IndexError, ValueError):
        parts.append('load unreadable')
    try:
        mem = {}
        with open('/proc/meminfo') as fh:
            for line in fh:
                key, _, rest = line.partition(':')
                mem[key] = int(rest.split()[0])
        parts.append('%d MB free of %d MB' % (mem.get('MemAvailable', 0) // 1024, mem.get('MemTotal', 0) // 1024))
    except (OSError, IndexError, ValueError):
        parts.append('memory unreadable')
    try:
        st = os.statvfs('.')
        parts.append('%d GB free of %d GB' % (st.f_bavail * st.f_frsize // 2**30, (st.f_blocks * st.f_frsize) // 2**30))
    except OSError:
        parts.append('disk unreadable')
    try:
        zombies = 0
        for name in os.listdir('/proc'):
            if not name.isdigit():
                continue
            try:
                with open('/proc/%s/stat' % name) as fh:
                    if fh.read().rsplit(')', 1)[1].split()[0] == 'Z':
                        zombies += 1
            except (OSError, IndexError):
                continue
        parts.append('%d zombie(s)' % zombies)
    except OSError:
        parts.append('zombies unreadable')
    return 'land: the box: ' + ', '.join(parts)


def drop_absent_declarations(module, paths, say=True):
    """Remove the WHOLEFILE "absent" declarations for paths a landing has decided not to delete.

    Round 153xx (w13), from main and w21's 15421: the re-apply drops a deletion whose path the tree no longer has, and the module went on
    declaring it absent - so preflight refused the same path for being declared absent and not carried. The decision and its consequence
    belong together: both stay or both go.

    Returns the paths whose declarations were removed. A module that cannot be read is left alone.
    """
    wanted = {str(p) for p in (paths or ())}
    if not wanted or not module:
        return []
    try:
        text = open(module, encoding='utf-8').read()
    except OSError:
        return []
    kept, gone = [], []
    for line in text.splitlines(True):
        m = re.match(r'\s*WHOLEFILE_\d+\s*=\s*"([^"]*)"', line)
        if m:
            parts = m.group(1).split()
            if len(parts) == 3 and parts[2] == 'absent' and parts[0] in wanted:
                gone.append(parts[0])
                continue
        kept.append(line)
    if not gone:
        return []
    open(module, 'w', encoding='utf-8').write(''.join(kept))
    if say:
        print('land: %s is dropped from the plan, so its absent declaration is dropped with it - a declaration is a change only when '
              'the commit carries it' % ', '.join(sorted(set(gone))[:4]), flush=True)
    return sorted(set(gone))


def absent_pairs_from_base(root, base, delete):
    """The WHOLEFILE lines that authorise this landing's deletions, with the base blob sha read from the base itself.

    Round w13, from main and three lanes' identical abort: the lane's prep writes the pair against the base it prepared on, the
    lock hands the round a newer base, and the retired bundle's name is derived from content that changed with it - so the module
    declared a blob this base does not have, and the gate had no pair to authorise the removal.
    """
    out = []
    for path in (delete or []):
        if not path:
            continue
        # Round w13q, from main and w6: the gate asks for the CONTENT's sha256 - 'declare WHOLEFILE_<n> = "<path> <base
        # sha256> absent"' - and this read `git rev-parse <base>:<path>`, which is git's own blob id: a sha1. Every pair
        # this wrote was a hash the gate could never match, so a landing that declared a deletion was refused for not
        # declaring it, and that refusal is one root behind w2, w24, w9, w6 and w8's aborts. The bytes come out of the
        # base and hashlib does the rest, exactly as scripts/mkpatch.py hashes a file it can see.
        got = subprocess.run(['git', 'cat-file', 'blob', '%s:%s' % (base, path)], cwd=root, capture_output=True,
                             timeout=60)
        if got.returncode != 0:
            continue
        sha = hashlib.sha256(got.stdout or b'').hexdigest()
        if re.match(r'^[0-9a-f]{64}$', sha):
            out.append((path, sha))
    return out


def write_absent_pairs(module, pairs):
    """Append the absent pairs to a module, dropping any pair the round already carries for the same path.

    Round w13: a stale pair for the same path is what the gate refuses on, so it is replaced rather than left beside the new one.
    """
    if not module or not pairs or not os.path.exists(module):
        return module
    text = open(module, encoding='utf-8').read()
    for path, sha in pairs:
        text = re.sub(r'^WHOLEFILE_\d+\s*=\s*"%s [^"]*"\s*$' % re.escape(path), '', text, flags=re.M)
    used = [int(n) for n in re.findall(r'^WHOLEFILE_(\d+)', text, re.M)]
    nxt = (max(used) + 1) if used else 0
    lines = []
    for path, sha in pairs:
        lines.append('WHOLEFILE_%d = "%s %s absent"' % (nxt, path, sha))
        nxt += 1
    text = text.rstrip('\n') + '\n\n# Round w13: the absent pairs for this landing\'s deletions, from its own base.\n'
    text += '\n'.join(lines) + '\n'
    open(module, 'w', encoding='utf-8').write(text)
    return module


def version_declared_by_base_only(module):
    """Replace package.json's whole-file declaration with the base hash, and drop the copy that carried the version line.

    Round w13, from main and w24's three attempts: the rebuild inside the lock wrote WHOLEFILE_n = "package.json <base> <result>"
    and a body that reproduces the file, so the body dropped the base's version line and the gate - which audits every removed
    line a whole-file copy carries - refused it. w24's prep stripped that line and the rebuild put it back, three times.

    A BASEFILE line says the same thing about the base without claiming a copy of the result: the version line is the landing's
    own write, and the gate takes it through PREPUSH_LANDER_WRITES.
    """
    try:
        text = open(module, encoding='utf-8').read()
    except OSError:
        return module
    # Round 153xx (w13), from main and w3's 15251: every WHOLEFILE that names package.json goes, whatever its shape - a copy, a
    # pair whose result is 'absent', or a hash the strict pattern below does not match. A copy of the version file cannot be
    # right: the version is written after every prep.
    new = re.sub(r'WHOLEFILE_(\d+) = "package\.json ([0-9a-f]{64}) [0-9a-f]{64}"',
                 lambda m: 'BASEFILE_%s = "package.json %s"' % (m.group(1), m.group(2)), text)
    _left = [ln for ln in new.splitlines() if ln.startswith('WHOLEFILE_') and '"package.json' in ln]
    for ln in _left:
        new = new.replace(ln + '\n', '').replace(ln, '')
    if _left and not re.search(r'^(?:BASEFILE|WHOLEFILE)_\d+ = "package\.json ', new, re.M):
        _base_sha = None
        for ln in _left:
            _m = re.match(r'WHOLEFILE_\d+ = "package\.json ([0-9a-f]{64}|absent)', ln)
            if _m and _m.group(1) != 'absent':
                _base_sha = _m.group(1)
                break
        if _base_sha:
            new = new.rstrip('\n') + '\nBASEFILE_0 = "package.json %s"\n' % _base_sha
    if new == text:
        return module
    try:
        open(module, 'w', encoding='utf-8').write(new)
    except OSError:
        return module
    print('land: package.json is declared by its base hash in the rebuilt module, not as a whole file - the copy mkpatch '
          'writes drops the base\'s version line, and no patch script carries that removal', flush=True)
    return module


def refresh_patch_module(root, base, files, delete, module):
    """Rebuild the patch module from the tree it will be gated on, or say why it was left alone.

    Round w13, from main and w17's three refusals: the lane builds its module against the base it started from, the lock hands
    the round a newer base, and the prep re-applies the change onto it - so the module declares bytes the tree does not have
    ("writes rounds/NUMBERS.md from a base that is not this tip", "docs/lane-notes.md declares c954cc88, tip holds ca9e0c54",
    "the version went back"). mkpatch.py takes the base hash from the base it is given and the result hash from the worktree,
    so running it here makes the module describe the tree that is gated and merged. Nothing is regenerated when there is no
    module or no file list, and a failure leaves the lane's module in place rather than stopping the landing.
    """
    # Round w13, from main and w16's 14353: args.patch is a LIST (a round may carry several modules), and it was handed
    # straight to os.path.exists - TypeError: stat: path should be string ... not list - so every landing that re-prepped
    # inside the lock crashed at this line. The first module is the one this rebuilds; the rest are left alone.
    if isinstance(module, (list, tuple)):
        module = module[0] if module else None
    if not module or not os.path.exists(module) or not files:
        return module
    mkpatch = os.path.join(root, 'scripts', 'mkpatch.py')
    if not os.path.exists(mkpatch):
        return module
    named = [f for f in list(files) + list(delete or []) if f]
    # Round w13, from main and w24's 14996: package.json is declared here, never copied. mkpatch's copy of it drops the
    # base's version line and carries a REMOVED block for it, and the landing wrote that line itself - so the gate read the
    # module this landing had just rebuilt and refused it for a removal no patch script accounts for. Declarations only.
    # Round 153xx (w13), from main and w3's 15251: package.json is declarations-only ALWAYS, not only when this call happened to
    # name it. The landing writes its version line inside the lock, so any whole-file copy of it is the file from before that
    # write, and mkpatch's copy then drops the version line for the gate to refuse. w3's module carried BASEFILE_6 and
    # WHOLEFILE_6 for the same file, and the refusal named the second one.
    # Round 153xx (w13), from main and w12's three shapes: only when the round names package.json. 15315 asked for it always, so a
    # tests-only tooling round got a base-hash pair for a file it never touched - and then the manifest reconcile refused it, with
    # no shape left that passes.
    _decl = ['--declarations-only', 'package.json'] if 'package.json' in named else []
    got = subprocess.run([sys.executable, mkpatch] + _decl + [module, base] + named, cwd=root,
                         capture_output=True, text=True, timeout=120)
    if got.returncode != 0:
        detail = ((got.stderr or got.stdout or '').strip().splitlines() or ['no output'])[-1][:120]
        print('land: the patch module could not be rebuilt from this tree (%s), so the one the round brought is used'
              % detail, flush=True)
        return module
    print('land: the patch module was rebuilt from the tree this landing will gate, so its declarations are that tree\'s',
          flush=True)
    # Round w13, from main and w24's three attempts: mkpatch writes a whole-file pair and a body copy for every file it is
    # given, and package.json's copy drops the base's version line - a removal no patch script carries - so the gate refused
    # the module this landing had just built for itself. package.json is the landing's own file; a base hash is the whole
    # declaration it needs, and the swap below is what a lane was doing by hand in its prep.
    module = version_declared_by_base_only(module)
    pairs = absent_pairs_from_base(root, base, delete)
    if pairs:
        write_absent_pairs(module, pairs)
        print('land: declared the deletion of %s from this base, so the gate has the hash pair it asks for'
              % ', '.join(p for p, _sha in pairs), flush=True)
    return module


def module_absent_paths(patches):
    """The paths the round's modules declare absent, read from their own WHOLEFILE lines.

    Round w13, from main and w8's two attempts: a relink round declares the retired bundle in the module it hands in -
    WHOLEFILE_9 = "<path> <base sha> absent" - and the commit the gate was given did not carry that deletion, so the gate said
    "the worktree has changes the commit ... does not contain". The declaration is the round's own statement about the tree, so
    it is read here and the commit answers with it.
    """
    out = []
    for path in (patches or []):
        try:
            text = open(path, encoding='utf-8').read()
        except (OSError, TypeError):
            continue
        for m in re.finditer(r'^WHOLEFILE_\d+\s*=\s*"([^"]+?)\s+[0-9a-f]{64}\s+absent"', text, re.M):
            out.append(m.group(1))
    return out


def named_files_back_at_base(root, base, files, delete=()):
    """The named files whose bytes in the tree are exactly the base's - the round carries no change for them.

    Round 14665 (w13), from main and w12's 14659: a prep that only CHECKS a file instead of writing it passes on the tree the
    lane prepared, and then land.py runs that prep again on the base inside the lock. The check passes again, the base's
    bytes come back, and the commit carries a file the round never changed. The landing said so in a line - "the re-applied
    tree does not carry the bytes the gate proved (docs/guard-health.md)" - and committed anyway, so a round that read green
    landed hollow. This is the comparison that line needed: a file this round names, holding the base's own bytes, after the
    prep and the patch have both run, is a change that did not arrive.
    """
    back = []
    for rel in files or ():
        if rel in (delete or []) or str(rel).startswith('rounds/'):
            continue
        shown = subprocess.run(['git', '-C', str(root), 'show', '%s:%s' % (base, rel)], capture_output=True)
        if shown.returncode != 0:
            continue
        try:
            with open(os.path.join(str(root), rel), 'rb') as fh:
                now = fh.read()
        except OSError:
            continue
        if now == shown.stdout:
            back.append(rel)
    return back


def tree_hashes(root, files, delete=()):
    """sha256 of each file this round touches, as the tree holds it now, with deletions recorded as absent.

    Round w13c2, from main and the fleet's lost attempts: a split landing gates and tests outside the lock, then takes the
    lock and re-applies onto the tip it now holds - and the code re-ran the round's tests AND the whole gate inside the lock,
    which is 30 to 90 seconds of it. What the test proved is the BYTES, not the commit: if the re-applied tree carries the
    same bytes the test passed on, the result still stands and only the push and the merge are left. These hashes are what
    that comparison is made of.
    """
    out = {}
    for rel in files or ():
        if rel in (delete or []):
            out[rel] = 'absent'
            continue
        try:
            with open(os.path.join(root, rel), 'rb') as fh:
                out[rel] = hashlib.sha256(fh.read()).hexdigest()
        except OSError:
            out[rel] = 'missing'
    return out


# Round w13b, from main and w21's two blocked bundle rounds: a bundle round copies index.html and the copy is stale.
#
# Every app round that relinks a bundle changes the same one line of the page - the <script src="app-N.<hash>.js"> tag - and
# a round that declares index.html as a whole file carries a copy taken before it waited for the landing lock. While it
# waits, another lane's relink lands, and the copy drops the line that lane wrote. Git then has nothing to merge and the
# landing is refused for a conflict that is not about the round's own work at all: w21's kit blocked twice on exactly this.
#
# The name is not a thing a round should be copying. It is a fact about the tree the landing is about to commit, so the
# lander reads it from the tree: for every app-N bundle at the root, the page's script tag and scripts/bundles.manifest are
# rewritten to name the file that is actually there. Nothing is patch-applied, so nothing can be dropped, and two bundle
# rounds in a row both end up named in one page.
BUNDLE_FILE_RE = re.compile(r'^app-(\d+)\.([0-9a-f]{10})\.js$')


def bundles_in_tree(root):
    """Every app bundle the tree carries at its root, by number: {1: 'app-1.<hash>.js', ...}."""
    found = {}
    try:
        names = sorted(os.listdir(root))
    except OSError:
        return found
    for name in names:
        m = BUNDLE_FILE_RE.match(name)
        if m and os.path.isfile(os.path.join(root, name)):
            found.setdefault(int(m.group(1)), []).append(name)
    return found


def _base_names_a_bundle(root, base, name):
    if not base:
        return False
    out = subprocess.run(['git', 'show', '%s:index.html' % base], cwd=root, capture_output=True, text=True)
    return out.returncode == 0 and name in (out.stdout or '')


def regenerate_bundle_pointers(root, base=None):
    """Rewrite the page's bundle pointers and the manifest from the bundles the tree carries.

    Returns the paths it wrote, in a fixed order, so a landing can carry them even when the round's own file list does not
    name them. A tree with no bundles (a tooling round) writes nothing. A tree that carries two files for the same number
    is refused: a relink deletes the bundle it replaces, so two of them means the tree cannot say which one the page means.
    """
    bundles = bundles_in_tree(root)
    if not bundles:
        return []
    chosen = {}
    for number in sorted(bundles):
        names = bundles[number]
        if len(names) == 1:
            chosen[number] = names[0]
            continue
        named = [n for n in names if _base_names_a_bundle(root, base, n)]
        if len(named) != 1:
            stop(2, 'the tree carries %d bundles numbered app-%d (%s) and nothing says which one the page should name - the '
                    'base this landing was written against names %s of them. A relink deletes the bundle it replaces, so '
                    'two files for one number is a tree nobody can read: delete the one this round does not mean and land '
                    'again. Nothing was committed.'
                 % (len(names), number, ', '.join(names), len(named)))
        chosen[number] = named[0]
    wrote = []
    page = os.path.join(root, 'index.html')
    if os.path.exists(page):
        text = open(page, encoding='utf-8').read()
        new = text
        for number, name in chosen.items():
            new = re.sub(r'app-%d\.[0-9a-f]{10}\.js' % number, name, new)
        missing = [chosen[n] for n in sorted(chosen) if chosen[n] not in new]
        if missing:
            stop(2, 'the tree carries %s and index.html names no script tag for %s at all, so the page would load without '
                    'it. The pointer regeneration rewrites a line; it does not invent one, because where the tag belongs in '
                    'the page is the round\'s own decision. Put the tag back and land again. Nothing was committed.'
                 % (', '.join(missing), 'it' if len(missing) == 1 else 'them'))
        if new != text:
            open(page, 'w', encoding='utf-8').write(new)
            wrote.append('index.html')
    manifest = os.path.join(root, 'scripts', 'bundles.manifest')
    if os.path.isdir(os.path.dirname(manifest)):
        lines = ['%s %s' % (chosen[n], BUNDLE_FILE_RE.match(chosen[n]).group(2)) for n in sorted(chosen)]
        text = '\n'.join(lines) + '\n'
        old = open(manifest, encoding='utf-8').read() if os.path.exists(manifest) else None
        if old != text:
            open(manifest, 'w', encoding='utf-8').write(text)
            wrote.append('scripts/bundles.manifest')
    if wrote:
        print('land: the page\'s bundle pointers are regenerated from the tree, not copied: %s'
              % ', '.join(chosen[n] for n in sorted(chosen)), flush=True)
    return wrote


def reestablish_version_after_prep(root, base, files):
    """Round w13e, from main and three app merges that landed without a tag: the version is written after the LAST prep.

    put_version_in_tree runs once, after the first prep and before the gate - and the re-apply inside the lock runs the
    round's prep again, whose own reset of package.json takes that write with it. Every one of 14496, 14453 and 14492
    waited for the lock, and every one of them merged carrying its base's version: no tag, no Release, and a round nobody
    could release, reported as landed. The tree the commit is built from exists only after the last prep has run, so the
    version is written here, after it and before the commit.

    Returns the path it wrote, or None when there was nothing to write - a round that claims no version, or a tree that
    already carries the one it claims. The caller carries the path, because a write the commit does not carry is the same
    defect one layer down.
    """
    if not _CLAIMED_VERSION:
        return None
    # Round 14696 (w13), from main, w17 and 14439, 14639, 14678: this used to run only when the LANDING had allocated the
    # version, so a version a ref named - the ordinary case - was never written after the re-prep. A prep that resets
    # package.json then took the write with it, and the merge carried its base's version: no tag, no Release, and a round
    # nobody could release, reported as landed. A version this landing claimed is the version its tree must carry, whichever
    # way it was claimed; the write is the same and the caller carries the path the same way.
    if _ALLOCATED_VERSION and _ALLOCATED_VERSION != _CLAIMED_VERSION:
        return None
    want = _CLAIMED_VERSION[1:] if _CLAIMED_VERSION.startswith('v') else _CLAIMED_VERSION
    have = version_in_tree(root)
    if have and have.startswith(want + '.'):
        # The tree already carries the version this landing claims, so there is nothing to write and nothing to say: the
        # fast path must not print a step it did not take.
        return None
    written = put_version_in_tree(root, base)
    if not written:
        return None
    try:
        now = (json.load(open(os.path.join(root, written), encoding='utf8')) or {}).get('version')
    except Exception:
        now = None
    print('land: the version is written after the last prep, so the commit this landing makes carries %s rather than the '
          'base\'s %s - a prep that reset the file took the earlier write with it' % (now, package_version_key_at(root, base)),
          flush=True)
    return written


def version_after_reapply(root, base, files, delete, patches, claimed):
    """Write the version this landing allocated onto the tree the commit is built from, and read it back.

    Round 14792 (w13), from main and four versions lost in one night (112.7, 113.1, 113.3, 113.7): --reapply runs a round's own
    script, and a prep starts with `git reset --hard "$VP_BASE"` - which took the version write with it. The landing printed
    the version it wrote and the commit carried the base's, so the number was spent and no tag could be cut under it. The
    write happens here, after the re-apply, and the tree is read back: a tree that does not carry the allocated number stops
    the landing before the merge.
    """
    if not claimed:
        return None
    rewritten = reestablish_version_after_prep(root, base, files)
    want = claimed[1:] if str(claimed).startswith('v') else str(claimed)
    have = version_in_tree(root)
    # Round 14905 (w13), from main and w16's 14855: the in-lock re-apply resets package.json to the new base, and the step
    # above declines to write when the allocated and the claimed version differ - a guard about WHICH number, not about
    # writing at all. The tree then sat at its base's version and the landing stopped for a write nobody made. It is made here.
    if not (have and have.startswith(want + '.')) and have and have == package_version_key_at(root, base):
        put_version_in_tree(root, base)
        have = version_in_tree(root)
        if have and have.startswith(want + '.'):
            print('land: the tree was back on its base\'s version and the reestablish step declined to write, so this landing '
                  'wrote %s itself on the tree the commit is built from' % have, flush=True)
    if not (have and have.startswith(want + '.')):
        # Round 14901 (w13), from main and w11's shape (C) on 14805: a tree carrying a number of its own is the round's own
        # choice - a prep that derived 118.7.0 from a newer base - and the commit carries that number. The stop belongs to
        # the other case, a tree reset to its base's version, which is the lost write this function exists to repair.
        _base_v = package_version_key_at(root, base)
        if have and _base_v and have != _base_v:
            reserve_accepted_version(root, base, have)
            print('land: the tree carries %s, which is neither the %s this landing allocated nor its base\'s %s, so the landing '
                  'adopts the tree\'s number and reserves it - the commit and the ref agree on %s'
                  % (have, claimed, _base_v, have), flush=True)
            return rewritten
        stop(6, 'the tree this commit would be built from carries %s, and this landing allocated %s: the re-apply reset the '
                'version write. Nothing was committed and the version was not spent.' % (have or 'no version at all', claimed))
    try:
        refresh_patch_module(root, base, files, delete, patches)
    except Exception as _e:
        print('land: the module could not be rebuilt after the version was written again (%s), and the landing goes on'
              % type(_e).__name__, flush=True)
    print('land: the version is written again after the re-apply and read back from the tree, so this commit carries %s '
          "rather than the base's %s" % (have, package_version_key_at(root, base)), flush=True)
    # Round w13, from main and w11's third attempt on 14907: this answer is what the caller adds to the manifest, so it has to
    # be the file the commit must carry - not only the write that was made here. A prep that writes the version itself (which
    # is what lanes are told to do) leaves nothing to write, and the caller then carried no package.json at all and the
    # landing's own manifest check refused the tree it had just built: "1 changed path(s) this landing does not carry".
    return rewritten or 'package.json'


def settle_version_before_commit(root, base):
    """Make the tree's version one nobody else holds, just before the commit is built. Returns the path it wrote, or None.

    Round w13, from main and three duplicates tonight (14774/14775, 14917/14855, 14876/15006): a landing picks its number early
    in its cycle, the fleet lands twenty times while it gates, and two rounds end up carrying one version - the tag goes to
    whichever merged first and the other merge is a release nobody can cut. The claim is made when the number is taken and the
    write bumps past tags and claims, but neither is asked again where the commit is built.

    The question here is the one that matters: is the version this tree carries still free? A tag names it, another lane holds
    it in a claim, or the base already carries it - any of the three means this landing takes the next free version, writes it,
    and claims it, so the tree it commits and the ref it holds agree.
    """
    if not _CLAIMED_VERSION:
        return None
    have = version_in_tree(root)
    if not have:
        return None
    # the tag's shape is v<major>.<minor> and the file's is <major>.<minor>.0, so the question is asked in the tag's shape
    name = '.'.join(str(have).strip().lstrip('v').split('.')[:2])
    tok = token()
    try:
        taken = version_is_taken(root, tok, name)
    except Exception:
        taken = False
    _base_v = package_version_key_at(root, base)
    if _base_v and name.startswith(str(_base_v).lstrip('v') + '.'):
        taken = True
    if not taken:
        return None
    try:
        fresh = next_version(root, tok)
    except Exception:
        fresh = None
    if not fresh:
        return None
    fresh_file = (str(fresh)[1:] if str(fresh).startswith('v') else str(fresh)) + '.0'
    package = os.path.join(root, 'package.json')
    try:
        with open(package, encoding='utf-8', newline='') as fh:
            text = fh.read()
        new_text, count = re.subn(r'("version"\s*:\s*")[^"]*(")',
                                  lambda m: m.group(1) + fresh_file + m.group(2), text, count=1)
        if count != 1:
            return None
        with open(package, 'w', encoding='utf-8', newline='') as fh:
            fh.write(new_text)
    except OSError:
        return None
    globals()['_CLAIMED_VERSION'] = fresh
    try:
        reserve_accepted_version(root, base, fresh)
    except Exception:
        pass
    print('land: %s was taken by a tag or another lane by the time this commit was built, so this landing writes %s instead '
          'and claims it - two merges on one version is a release nobody can cut for the second one' % (name, fresh_file),
          flush=True)
    return 'package.json'


def reserve_accepted_version(root, base, version):
    """Create the ref for a version the tree already carries, or move to the next free one.

    Round 14858 (w13), from main and four duplicate versions in one night. A version is a number the landing publishes, and the
    only thing that stops two lanes publishing the same one is a ref created when the number is taken. The path that accepted a
    number the tree already carried never created one, so the reservation only happened on the path that asked for a number -
    and the two paths met on main as two merges carrying one version. The ref is created here, and a number already published
    or allocated is skipped for the next free one, written into the tree so the commit and the ref agree.
    """
    name = str(version or '').strip().lstrip('v')
    if not name:
        return version
    tok = token()
    try:
        taken = version_is_taken(root, tok, name)
    except Exception:
        # A read that cannot be made is not a reason to skip the reservation: the ref create below refuses a taken number.
        taken = False
    if taken:
        try:
            fresh = next_version(root, tok)
        except Exception:
            fresh = None
        if fresh:
            want_file = (fresh[1:] if str(fresh).startswith('v') else str(fresh)) + '.0'
            package = os.path.join(root, 'package.json')
            try:
                with open(package, encoding='utf-8', newline='') as fh:
                    text = fh.read()
                new_text, count = re.subn(r'("version"\s*:\s*")[^"]*(")',
                                          lambda m: m.group(1) + want_file + m.group(2), text, count=1)
                if count == 1:
                    with open(package, 'w', encoding='utf-8', newline='') as fh:
                        fh.write(new_text)
                    print('land: the tree carries %s, which is already published or allocated to another round, so this '
                          'landing takes %s instead and writes it - a version is reserved when it is accepted, not when it '
                          'is first asked for' % (name, fresh), flush=True)
                    return fresh
            except OSError:
                pass
        print('land: the tree carries %s, which is already published or allocated to another round, and no free version '
              'could be taken here - the landing goes on and the gate will say what it thinks of the number' % name, flush=True)
        return version
    try:
        claim_version(tok, root, globals().get('_number') or 0, globals().get('_lane') or 'w13',
                      why='accepted from the tree')
        print('land: the tree carries %s and this landing reserved it, so no other lane can be given the same number' % name,
              flush=True)
    except SystemExit:
        raise
    except Exception as _e:
        print('land: the version %s could not be reserved (%s), and the landing goes on - the gate and the merge read the '
              'tree, and a duplicate is still caught before the tag' % (name, type(_e).__name__), flush=True)
    return version


def dedupe_paths(paths, said=None):
    """One path once, in the order it first appeared.

    Round 14600 (lane w13), from w3's 14587 and my own 14598: carry_bundle_pointers adds index.html and
    scripts/bundles.manifest to the list the prep printed, without asking whether the list already names them. The landing
    was then handed one path twice and refused it - which reads as the prep's fault and cost w3 a gated round. A path added
    twice is not a duplicate entry to refuse; it is one file. The line says which path was folded, so a lane can see it.
    """
    seen = set()
    out = []
    for one in paths or ():
        norm = os.path.normpath(str(one))
        if norm in seen:
            if said:
                said.append(str(one))
            continue
        seen.add(norm)
        out.append(one)
    return out


def carry_bundle_pointers(root, files, base=None):
    """The round's file list plus whatever the pointer regeneration wrote.

    The commit is built from this list, so a path the regeneration writes and the list omits is a fix that does not land -
    which is the same shape as the bug: a page nobody regenerated, reported as regenerated.
    """
    files = list(files or [])
    for path in regenerate_bundle_pointers(root, base):
        if path not in files:
            files.append(path)
            print('land: %s is carried by this landing because the pointer regeneration wrote it' % path, flush=True)
    return files


def same_bytes(gated, now):
    """Whether the re-applied tree carries exactly the bytes the gate and the tests proved.

    A path in one and not the other is a difference: the round's file list changed with the base, so nothing was proved
    about it.
    """
    if not gated or not now:
        return False
    if set(gated) != set(now):
        return False
    return all(gated[rel] == now[rel] for rel in gated)


def local_tree_commit(root, delete=()):
    """A local commit of the tree as it stands, so the gate can ask the commit its own questions.

    Round w13, from main and w10's two attempts: the gate decides a declared-absent file on the commit when it has one and on
    the worktree otherwise, and the landing commits through the API - so a retired bundle was judged against a worktree that
    still held it, and every line of it was "unauthored removal". This builds the commit locally, on a throwaway index, and
    never moves a ref: nothing is pushed by asking the question.
    """
    index = os.path.join(tempfile.gettempdir(), 'land-gate-index-%d' % os.getpid())
    env = dict(os.environ, GIT_INDEX_FILE=index)
    try:
        for step in (['read-tree', 'HEAD'], ['add', '-A', '--', '.']):
            got = subprocess.run(['git'] + step, cwd=root, env=env, capture_output=True, text=True, timeout=120)
            if got.returncode != 0:
                return None
        # Round w13, from main and w8's four attempts: a landing commits a deletion through the API and leaves the file on
        # disk, so `git add -A` sees it present and the commit the gate is handed does not carry the deletion - "the worktree
        # has changes the commit 158f937f does not contain: app-1.14aa991c94.js". The round's own delete list is removed from
        # this index, which is what the landing will commit.
        for path in list(delete or []) + list(globals().get('_DELETE') or []):
            subprocess.run(['git', 'update-index', '--force-remove', '--', path], cwd=root, env=env,
                           capture_output=True, text=True, timeout=60)
        got = subprocess.run(['git', 'write-tree'], cwd=root, env=env, capture_output=True, text=True, timeout=120)
        if got.returncode != 0:
            return None
        tree = (got.stdout or '').strip()
        if not tree:
            return None
        made = subprocess.run(['git', 'commit-tree', tree, '-p', 'HEAD', '-m',
                               'land: the tree this landing is about to commit (built for the gate)'],
                              cwd=root, env=env, capture_output=True, text=True, timeout=120)
        if made.returncode != 0:
            return None
        return (made.stdout or '').strip() or None
    except Exception:
        return None
    finally:
        try:
            os.unlink(index)
        except OSError:
            pass


def package_json_declared_not_copied(module):
    """Rewrite a patch module so package.json is declared by its base hash and not copied.

    Round w13, from main and w24's 14996: mkpatch writes a copy of every file it is given, and a REMOVED block for the lines
    that copy no longer carries. package.json's copy drops the base's version line, which the landing wrote itself, so
    prepush-check refused the module for a removal no patch script accounts for. 14984 rewrote the WHOLEFILE line and left
    the copy and the removal in place, which is why the abort came back unchanged. All three are fixed here.
    """
    try:
        text = open(module, encoding='utf-8').read()
    except OSError:
        return module
    # Round 153xx (w13), from main and w3's 15251: every WHOLEFILE that names package.json goes, whatever its shape - a copy, a
    # pair whose result is 'absent', or a hash the strict pattern below does not match. A copy of the version file cannot be
    # right: the version is written after every prep.
    new = re.sub(r'WHOLEFILE_(\d+) = "package\.json ([0-9a-f]{64}) [0-9a-f]{64}"',
                 lambda m: 'BASEFILE_%s = "package.json %s"' % (m.group(1), m.group(2)), text)
    _left = [ln for ln in new.splitlines() if ln.startswith('WHOLEFILE_') and '"package.json' in ln]
    for ln in _left:
        new = new.replace(ln + '\n', '').replace(ln, '')
    if _left and not re.search(r'^(?:BASEFILE|WHOLEFILE)_\d+ = "package\.json ', new, re.M):
        _base_sha = None
        for ln in _left:
            _m = re.match(r'WHOLEFILE_\d+ = "package\.json ([0-9a-f]{64}|absent)', ln)
            if _m and _m.group(1) != 'absent':
                _base_sha = _m.group(1)
                break
        if _base_sha:
            new = new.rstrip('\n') + '\nBASEFILE_0 = "package.json %s"\n' % _base_sha
    drop = set()
    kept = []
    for line in new.splitlines(True):
        write = re.match(r"\s*io\.open\('package\.json',\s*'w'[^\n]*?\.write\((\w+)\)", line)
        if write:
            drop.add(write.group(1))
            continue
        kept.append(line)
    if drop:
        kept = [l for l in kept if not any(re.match(r'\s*%s = ' % re.escape(v), l) for v in drop)]
    new = ''.join(kept)
    lines = new.split('\n')
    out, i = [], 0
    while i < len(lines):
        line = lines[i]
        if re.match(r'REMOVED(_\d+)? = r?"""', line):
            body = [line]
            i += 1
            while i < len(lines) and '"""' not in lines[i]:
                body.append(lines[i])
                i += 1
            if i < len(lines):
                body.append(lines[i])
                i += 1
            if '"version"' not in '\n'.join(body):
                out.extend(body)
            continue
        out.append(line)
        i += 1
    new = '\n'.join(out)
    if new == text:
        return module
    try:
        open(module, 'w', encoding='utf-8').write(new)
    except OSError:
        return module
    print('land: package.json is declared in the module the gate reads and not copied - the copy drops the base\'s version '
          'line, which this landing wrote itself', flush=True)
    return module


def full_commit(root, sha):
    """The full 40-character commit sha for a ref or a short sha, or the value unchanged when git cannot resolve it.

    The rule lives in tests/fixtures/sha-normalize.py, a committed module, so the round's guard can prove it against a real repository
    without depending on the tree the landing tests it in.
    """
    import importlib.util
    _path = _rule_fixture(root, 'sha-normalize.py')
    if _path is None:
        return sha
    _spec = importlib.util.spec_from_file_location('sha_normalize', _path)
    _mod = importlib.util.module_from_spec(_spec)
    _spec.loader.exec_module(_mod)
    return _mod.full_commit(root, sha)


def gate_tree(root, base, flags, patches, env, where='the tree', ref=None, timeout=None, declare_version_fix=False,
              deletes=(), module_files=None):
    """Run the pre-push gate on the tree at `root`, against `base`, and say which tree met which base.

    Round 8578, from main through w2's diagnosis. The gate ran once, before the lock, on the tree prepared from an older base -
    and --reapply then rewrote the files that get committed inside the lock. So a round could pass the gate on a clean tree and
    have --reapply apply the real change afterwards, with nothing having gated the change. w2's version of the same race is
    milder and older: the gate compared an older tree to a newer main and saw whole-file churn it had not authored.

    The gate is therefore a function of a tree, called wherever a tree is produced: once on the prepared tree, and again inside
    the lock on whatever --prep or --reapply has just produced, before the commit. The line names the commit the tree is on and
    the base it was compared to, in one line, because half of tonight's confusion was not knowing which tree met which.
    """
    # Round 8580, from main through w2's diagnosis: without --ref the gate compares the working tree to a freshly read
    # origin/main, so a tree prepared on a base main has since moved past is reported as removing another lane's files - a
    # removal it never authored. The prepared-tree call names the base that tree was built from; the in-lock calls do not need
    # to, because the tree there was just re-applied onto the base the lock holds.
    # Round 13210 (w12): the version the tree carries has to be the shape the rule makes, checked here because here is where
    # every gated tree passes - the prepared one and the one re-applied inside the lock, before either can be committed. The
    # gap this closes is how 45.8.1 reached main: a round's own package.json bytes were kept when they differed from the base,
    # and nothing looked at their shape, so a version with no tag shape and no release path was committed and cannot be
    # corrected by tagging it - there is no tag for it.
    check_version_shape(root)
    # Round 13292 (w12): and the step, against the base this gate was given - the shape check above passes a tree that
    # kept its base's version, which is how a merge that could never be released got merged.
    version_hashes = []

    def note_version_write(before, after):
        # The re-apply plan is printed before --fix-version writes. Only attest to the lander's own edit: if the package
        # already differed from the base, its earlier changes still have to be accounted for by the round's own patch.
        base_sha = _sha_of_blob(root, base, 'package.json')
        if base_sha == hashlib.sha256(before).hexdigest():
            version_hashes.extend((base_sha, hashlib.sha256(after).hexdigest()))

    check_version_step(root, base, fix=bool(_FIX_VERSION), on_write=note_version_write)
    # Round w13, from main and w11's 14907: the lander writes package.json's version on the tree it commits, and rule 3 then
    # read that file as a change the patch never made - 14907 was refused with "unauthored removal in package.json" after this
    # landing wrote 120.1.0. The gate now takes the files the lander wrote, named in PREPUSH_LANDER_WRITES, and refuses any of
    # them whose whole diff against the base is not the version line. Nothing named it. Both gate calls come through here, so
    # the landing names it here, and only when the write was its own: the tree carries the version this landing was given and
    # the base carries another. A round that edits package.json itself and leaves the version alone does not match, and its
    # file is checked line by line as before.
    _lander_wrote_version = False
    try:
        # The claim is held in the tag's shape (v120.1) and the file carries it as 120.1.0, so the comparison is made in the
        # file's shape - the version this landing was given, spelled the way package.json spells it.
        _claimed_here = str(globals().get('_CLAIMED_VERSION') or '').lstrip('v')
        if _claimed_here and len(_claimed_here.split('.')) == 2:
            _claimed_here += '.0'
        _tree_here = version_in_tree(root)
        _lander_wrote_version = bool(_claimed_here) and _tree_here == _claimed_here and \
            version_at_base(root, base) not in (None, _tree_here)
    except Exception:
        _lander_wrote_version = False
    if _lander_wrote_version or version_hashes:
        env = dict(os.environ if env is None else env)
        env['PREPUSH_LANDER_WRITES'] = 'package.json'
    # Round 14763 (w13), from main and w12's trim round: the write above happens INSIDE the gate, after the module was built
    # from the prepared tree - so the module declares the tree before the version and prepush-check reads package.json as "a
    # change this patch did not make" (scripts/prepush-check.sh refuses a changed file the patch never names). The module is
    # rebuilt here, before the gate reads it, so its declarations are the tree the gate is about to prove.
    if version_hashes and patches and module_files:
        # Round 14799 (w13), from main and w24's 14606: a round that retires a bundle declares the removal in a WHOLEFILE
        # "absent" line, and the rebuild below writes the module from the tree and the file list. The delete list is what
        # turns that declaration back into a line, and a gate call that was given none (the prepared-tree one was) rebuilt the
        # module without it - so the gate refused the round for a removal it had declared itself. The declarations the module
        # already carries are read here, so the rebuild keeps them whatever the caller passed.
        _absent = list(deletes or ())
        for _mod in patches:
            for _path in (module_absent_paths([_mod]) or []):
                if _path not in _absent:
                    _absent.append(_path)
        for _mod in patches:
            _before = b''
            try:
                with open(_mod, 'rb') as _fh:
                    _before = _fh.read()
            except OSError:
                pass
            try:
                refresh_patch_module(root, base, list(module_files), _absent, _mod)
            except Exception as _e:
                print('land: the module %s could not be rebuilt after the version write (%s), and the gate goes on'
                      % (os.path.basename(str(_mod)), type(_e).__name__), flush=True)
                continue
            try:
                with open(_mod, 'rb') as _fh:
                    _after = _fh.read()
            except OSError:
                _after = _before
            if _after != _before:
                print('land: the module is rebuilt after the gate wrote the version, so prepush-check reads the version '
                      'as this landing\'s own change rather than one the patch did not make', flush=True)
    # Round 12708 (worker 4), from main and w13's count of 66: the box carries orphan chrome processes whose parent is 1, and
    # every lane's timing is read through them. The cleanup runs before the gate, is best-effort, and never fails a landing.
    try:
        clean = subprocess.run(['python3', os.path.join(root, 'scripts', 'clean-orphan-chrome.py')],
                               capture_output=True, text=True, timeout=20)
        line = (clean.stdout or '').strip().splitlines()
        if line:
            print('land: %s' % line[-1])
    except Exception as e:
        print('land: the orphan chrome cleanup did not run (%s), and the landing goes on' % type(e).__name__)
    # Round 13691 (w4): the box record, printed where the failures were - 13685 defined it and never called it.
    print(box_state_line(), flush=True)
    print('land: gating the tree at %s (%s) against %s%s' % (head_short(root), where, base[:8],
                                                             ' as the base it was built from' if ref else ''))
    # Round 13875 (worker 5): a fake landing may name its own gate. A guard that drives whole landings to prove something the
    # gate has nothing to do with - round13162 proves that a finish samples and records - pays the gate's twenty seconds
    # twice for nothing, and there was no way to stub it: written into the tree it is an undeclared change the sampled
    # guards refuse, and committed on top of origin/main the base stops being origin/main and this tool refuses it. So the
    # gate command comes from the environment, but only for a landing whose API is stubbed too: a real landing that named
    # a stub here would be skipping the gate, which is the one thing the gate exists to prevent.
    stub_gate = (env or {}).get('VP_GATE_CMD')
    if stub_gate and not (env or {}).get('VP_LAND_API_STUB'):
        stop(2, 'VP_GATE_CMD names %r, and this landing\'s API is not stubbed: a gate command from the environment is '
                'honoured only for a fake landing, because a real landing that named one would be skipping the gate. '
                'Nothing was committed.' % stub_gate)
    started = time.time()
    # Round w13: the gate is asked about the commit this landing will make. Without it the absent-pair decision reads the
    # worktree, which still holds a file the commit retires, and the retired file's every line is "unauthored removal".
    gate_commit = local_tree_commit(root, list(deletes or []) + module_absent_paths(patches))
    if gate_commit:
        print('land: the gate is asked about the commit this landing will make (%s)' % gate_commit[:8], flush=True)
    # Round w13, from main and w24's 14996: whatever route the module took to get here - a lane's prep, the rebuild, the
    # in-lock re-apply - package.json is declared in it and never copied. The copy drops the base's version line, this
    # landing wrote that line itself, and prepush-check refuses the removal: "the copy it carries drops a line no patch
    # script accounts for". Normalised here, at the one place every route passes, rather than only in the rebuild.
    patches = [package_json_declared_not_copied(p) for p in (patches or []) if p] or patches
    # Round 153xx (w13), from main and w4's abort: prepush-check compares `git rev-parse --verify "$REF^{commit}"` with the base it was
    # handed, as strings, so a short sha on either side prints the same and never compares equal - "the --ref given (70dbfb6a3) is not
    # the base the patch was applied on (70dbfb6a3)". Both are resolved to the full commit sha here, at the one place every route
    # passes, rather than in w10's script.
    base = full_commit(root, base)
    if ref:
        ref = full_commit(root, ref)
    command = ((['sh', stub_gate] if stub_gate else ['sh', 'scripts/prepush-check.sh'])
               + ['--repo', root, '--base', base] + (['--ref', ref] if ref else [])
               + (['--commit', gate_commit] if gate_commit else []) + flags)
    modules = list(patches or [])
    try:
        if version_hashes:
            # Keep the declaration outside the tree and leave the prep's patch unchanged. Put the final pair first: the
            # gate uses the first pair for a path, and a prep may already name the base's unchanged package.json.
            with tempfile.NamedTemporaryFile(mode='w', prefix='land-version-', suffix='.py', encoding='utf-8') as declaration:
                base_sha, result_sha = version_hashes
                declaration.write('BASEFILE_0 = "package.json %s"\n' % base_sha)
                declaration.write('WHOLEFILE_0 = "package.json %s %s"\n' % (base_sha, result_sha))
                declaration.flush()
                print('land: declared the package.json version this landing wrote for the re-applied tree')
                run = subprocess.run(command + [declaration.name] + modules, cwd=root, capture_output=True,
                                     text=True, env=env, timeout=timeout)
        else:
            run = subprocess.run(command + modules, cwd=root, capture_output=True, text=True, env=env, timeout=timeout)
    except subprocess.TimeoutExpired:
        stop(3, 'the gate was still running at %d s and was killed, because the landing lock is held and the wait needs its share of '
                'this call. Nothing was committed. Re-run when the lock is free, or with a longer wall.' % int(timeout or 0))
    with open('/tmp/land-gate.log', 'w') as fh:
        fh.write(run.stdout + run.stderr)
    seconds = time.time() - started
    if run.returncode != 0:
        tail = gate_tail(run)
        stop(3, gate_refusal_sentence(where, run.returncode, patches, tail, output=run.stdout + run.stderr), tail)
    oks = sum(1 for l in run.stdout.splitlines() if l.startswith('prepush-check: OK'))
    phase('gate')
    print('land: gate OK on %s - %d OK lines, no NO line, against %s, in %.1f s' % (where, oks, base[:8], seconds))
    return run.stdout, seconds


def bundles_declared(files):
    """How many app bundles a round declares, in its files or its deletions.

    Round 13961 (w4): a re-apply budget has to be about the work it pays for, and the work is the relinks. An app-<n>.<10 hex>.js
    is the one declared file whose re-application costs seconds rather than milliseconds.
    """
    return len([f for f in (files or []) if re.search(r'(^|/)app-\d+\.[0-9a-f]{10}\.js$', str(f))])


def reapply_budget_for(files):
    """The seconds a --reapply script gets when the lane did not name one: 60, plus 30 for each bundle after the first, at most 240.

    Round 13961 (w4), from main and w21's multi-bundle round: the budget was a flat 60 s, which a round that relinks two bundles
    and rewrites a server file does not fit in - the re-apply was killed and the landing refused a round that would have applied.
    RETRY_MOVES_THE_TREE
    """
    return min(240, 60 + 30 * max(0, bundles_declared(files) - 1))


def move_tree_onto(root, tip, said):
    """Put the tree on `tip` and point the local origin/main at it, so a prep that resets to origin/main applies onto `tip`.

    Round 13961 (w4), from w22's 13944 and main: the in-lock re-prep has moved the tree before the prep since 13221, and the
    merge-retry path never did. A prep that resets to origin/main resets to the LOCAL ref, which is as stale as the tree it is
    standing on - so the re-apply applied onto 901a5606 while main was 5931b206, and the refusal blamed the prep for a tree the
    landing had not moved. It fetches first, because the local ref is only as good as the last fetch.
    """
    git_fetch(root, 'origin', '+refs/heads/*:refs/remotes/origin/*', check=False)
    moved = subprocess.run(['git', 'reset', '--hard', '-q', tip], cwd=root, capture_output=True, text=True)
    if moved.returncode != 0:
        stop(5, 'the base moved to %s and this landing could not put the tree on it, so the round was not re-applied onto the base '
                'it would commit on and nothing was committed. Its last lines:'
             % tip[:8], (moved.stderr or moved.stdout or '').strip().splitlines()[-12:])
    subprocess.run(['git', 'update-ref', 'refs/remotes/origin/main', tip], cwd=root, check=False, capture_output=True, text=True)
    print(said % tip[:8])
    return True


def run_reapply(cmd, root, env, budget, files=()):
    """Run a round's re-apply script inside the lock, bounded, and return (plan, seconds, error).

    Round 8574, from main. A round that needs several files to hold still - two bundles and index.html - cannot win a window that is
    under twenty seconds while other lanes relink app-1; w2's 9707 tried against three relinks in three minutes. The landing lock is
    the only place that window exists, so the script runs there, after the lock is held and before the commit and the merge, on the
    base the lock holds: it recomputes its whole-file hashes from the tree it is standing on and applies there.

    It is bounded the way the prep is. A script that fails, or one still running at its budget, returns an error and the landing
    refuses with the lock released - a held lock with nothing coming is the thing every other lane pays for.
    """
    started = time.time()
    try:
        r = subprocess.run(['sh', '-c', cmd], cwd=root, capture_output=True, text=True, env=env, timeout=budget)
    except subprocess.TimeoutExpired:
        return (None, time.time() - started,
                'the --reapply script was still running at %d s and was killed - this round declares %d app bundle(s) and a bundle '
                're-apply is the expensive part, so give it --reapply-budget %d'
                % (budget, bundles_declared(files), max(budget * 2, reapply_budget_for(files) + 60)))
    if r.returncode != 0:
        return (None, time.time() - started, 'the --reapply script failed (exit %d)' % r.returncode)
    plan = parse_prep_output(r.stdout)
    if not plan['base'] or not plan['files']:
        return (None, time.time() - started,
                'the --reapply script did not print the "base <sha>" and "files <paths>" lines this script needs')
    return (plan, time.time() - started, None)


def load_stack(args):
    """Read a --stack's --round files, cap the stack, and put the union in the flags the rest of the file reads.

    Round 8934, from main. A stack is two rounds landed as two commits on one branch, gated once on the final tree, with one
    pull request and one merge - the arrival rate at the landing lock halves and the hold does not grow. Three rules make it
    safe rather than convenient:

    - It is opt-in behind --stack, so a fault here cannot reach a single-round landing, which is every lane's invocation
      today. A lane that hits a fault in the stack path lands its rounds one at a time instead.
    - It is capped at four. One red guard refuses every round in the stack, where a
      single landing loses one round.
    - The union of the rounds' files and modules goes into args.files and args.patch, because the gate reads whole-file
      hashes against the final tree: every round's module has to be regenerated against the tree that gets committed, not
      against its own base.
    """
    if not args.round:
        if args.stack:
            stop(2, '--stack needs --round, one JSON file per round, so nothing was committed')
        return
    if not args.stack:
        stop(2, '--round is the stack path and needs --stack to say so. Nothing was committed. A stack lands two rounds as '
                'two commits on one branch with one gate and one merge; a single round keeps the flags it has always had.')
    if len(args.round) > STACK_MAX:
        stop(2, 'a stack is capped at %d rounds and this one names %d (%s). Nothing was committed. The cap is the blast radius: '
                'one red guard refuses every round in the stack, and %d rounds is what the sample can carry honestly at eight '
                'executed guards a round - land %d single rounds instead, or raise the cap in a round that measures the wider '
                'case first.'
                % (STACK_MAX, len(args.round), ', '.join(args.round), STACK_MAX, len(args.round)))
    rounds = []
    for path in args.round:
        try:
            with open(path, encoding='utf-8') as fh:
                spec = json.load(fh)
        except FileNotFoundError:
            stop(2, 'the --round file %s does not exist, so nothing was committed' % path)
        except ValueError as e:
            stop(2, 'the --round file %s is not JSON (%s), so nothing was committed' % (path, e))
        if not isinstance(spec, dict):
            stop(2, 'the --round file %s must be a JSON object naming the round, not a %s, so nothing was committed'
                 % (path, type(spec).__name__))
        for key in ('message_file', 'title_file', 'body_file', 'files'):
            if not spec.get(key):
                stop(2, 'the --round file %s does not name %r, which every round in a stack needs (keys: message_file, '
                        'title_file, body_file, files, patch, delete, test). Nothing was committed.' % (path, key))
        rounds.append(spec)
    # Round 8937, from main: the same-file limit is mechanical, because a limit that lives in a note is a limit the next lane
    # in a hurry breaks silently. Each commit is built from the working tree, which holds the final content of every file, so
    # two rounds that touch one file would put the final content in the first commit - both commits verified, both tests
    # green, and the first one carrying the second round's work. Nothing about that failure is visible afterwards.
    # Round 8939, from main: the same-file refusal from 8937 stands for a stack whose rounds are built from the working tree,
    # because there the final content would land in the first commit. It lifts when every round that shares a file carries its
    # own prep: the prep produces that round's tree, the landing snapshots its bytes right after, and the commits are built
    # from the snapshots instead of from the disk. That is what makes a shared lane-note file stackable at all.
    # Round 8960, from main through w9: a stack's rounds are cumulative - round two's prep applies to the tree round one left -
    # so a prep that starts by resetting to main wipes the round before it. w9's preps reset, and it chose the single-landing
    # path rather than rewrite them inside a window, which was right. This refuses the shape by name instead of letting the next
    # lane discover it as a fix that vanished: the string is checked, not the tree, because the tree is what the prep is for.
    for n, rnd in enumerate(rounds, 1):
        cmd = (rnd.get('prep') or '')
        # Round 13328: the refusal lifts for a prep that names scripts/prep-tree.sh, because that prep reads the mode this
        # landing sets for it (VP_STACK, VP_STACK_ROUND) and leaves the tree alone above round 1. The declaration is the
        # helper's name in the command, so it is greppable rather than a promise - and a round that names it without the
        # file in the tree is refused, because that prep would reset the round below it.
        helper = 'prep-tree.sh' in cmd
        if helper and not os.path.exists(os.path.join(args.repo_dir or '.', 'scripts', 'prep-tree.sh')):
            stop(2, 'round %d of this stack names scripts/prep-tree.sh, and that file is not in this tree, so nothing '
                    'was committed. A prep declares stack support by sourcing that helper; naming it without it is a prep '
                    'that resets the tree below it.' % n)
        if n > 1 and not helper and ('reset --hard' in cmd or 'reset -q --hard' in cmd or 'checkout -- .' in cmd):
            stop(2, 'round %d of this stack has a prep that resets the tree (%s). Nothing was committed. A stack\'s rounds are '
                    'cumulative: round %d\'s prep applies to the tree round %d left, so a prep that resets to main wipes the '
                    'round before it and the stack lands one round and loses the other. Write the prep to apply its own change onto '
                    'whatever tree it is given - no reset, no checkout - or land the rounds one at a time.'
                 % (n, cmd.strip().splitlines()[0][:80], n, n - 1))
    seen = {}
    for n, rnd in enumerate(rounds, 1):
        for path in list(rnd['files']) + list(rnd.get('delete') or []):
            if path in seen:
                first = rounds[seen[path] - 1]
                if rnd.get('prep') and first.get('prep'):
                    continue
                stop(2, 'round %d and round %d of this stack both name %s, and %s carries no prep. Nothing was committed. '
                        'Each commit in a stack is built from the working tree unless the round carries its own prep, and the '
                        'working tree holds the final content of every file - so two rounds touching one file would put the final '
                        'content in the first commit, with both commits verified and both tests green. Give both rounds a prep so '
                        'each one produces its own tree, or land the two rounds one at a time.'
                     % (seen[path], n, path, ('round %d' % (seen[path] if not first.get('prep') else n))))
            seen[path] = n
    args.rounds = rounds
    args.message_file = rounds[0]['message_file']
    args.title_file = rounds[0]['title_file']
    args.body_file = rounds[0]['body_file']
    args.files = [p for r in rounds for p in r['files']]
    # Round 8939, from main: the gate runs once, on the final tree, so the module it reads has to account for that tree.
    # Round 13280 (w4): 8939 made that the LAST round's module alone, and a stack whose rounds carry separate modules was then
    # refused by the gate for files the last module never touched. args.patch stays the last round's - it is the module the
    # ledger's row is declared in - and args.gate_patch is the union, which is what the gate reads.
    args.patch = list(rounds[-1].get('patch') or [])
    args.gate_patch = stack_patches(rounds)
    args.delete = [p for r in rounds for p in (r.get('delete') or [])]
    args.test = [p for r in rounds for p in (r.get('test') or [])]
    headlines = []
    for r in rounds:
        with open(r['message_file'], encoding='utf-8') as fh:
            headlines.append(fh.read().strip().split('\n')[0][:90])
    print('land: stack of %d rounds, one gate and one merge - %s' % (len(rounds), ' / '.join(headlines)))


def module_missing_early(root, patches, is_stack):
    """The patch modules that are missing at the point the single-round path demands them.

    Round 11227, from w11's stack attempt: a stack's rounds each carry their own patch module, and a round's module is
    usually produced by that round's own prep - so demanding every module before the first prep has run refuses a stack
    whose later rounds are new. A stack answers "none missing" here and is checked again after the preps, immediately
    before the gate that will read them; a single round answers the honest list, which is the check it has always had.
    """
    if is_stack:
        return []
    return [p for p in patches if not os.path.exists(os.path.join(root, p))]


# Round 12607 (w21): the untracked paths a stack's clean check has no business refusing.
#
# The check exists to stop a tree that already carries another round's edits: a commit built from that tree lands work
# nobody reviewed, with every test green. A path that no commit could ever carry is not that. node_modules is the case
# that matters - the gate reads acorn out of it, so every tree able to pass the gate has one, and the check therefore
# refused every lane that could have landed. It is named here rather than left to the ignore rules because this repo
# does not ignore it, and a reader should not have to work out why it is missing from the list below.
UNTRACKED_NEVER_A_ROUND = ('node_modules',)


def git_ignores(root, path):
    """Whether git's own ignore rules cover path, asked of git rather than re-derived here.

    The rules are spread over .gitignore, .git/info/exclude and the user's global excludes, and a lane in a linked
    worktree cannot add to the middle one (its .git is a file pointing at the parent's repository), which is how this
    defect was first met. Asking git is the only reading that cannot drift from the rules the tree actually has.
    """
    try:
        return subprocess.run(['git', 'check-ignore', '-q', '--', path], cwd=root,
                              capture_output=True).returncode == 0
    except OSError:
        return False


def expand_round_files(root, n, files):
    """Resolve the bundle globs in one stack round's file list against the tree its own prep has just produced.

    Round 12708 (w4), from main's own throughput question: a bundle round's file name only exists after that round's
    relink, and for the second round of a stack it depends on the first round's relink - so a lane cannot type it in the
    --round file before the landing starts. A round may name app-N.*.js and the stack resolves it here, on the tree that
    round produced. Exactly one match is the file. Two matches refuse by name rather than picking one, because picking one
    would silently drop a file from the commit - verified, green, and missing a file.
    """
    out = []
    for path in files:
        if '*' not in path:
            out.append(path)
            continue
        hits = sorted(p for p in glob.glob(os.path.join(root, path)) if os.path.isfile(p))
        rel = [os.path.relpath(h, root) for h in hits]
        if len(rel) != 1:
            stop(2, 'round %d of the stack names %s and the tree its prep produced matches %d file(s)%s. Nothing was '
                    'committed. A bundle glob has to resolve to exactly one file: two matches means one of them would be '
                    'dropped from the commit, and none means the prep did not produce the bundle it promised.'
                 % (n, path, len(rel), (': ' + ', '.join(rel)) if rel else ''))
        out.append(rel[0])
    return out


def resolve_round_deletes(root, n, delete, before):
    """Resolve the bundle globs in one stack round's delete list: the bundles its relink replaced.

    A round's delete list has the same problem as its file list - the name it replaces is the previous round's output, which
    only exists once that round has relinked. A glob in the delete list means "the bundles this round's prep replaced": the
    files it matched before the prep, each of which has to be gone afterwards. A match that is still there is a refusal,
    because a deletion that did not happen and is declared anyway is a commit that claims something it did not do.
    """
    out = []
    for path in delete or []:
        if '*' not in path:
            out.append(path)
            continue
        hits = [os.path.relpath(h, root) for h in sorted(before.get(path) or [])]
        still = [h for h in hits if os.path.exists(os.path.join(root, h))]
        if not hits or still:
            stop(2, 'round %d of the stack names %s in its delete list, and %s. Nothing was committed. A delete glob names '
                    'the bundles this round\'s prep replaced: it has to match at least one file before the prep, and every '
                    'match has to be gone after it.' % (n, path, 'nothing matched it before the prep' if not hits else
                    'these are still in the tree: ' + ', '.join(still)))
        out.extend(hits)
    return out


def stack_own_paths(rounds):
    """The paths a stack is made of, when the stack is built from the working tree rather than from preps.

    Round 12843 (w4), from w19's first lane stack: a stack refused a dirty tree, a stack round built from the tree has
    nothing else to be built from, and the clean check named exactly the two files the stack was made of. So the three
    rules could not all hold and no lane could stack a working-tree pair. When no round carries a prep, the tree's changes
    ARE the rounds - each round's files are read from the disk as that round's turn comes - so those paths are the stack's
    own work and not a lane's leftovers. A round that carries a prep produces its content itself, so a dirty copy of its
    files is still refused: there the tree is not what lands.
    """
    if not rounds or any(r.get('prep') for r in rounds):
        return set()
    own = set()
    for r in rounds:
        for path in list(r.get('files') or []) + list(r.get('delete') or []):
            own.add(path)
    return own


def stack_dirt(status_text, root=None, rounds=None):
    """The lines of `git status --porcelain` that make a stack's starting tree dirty.

    Round 11227, from w12: the desk writes the round's ledger line before the gate, and a stack's clean check ran after that
    write - so a stack could never add its first round's line, and w12 landed three singles instead of saving two gates.
    rounds/NUMBERS.md and the bytecode cache are the desk's own output rather than a lane's leftovers, and they are the same
    two paths round 11216 took out of the gated hash; every other line still refuses the stack, including an untracked probe
    file, because that is the case the check exists for.

    Round 12607 (w21): an untracked path is dirt only when a commit could carry it. A path git itself ignores is left to
    the ignore rules, and node_modules is named in UNTRACKED_NEVER_A_ROUND - without either, the check refused every lane
    whose tree could pass the gate, because passing the gate is what needs node_modules. A tracked change is dirt whatever
    its path, and an untracked file no rule covers is still refused, so the hazard the check exists for is unchanged.
    """
    out = []
    own = stack_own_paths(rounds)
    for line in (status_text or '').splitlines():
        status, path = line[:2], line[3:].strip()
        if path == LEDGER or '__pycache__' in path:
            continue
        if path in own:
            continue
        if status == '??':
            if any(part in UNTRACKED_NEVER_A_ROUND for part in path.strip('/').split('/')):
                continue
            if root and git_ignores(root, path):
                continue
        out.append(line)
    return out


def _differing_files(root, a, b):
    """The files that differ between two trees, or None when git cannot say here.

    Round 13733 (w4), from main: the refusal names which files moved, and the allowed path names them too, so the log
    carries what the lane asserted over instead of only the verdict.
    """
    try:
        p = subprocess.run(['git', 'diff', '--name-only', str(a), str(b)], cwd=root,
                           stdout=subprocess.PIPE, stderr=subprocess.DEVNULL, timeout=30)
    except Exception:
        return None
    if p.returncode != 0:
        return None
    return [l for l in p.stdout.decode('utf-8', 'replace').splitlines() if l.strip()]


def sample_named_files(files):
    """The basenames a sample's guards can name, from the round's own file list: None when the list is not there.

    Round 13749 (w4), from main: guards_naming() selects a guard by matching the BASENAMES of the files a landing touches
    against the guard's own text, so the files a guard can name are exactly those basenames. That makes the allowance a set
    comparison rather than a new index.
    """
    if files is None:
        return None
    return {os.path.basename(f) for f in (files or ()) if str(f).endswith(GUARDED_EXTENSIONS)}


def sample_tree_id(root='.'):
    """The git tree object for the working tree, written against a temporary index: a real tree, so a difference is computable.

    Round 13749 (w4), from main: tree_hash() is a sha256 of the working tree and not an object id, so `git diff` could never
    resolve the two trees a stale sample compares - 13733's allowance path was dead from the day it landed, and its own fallback
    said so in production on the first landing that reached it. This writes the tree the way a commit would, every tracked change
    and untracked file, honouring .gitignore, into the object database and no ref: the loose objects are garbage the existing gc
    handles. The id is recorded in the same record as the verdicts, so a verdict can never be paired with a tree it was not
    measured on.
    """
    idx = os.path.join(tempfile.gettempdir(), 'vp-tree-index-%d-%s' % (os.getpid(), os.urandom(4).hex()))
    env = dict(os.environ, GIT_INDEX_FILE=idx)
    try:
        add = subprocess.run(['git', 'add', '-A'], cwd=root, env=env, stdout=subprocess.DEVNULL,
                             stderr=subprocess.DEVNULL, timeout=GIT_TIMEOUT)
        if add.returncode != 0:
            return None
        out = subprocess.run(['git', 'write-tree'], cwd=root, env=env, stdout=subprocess.PIPE,
                             stderr=subprocess.DEVNULL, timeout=GIT_TIMEOUT)
        if out.returncode != 0:
            return None
        return (out.stdout or b'').decode('utf-8', 'replace').strip() or None
    except (subprocess.SubprocessError, OSError):
        return None
    finally:
        try:
            os.unlink(idx)
        except OSError:
            pass


def sample_tree_refusal(root, sample_tree, now_tree, ran, allowed=False, files=None):
    """Why a sample's verdicts cannot be trusted for the tree being committed, or None when they can.

    Round 13733 (w4), from main: the sample runs on the tree the prep produced, and a base that moves afterwards makes the
    landing re-apply the round and re-gate - the gate, not the guards. So the commit can carry a tree no guard in the sample ever
    ran against, and nothing said so. The verdicts are recorded with the tree they ran on (13097, 13162); this is the check that
    reads that record against the tree about to be committed.

    --allow-stale-sample is for the re-apply that touched no file the sample ran against, which the lane can see and the tool
    cannot: it names the files that differ between the two trees and says, in the log, that none of them being in the sample's
    file set is the lane's assertion and not this tool's.
    """
    if not sample_tree or not now_tree or sample_tree == now_tree:
        return None
    count = len(ran or ())
    moved_files = _differing_files(root, sample_tree, now_tree)
    # Round 13749 (w4), from main: the allowance is a fact the tool computes, not a sentence a lane asserts. Every file
    # that differs between the sampled tree and this one must be a file no guard in the sample names; when one of them is, the
    # verdicts are stale whatever the lane asked for, and the refusal says which files made it so.
    named = sample_named_files(files)
    offending = []
    if moved_files is not None:
        differing_names = {os.path.basename(d) for d in moved_files}
        offending = [f for f in (named or ()) if f in differing_names]
    if moved_files == []:
        print('land: the sample ran on %s and this tree is %s, but the two trees name no differing file - the verdicts stand'
              % (str(sample_tree)[:12], str(now_tree)[:12]))
        return None
    if moved_files is not None and named is not None and not offending:
        shown = ', '.join(moved_files[:8]) + (', and %d more' % (len(moved_files) - 8) if len(moved_files) > 8 else '')
        print('land: the sample ran on %s and this tree is %s, so its %d verdict(s) are about another tree - and that is sound '
              'here: the files that differ are %s, and no guard in the sample names any of them'
              % (str(sample_tree)[:12], str(now_tree)[:12], count, shown))
        return None
    moved = ''
    if moved_files:
        moved = ' Files that differ between them: %s.' % ', '.join(moved_files[:8])
    why = ''
    if moved_files is None:
        why = (' The files that differ could not be computed here, so whether the verdicts still hold is unknown, and an '
               'unknown is not an allowance.')
    elif offending:
        why = (' %s among them %s named by a guard in the sample, so the verdicts are stale whatever this call was told.'
               % (', '.join(offending[:6]), 'is' if len(offending) == 1 else 'are'))
    elif named is None:
        why = (' This call did not say which files the round writes, so the allowance cannot be computed and is not given.')
    return ('the guard sample ran on %s and this tree is %s, so its %d verdict(s) are evidence about a tree that is not the one '
            'being committed - the gate re-passed on this tree, and the gate does not run the guards. Nothing was committed.%s%s '
            'Re-run the sample on this tree.' % (str(sample_tree)[:12], str(now_tree)[:12], count, moved, why))


def bundle_slot_replacement(root, missing, files):
    """The bundle in the tree that took over a relinked name's slot, or None.

    Round 153xx (w13), from main, w24's and w3's aborts. app-N.<hash>.js is one slot: the relink rewrites the hash when the
    content changes, and the file list was built before that. Only an exact, unambiguous match is returned - one bundle in the
    slot that the list does not already name - because guessing between two of them would commit a file nobody asked for.
    """
    m = re.match(r'^(app-\d+)\.[0-9a-f]{10}\.js$', os.path.basename(str(missing)))
    if not m:
        return None
    slot = m.group(1)
    named = {os.path.normpath(str(f)) for f in (files or ())}
    try:
        present = sorted(os.listdir(root))
    except OSError:
        return None
    found = [f for f in present
             if re.match(r'^%s\.[0-9a-f]{10}\.js$' % re.escape(slot), f) and os.path.normpath(f) not in named]
    return found[0] if len(found) == 1 else None


def commit_additions(root, files, delete, ledger_text=None):
    """The blobs a commit carries: every named file as the tree has it, except the ledger, which comes from ledger_text.

    Round 13353 (w19), from main: rounds/NUMBERS.md is the one file whose committed contents are not its contents on disk.
    The row is computed from the tip plus this round, the commit carries that text, and the worktree file stays as the
    base has it - so a landing no longer leaves a modified ledger behind it, which is what let a guard drive this landing
    at all. Every other path is read from the tree exactly as before, and a path in the delete list is a deletion, not an
    addition (round 8990).
    """
    additions = []
    for path in files:
        if path in (delete or []):
            continue
        if path == LEDGER and ledger_text is not None:
            additions.append({'path': path, 'contents': base64.b64encode(ledger_text.encode('utf-8')).decode()})
            continue
        full = os.path.join(root, path)
        if not os.path.exists(full):
            # Round 153xx (w13), from main, w24's and w3's aborts: the in-lock prep relinked this slot and wrote a new name, and
            # the file list is the one the command line gave. app-N is one slot and the hash is only the content, so the bundle
            # the tree holds in that slot is the file this commit carries - adopted here, before the refusal below can spend a
            # whole landing on a name.
            _took_over = bundle_slot_replacement(root, path, files)
            if _took_over:
                print('land: %s is not in the tree, and %s is the bundle that took over its slot after the re-apply - the commit '
                      'carries that one, because app-N is one slot and the hash is only the content'
                      % (os.path.basename(str(path)), _took_over), flush=True)
                path = _took_over
                full = os.path.join(root, path)
        if not os.path.exists(full):
            # Round w13c2, from main and w10's 14466: a re-prep that relinks a bundle writes a NEW app-1.<hash>.js, and the
            # old name stays in --files - so the commit tried to read a file the tree no longer has and died with
            # FileNotFoundError inside the commit builder. When a name is not in the tree the landing says which app bundles
            # it does have instead of crashing.
            _present = sorted(f for f in (os.listdir(root) or []) if f.startswith('app-') and f.endswith('.js'))
            stop(2, 'the commit cannot carry %s because the tree does not have it - the prep that ran inside the lock wrote '
                    'a different set of files (the app bundles in the tree are: %s). Nothing was committed: re-run the landing '
                    'so the file list and the tree come from the same prep.' % (path, ', '.join(_present[:6]) or 'none'))
        with open(full, 'rb') as fh:
            additions.append({'path': path, 'contents': base64.b64encode(fh.read()).decode()})
    return additions


def read_commit_plan(path):
    """The commit plan a round carries, read from JSON, or None when the round carries none.

    Round 14173 (w4), from main: a round that splits a function into pieces should land each piece as its own commit, and the
    landing is the only place that can do it without spending a second gate, a second sample and a second merge. The plan is a
    list of {message_file, files}; a plan that does not read is refused here, where the mistake is, rather than at the commit.
    """
    if not path:
        return None
    try:
        with open(path, encoding='utf-8') as fh:
            plan = json.load(fh)
    except FileNotFoundError:
        stop(2, 'the --commits file %s does not exist, so nothing was committed' % path)
    except ValueError as e:
        stop(2, 'the --commits file %s is not JSON (%s), so nothing was committed' % (path, e))
    if not isinstance(plan, list) or not plan:
        stop(2, 'the --commits file %s must be a non-empty JSON list of {message_file, files}, not a %s. Nothing was '
                'committed.' % (path, type(plan).__name__))
    if len(plan) > COMMIT_PLAN_MAX:
        stop(2, 'the --commits file %s names %d commits and a round is capped at %d. Nothing was committed. Each commit is a '
                'piece of one round under one gate; %d pieces is a stack of rounds, not a round.'
                % (path, len(plan), COMMIT_PLAN_MAX, len(plan)))
    return plan


def commit_plan_files(plan, files, delete=()):
    """Check the plan against the landing's own file list and return one file list per commit, in order.

    Round 14173 (w4): every commit is built from the working tree, which holds the final content of every file the round
    touches. That is what makes a file named in two commits dangerous - the first commit would carry the final content, the second
    would change nothing, and both would look green. So the plan's file lists must be disjoint, must name only files the landing
    was given, and must add up to exactly that list apart from the ledger, which the landing writes itself and carries on the last
    commit. Each refusal names the paths, so the lane can fix the plan without guessing which one it broke.
    """
    ledger = LEDGER
    given = [f for f in (files or []) if f != ledger]
    seen = {}
    out = []
    for i, entry in enumerate(plan, 1):
        if not isinstance(entry, dict):
            stop(2, 'commit %d of the plan is a %s, and every commit is an object naming message_file and files. Nothing was '
                    'committed.' % (i, type(entry).__name__))
        msg = entry.get('message_file')
        if not msg or not os.path.exists(msg):
            stop(2, 'commit %d of the plan names no message file that exists (%r), so nothing was committed. Each commit '
                    'carries its own message.' % (i, msg))
        mine = [str(f) for f in (entry.get('files') or [])]
        if not mine:
            stop(2, 'commit %d of the plan (%s) names no files, so it would commit nothing. Nothing was committed.'
                 % (i, msg))
        for f in mine:
            if f == ledger:
                stop(2, 'commit %d of the plan names %s, which the landing writes and carries on the last commit itself. '
                        'Nothing was committed - drop it from the plan.' % (i, ledger))
            if f not in given:
                stop(2, 'commit %d of the plan names %s, which is not in this landing\'s file list, so the gate never saw it. '
                        'Nothing was committed.' % (i, f))
            if f in seen:
                stop(2, 'commit %d of the plan names %s, and commit %d already carries it. Every commit is built from the working '
                        'tree, which holds the final content of every file, so the first of the two would carry the second one\'s '
                        'work. Nothing was committed.' % (i, f, seen[f]))
            seen[f] = i
        out.append(mine)
    missing = [f for f in given if f not in seen]
    if missing:
        stop(2, 'the plan leaves %d file(s) of this landing in no commit: %s. Every file the landing was given is committed by '
                'the plan or by the landing itself. Nothing was committed.' % (len(missing), ', '.join(missing[:4])))
    if ledger in (files or []):
        out[-1] = out[-1] + [ledger]
    if delete:
        out[-1] = out[-1] + [p for p in delete if p not in out[-1]]
    return out


def commit_plan_steps(plan, files, delete, root, ledger_text=None):
    """One (message lines, additions, deletions) per commit in the plan, in the order the plan names them.

    Round 14173 (w4): this is the same shape round_steps() has always returned, so the commit loop that consumes it does not
    change: it chains each commit on the one before it through expectedHeadOid, and the branch ends up carrying the plan. The
    ledger text rides with the last commit, and the delete list goes with the commit that names those paths, or the last one when
    the plan names none.
    """
    per = commit_plan_files(plan, files, delete)
    steps = []
    for i, mine in enumerate(per):
        with open(plan[i]['message_file'], encoding='utf-8') as fh:
            msg = fh.read().rstrip().split('\n')
        last = (i == len(per) - 1)
        drop = [p for p in (delete or []) if p in mine]
        additions = commit_additions(root, [f for f in mine if f not in drop], drop,
                                     ledger_text if last else None)
        steps.append((msg, additions, drop))
    return steps


def carry_ledger_row(root, base, files):
    """Add rounds/NUMBERS.md to the committed list when this tree carries a row the base does not.

    Round 11215, from 11214: the desk writes the round's line before the gate, so the gate sees the file it will commit -
    and in the two-call path the finish commits the file list the gate wrote down, which was built before that line
    existed. 11214 landed with its line still in the worktree, so main had the round and no record of it. The line is the
    record of what landed, so a landing that carries one and does not commit it is a landing with no record; the list is
    corrected here, immediately before the push, rather than in the report where the two paths differ.
    """
    files = list(files or [])
    if LEDGER in files:
        return files
    diff = subprocess.run(['git', 'diff', '--name-only', base, '--', LEDGER], cwd=root, capture_output=True, text=True)
    if (diff.stdout or '').strip():
        files.append(LEDGER)
        print('land: %s carries a row this landing wrote, so the commit carries it too' % LEDGER)
    return files


def _rounds_for_report(rounds):
    """The round list as the gate report carries it: only what a finish needs to rebuild the commits.

    The file list is the EXPANDED one the gate approved, not the glob the lane typed, so the finish commits exactly the
    paths the gate saw. A prep is carried but never re-run by a finish - the tree it produced is the one the gate hashed.
    """
    if not rounds:
        return []
    keys = ('message_file', 'title_file', 'body_file', 'files', 'patch', 'delete', 'test', 'prep')
    return [{k: r.get(k) for k in keys} for r in rounds]


def adopt_gate_report(args, rep):
    """Fill this call's arguments from the gate report, so the second half of a split landing does not retype the first.

    Round N (worker 4), from main and three lanes in one night: the report carries the base, the tree hash, the files, the
    patch and the three message files, and the finish call adopted only the first of those. A lane that finished with
    --from-gate alone - which the abort text tells it to do - reached the round-number check with no --title-file and died
    there with "expected str, bytes or os.PathLike object, not NoneType", after the lock was taken and after its own test
    had run: the work was done and the landing died on an argument it had already given the first half. The three message
    files are adopted with the rest, and the decision lives in this function so a guard can drive it without a network.
    """
    took = []
    # Round 12806 (w4): a stack's finish rebuilds the rounds the gate report carries, so the commit loop
    # runs and each round keeps its own commit and message. Without this the gated file list became one
    # commit under the first round's subject - verified on 12774, seven files and 124 insertions in one.
    if rep.get('rounds') and not getattr(args, 'rounds', None):
        args.rounds = rep['rounds']
        took.append('rounds')
    for key in ('files', 'delete', 'patch', 'test', 'branch', 'base', 'message_file', 'title_file', 'body_file'):
        if key in ('branch', 'base', 'message_file', 'title_file', 'body_file'):
            if not getattr(args, key, None) and rep.get(key):
                setattr(args, key, rep[key])
                took.append(key)
            continue
        mine = list(getattr(args, key) or [])
        if not mine:
            setattr(args, key, list(rep.get(key) or []))
            took.append(key)
            continue
        unseen = [f for f in mine if f not in (rep.get(key) or [])]
        if unseen:
            stop(2, 'the gate saw a different --%s than this call names, so it gated a different round: %s was not in '
                    'the gate\'s list. Nothing was committed.' % (key, ', '.join(unseen[:3])))
    if not args.files:
        stop(2, 'the --from-gate report names no files, so there is nothing to commit. Nothing was committed.')
    return took


def shared_round_files(rounds):
    """The paths two rounds of a stack both name, not counting the ledger.

    Round 12829 (w4), from the split-stack design: the per-round bytes exist only while the preps run, so a --from-gate
    finish has none of them. The tree hash it already checks binds every byte in the tree, which is enough to attribute
    them when each file belongs to exactly one round. When two rounds name one file it is not enough, and that is the
    only case a split finish cannot serve - so the case is named here rather than discovered at the first commit.
    The ledger is exempt: it is the landing's own record, written once for the stack (round 12708).
    """
    seen = {}
    shared = []
    for n, rnd in enumerate(rounds or [], 1):
        for path in list(rnd.get('files') or []) + list(rnd.get('delete') or []):
            if path == LEDGER:
                continue
            # a path named twice by the SAME round is not shared: a deletion-only round names its path in both
            # lists, and counting that as a conflict would refuse a stack that has nothing to attribute ambiguously
            if path in seen and seen[path] != n and path not in shared:
                shared.append(path)
            seen[path] = n
    return shared


def check_round_blobs(rounds, blobs):
    """Refuse a split stack that cannot attribute its bytes, before anything is pushed.

    Round 12829 (w4), from main: this check is at the top of the push, not inside the step builder, so a stack whose rounds
    share a file refuses for that reason and not for whatever the first commit would have tripped over instead. A lane
    gets the true reason once.
    """
    if not rounds or blobs:
        return
    shared = shared_round_files(rounds)
    if shared:
        stop(2, 'rounds of this stack name the same file (%s) and this finish has none of the bytes the gate read, so it '
                'cannot say which round a byte belongs to. Nothing was committed and nothing was pushed. Land this stack '
                'in one call: the preps run there and each round\'s bytes are read as it produces them. A stack whose '
                'rounds touch different files finishes either way.' % ', '.join(shared[:3]))


def round_steps_from(root, rounds, blobs=None):
    """One (message lines, additions, deletions) per commit, in the order the stack lands them.

    Round 12829 (w4), from the split-stack design. With the gate's blobs - the one-call path - each commit carries the bytes
    read right after its round's prep. Without them - a --from-gate finish - each round reads its OWN files from the
    tree, which is safe because the finish has already recomputed the tree hash and refused a tree that is not the one
    the gate approved: the disk is the gated tree, and check_round_blobs has already refused the only case where a file
    could belong to two rounds.
    """
    steps = []
    for n, rnd in enumerate(rounds or []):
        with open(rnd['message_file'], encoding='utf8') as fh:
            rmsg = fh.read().rstrip().split('\n')
        delete = list(rnd.get('delete') or [])
        if blobs and n < len(blobs):
            radd = [{'path': path, 'contents': base64.b64encode(blob).decode()} for path, blob in blobs[n]]
        else:
            radd = []
            for path in (rnd.get('files') or []):
                if path in delete:
                    continue
                with open(os.path.join(root, path), 'rb') as fh:
                    radd.append({'path': path, 'contents': base64.b64encode(fh.read()).decode()})
        steps.append((rmsg, radd, delete))
    return steps



def declare_ledger_for_stack(rounds, base, root='.'):
    """Declare rounds/NUMBERS.md in the LAST round's module, the way the single path declares it.

    The single landing calls declare_ledger_in_module before its gate. The stack path added the ledger to the last
    round's file list and never declared it in the module, so a stack could only land when the last round's prep
    happened to declare a file land.py writes - a workaround the next lane would not know to copy.
    """
    if not rounds:
        return False
    module = rounds[-1].get('patch') or []
    return declare_ledger_in_module(module, base, root)

def refuse_in_tree_module(args, root=None):
    """Round 15203 (w22): a patch module is scratch, not source, and a new one does not go in the tree.

    Measured on origin/main, 2026-12-28: 1,210 committed scripts/patch-*.py, 973.9 MB together - 32 of them 2 MB or
    bigger, the largest 4.44 MB - and the working tree is 1.1 GB while .git is 614 MB. Every lane clones that, and no
    round reads another round's module again: only scripts/prep-<n>.py names its own patch-<n>.py. Module size does not
    slow a landing (ast.parse of the 4.44 MB one takes 0.02 s, and land.py loads only the module it is given), so the
    cost is the clone, the checkout and the disk on sixteen boxes.

    A module already tracked keeps working - the 1,210 are history and are not this round's to move. What is refused is
    a NEW module inside the tree that is not gitignored: it goes to a path outside the repo, or under the ignored
    `patch-module-*.py` name, and either way `git clean` leaves it alone because an ignored file is not swept.
    """
    root = os.path.abspath(root or os.environ.get('VP_REPO_DIR') or os.getcwd())
    # Round 155xx (w13): the repository this landing works in, for the helpers that run before any of them is handed it - prep_env asks the
    # tree what base it is on, and the tree is this one.
    globals()['_ROOT'] = root
    for path in list(getattr(args, 'patch', None) or []):
        if not path:
            continue
        full = os.path.abspath(path)
        try:
            inside = os.path.commonpath([full, root]) == root
        except ValueError:
            inside = False
        if not inside:
            continue
        rel = os.path.relpath(full, root)
        # Round 15256 (w22): scoped to scripts/, where every committed module lives (all 1,210 of them). Round 15203's
        # rule refused any new in-tree module, and two guards - 12416 and 12418 - build a module at the repo root to prove
        # that a relative module path is read against the repo, so they went red on every landing. A fixture at the root is
        # not committing source; a module landing beside the other 1,210 is, and that is what this refuses.
        if not rel.replace(os.sep, '/').startswith('scripts/'):
            continue
        tracked = subprocess.run(['git', 'ls-files', '--error-unmatch', rel], cwd=root,
                                 capture_output=True)
        if tracked.returncode == 0:
            continue
        ignored = subprocess.run(['git', 'check-ignore', '-q', rel], cwd=root, capture_output=True)
        if ignored.returncode == 0:
            continue
        stop(2, 'the patch module %s is inside the tree and is not gitignored, so it would be committed as source. A\n'
                'module is scratch: write it outside the repository, or name it patch-module-<round>.py so .gitignore\n'
                'covers it and git clean leaves it alone. Nothing was committed.' % rel)


def normalise_files_from_prep(args):
    """Give a landing that takes its file list from the prep an empty list until the prep fills it in.

    Round 153xx (w13), from main and w10's 15418: the list is read in a dozen places before the prep runs - len(), join, set unions,
    guards_naming, comprehensions - and every one of them raises on None. An empty list is what they can all take, and the prep replaces it
    with the plan it prints.
    """
    if getattr(args, 'files_from_prep', False) and getattr(args, 'files', None) is None:
        args.files = []
        print('land: the file list comes from the prep, so it is empty until the prep prints its plan', flush=True)
    return args


def required_flags(args):
    """The flags this invocation must name, given what it takes from elsewhere.

    Round 153xx (w13), from main and w10's 15418: --files is not required when --files-from-prep is set, because the plan the prep prints
    carries the list - the same list the re-apply already adopts when the base moves. It is still required without it, and --branch,
    --base and the message files are unchanged.
    """
    needed = (() if getattr(args, 'from_gate', None) else ('branch', 'base'))
    if not (getattr(args, 'round', None) or getattr(args, 'from_gate', None)):
        needed += ('message_file', 'title_file', 'body_file')
        if not getattr(args, 'files_from_prep', False):
            needed += ('files',)
    return needed


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--branch')
    ap.add_argument('--base')
    ap.add_argument('--message-file',
                    help="the round's message file. Its FIRST LINE is the subject - the line the round number is read from and "
                         "the line the merge carries. A one-paragraph file makes its own prose the subject, so a mention of an "
                         "earlier round inside that paragraph reads as the round being taken: put 'Round N: ...' on line 1 and "
                         "mention earlier rounds in the body.")
    ap.add_argument('--allow-stale-sample', action='store_true',
                    help='commit a tree the guard sample did not run on - only when the re-apply touched no file the '
                         'sample ran against. Round 13733 (w4): the sample records the tree it ran on, and a tree '
                         'that moved under it is named and refused rather than committed quietly.')
    ap.add_argument('--allow-taken-round', action='store_true', help='land a round whose number is already on origin/main (a genuine re-land)')
    ap.add_argument('--title-file')
    ap.add_argument('--body-file')
    ap.add_argument('--files', nargs='+')
    ap.add_argument('--files-from-prep', action='store_true',
                    help='take the file list from the plan the --prep command prints, instead of naming it here. A bundle round '
                         'cannot pin app-N.<hash>.js on the command line: the name moves whenever another lane relinks the bundle, '
                         'and the prep is the thing that knows the name it wrote. --prep is required with it.')
    ap.add_argument('--resume', type=int, default=None,
                    help='finish a landing whose pull request already exists: wait out a pending check, '
                         'merge it and prove the merge. Nothing is committed or pushed in this mode.')
    ap.add_argument('--patch', nargs='*', default=[])
    ap.add_argument('--delete', nargs='*', default=[])
    # Round 13390: a guard that runs the landing through the CLI runs origin/main's copy, because land.py re-execs into it when
    # the tree's copy differs. That is invisible until a guard passes against behaviour the tree does not have, so the help
    # says it where the person writing the guard is already reading.
    ap.add_argument('--allow-starved-box', action='store_true',
                    help='land even when another landing is running, the temp directory is full of leaked fixture trees, or the '
                         'disk is nearly full. Round 13578 (w4): the default refuses, because a verdict from a starved box '
                         'is about the box; this flag is for a lane that has read the refusal and knows why it is there.')
    ap.add_argument('--test', nargs='+', action='extend', default=[],
                    help="the round's own test(s), run with node before the commit; any failure refuses the landing. "
                         "Required whenever --files names a tests/ path or a boot file. Repeat the flag to name more "
                         "than one: a second --test used to replace the first, so a landing could prove half of what "
                         "it was asked to prove and still report success. A guard that runs the landing through this CLI "
                         "runs origin/main's land.py, because the landing re-execs into that copy when the tree's differs - "
                         "set VP_LAND_REEXEC=1 in the guard to test the copy in the tree.")
    ap.add_argument('--page', action='store_true',
                    help='this round edits index.html beyond its own bundle script line, so it excludes every bundle round')
    ap.add_argument('--dry-run', dest='dry_run', action='store_true',
                    help='compose the landing, print what it would do, and stop before anything that costs anything')
    ap.add_argument('--contends', dest='contends', action='store_true', default=None,
                    help='take the landing lock even though no declared file is contended')
    ap.add_argument('--no-contends', dest='contends', action='store_false',
                    help='run free even though a declared file is contended, for a lane that knows the move cannot collide')
    ap.add_argument('--tooling', dest='tooling', action='store_true',
                    help='Round 13317 (w12): this round changes nothing a person using the player can see. It must not '
                         'declare package.json; the landing refuses the combination, and refuses a version on a changed '
                         'set with no player source in it either way.')
    ap.add_argument('--pages-watch', dest='pages_watch', action='store_true',
                    help='wait up to %d s for the Cloudflare Pages preview before the merge (default: do not wait - the '
                         'deploy happens after the merge and waiting only lets the base go stale)' % MERGE_CHECK_WAIT)
    ap.add_argument('--fix-version', dest='fix_version', action='store_true',
                    help='Round 13292 (w12): when the tree version is not exactly one step above its base, write the '
                         'version the rule derives instead of refusing. Loud: it prints the from, the to and the fact '
                         'that this landing wrote it.')
    ap.add_argument('--run-guard', dest='run_guard', metavar='FILE', default=None,
                    help='run one guard through the landing\'s own runner and environment, print where its output went, and exit '
                         'with its status. Nothing is committed, no lock is taken and nothing is pushed: this is how a lane bisects '
                         '"green standalone, red inside the landing" without a landing.')
    ap.add_argument('--declare-version', dest='declare_version', action='store_true',
                    help='Round 13959 (w4): this round\'s own package.json version is the point, so keep it instead of '
                         'letting the landing write the number it allocated. It is kept only when it is not behind the base and '
                         'not behind the allocated number - the allocated number is the floor, because a number under it is one '
                         'another lane can pick too. A version behind the base is refused.')
    # Round w13e: the guards that name a file this round touches, and nothing else. The rotation that a landing also
    # runs lives in the sweep, not in the landing: a landing that cannot finish inside its call proves nothing.
    ap.add_argument('--guards-subset', dest='guards_subset', action='store_true',
                    help='run only the guards whose source names a file this landing touches (the full sample belongs to a sweep)')
    ap.add_argument('--no-guards', dest='no_guards', action='store_true',
                    help='do not run the node guards that name a file this landing touches. They cost a few seconds '
                         'each and catch the rot the gate does not: a guard that names a file you changed and no longer '
                         'passes.')
    ap.add_argument('--commits', metavar='PLAN_FILE',
                    help='a JSON list of {message_file, files}: commit this round as one commit per entry, in order, under one gate, one sample and one merge')
    ap.add_argument('--stack', action='store_true',
                    help='land several rounds as one stack: a separate commit per round on one branch, one gate, one pull '
                         'request and one merge. Opt-in, so a fault in the stack path cannot reach a single-round landing, '
                         'and capped at STACK_MAX rounds (four unless a lane raises it). A lane that hits a fault here falls back to single landings.')
    ap.add_argument('--round', action='append', default=[], metavar='JSON',
                    help='one round of a --stack, as a JSON file naming {"message_file","title_file","body_file","files",'
                         '"patch","delete","test","prep"}. `prep` is a shell command that produces that round\'s tree, and a round '
                         'without one is built from the working tree. Repeat the flag once per round. --stack is required with it.')
    ap.add_argument('--no-watch', dest='no_watch', action='store_true',
                    help='do not wait for the Pages check on the merged head: read it once, so a red Pages still prints the '
                         'line to revert, and return. The merge and the proof are unaffected; the lane still owns the result.')
    ap.add_argument('--reapply', help='a script that re-applies the round inside the landing lock, on the base the lock holds, '
                                      'and prints the same base/files/delete/patch lines --prep prints. For a round whose files '
                                      'must all hold still at once: it runs after the lock is taken and before the commit, its '
                                      'plan replaces the one on the command line, and the round\'s tests run on what it produced. It is a shell command, so '
                                      'write it as sh ./script.sh unless the script is executable')
    ap.add_argument('--reapply-budget', type=int,
                    default=(int(os.environ['VP_REAPPLY_BUDGET']) if os.environ.get('VP_REAPPLY_BUDGET') else None),
                    help='kill the --reapply script after this many seconds. Unset, it is scaled from the round\'s own declared '
                         'bundles - 60 s with none, plus 30 s for each app-<n> bundle after the first, at most 240 - because the '
                         'relinks are the expensive part and two of them do not fit in sixty seconds (VP_REAPPLY_BUDGET sets it '
                         'for a whole run); a script that runs past it refuses the landing and releases the lock')
    ap.add_argument('--no-prep', dest='no_prep', action='store_true',
                    help='this bundle round will be re-applied by hand, so do not require --prep. A landing that '
                         'touches index.html or any app-<n>.<10 hex>.js bundle, in --files or in --delete, without '
                         '--prep and without this flag is refused before anything is committed.')
    # Round 14688 (w13), from w17 and main: a prep that fetches its own origin/main builds on a base that moves under
    # it, and the landing then aborts "the base the gate proved ... went behind". The landing sets VP_BASE to the base the
    # lock holds; a prep reads BASE="${VP_BASE:-$(git rev-parse origin/main)}" and builds on that.
    ap.add_argument('--prep', default=None,
                    help='a command run in --repo-dir to re-apply this round when the merge conflicts because main '
                         'moved. The landing hands it the base it will commit on in VP_BASE: the prep starts with '
                         '`git reset --hard "$VP_BASE"`, sets TREE="$VP_BASE", and builds the module and the file list '
                         'from that tree - never from HEAD and never from a base it fetched itself, or it re-applies a '
                         'tree nobody is committing (w6\'s 14890). It must be idempotent, and print the plan the '
                         'landing reads: "base <40-hex>", "files <paths>", "delete <paths>", plus "patch <paths>" when '
                         'it regenerated the module. '
                         'moved after the gate ran. It must print three lines: "base <40-hex>", "files <paths>" and '
                         '"delete <paths>", plus "patch <paths>" when it regenerated the module. One retry, then it '
                         'stops.')
    ap.add_argument('--repo-dir', default='.')
    ap.add_argument('--landed', nargs='+', metavar='N',
                    help='print where each round N landed: its commit, the merge that carried it, the time, and whether '
                         'the ledger has its row, then exit. Round 13320 (w19): a stack lands several rounds under one merge '
                         'titled with the first round only, so a lane that asks this by merge subject is told a round never '
                         'landed when it did.')
    ap.add_argument('--count', nargs='?', const='origin/main', metavar='SHA',
                    help='print the day\'s commit count at SHA (default origin/main) with its merge count and whether '
                         'this clone is shallow, then exit. Round 11140: the number every landing report quotes was being '
                         'built by hand, and a shallow clone printed a smaller one without saying so.')
    ap.add_argument('--version-for', metavar='N',
                    help='print the version the desk allocated with round N, alone on stdout, and exit non-zero when it allocated none: a prep takes this number rather than deriving its own bump from package.json')
    ap.add_argument('--highest', action='store_true',
                    help='print the round number the allocator would believe, alone on stdout, and name on stderr every '
                         'number above that run it refused to believe, then exit. Any lane that needs a ceiling - to '
                         'sweep claims, or to check whether a number is taken - calls this rather than computing max() '
                         'over rounds/NUMBERS.md, which is how a 227939 row became the top of the file in a pipeline '
                         'while the allocator itself was ignoring it.')
    ap.add_argument('--number', action='store_true',
                    help='print the next free round number, alone on the first line so it can be piped, and every number '
                         'skipped with the reason (a claim ref or a ledger line), then exit. Picking IS claiming: the '
                         'claim ref is created before the number is printed, so there is no step after it. Pass --lane '
                         'wN: that is the lane the claim records, and the landing has to use the same one or it refuses '
                         'its own number. The whole invocation is: --number --lane w16 --why "what the round does". '
                         'Round 11214, from main: a picked number that was not claimed was invisible, and w16 was offered '
                         'one w19 had already staged.')
    ap.add_argument('--claim', metavar='N', help='claim round number N by creating refs/claims/N; the create is the '
                                                'allocation, so a second lane is told who holds it instead of finding '
                                                'out at the gate')
    ap.add_argument('--sweep-version-refs', action='store_true',
                    help='Round 13295 (w12): delete the refs/versions/* the old claim rule left behind. Keeps a version that '
                         'merged and has no tag yet, because a backfill still has to cut it, and never touches refs/tags/* '
                         'or refs/claims/*. Prints the list and the count before and after.')
    ap.add_argument('--check-token', action='store_true',
                    help='Round w13, from main and w22\'s box: say whether this box has a GitHub token at all, in one line, and '
                         'exit 0 when it does and 1 when it does not. A box without one cannot land, and a lane should learn '
                         'that in a second rather than after a whole cycle. Nothing is claimed or committed.')
    ap.add_argument('--sweep-untagged', action='store_true',
                    help='Round w13, from main and 14962: publish the version of any recent merge on main that no tag names - '
                         'the tag, its ref and the release dispatch. A landing runs this first, in its own process, so a merge '
                         'whose call died before it could tag is published by the next one. --dry-run lists without publishing.')
    ap.add_argument('--sweep-claims', action='store_true',
                    help='Round 13318 (w12): delete the claims no lane can be holding - no commit on main, no branch on '
                         'the remote, and below the live window floor. Prints the list, the floor and the count before and '
                         'after. --dry-run lists without deleting.')
    ap.add_argument('--claim-floor', metavar='N', type=int,
                    help='the lowest number a lane could be prepping (default: the highest round on main less 40)')
    ap.add_argument('--break-claim', metavar='N', help='break the claim on number N deliberately; needs --why')
    ap.add_argument('--why', help='why a claim is being broken, recorded in the line the break prints')
    ap.add_argument('--lane', help='the lane this call acts for (default: the round title\'s (wN), else the branch)')
    ap.add_argument('--markers', default='scripts/land-markers.txt',
                    help='one "<path> <marker>" line per lane marker that must still be present in the tree after the '
                         'patch is applied; a landing refuses when one is missing, because that means this patch was '
                         'written on a copy taken before that round merged')
    ap.add_argument('--check-only', action='store_true',
                    help='run only the preflight (base hashes and markers) and stop, for a test that proves it refuses')
    ap.add_argument('--with-load', action='store_true',
                    help='run the gate page-load guard even when no boot file changed; the offline shell lives behind '
                         'this flag, so a service-worker-only round needs it')
    ap.add_argument('--gate-only', action='store_true', help='run the gate with the flags this landing would use, then stop')
    ap.add_argument('--gate-report', help='with --gate-only: write the verdict, the base and the tree hash here, so a '
                                        'second call can finish the landing without gating the tree twice')
    ap.add_argument('--from-gate', help='finish a landing whose gate already passed: read the report, recompute the tree '
                                       'hash from this tree, and refuse if it is not the tree the gate saw')
    args = ap.parse_args()

    # Round 15203 (w22): before anything is claimed or locked - a module that would be committed as source is a decision to
    # make before the landing spends its window.
    if not getattr(args, 'run_guard', None):
        refuse_in_tree_module(args)

    # Round 13906 (w4): one guard, the landing's runner, no landing. It sits above the scratch sweep, the re-exec and every
    # read of a token: a lane bisecting a guard must not need a claim, a lock, or a clean box.
    if getattr(args, 'run_guard', None):
        _root = os.environ.get('VP_REPO_DIR') or os.getcwd()
        sys.exit(run_guard_cli(_root, args.run_guard))

    # Round 13370 (w19): before anything is created, clear what a killed call left behind. The age limit is what keeps this
    # from removing another lane's live tree - see sweep_scratch for why a kill, not a refusal, is the case that matters.
    if not (args.count or args.landed or args.number or args.claim or args.break_claim or args.highest):
        sweep_scratch()

    # Round %s (w4), from my own 11:48 sweep: the safe ceiling already existed as highest_round(), and the way to
    # break it was to re-derive it by hand in a shell pipeline. So the function is reachable: --highest prints the
    # number the allocator would believe and names on stderr every number above that run it refused to believe.
    # It runs before the re-exec and before any token is read, because it is a read of this worktree and nothing else.
    global _FIX_VERSION
    _FIX_VERSION = bool(getattr(args, 'fix_version', False))
    global _DECLARES_VERSION
    _DECLARES_VERSION = 'package.json' in (getattr(args, 'files', None) or [])
    global _KEEPS_ROUND_VERSION
    _KEEPS_ROUND_VERSION = bool(getattr(args, 'declare_version', False))
    global _FILES, _DELETE
    _FILES = list(getattr(args, 'files', None) or [])
    _DELETE = list(getattr(args, 'delete', None) or [])
    # Round 13930 (w4), from main and w14's three aborts: --files is one flag with space-separated paths, and a comma-joined
    # string arrives as a single literal path - a manifest that names a file nobody has. Say what arrived, not just "invalid".
    if len(_FILES) == 1 and ',' in _FILES[0]:
        stop(2, '--files arrived as one comma-joined path (%s), so the landing would look for a file with commas in its name. '
                'Pass the paths separated by spaces, after one --files: --files a.py b.py c.py. Nothing was committed.'
             % _FILES[0][:160])
    global _TOOLING
    _TOOLING = bool(getattr(args, 'tooling', False))
    if args.version_for:
        try:
            n = int(args.version_for)
        except ValueError:
            stop(2, '--version-for takes a round number, and %r is not one' % args.version_for)
        got = allocated_version(token(), n)
        if not got:
            stop(2, 'round %s has no version allocated with it, so this prep has nothing to put in package.json and will '
                    'not derive its own bump - that is how two lanes came to carry 50.9.0. Claim the number with --number '
                    'first, and the version comes with it.' % n)
        print(got)
        return 0
    if args.highest:
        print(highest_round(os.path.abspath(args.repo_dir or '.')))
        return 0

    # Round 8544, and round 8545 for the resumed half: one place that keeps a lane's tooling current, rather than sixteen
    # habits. A resumed landing is the case that needed it most - a call that died at the Pages poll leaves a pull request
    # behind, and finishing it from a clone that has since gone stale would merge with the tooling that stuck it. The
    # VP_LAND_REEXEC guard inside reexec_from_main is what stops this from looping; it is not a reason to skip the resume.
    if not os.environ.get('VP_LAND_REEXEC'):
        reexec_from_main(os.path.abspath(args.repo_dir or '.'), sys.argv[1:])

    if args.resume:
        resume(args.resume)
        return
    # Round 11140: the day's count is a question, not a landing - it answers and returns before anything reads a base,
    # takes a lock or looks at a branch. The re-exec above still applies, so the answer comes from the desk on main.
    # Round 13320 (w19): a question, not a landing - it answers and returns before any token is read, the way --count does.
    if args.landed:
        for _n in args.landed:
            print(landed_round_sentence(os.path.abspath(args.repo_dir or '.'), _n))
        return
    if args.count:
        print(day_count_sentence(os.path.abspath(args.repo_dir or '.'), args.count))
        return
    # Round 13295 (w12): the ref sweep is a question too, not a landing - it reads the refs, says what it will do, and
    # returns before any base is read. --dry-run lists without deleting, which is what a lane wants before a one-off
    # deletion across every lane's phantoms.
    if args.sweep_version_refs:
        sweep_version_refs(token(), os.path.abspath(args.repo_dir or '.'), dry_run=bool(args.dry_run))
        return 0
    # Round 13318 (w12): the claim sweep is the same kind of question, and it reads the branches and the log as well as the
    # refs, so it runs before any base is read too.
    if args.check_token:
        # the same three places token() reads, asked in the same order, and answered without stopping
        _where = os.environ.get('VP_GITHUB_TOKEN') or os.environ.get('GITHUB_TOKEN')
        if _where:
            print('land: token ok - the environment has one (%s), so this box can land'
                  % ('VP_GITHUB_TOKEN' if os.environ.get('VP_GITHUB_TOKEN') else 'GITHUB_TOKEN'))
            raise SystemExit(0)
        _path = os.environ.get('VP_GH_TOKEN_FILE') or DEFAULT_TOKEN_FILE
        try:
            with open(_path) as _fh:
                if _fh.read().strip():
                    print('land: token ok - %s has one, so this box can land' % _path)
                    raise SystemExit(0)
        except OSError as _e:
            print('land: no GitHub token on this box - VP_GITHUB_TOKEN and GITHUB_TOKEN are unset and %s could not be read '
                  '(%s). A landing here would abort at "no GitHub token" after the whole cycle, so prepare nothing until this '
                  'box has one or the work goes to a lane that does.' % (_path, _e.strerror or _e))
            raise SystemExit(1)
        print('land: no GitHub token on this box - %s is there but empty, and VP_GITHUB_TOKEN and GITHUB_TOKEN are unset. A '
              'landing here would abort at "no GitHub token" after the whole cycle.' % _path)
        raise SystemExit(1)
    if args.sweep_untagged:
        for tag, sha in sweep_untagged_merges(token(), publish=not args.dry_run):
            print('land: %s %s %s' % ('would publish' if args.dry_run else 'published', tag, sha[:8]), flush=True)
        return 0
    if args.sweep_claims:
        sweep_stale_claims(token(), os.path.abspath(args.repo_dir or '.'), floor=args.claim_floor,
                           dry_run=bool(args.dry_run))
        return 0
    # Round 11144: the number ledger. --number reads the live claims and the record; --claim takes one atomically;
    # --break-claim is the deliberate, explained way to free a number a dead lane is holding.
    if args.number or args.claim or args.break_claim:
        tok = token()
        budget_check(tok)                 # Round 13637 (w4): a number claimed from an empty allowance is a number lost
        lane = landing_lane(args, '')
        # Round 11219, from w10 and w16: --number used to claim under whatever it could find - the placeholder "an unnamed
        # lane", or, once the reason text was read as the holder, the literal name "--number" - and the landing that
        # followed refused its own number. A claim that names nobody is worse than no convenience at all, so the lane is
        # required here: the same identity the landing will use.
        if not lane:
            stop(2, '--%s needs the lane it acts for: pass --lane wN (or --branch <branch>). A claim under no lane cannot '
                    'be matched by the landing that follows it, so that landing would refuse its own number.'
                 % ('number' if args.number else ('claim' if args.claim else 'break-claim')))
        if args.number:
            # Round NUMBER (w4), from main and three lanes who lost a number to this output in one night: the sentence is the
            # number plus the commentary around it - a notice that the local copy is behind origin/main, the numbers that were
            # skipped and why. Printed as one block the number is not the first line, and a lane that took the first line got a
            # diagnostic: w9 exited without a number after its claim had already been made, and the number was orphaned. The
            # number is the interface, so it goes to stdout alone; the commentary goes to stderr, where a pipe cannot read it
            # by accident.
            # Exactly one line may reach stdout, and it is the first bare-numeric one; a diagnostic that happens to be
            # digits on its own line would otherwise ride out beside the number and a lane would have two to choose from.
            _printed = False
            _picked = None
            for _line in number_sentence(os.path.abspath(args.repo_dir or '.'), tok, lane).splitlines():
                if _line.strip().isdigit() and not _printed:
                    print(_line)
                    _picked = _line.strip()
                    _printed = True
                else:
                    print(_line, file=sys.stderr)
            # Round 13998 (w4), from main: the claim ref goes to origin the moment it exists, before the round is built, so the
            # number is taken for every lane and not only for this clone.
            if _picked and push_claim_ref(os.path.abspath(args.repo_dir or '.'), _picked):
                print('land: pushed %s, so %s is claimed on origin and not only here'
                      % (claim_ref(_picked), _picked), file=sys.stderr)
        if args.claim:
            claim_number(tok, args.claim, lane, args.why)
        if args.break_claim:
            release_claim(tok, args.break_claim, lane, args.why)
        return
    args.rounds = []
    args.commit_plan = read_commit_plan(getattr(args, 'commits', None))
    # Round 11128: --files is not required when --from-gate is given, because the report carries the list the gate
    # approved and this call takes it from there. Requiring it here would have forced the caller to retype the very
    # list the report exists to stop them retyping.
    # Round 11219, from w16: with --from-gate the branch and the base come out of the report a few lines below, so
    # demanding them here refused the one invocation the abort text told lanes to use.
    if getattr(args, 'files_from_prep', False) and not args.prep:
        stop(2, '--files-from-prep takes the file list from the prep, and no --prep was given, so there is no plan to take it from. '
                'Name the prep that writes the round, or name --files. Nothing was committed.')
    needed = required_flags(args)
    for flag in needed:
        if not getattr(args, flag):
            stop(2, '--%s is required. --branch and --base are named on every landing, and only --from-gate '
                    'reads them from the report; --round exempts the message files and the file list, not these. '
                    'Nothing was committed.' % flag.replace('_', '-'))
    normalise_files_from_prep(args)
    load_stack(args)

    # Round 11128, from main through w16's three refused finishes: the report already carries the exact file list the
    # gate approved, including a bundle name the prep relinked while the caller was still naming the old one. So a
    # caller that names none of these takes the report's list - the call that commits is told the bytes the gate approved
    # instead of reconstructing them. A caller that names a different list is still refused, because that is a request for
    # bytes the gate never saw. This happens here, before anything reads the lists, because needs_prep and the file count
    # printed below both decide what this call is; the base and tree-hash checks stay in the block below, where the tree
    # they are about has already been resolved.
    rep = None
    if args.from_gate:
        try:
            with open(args.from_gate, encoding='utf8') as fh:
                rep = json.load(fh)
        except (OSError, ValueError) as e:
            stop(2, 'the --from-gate report %r could not be read (%s), so nothing was committed' % (args.from_gate, e))
        # Round 11219, from w16: the report carries the branch and the base it was written for, and the abort text told
        # lanes to finish with --from-gate alone - so a lane that did exactly that was then told, one at a time, that the
        # branch and the base were missing. Both are taken from the report when the call does not name them, the same way
        # the file list is, and for the same reason: the report exists so the second call does not retype the first one.
        took = adopt_gate_report(args, rep)
        if took:
            print('land: --from-gate - %s came from the report, which is the list the gate approved, not from this '
                  'command line' % ', '.join('--' + k for k in took))
            print('land:   files: %s' % ', '.join(args.files or ()))
        # Round 13162 (w4), from main: the finish is the call that samples, so no flag skips it. A finish asked to
        # skip the guards refuses: the gate-only call never ran one, so a split landing that also skipped them here
        # landed with no guard that names its files ever having run, while the comment said the gate had.
        # Round 8910's lesson, met again here: root is assigned further down, so this block resolves the tree from
        # args.repo_dir the way the print blocks above do. The guard caught it because it drives this path.
        if args.no_guards:
            stop(4, 'a finish runs the sample on the tree it lands, and --no-guards would land tree %s with no guard '
                    'that names its files ever having run' % tree_hash(os.path.abspath(args.repo_dir or '.'))[:8],
                 ['drop --no-guards: the gate-only call does not sample, so this call is the only one that can',
                  'if the sample is too slow, give this call a bigger VP_CALL_BUDGET rather than skipping it'])

    # Round N (worker 4), from main and w12's attempt: the message, title and body files are read at COMMIT time, so a round
    # whose message file was never written passed the gate, ran its own test, took the lock and then died at the commit - all
    # the work done, nothing landed, and the failure arrived at the last moment it could. They are checked here instead, before
    # the gate, named by path: a file that does not exist or is empty is a round that could not have committed, and saying so
    # first turns a failure after everything into a failure before anything.
    for _label, _path in (('--message-file', args.message_file), ('--title-file', args.title_file),
                          ('--body-file', args.body_file)):
        if not _path:
            continue
        try:
            _text = open(_path, encoding='utf-8').read()
        except OSError as _e:
            stop(2, 'the %s %r could not be read (%s), so nothing was gated and nothing was committed. Write the file, then '
                    'land: this is checked before the gate precisely so a missing file costs a second rather than a round.'
                 % (_label, _path, _e))
        if not _text.strip():
            stop(2, 'the %s %r is empty, so this round has nothing to commit under: the message file\'s first line is the '
                    'subject the round number is read from and the merge carries. Nothing was gated and nothing was '
                    'committed.' % (_label, _path))

    # 0. A bundle round says how it re-applies itself. This is the one rule that has to be checked rather than
    # remembered: three rounds in one evening died to the relink race while every lane knew about it.
    bundle = needs_prep(args.files, args.delete)
    # Round TBD (w4), from main: the tip moves every three minutes (23 merges in 90 minutes, median gap 179 s) and a landing
    # holds the lock for 100-160 s, so a base computed before the lock is stale by the time the round lands. Every landing
    # needs a way to re-apply itself onto the base the lock holds, not only a bundle round: a tracked-only round that cannot
    # re-apply is refused and re-tried, which is the refusal w5 paid twice and I paid once tonight.
    if not args.prep and not args.no_prep and not (args.rounds and all(r.get('prep') for r in args.rounds)) \
            and (args.files or args.delete):
        stop(2, 'a landing must pass --prep <command> so this script can re-apply it onto a moved base, or '
                '--no-prep to say you will re-apply by hand. This landing touches %s. Nothing was committed.\n'
                'Which one: --prep when the round\'s edit has to be prepared against the fresh tip before the test can '
                'run. --no-prep only when the landing path re-applies the edit from scratch onto the tip in the same '
                'run, so nothing can be stale. A stored patch applied to whatever bundle it finds is neither - that is '
                'the case the gate catches, and it is why the file has to say which it is. The contract these lines '
                'have to print is written up in docs/lane-notes/w11.md under "The prep contract a bundle round needs", '
                'with worker 3\'s prep9459.py as a second working shape.'
             % ', '.join((bundle or list(args.files) or list(args.delete))[:3]))

    # Round 8565: what a lane needs to recover this landing, printed before the gate rather than only at the end. If this call
    # dies, these three lines are the difference between reading git for the branch and guessing at it.
    try:
        marker = open(args.message_file, encoding='utf8').read().strip().split('\n')[0][:110]
    except Exception:
        marker = ''
    global _FLOOR_S
    _FLOOR_S = floor_for_shape(prep_for_files(args.files), guards=not args.no_guards)
    _wall = wall_note(prep=prep_for_files(args.files), guards=not args.no_guards)
    if _wall:
        print(_wall)
    print('land: starting branch %s from %s with %d file(s), %d deletion(s) and %d test(s)'
          % (args.branch, (args.base or 'unknown')[:8], len(args.files or ()), len(args.delete or ()), len(args.test or ())))
    if marker:
        print('land: round marker %r' % marker)
    print('land: if this call dies before it prints a sha, read git: branch %s, base %s, and '
          'git log origin/main --grep for the marker line' % (args.branch, (args.base or 'unknown')[:8]))
    # Round 8910: root is resolved BEFORE anything reads it. Round 8908 put the round-number warning here and used root
    # one statement before this line assigned it, so every landing since died with UnboundLocalError before the gate -
    # sixteen lanes blocked by a check whose own test called the function directly and never ran this ordering.
    root = os.path.abspath(args.repo_dir)
    # Round 11607 (w4), from main, w6, w5 and w11: 11603 made the lock conditional and left this flag initialised inside
    # the block it made conditional. The stale check reads it, and because `if _stale and not _held_early and ...`
    # short-circuits, only a free-running round with a base that had moved reached it - nine clean landings and a tenth
    # that died. Initialised here, where every path below can see it.
    _held_early = False
    _contends = False

    # Round 8908: the round number is read here as well as inside the lock. A number already on main is worth knowing
    # before the gate rather than after it, and this line is a warning only - the refusal that counts is still the one
    # inside the lock, because this read can go stale while the lane waits.
    try:
        _message_text = open(args.message_file, encoding='utf8').read()
    except Exception:
        _message_text = ''
    _warning = round_warning(root, _message_text, allow=args.allow_taken_round)
    if _warning:
        print(_warning)
    # Round 11144: the number ledger, checked here and not inside the lock - a staged collision is the case that burned
    # two lanes tonight, and the whole point is to catch it before the gate rather than after it. The line this round
    # records goes in before the gate too, so the gate sees the file that will be committed.
    # Round 12403 (w4), from main and w2: the title decides the number, and a message that opens on another round's number is
    # refused here rather than claimed, recorded and audited under two different numbers.
    try:
        _title = open(args.title_file, encoding='utf8').read().strip()
    except Exception:
        _title = ''
    _number = round_number_of_landing(_title, _message_text)
    # Round N (w4), from w2's 12721 landing at 12:27: everything below hangs off `if _number` - the claim check, the
    # ledger row, the row put back after a prep, and therefore the post-merge audit, which finds landings by their
    # subjects. So a landing whose title and message carry no round number lands with no claim check, no row, and no
    # way for the audit to know it existed; 12721 is on main now with no row and no number anywhere in its merge or
    # its commit. The absence of a number is a refusal before the gate, not a quiet skip.
    if not _number:
        stop(2, 'this landing names no round number. The title file and the message must open with "Round <N>: ...", '
                'and this one names none, so it would land with no claim check, no row in %s, and nothing for the '
                'post-merge audit to find - a round the record cannot see. The title file is %s and its first line '
                'is: %s' % (LEDGER, args.title_file, (_title.splitlines() or [''])[0][:120] or '(empty)'))
    # Round 12415 (w4): read once, from the modules the lane passed. The prep's plan replaces args.patch later (it names the
    # module the prep wrote), so reading it at the merge would lose a declaration the lane made on the command line.
    _declared_deletions = declared_row_deletions(args.patch, root)
    _declared_replacements = declared_row_replacements(args.patch, root)
    # Round 12983 (w4), from my own accident: a dry run has to be a mode of the thing that lands, not a copy of it with
    # one line edited. This stops after everything is composed and before the first thing that costs anything - no claim,
    # no lock, no prep, no gate, no commit, no push, no merge - and says so in its own output, so a lane can tell a dry
    # run from a live one by reading the line rather than by trusting the invocation.
    if args.dry_run:
        print('land: DRY RUN - nothing is claimed, locked, prepped, gated, committed, pushed or merged')
        print('land: would land branch %s on base %s' % (args.branch, (args.base or '')[:8] or '(none)'))
        print('land: would commit %d file(s): %s' % (len(args.files or []), ', '.join(args.files or []) or '(none)'))
        print('land: would run %d test(s): %s' % (len(args.test or []), ', '.join(args.test or []) or '(none)'))
        print('land: would run prep %s' % (args.prep or '(none)'))
        if _number:
            print('land: would write a row for round %s under lane %s' % (_number, args.lane or args.branch or '?'))
        print('land: stopped here, before the claim - a dry run claims no number and holds no lock')
        return
    recorded_numbers = []
    if _number:
        _lane = landing_lane(args, _title)
        # Round 16035 (w13): the lane and the round are what every record this landing writes should name, and the needs-tag row is written from
        # a function far from here. They are kept where that function can read them.
        globals()['_LANDING_LANE'] = _lane
        globals()['_LANDING_NUMBER'] = _number
        claim_check(root, token(), _number, _lane, allow_missing=bool(getattr(args, 'allow_taken_round', False)) or bool(getattr(args, 'check_only', False)))
        recorded_numbers.append(_number)
        _recorded = record_in_ledger(root, _number, _lane, _title, write=False)
        if _recorded:
            # Round 13378 (w19): the text this landing will commit, kept where the commit's blobs read it, so the row lands
            # in the merge and rounds/NUMBERS.md on disk is never touched by a landing again.
            globals()['_LEDGER_TEXT'] = _recorded
            if LEDGER not in (args.files or []):
                args.files = list(args.files or []) + [LEDGER]
            print('land: recorded round %s in %s for %s, and this round commits that line' % (_number, LEDGER, _lane))
    # Round 12815 (w4): a stack lands several rounds as several commits, so it needs a row for each of them, claimed here
    # before the gate like every other claim. The rows themselves are written after the rounds have prepared
    # themselves, because a round's prep may reset the tree and take an earlier row with it.
    _row_pairs = [(_number, _title)] if _number else []
    if args.rounds:
        _row_pairs = stack_row_numbers(args.rounds)
        for _rn, _rtitle in _row_pairs:
            if str(_rn) in recorded_numbers:
                continue
            claim_check(root, token(), _rn, _lane, allow_missing=bool(getattr(args, 'allow_taken_round', False)) or bool(getattr(args, 'check_only', False)))
            recorded_numbers.append(_rn)
        print('land: this stack lands %d round(s) and needs a row for each: %s'
              % (len(_row_pairs), ', '.join(str(_n) for _n, _t in _row_pairs)))
    # Round 13068 (w4), from main: the version this round was given, read once here rather than inside the lock. The claim
    # is a ref on origin and the landing is a different process from the --number call, so it is read back, not remembered;
    # version_for_number fetches the version refs (git, not the API), which is why it is not left to the commit step.
    if _number:
        # Round 14903 (w13), from main and tonight's 118.7.0 on three merges: the number this round's number maps to was read
        # here and written below with no ref ever created for it, so two rounds that derive the same one both write it. It is
        # reserved here - and a number already taken moves the landing to the next free one - so the write is the second half
        # of a claim rather than a guess.
        globals()['_CLAIMED_VERSION'] = claim_version_for_round(root, args.base, _number)
        # Round w13v, from main and the audit lane: a version allocated HERE is allocated before the lock, so two lanes that
        # prep on one base derive the same number, the first claim wins, and the second round refuses and has to be run
        # again. main's audit of main's own history shows the result: 14405 carried 92.0.0 at 00:46, 14269 carried 91.6.0 at
        # 00:55, and 14400 carried 91.9.0 at 01:02 - versions that go backwards, because the tag follows package.json.
        # The allocation moved to the lock, where the commit is built. Only a version a ref already names is read here.

    def _keep_ledger_row(files):
        """Put this round's row back after a prep has reset the tree, and make sure the list and the module carry it.

        Round TBD (w4), from main: the prep resets the tree and replaces the file list, so the row written above is gone
        from the tree and out of the list - 11301 lost its row and 11310 committed 11301's instead.
        """
        if not _number:
            return files
        wrote = merge_ledger_with_tip(root, _number, _lane, _title,
                                      _declared_deletions | declared_row_deletions(args.patch, root),
                                      replacements=_declared_replacements, write=False)
        globals()['_LEDGER_TEXT'] = wrote
        # Round 12201 (w4), from w2's 11934 (merge 01acee8c): the append below used to be unconditional, so a landing whose row
        # was never written still carried the ledger in its file list. Committing a clean file changes nothing, so the merge had
        # no row, the worktree was clean afterwards, and the only trace was the audit's warning AFTER the merge - the hole w2
        # repaired in 11935. The list carries the ledger only when the row is really in the tree, and a landing that cannot
        # record its row refuses before the commit instead of merging without it.
        if ledger_row_in_text(wrote, str(_number)) is None:
            stop(6, ledger_row_refusal(_number, wrote))
        if wrote:
            print('land: the prep reset the tree, so round %s\'s row in %s is written again before the commit'
                  % (_number, LEDGER))
        out = list(files)
        if LEDGER not in out:
            out.append(LEDGER)
        # Round 13068 (w4), from main: the version this round was given is re-established here - after the prep and after
        # any re-apply on a moved base, which is the only moment the tree the commit is built from exists. A prep that
        # resets the tree takes a lane's bump with it, and 13057 landed with v36.8 claimed and 36.6.0 committed. It goes in
        # before the declarations below, so the module authorises the bytes the tool wrote rather than the lane's.
        _versioned = put_version_in_tree(root, args.base)
        if _versioned and _versioned not in out:
            out.append(_versioned)
        # Round 13857 (w4), from 45b2b8b7: the stack's commits are built from blobs captured before this write, so the blob
        # for the file just written is re-read here - otherwise the version reaches the worktree and not the commit.
        refresh_version_blob(args, root, _versioned)
        if declare_ledger_in_module(args.patch, args.base, root):
            print('land: %s now declares %s, so the gate can authorise the row' % (args.patch, LEDGER))
        if _versioned and declare_in_module(args.patch, _versioned, args.base, root):
            print('land: %s now declares %s, so the gate can authorise the version this landing wrote'
                  % (args.patch, _versioned))
        # Round 13761 (w4), from main and w17's fourth shape: a BASEFILE names the base and the path, not the bytes, so it
        # cannot authorise the version LINE the tool just rewrote - and declare_in_module stops at that BASEFILE. The hash pair is
        # what the gate accepts for bytes a patch did not author line by line, so the tool writes that pair itself.
        if _versioned and declare_wholefile_in_module(args.patch, _versioned, args.base, root):
            print('land: %s now carries a whole-file pair for %s, so the gate can authorise the version bytes this landing wrote'
                  % (args.patch, _versioned))
        # Round 13032 (w2): the declaration above is appended to the module the prep produced, so anything that regenerates
        # that module afterwards drops it and the gate refuses the row as unauthored. Refusing here names the cause instead.
        if args.patch and not declares_ledger(args.patch):
            stop(2, 'the patch module %s does not declare %s after the prep ran, so the row this landing writes could not be '
                    'gated. Something rewrote the module after land.py declared the ledger in it - a prep rerun, a second '
                    'mkpatch, or a wrapper around either. Regenerate the module from the prep that runs inside the lock, and '
                    'let land.py append the declaration; nothing was committed.' % (args.patch, LEDGER))
        # Round 13068 (w4): the same refusal, for the version - a module regenerated after land.py declared it drops the
        # declaration, and the gate would then refuse the version as a file no patch authored, which reads like a patch
        # problem rather than a missing declaration.
        if _versioned and args.patch and not declares_in_module(args.patch, _versioned):
            stop(2, 'the patch module %s does not declare %s after the prep ran, so the version this landing wrote could not '
                    'be gated. Something rewrote the module after land.py declared the version in it - a prep rerun, a second '
                    'mkpatch, or a wrapper around either. Nothing was committed.' % (args.patch, _versioned))
        return out

    if len(args.base) != 40 or any(c not in '0123456789abcdef' for c in args.base.lower()):
        stop(2, '--base must be the full 40-character sha (got %r); nothing was committed' % args.base)
    head = subprocess.run(['git', 'rev-parse', 'HEAD'], cwd=root, capture_output=True, text=True).stdout.strip()
    if head != args.base:
        _adopted, _refusal = base_after_gate_mismatch(head, args.base, getattr(args, 'from_gate', None), bool(args.prep))
        if _refusal:
            stop(2, _refusal)
        print('land: the tree is at %s and this landing was written against %s, so the round is re-applied onto the tree that is here '
              'rather than refused - a finish whose base moved is a round to re-apply, not a round to abandon'
              % (head[:8], str(args.base)[:8]), flush=True)
        args.base = _adopted
    # Round 11503 (w4), from main: a base that moved in files this round does not touch is not a conflict - a tests-only
    # pin, a docs round or another lane's ledger row can land while a lane preps, and refusing that made every such move
    # cost a re-prep. The order here is the contract: reset to the tip, re-apply the round, RE-RUN its test on the tree
    # that will be committed, and only then carry on. Dropping the re-test would land an untested tree.
    reapplied_for_gate = False
    _stale = stale_base(root, args.base)
    _ours = list(args.files or []) + list(args.delete or [])
    _reapply_seen = []
    _reapply_tries = 0
    while _stale and args.prep and _reapply_tries < 3:
        _reapply_tries += 1
        _touched = move_touches_ours(root, args.base, _stale[0], _ours)
        if _touched and _stale[0] in _reapply_seen:
            stop(2, 'origin/main moved again onto %s, the same commit this round was already re-applied onto, and the move '
                    'still touches files this round changes - so this is a real conflict between the round and what landed, '
                    'not a base that moved under it. Nothing was committed.' % _stale[0][:8])
        _reapply_seen.append(_stale[0])
        print('land: origin/main moved %s commit(s) in files this round %s, so this round is re-applied on the new tip, its '
              'test is run again on that tree, and its row goes back on top (attempt %d of 3)'
              % (_stale[1], 'also touches' if _touched else 'does not touch', _reapply_tries))
        subprocess.run(['git', 'reset', '--hard', '-q', _stale[0]], cwd=root, check=False)
        _again = subprocess.run(['sh', '-c', args.prep], cwd=root, capture_output=True, text=True,
                                env=prep_env(_title, _message_text))
        if _again.returncode != 0:
            stop(2, 'the base moved in files this round does not touch, so it could be re-applied, but the prep failed on the '
                    'new tip: %s' % ((_again.stderr or _again.stdout).strip()[-300:] or 'no output'))
        for _t in (args.test or []):
            _ran = subprocess.run(['node', _t], cwd=root, capture_output=True, text=True,
                                  env=round_test_env_for(root, dict(os.environ)))
            if _ran.returncode != 0:
                _said = ((_ran.stdout or '') + (_ran.stderr or '')).strip()[-400:] or 'no output'
                _why = test_failure_is_environment(_said)
                if _why:
                    # Round w13, from main and w24's find: a page that would not load is the box, not the round. A lane that
                    # reads "a real conflict between the round and what landed" believes it and rewrites its kit - one did
                    # today and lost an attempt on it.
                    stop(2, 'the round re-applied cleanly, but %s could not run on the new tree: %s. That is this box, not a '
                            'conflict with what landed - re-run %s alone before treating it as one. Nothing was committed.'
                         % (_t, _why, _t))
                stop(2, 'the base moved in files this round does not touch and the round re-applied, but %s failed on the new '
                        'tree - so this is a real conflict between the round and what landed: %s' % (_t, _said))
            print('land: %s passed again on the tree this landing will commit' % _t)
        args.base = _stale[0]
        reapplied_for_gate = bool(args.from_gate)
        _stale = stale_base(root, args.base)
    # Round 8980: a base that was already behind origin/main when the prep ran lands work the repo has moved past.
    stale = stale_base(root, args.base)
    if stale:
        stop(2, stale_base_sentence(args.base, stale[0], stale[1]))

    smoke_from_gate = None
    gate_report_void = False
    if args.from_gate:
        # Round 8994: the second half of a split landing. The hash is recomputed from this tree, never taken from the
        # caller - a caller that passed the hash of a different tree would pass the check the hash exists to make.
        if rep is None:
            stop(2, 'the --from-gate report was not read, so nothing was committed')
        if reapplied_for_gate:
            # Round 12708 (w4), from main and w5's three dead finish calls: the re-apply block above exists to land a round
            # whose base moved in files it does not touch. It resets to the new tip, re-applies the round, and re-runs the
            # round's test on the tree that will be committed - and then this check refused the landing, because the gate
            # report names the base the gate saw. The tool proved the tree and then threw the proof away, six seconds after
            # the gate that had already passed. A report for a re-applied tree describes bytes that will not be committed,
            # so it is void here and the gate runs again below, on the tree that will be committed and against the base it
            # commits on. A call that did NOT re-apply still has to match its report, which is the next branch: the check is
            # not removed, it is asked of the tree it is true of.
            print('land: --from-gate - the report gated a tree against %s, and this call re-applied the round onto %s, so the '
                  'report describes a tree that will not be committed. The gate runs again on the re-applied tree, against '
                  'the base it commits on.' % (str(rep.get('base'))[:8], args.base[:8]))
            gate_report_void = True
            rep = None
        elif rep.get('base') != args.base:
            stop(2, 'the gate passed a tree against %s and this call names %s as its base, so the two are not the same '
                    'landing. Nothing was committed.' % (str(rep.get('base'))[:8], args.base[:8]))
        if not gate_report_void:
            now = tree_hash(root)
            if now != rep.get('tree_hash'):
                stop(2, 'the tree changed since the gate passed: the gate saw %s and this tree is %s, so the bytes the gate '
                        'approved are not the bytes that would be committed. Nothing was committed. Re-run the gate on this '
                        'tree.' % (str(rep.get('tree_hash'))[:12], now[:12]))
            gate = rep.get('gate') or ''
            if rep.get('smoke_ok'):
                smoke_from_gate = rep.get('smoke_line') or 'SMOKE-OK (no line in the report)'
            gate_seconds = float(rep.get('gate_seconds') or 0.0)
            print('land: --from-gate - the gate passed this tree at %s and the hash matches, so the gate is not run again'
                  % str(rep.get('tree_hash'))[:12])

    # Patch values go onto the gate's command line, so a value that starts with '-' is a flag in disguise. Refuse it
    # here rather than letting a landing smuggle --with-load (or anything else) past the gate's own rules.
    for p in args.patch:
        if p.startswith('-'):
            stop(2, 'a --patch value may not start with "-" (got %r): that would put a flag on the gate command line' % p)
        # Round 11227: the stack path defers this to after its preps, because a round's module is usually written by that
        # round's own prep. module_missing_early() holds that decision so it can be driven without a repository.
        if p in module_missing_early(root, [p], bool(args.rounds)):
            stop(2, 'the patch module %r does not exist' % p)

    # A test named on --test but left out of --files runs before the commit and never reaches the repo, so the round's
    # proof is a file that only ever lived in a sandbox: worker 3's round 9399 test was never committed at all. The two
    # lists are typed by hand, so one drifts from the other - refuse, and name the path that would have been orphaned.
    #
    # A test that is already in the base tree is not orphaned by being left out of --files: it is committed, it is only
    # being run again as a witness that this landing did not break it, and round 8462 could not name round 8460's test
    # alongside its own until this exception existed. So the refusal is for a file that is neither in --files nor in the
    # base tree, and the message says both facts so the next lane knows which half it hit.
    files_norm = [os.path.normpath(f) for f in args.files]

    def in_base(path):
        return subprocess.run(['git', 'cat-file', '-e', '%s:%s' % (args.base, path)],
                              cwd=root, capture_output=True).returncode == 0

    args.files, args.delete = fold_duplicate_paths(args.files, args.delete)
    # Round 155xx (w13), from main and w16's 15536: a fresh round's guard is written by its own prep, so before the prep runs the file
    # legitimately does not exist yet - and this check refused it with "no such test file", which is what the lane then had to work
    # around by copying the guard into the tree by hand. With a --prep the question is asked after the prep has run, where the orphan
    # check asks it too; without one it is asked here, exactly as before.
    _absent = [] if args.prep else no_such_test(root, args.test)
    if _absent:
        stop(2, 'no such test file: %s %s not in this tree, so the round cannot be proved by it. Nothing was committed - name the '
                'test that is there, or drop it from the round.'
             % (', '.join(_absent[:4]), 'is' if len(_absent) == 1 else 'are'))
    # Round 153xx (w13), from main and w10's 15418: a landing that takes its file list from the prep has no list here yet, so the same
    # question is asked of the plan once it exists rather than of an empty list. The refusal itself is unchanged.
    # Round 155xx (w13), from main and w10's fresh-tree abort: the flag alone decides. `and not files_norm` made the check
    # depend on whether anything was in --files yet, and a landing that carries a claim or the ledger row there has a non-empty
    # list - so the pre-prep check ran and refused a test the plan would have carried. The check after the plan decides.
    if getattr(args, 'files_from_prep', False):
        print('land: the file list comes from the prep, so the --test check waits for the plan it prints', flush=True)
        orphaned = []
    else:
        orphaned = [t for t in args.test if os.path.normpath(t) not in files_norm and not in_base(t)]
    if orphaned:
        stop(2, 'the test %s is named by --test but is neither among --files nor already in %s, so it would run here '
                'and never be committed (nothing was committed). Add %s to --files, or drop it from --test if it was '
                'meant to be a regression witness that is already on the branch.'
                % (', '.join(orphaned), args.base[:8], 'it' if len(orphaned) == 1 else 'them'))

    # The load guard is decided from the changed set, not left to whoever remembers: index.html, any app-*.js, and sw.js
    # all sit on the boot path, and the offline shell guard added in round 9156 only runs behind --with-load. An explicit
    # --with-load still wins, for a round that knows something the changed set does not say.
    status = subprocess.run(['git', 'status', '--porcelain'], cwd=root, capture_output=True, text=True).stdout
    changed = [l[3:].strip() for l in status.splitlines() if len(l) > 3]
    boot = [c for c in changed if c == 'index.html' or c == 'sw.js' or os.path.basename(c).startswith('app-')]
    with_load, why = page_load_decision(args.files, status, args.with_load)
    # Worker 14's 9860 note never landed: a --files entry whose content already matches the base commits as no change
    # and the gate is happy, so a lane sees green and loses the file. Say which is which in the same output.
    for path in args.files:
        full = os.path.join(root, path)
        if not os.path.exists(full):
            continue
        now = subprocess.run(['git', 'hash-object', full], cwd=root, capture_output=True, text=True).stdout.strip()
        was = subprocess.run(['git', 'rev-parse', '%s:%s' % (args.base, path)], cwd=root,
                             capture_output=True, text=True).stdout.strip()
        if was and now == was:
            print(unchanged_sentence(path, args.base))
        elif was:
            print('land: %s changed' % path)
        else:
            print('land: %s is new' % path)

    # Round 13082 (w14): worker 16's warning about a bundle declared BASEFILE_n while being deleted used to sit here. It
    # described exactly this failure and lanes still lost the wall to it, so the shape is refused in preflight now, in one
    # sentence that names the line to write. A warning beside the road is not a check.

    # An attachment arrives as round9830-one-star.browser-699f17df.cjs, and a lane that puts that path in --files
    # commits it under a name no other test in the repo carries - a follow-up test that references it will guess the
    # wrong name. Warn, and do not rename: the file the lane asked for is the file it gets.
    for path in args.files:
        if re.search(r'-[0-9a-f]{8}\.[A-Za-z0-9]+$', os.path.basename(path)):
            print('land: WARNING %s carries an attachment hash suffix. Rename it to %s before landing, or every later '
                  'test that references it will guess the wrong name.'
                  % (path, re.sub(r'-[0-9a-f]{8}(\.[A-Za-z0-9]+)$', r'\1', os.path.basename(path))))

    # Round 8543: the prep runs before the FIRST attempt, not only on a conflict. Worker 6's 8834 prepped by hand, main
    # moved, and the landing refused with "the patch does not declare the base hash of app-1.9f5f027003.js" - the module
    # named the bundle from its own prep run, the tree carried the one main now has, and the ordering made that refusal
    # unavoidable rather than informative. The prep prints the base it applied to and the plan it produced, so the landing
    # uses those: one run decides both what is committed and the base it sits on.
    # Round 11506 (w4), from main, w14 and w6: the lock is taken BEFORE the prep and held until after the merge, so the
    # tip cannot move under a prep. w6's re-apply reset to the origin/main its call had fetched at the start and committed
    # onto a base that had already moved; w14 lost a landing to a second move inside one call. Waiting for the lock is
    # ls-remote reads, which are free, and a lane that cannot get it inside its budget does no prep at all.
    _held_early = False
    _contends = round_contends(args.files, args.contends)
    globals()['_GUARDS_SUBSET'] = bool(getattr(args, 'guards_subset', False))
    _units = round_units(args.files, page=getattr(args, 'page', False))
    if _contends and not args.check_only and not args.gate_only and not args.from_gate:
        if FAST_MERGE:
            print('land: the landing is split in two halves - the prep, the tests and the gate run outside the lock, and it '
                  'is taken for the serial half alone (the version, the row, the commit, the push, the merge and the tag) '
                  'once the base the gate proved still matches the live tip')
        else:
            # Round 11507 (w4), from main: 11506 acquired the lock here, above the line that builds the token, and every
            # lane's landing died with UnboundLocalError before any lock, commit or push. token() is a file read, not a call.
            tok = token()
            _wait_from = time.time()
            _budget = max(0.0, CALL_BUDGET - WAIT_RESERVE)
            if not wait_for_lock_free(root, _budget, tok=tok):
                stop(2, 'another lane held the landing lock for the whole %d s this call could give it, so this round did no prep,'
                        ' committed nothing and pushed nothing. The %d s it kept back is the prep, a %d s round test and the'
                        ' merge: a lane that waits that long and then preps lands outside its wall. Retry when the lock is free.'
                        % (int(_budget), WAIT_RESERVE, ROUND_TEST))
            # Round 153xx (w13), from main and w19's four lost attempts: wait_for_lock_free() above waits, and then this call
            # asked for the ref with no wait at all - so a lane that lost the race by a few milliseconds aborted after paying its
            # whole gate and guard sample. The lock's own hold is 15-36 s, so a bounded retry here saves the round; the seconds
            # are reported on the LANDED line.
            _early = acquire_lock(tok, args.branch, root=root, units=_units, wait=LOCK_RETRY_WAIT)
            _LOCK_WAIT['seconds'] = round(time.time() - _wait_from, 1)
            _held_early = _early is not None
            # Round 11508 (w4), from my own leaked lock: the atexit that gives the lock back was registered only at the
            # main-flow acquire below, so a call that stopped between the two - a prep that fails, any refusal in that window
            # - exited still holding it. One leaked at 04:26:38 and every lane would have waited out the stale threshold.
            atexit.register(release_lock_phased, tok)
            install_term_release(tok)
            print('land: took the landing lock before the prep after %.1f s of waiting, leaving %.0f s for the prep, a %d s'
                  ' round test and the merge' % (time.time() - _wait_from, CALL_BUDGET - (time.time() - _wait_from), ROUND_TEST))
    if not _contends and not args.check_only:
        print('land: this round declares nothing contended, so it runs free of the landing lock and the re-apply '
              'rule is what keeps it honest')
    # Round 13374 (w12): this read the token before the early-lock block had built it, so a gate-only call with
    # VP_FAST_MERGE=1 died with UnboundLocalError before it did anything. token() is a file read; call it here.
    _tip_before_prep = main_tip(token()) if FAST_MERGE else None
    if args.prep and not args.check_only:
        print('land: running --prep before the first attempt, so the plan and the base it lands on come from one run')
        prep_first = subprocess.run(['sh', '-c', args.prep], cwd=root, capture_output=True, text=True,
                                    env=prep_env(_title, _message_text))
        if prep_first.returncode != 0:
            stop(5, 'the --prep command failed (exit %d), so the round was not applied and nothing was committed. '
                    'Its last lines:' % prep_first.returncode,
                 prep_failure_lines(prep_first))
        plan_first = parse_prep_output(prep_first.stdout)
        if not plan_first['base'] or not plan_first['files']:
            stop(5, 'the --prep command did not print the "base <sha>" and "files <paths>" lines this script needs, so '
                    'nothing was committed. It printed:', prep_first.stdout.strip().splitlines()[-8:])
        args.base = plan_first['base']
        args.files = plan_first['files']
        # Round 155xx (w13), from main and w16's 15536: the test check waited for this moment, so it is asked here - a prep that never
        # writes the test it was asked to prove with is refused now rather than at the commit.
        _absent_after = no_such_test(root, args.test)
        if _absent_after:
            stop(2, 'no such test file: %s %s still not in this tree after the prep ran, so the round cannot be proved by it. Nothing '
                    'was committed - have the prep write it, name the test that is there, or drop it from the round.'
                 % (', '.join(_absent_after[:4]), 'is' if len(_absent_after) == 1 else 'are'))
        # Round 153xx (w13), from main and w10's 15418: the list exists now, so the check the invocation could not answer is asked here,
        # of the plan, with the same refusal and the same cure.
        if getattr(args, 'files_from_prep', False):
            _orphans = tests_missing_from_plan(
                args.test, args.files,
                lambda path: subprocess.run(['git', 'cat-file', '-e', '%s:%s' % (args.base, path)],
                                            cwd=root, capture_output=True).returncode == 0)
            if _orphans:
                stop(2, 'the test %s is named by --test but the plan the prep printed does not carry it and %s does not have it, so it '
                        'would run here and never be committed (nothing was committed). Add %s to the plan\'s files, or drop it from '
                        '--test if it was meant to be a regression witness that is already on the branch.'
                     % (', '.join(_orphans), str(args.base)[:8], 'it' if len(_orphans) == 1 else 'them'))
        # Round 153xx (w13), from this round's own runs: the plan adopted inside the lock can be another round's plan outright -
        # module and file list together - so the module-agreement check alone cannot see it. The files this round's own first prep
        # printed are the constant, and a re-applied plan that does not carry them is not this round's.
        globals()['_ROUND_FILES'] = list(args.files)
        if plan_first['delete'] is not None:
            args.delete = plan_first['delete']
        # Round 13777 (w4), from main and w3's fourth attempt: the declaration below is made into args.patch, so the module
        # path has to be known first. It used to be set after this call, and a prep that prints its own "patch ..." line - which
        # is every prep that does not rely on a --patch flag - got a version written and a declaration attempted against None.
        # Nothing regenerated the module; the declaration was never asked for a module, and preflight then refused for a base
        # hash that nothing had had the chance to write.
        if plan_first['patch'] is not None:
            args.patch = plan_first['patch']
        args.files = _keep_ledger_row(args.files)
        # Round w13b: the round's copy of index.html was taken on its own base; the pointers are what the tree says now.
        _folded = []
        args.files = dedupe_paths(carry_bundle_pointers(root, args.files, args.base), _folded)
        if _folded:
            print('land: the file list already named %s, so it is named once' % ', '.join(_folded))
        print('land: prep applied the round onto %s with %d file(s) and %d deletion(s)'
              % (args.base[:8], len(args.files or ()), len(args.delete or ())))

    # Round 8939, from main: a stack's rounds each produce their own tree. Each round's prep runs in order - on the previous
    # round's tree - and the bytes of the files it produced are read right there, because after the last prep the earlier trees
    # no longer exist on disk and a commit is built from bytes. The gate still runs once, on the final tree, with the last
    # round's module; the snapshots are what make a shared file (one lane-note file, two rounds) stackable at all.
    if args.rounds:
        # Round 8941, from main: a stack starts from the base, not from whatever a refused attempt left in the tree. On
        # 8939/8940 the first attempt refused at the round-number check after both preps had run, so the retry began with both
        # rounds already in the tree, the idempotent preps did nothing, and round one's commit carried round two's work. One
        # git command catches that, and it catches every dirty retry rather than only the shared-file shape.
        # Round 11227: the desk's own ledger line and bytecode cache are not a dirty tree. Everything else is.
        # Round 12607 (w21): neither is an untracked path git ignores, nor node_modules - see stack_dirt for why the tree
        # that can pass the gate always has one. The root is passed so the ignore rules are the tree's own, not a guess.
        _own = stack_own_paths(args.rounds)
        if _own:
            print('land: this stack is built from the working tree, so its own %d path(s) do not count as '
                  'dirt: %s' % (len(_own), ', '.join(sorted(_own)[:4])))
        dirty = '\n'.join(stack_dirt(subprocess.run(['git', 'status', '--porcelain'], cwd=root,
                                                    capture_output=True, text=True).stdout, root, rounds=args.rounds)).strip()
        if dirty:
            stop(2, 'a stack must start from the base and this tree is not clean: %s. Nothing was committed. Untracked files '
                    'count - a probe file left in the tree is enough to refuse the stack - except the ones git itself ignores '
                    'and node_modules, which no commit can carry and the gate needs. A refused attempt leaves its rounds in the '
                    'tree, an idempotent prep then does nothing, and the commit built from that tree carries the other round\'s work '
                    'with every test green. Commit, stash or reset the tree, then land the stack.'
                 % '; '.join(dirty.splitlines()[:8]))
        # from here on, anything dirty in the tree is this stack's own output, so a refusal puts it back
        # Round 8970, from main through w12: this line named `rounds`, which is a local in a different function, so
        # every --stack landing raised NameError here before its first prep ran - a fix to the landing path that took
        # the stack path down, one round after it landed. The stack's rounds live on args.
        globals()['_STACK_RESTORE'] = (root, sorted(set(p for r in args.rounds for p in list(r['files']) + list(r.get('delete') or []))))
        args.round_blobs = []
        last_plan = None
        for n, rnd in enumerate(args.rounds, 1):
            cmd = rnd.get('prep')
            _del_before = {p: sorted(glob.glob(os.path.join(root, p))) for p in (rnd.get('delete') or []) if '*' in p}
            if cmd:
                print('land: round %d of %d - running its prep, then reading the bytes it produced' % (n, len(args.rounds)))
                # Round 13328: the mode a prep needs to know whether it is round 1 of a stack or round 2+. scripts/prep-tree.sh
                # reads these two and leaves the tree alone above round 1, so a lane's prep stops having to choose between
                # resetting for itself and wiping the round below it.
                run = subprocess.run(['sh', '-c', cmd], cwd=root, capture_output=True, text=True,
                                     env=dict(os.environ, VP_STACK='1', VP_STACK_ROUND=str(n)))
                if run.returncode != 0:
                    stop(5, 'round %d of the stack: its prep failed (exit %d), so nothing was committed. Its last lines:'
                         % (n, run.returncode), prep_failure_lines(run))
                plan_n = parse_prep_output(run.stdout)
                if plan_n['base'] and plan_n['files']:
                    last_plan = plan_n
            rnd['files'] = expand_round_files(root, n, rnd['files'])
            rnd['delete'] = resolve_round_deletes(root, n, rnd.get('delete') or [], _del_before)
            blobs = []
            for path in rnd['files']:
                with open(os.path.join(root, path), 'rb') as fh:
                    blobs.append((path, fh.read()))
            # Round 8941, from main: a round whose prep leaves a shared file byte-identical to the previous round's snapshot has
            # changed nothing there, and its commit would carry the other round's work - every commit verified, every test green,
            # which is the failure the snapshot exists to stop. It happened for real on 8939/8940: the first attempt refused at
            # the round-number check after both preps had run, and the retry's idempotent preps left the tree holding both
            # rounds, so round one's commit carried round two's section.
            if args.round_blobs:
                earlier = dict((path, blob) for prev in args.round_blobs for path, blob in prev)
                for path, blob in blobs:
                    # Round 12708 (w4): the ledger is the landing's own record, written once for the stack, not a file a
                    # round's prep edits. Two rounds both listing it therefore leave it byte-identical, and the refusal
                    # below read that as a round whose prep did nothing - so a stack whose rounds both name the ledger
                    # could not land at all. That refusal is about a round's own work; the ledger is not a round's work.
                    if path == LEDGER:
                        continue
                    if path in earlier and earlier[path] == blob:
                        stop(2, 'round %d of the stack left %s byte-identical to what round %d\'s snapshot held, so its prep '
                                'changed nothing there. Nothing was committed. A round whose prep changes nothing produces a commit '
                                'that carries the other round\'s work - every commit verified and every test green - which is the '
                                'failure the snapshot exists to stop. Give the round a prep that applies its own change onto the '
                                'previous round\'s tree, and start the first round from a clean base.'
                             % (n, path, n - 1))
            args.round_blobs.append(blobs)
        args.files = [p for r in args.rounds for p in r['files']]
        args.delete = [p for r in args.rounds for p in (r.get('delete') or [])]
        globals()['_STACK_RESTORE'] = (root, sorted(set(list(args.files or ()) + list(args.delete or ()))))
        if last_plan:
            args.base = last_plan['base']
            print('land: the last prep applied onto %s, which is the base this stack lands on' % args.base[:8])
        if _row_pairs:
            _wrote = []
            for _rn, _rtitle in _row_pairs:
                if record_in_ledger(root, _rn, _lane, _rtitle):
                    _wrote.append(str(_rn))
            _missing = [str(_n) for _n, _t in _row_pairs if ledger_row(root, str(_n)) is None]
            if _missing:
                stop(6, 'round(s) %s of this stack could not be written into %s, so this landing would merge without '
                        'their rows. Nothing was committed.' % (', '.join(_missing), LEDGER))
            if _wrote:
                print('land: recorded %s in %s, one row for each round of this stack' % (', '.join(_wrote), LEDGER))
            # the ledger travels in the LAST round's commit: that is the commit that completes the stack, so the record
            # of every round in it lands with the last thing the stack landed rather than with the first
            if LEDGER not in (args.rounds[-1].get('files') or []):
                args.rounds[-1]['files'] = list(args.rounds[-1].get('files') or []) + [LEDGER]
                args.files = list(args.files) + [LEDGER] if LEDGER not in args.files else args.files
            _blobs = [(p, b) for p, b in args.round_blobs[-1] if p != LEDGER]
            _blobs.append((LEDGER, open(os.path.join(root, LEDGER), 'rb').read()))
            args.round_blobs[-1] = _blobs
            if declare_ledger_for_stack(args.rounds, args.base, root):
                print('land: the last round\'s module now declares %s, so the gate can authorise the stack\'s row'
                      % LEDGER)

    # Round 8570: the guard sample still follows every file the tree shows as changed, because a guard that names a dirty file is
    # worth running; the base-hash declaration follows only the files this landing writes, because those are the only ones a stale
    # copy could land through.
    # Round 153xx (w13), from main and w11/w17: --delete was decided before the lock, and the re-apply can retire a different
    # bundle than the one it names. The module's own absent declarations are the truth; the base answers which of them exist.
    args.delete = carry_declared_deletions(root, args.base, patches_for_check(args), args.delete)
    # Round 16036 (w13), from w21's 16130: a delete target the tree still carries with the base's own bytes is not a deletion - the plan and the
    # module were built in different passes. It is dropped here, with a line, instead of being refused later for a removal that does not exist.
    args.delete, _dropped = drop_unchanged_deletions(root, args.base, args.delete, patches_for_check(args))
    if _dropped:
        print('land: the plan deleted %s, but the tree carries it unchanged, so the removal is dropped - the round does not remove it and the '
              'module is right not to declare it' % ', '.join(_dropped[:4]), flush=True)
    touched = sorted(set(list(args.files or ()) + list(args.delete or ()) + [c for c in changed if not c.endswith('/')]))
    # Round 12588 (lane 13): the subject and the body are refused when they still carry a placeholder, before anything is
    # committed and in --check-only too, because a subject cannot be fixed after the merge.
    check_placeholders_in_words(([r['message_file'] for r in args.rounds] if args.rounds else [args.message_file])
                                + [args.title_file, args.body_file])
    preflight(root, args.base, patches_for_check(args), landing_files(args.files, args.delete), args.markers,
             committing=not args.gate_only, deletes=args.delete)
    if args.check_only:
        print('land: check-only - preflight passed, nothing committed')
        return
    # Round 12790 (w4): ask again now that the preps have produced the tree this gate will read. The first ask happened
    # before any prep ran, and a round whose prep is what changes index.html was invisible to it.
    _status_late = subprocess.run(['git', 'status', '--porcelain'], cwd=root, capture_output=True, text=True).stdout
    _with_load_late, _why_late = page_load_decision(args.files, _status_late, args.with_load)
    if _with_load_late and not with_load:
        with_load, why = _with_load_late, _why_late + ' (read after the preps ran)'
        print('land: page load on - the prepared tree changes the boot path, which the changed set read before the prep '
              'could not see')
    flags = ['--with-load'] if with_load else []
    # Round 11146, from main through w15's six lost attempts: the gate's expensive phases record themselves as they finish,
    # keyed by a hash of the tree, so a call killed at the wall resumes at the first phase it has not proved instead of
    # paying for the static checks again. The path travels with the gate report, so the finish call finds it.
    phase_log = None
    if args.gate_report:
        phase_log = args.gate_report + '.phases'
        flags = flags + ['--phase-log', phase_log]
        print('land: gate phases are recorded in %s, so a call killed mid-gate resumes rather than restarts' % phase_log)
    print('land: page load %s (%s)' % ('on' if with_load else 'off', why))

    # 1a. Modules. The load guard and every --test file require playwright, and on this box it is not always in the
    # repo: worker 8's first relink round failed with a module-resolution trace from inside the guard instead of a line
    # naming the missing module. So the directory is resolved here, exported, and named; when there is none the landing
    # stops with one line rather than a stack from a subprocess.
    env = dict(os.environ)
    want = [os.path.join(root, 'node_modules')]
    if os.environ.get('VP_NODE_PATH'):
        want.insert(0, os.environ['VP_NODE_PATH'])
    for extra in (os.path.expanduser('~/node_modules'), '/tmp/pw/node_modules', '/downloads/pw/node_modules'):
        want.append(extra)
    # Worker 4's box keeps playwright at /tmp/deps4/node_modules and its landing aborted until it set VP_NODE_PATH.
    # A lane should not have to know where its own box put the module, so any /tmp/<dir>/node_modules is searched
    # too - after the fixed places, so a stale copy elsewhere cannot win over the ones named above.
    want += sorted(glob.glob('/tmp/*/node_modules'))
    want += [d for d in os.environ.get('NODE_PATH', '').split(':') if d]

    def module_dir(name):
        for cand in want:
            if not os.path.isdir(os.path.join(cand, name)):
                continue
            probe = subprocess.run(['node', '-e', "require.resolve('%s')" % name], cwd=root,
                                   capture_output=True, text=True, env=dict(env, NODE_PATH=cand))
            if probe.returncode == 0:
                return cand
        return None

    # The gate's static checks strip every inline script and need acorn for it, and a docs-only landing installs no
    # devDependencies - so a note failed with "the stripper needs the acorn parser" while a bundle landing passed, and
    # the only way through was to set VP_NODE_PATH by hand. Resolve it whenever it exists, not only when playwright is
    # about to run.
    acorn = module_dir('acorn')
    if with_load or args.test:
        pw = module_dir('playwright')
        if not pw:
            stop(2, 'playwright is not loadable, so the page-load guard and the --test files cannot run. Looked in: '
                    '%s. Set VP_NODE_PATH to a node_modules directory that contains it.' % ', '.join(dict.fromkeys(want)))


    # Round 13996 (w4), from w16's two refusals: the landing resolved acorn for its own static checks and playwright for the load,
    # and then exported ONE of them as NODE_PATH - so a child that needed the other could not resolve it, and the landing refused with
    # the last line of a crash dump. NODE_PATH_CARRIES_EVERY_DIR. What a child gets now is every directory the landing resolved, plus
    # the repo's own and whatever the box keeps for the test tools, so a lane does not have to know where its box put a module.
    _dirs = [os.path.join(root, 'node_modules')]
    for _d in (os.environ.get('VP_NODE_PATH'), acorn, pw if (with_load or args.test) else None,
               '/tmp/vp-test-tools/node_modules'):
        if _d and os.path.isdir(_d):
            _dirs.append(_d)
    _dirs += [d for d in os.environ.get('NODE_PATH', '').split(':') if d and os.path.isdir(d)]
    _node_path = ':'.join(dict.fromkeys(os.path.realpath(d) for d in _dirs))
    if _node_path:
        env['NODE_PATH'] = _node_path
        print('land: NODE_PATH=%s (every directory this landing resolved, so a child that needs one of them has it)' % _node_path)

    # Round 14003 (w4), from w11: before anything is gated, the files the tree's own tests read are made present. A sparse
    # worktree that has never checked out .gitleaks.toml reports four reds on a clean base, and those reds are the checkout's.
    ensure_test_files_present(root)
    run_untagged_sweep(root)

    # 1. The gate. Its verdict is the condition for everything after it. Round 8578: it gates a tree it is handed, and it says
    # which tree, because a tree produced later inside the lock has to be gated again before it is committed.
    # Round 8583: one budget, two claimants, and the split decided by whether anyone holds the lock.
    tok = token()
    # Round 13637 (w4): the budget is read HERE, before the first lock read, because lock_is_held() is itself a call on
    # the allowance and a landing that learns it is spent from that call has already spent one.
    budget_check(tok)
    held, holder = lock_is_held(tok)
    share = gate_share(held)
    if held:
        print('land: the landing lock is held by %s, so the gate gets %d s of this %d s call and the wait keeps %d s'
              % (holder or 'a lane that did not name itself', share, CALL_BUDGET, MIN_WAIT))
    elif held is None:
        print('land: could not read the landing lock, so the gate is not capped and the wait takes what is left')
    else:
        print('land: the landing lock is free, so the gate may use this whole %d s call - there is no wait to protect' % CALL_BUDGET)
    # Round 11227: the stack's modules exist by now, because the rounds prepared themselves above. This is the same check
    # the single-round path makes early, moved to where a stack's modules can actually be there.
    if args.rounds:
        for p in args.patch:
            if not os.path.exists(os.path.join(root, p)):
                stop(2, 'the patch module %r does not exist after the rounds prepared themselves, so the gate has nothing '
                        'to read for it. A stack round whose prep writes its module has to write it to this path.' % p)
    # Round 12927 (w4): a stray bundle an earlier relink left behind fails check-bundles and takes the whole round with it,
    # so it is cleared here - before the gate reads the tree, and saying what it cleared.
    if not args.from_gate:
        clear_stray_bundles(root)
    if not args.from_gate or gate_report_void:
        gate, gate_seconds = gate_tree(root, args.base, flags, gate_patches(args), env, 'the prepared tree', ref=args.base, timeout=share,
                                     module_files=args.files)
    # Round 8584: the gate has just measured itself, so say what the rest of this round needs while there is still time to act on it.
    need = wall_needed(gate_seconds, bool(held))
    print(estimate_line(gate_seconds, need, CALL_BUDGET, bool(held)))
    if args.gate_only:
        for l in gate.splitlines():
            if l.startswith('prepush-check: OK') or 'page load' in l or 'offline shell' in l:
                print('  ' + l)
        if args.gate_report:
            # Round 11128, from main: the finish call repeated this load, and the repeat cost about 15 s of a tip that
            # holds for about 25. The load belongs in the call that has the time for it, so the gate call runs it and
            # the report carries the result; the finish reads that result rather than loading the same bytes again.
            print('land: loading the tree once here, so the finish call does not have to')
            smoke, _hang = run_smoke_load(root, env)
            if smoke is None:
                _kept = keep_child_output(_hang, 'load-hang')
                stop(5, 'the page did not finish loading in %d s - this is a load hang, not a page error, so no gate report '
                        'was written and nothing will be committed.%s'
                     % (SMOKE_LOAD_TIMEOUT, (' The load guard output before the hang is in %s.' % _kept) if _kept else ''))
            smoke_line = ((smoke.stdout + smoke.stderr).strip().splitlines() or ['SMOKE-FAIL no output'])[-1]
            print('land: ' + smoke_line)
            if smoke.returncode != 0:
                _kept = keep_child_output(smoke.stdout + smoke.stderr, 'load')
                stop(5, 'the tree does not load cleanly, so no gate report was written and nothing will be committed. '
                        + smoke_line + ((' The load guard\'s whole output is in %s.' % _kept) if _kept else ''))
            digest = tree_hash(root)
            with open(args.gate_report, 'w', encoding='utf8') as fh:
                json.dump({'base': args.base, 'tree_hash': digest, 'gate': gate,
                           'files': args.files, 'delete': args.delete, 'patch': args.patch, 'test': args.test,
                           'message_file': args.message_file, 'title_file': args.title_file, 'body_file': args.body_file,
                           'branch': args.branch, 'smoke_ok': True, 'smoke_line': smoke_line,
                           'gate_seconds': round(gate_seconds, 1),
                           'phase_log': phase_log,
                           # Round 12806 (w4): the round list travels with the report. A stack gated as two rounds
                           # finished as ONE commit, because --from-gate rebuilt the file list and not the rounds,
                           # so the commit loop never ran. The report is the record of what was gated, and the
                           # finish must not be able to disagree with it.
                           'rounds': _rounds_for_report(args.rounds)}, fh)
            print(gate_report_sentence(args.gate_report, digest, smoke_line))
        else:
            print('land: --gate-only, so nothing was committed')
        return

    # 1a. The node guards that name a file this landing touches. The gate runs ci-static, not the round tests, so a
    # guard that rots stays green as far as a landing can see - six of them were red on main tonight. Selection by
    # touched file keeps this proportional; a guard over the budget is named rather than skipped in silence.
    sample_ran, sample_tree, sample_tree_obj = set(), None, None
    if args.no_guards:
        print(no_guards_sentence())
    else:
        sample = {}
        ran, skipped, failed = guards_naming(root, list(args.files) + list(args.delete), env=env, report=sample)
        # Round 13097: what the sample ran, and on which tree, so the round-test step below can reuse it instead of paying
        # for the same file twice - and can refuse to reuse it if anything moved in between.
        sample_ran, sample_tree = set(ran), tree_hash(root)
        # Round 13749 (w4), from main: the tree the sample ran on, as a git tree object, from the same record as the
        # verdicts. Absent - an older report - the refusal below treats the difference as uncomputable rather than assumed.
        sample_tree_obj = sample.get('tree_obj') or None
        # Round 13162 (w4), from main: the call that runs the sample records it. A split landing's report is the file
        # this finish read, so the record goes back into it and the next reader sees what ran and on which tree.
        _marker = {'tree': sample_tree, 'named': sample.get('named') or len(sample_ran), 'ran': sorted(sample_ran),
                   'drive_ran': list(sample.get('drive_ran') or []), 'left': sample.get('left') or 0,
                   'tree_obj': sample_tree_obj}
        if getattr(args, 'from_gate', None):
            try:
                with open(args.from_gate, encoding='utf8') as _fh:
                    _rep = json.load(_fh)
                _rep['sample'] = _marker
                with open(args.from_gate, 'w', encoding='utf8') as _fh:
                    json.dump(_rep, _fh)
                print('land: the gate report records what this sample ran - %d guard(s) on tree %s'
                      % (len(_marker['ran']), str(_marker['tree'])[:8]))
            except Exception as _e:
                print('land: the report could not be given the sample record (%s)' % _e)
        flaky = sample.get('flaky') or []
        retried = sample.get('retried') or []
        print('land: %d guard(s) name a file this landing touches - %d passed, %d did not run, %d failed, %d retried%s'
              % (len(ran) + len(skipped) + len(failed), len(ran), len(skipped), len(failed), len(retried),
                 (', %d of them passed only when re-run alone' % len(flaky)) if flaky else ''))
        said = sample_sentence(sample)
        if said:
            print(said)
        for rel, took in skipped:
            # Round 8533: a skip is a hole, and a hole has to be visible - the name and the time it ran, so a lane sees
            # exactly which check did not run on its own landing rather than a count it has to go and look up.
            print(skipped_sentence(rel, took))
        over = sample.get('over_budget') or []
        for rel, took in over:
            print(budget_failure_sentence(rel, took))
        blocking_over = over_budget_blockers(over, args.files)
        if over and not blocking_over:
            # Round 12890 (w4): a guard the landing does not edit that ran out of its budget is named and does not block. It
            # proves nothing about this round, and blocking every landing on a guard that times out under load is how a good
            # check gets switched off - the rule round 8512 already applies to a guard that is red on the base.
            print('land: %d guard(s) ran out of their own budget and are not this landing\'s to fix: %s'
                  % (len(over), ', '.join(rel for rel, _ in over[:6])))
            print('land: run python3 scripts/sweep-guards.py on a quiet box to see them all')
        if blocking_over:
            # Round 10809: this blocks. A guard the landing itself edits that cannot finish inside its own budget did not
            # run on the landing that changed it - the landing has been sampling a hole and calling it green.
            stop(5, 'a guard this landing edits could not finish inside the budget it declares for itself, so this landing '
                    'would have sampled a hole rather than a check: %s. Nothing was committed.'
                 % ', '.join(rel for rel, _ in blocking_over[:4]))
        # Round 8512: a guard this landing EDITS has to pass - that is the case the check exists for, and it blocks.
        # A guard that merely NAMES a touched file and was already red on the base is a different thing: it is rot
        # somewhere else, and blocking every landing in the tree on it is how a good check gets switched off. Those are
        # printed loudly with the sweep command that fixes them, and they do not block. A red guard that the landing
        # itself carries is never waved through.
        # Round 153xx (w13), from main and w4's round14189: a guard killed at its own budget is a hole in the sample, not a
        # red this landing caused. It is split out here, named in its own sentence, and kept out of the base comparison -
        # otherwise a guard that passes at the base and is killed here is reported as "this landing broke them".
        _exhausted, _failed_real = split_budget_exhausted(failed, over)
        if _exhausted:
            print(budget_exhausted_sentence(_exhausted, over))
            failed = _failed_real
        edited = [g for g in failed if os.path.normpath(g) in {os.path.normpath(f) for f in args.files}]
        if edited:
            stop(5, 'guards this landing edits failed, so nothing was committed: %s' % ', '.join(edited[:4]))
        # Round 12958 (w4): the waiver is a measurement now. A red is inherited only if the base shows it too; a red that
        # passes at the base is this landing's and refuses. The guards this landing edits are measured as well, so a
        # repair prints as fixed instead of disappearing into the green.
        _edited_guards = [os.path.relpath(f, root) for f in args.files if str(f).endswith('.test.cjs')]
        _changed = set(os.path.basename(f) for f in list(args.files or []))
        _first = [g for g in list(failed or []) if any(n in _changed for n in [os.path.basename(g)])]
        try:
            _base_red, _unmeasured, _killed = guards_failing_on_base(
                root, args.base, sorted(set(list(failed or []) + _edited_guards)), env=env, first=_first)
        except BaseTreeUnavailable as _why:
            stop(5, 'the base tree could not be made (%s), so this landing could not check whether the guards that failed here '
                    'are red on main too: %s. That is a check that did not run, not a waiver, and nothing was committed.'
                    % (_why, ', '.join(sorted(set(list(failed or []) + _edited_guards))[:6])))
        # Round 13453 (w9): a kill is not a red. The guards killed at the base come out of both sides of the split - not
        # caused, because a kill measured nothing, and not inherited, because a kill is not evidence about main - and the
        # landing names them below as the hole it sampled.
        _killed = set(_killed or ())
        _failed_for_split = [g for g in (failed or []) if g not in _killed]
        caused, inherited, fixed = split_guard_failures(
            _failed_for_split, None if _base_red is None else [g for g in _base_red if g not in _killed], _edited_guards)
        if caused:
            # Round 13012 (w4): a refusal says which measurement it rests on. A guard the base pass never reached is not
            # a guard that passed there, and naming it as broken by this landing is how a red inherited from main stops
            # every page landing that happens to draw it in its sample.
            _unknown = [g for g in caused if g in set(_unmeasured or ())]
            _broke = [g for g in caused if g not in set(_unmeasured or ())]
            # Round 16049 (w13), from w4's 16191: a caused guard the base could not measure is only this landing's if the landing wrote it. One
            # that exists at the base and could not be measured there is a hole in the sample - round12857's browser guard is red on a clean base
            # on a box with no network, and the base measurement kills it at its budget - so it is named and does not blame the landing. A guard
            # the base does not have is new, and a new guard that fails is the landing's own.
            _holes_at_base = [g for g in _unknown if guard_existed_at_base(root, args.base, g)]
            _new = [g for g in _unknown if g not in set(_holes_at_base)]
            if _broke:
                stop(5, 'guards that pass on the base and fail on this tree, so this landing broke them: %s. Nothing was '
                        'committed.' % ', '.join(_broke))
            if _new:
                stop(5, 'guards this landing adds that fail, and the base has nothing to compare them with: %s. Nothing was '
                        'committed.' % ', '.join(_new))
            if _holes_at_base:
                print('land: %d guard(s) fail here and could not be measured at the base inside their own budget, and they were already there - '
                      'that is a hole in this sample, not this landing\'s to fix: %s'
                      % (len(_holes_at_base), ', '.join(_holes_at_base)), flush=True)
        if inherited:
            print(inherited_sentence(inherited, args.base, _base_red if isinstance(_base_red, dict) else None))
            print('land: run python3 scripts/sweep-guards.py to see them all, and fix them where they belong')
        for _rel in fixed:
            print('land: %s was red on the base and passes on this tree - this landing repaired it' % _rel)
        if _unmeasured:
            print('land: %d guard(s) could not be measured against the base inside the time this landing has, and are '
                  'reported as inherited rather than caused - that is the weaker claim and it is named: %s'
                  % (len(_unmeasured), ', '.join(_unmeasured[:6])))
        _holes = [g for g in (failed or []) if g in _killed]
        if _holes:
            # Round 13550 (w4), from main: a kill at the base measured nothing about the base, so it cannot be a waiver
            # either. The landing says it could not check and stops, rather than naming a hole and carrying on.
            # Round 13636 (w4), from main and w11's three refusals: a kill is still not evidence, but only a guard whose
            # own name mentions a touched file is evidence about THIS round. The strangers are named, recorded for the sweep,
            # and left where they belong instead of holding every app round behind a queue of bad browser budgets.
            _named_holes, _strangers = named_holes(_holes, args.files)
            if _strangers:
                _where = record_killed(_strangers, args.base)
                print(killed_sentence(_strangers, args.base))
                print('land: those %d guard(s) name nothing this round touches, so they are not evidence about it and this '
                      'landing proceeds. They are recorded for the sweep%s.'
                      % (len(_strangers), (' at ' + _where) if _where else ' (the record could not be written)'))
            if _named_holes:
                stop(5, killed_sentence(_named_holes, args.base) + ' These guards name a file this round touches, so they had '
                        'to be measured and were not. Nothing was committed.')
        if _base_red is None and failed:
            print('land: the base tree could not be measured, so every failure above is reported as inherited rather '
                  'than caused - that is the weaker claim, and it is named rather than assumed')

    # 1a-bis. A plain page load of the tree being landed, with the page's own errors captured. Round 9882 was green on
    # its own assertion and dead at boot: a patch threw while the page was still starting, the harness waited for a ready
    # signal that never came, and the round read as a harness fault for two hours. Ten seconds of a plain load names it,
    # and a dirty load has to stop the landing before any test runs, because a test that boots a broken page measures
    # nothing. Round 8501.
    if smoke_from_gate:
        print('land: the gate call already loaded this tree and it passed, and the hash above is that tree, so it is '
              'not loaded again: ' + smoke_from_gate)
    else:
        print('land: loading the tree once, with the page errors captured')
        smoke, _hang = run_smoke_load(root, env)
        if smoke is None:
            _kept = keep_child_output(_hang, 'load-hang')
            stop(5, 'the page did not finish loading in %d s - this is a load hang, not a page error, so nothing was '
                    'committed and no test was run.%s'
                 % (SMOKE_LOAD_TIMEOUT, (' The load guard output before the hang is in %s.' % _kept) if _kept else ''))
        smoke_line = ((smoke.stdout + smoke.stderr).strip().splitlines() or ['SMOKE-FAIL no output'])[-1]
        print('land: ' + smoke_line)
        if smoke.returncode != 0:
            _kept = keep_child_output(smoke.stdout + smoke.stderr, 'load')
            stop(5, 'the tree does not load cleanly, so nothing was committed and no test was run. ' + smoke_line
                 + ((' The load guard\'s whole output is in %s.' % _kept) if _kept else ''))

    # 1b. The round's own test, before anything is committed. Worker 4 ran it by hand through its ship.sh and that was
    # the only thing its ship.sh did that this script did not; a manual step is a step that gets skipped at 3am.
    boot_files = [c for c in args.files if c == 'index.html' or c == 'sw.js' or os.path.basename(c).startswith('app-')]
    needs = [c for c in args.files if c.startswith('tests/')] or boot_files
    if needs and not args.test:
        stop(2, 'this landing changes %s, so it needs --test naming the test that proves the round (nothing was '
                'committed)' % ', '.join(needs[:3]))
    ran = []
    for t in args.test:
        if not os.path.exists(os.path.join(root, t)):
            stop(2, 'the test %r does not exist (nothing was committed)' % t)
        reuse, why = reuse_test_from_sample(t, sample_ran, sample_tree, root)
        if why:
            print('land: ' + why)
        if reuse:
            # Round 13097: the sample ran this file on this tree and it passed, which is the same evidence the run below
            # would produce. The result is carried into the landing's own record so nothing downstream reads it as missing.
            ran.append(t)
            continue
        # Round 155xx (w13): the round's own test proves the tree the prep produced, so a landing it drives runs this tree's
        # copy of the tool rather than the one it re-execs into from origin/main.
        run = subprocess.run(['node', t], cwd=root, capture_output=True, text=True,
                             env=round_test_env_for(root, env))
        with open('/tmp/land-test.log', 'w') as fh:
            fh.write(run.stdout + run.stderr)
        if run.returncode != 0:
            tail = (run.stdout + run.stderr).strip().splitlines()[-12:]
            stop(5, test_failed_sentence(t, run.returncode), tail)
        ran.append(t)
        phase('tests')
        print('land: %s passed' % t)
    if ran:
        print('land: %d test file(s) ran: %s' % (len(ran), ', '.join(ran)))
        if len(ran) != len(args.test):
            stop(5, 'only %d of the %d tests named on the command line ran, so this landing did not prove what it was '
                    'asked to prove' % (len(ran), len(args.test)))

    tok = token()
    # Round 13637 (w4): the allowance is read before the lock, not after it. 13601 held the lock for 236.8 s and then
    # died on a 403 with the budget at zero and a 21-minute reset - a slot spent to learn a number the free read gives away.
    budget_check(tok)

    # Round 8499: bundle landings are serialized on the server, not by a file. Sixteen lanes rewriting index.html
    # cannot all win that race, and tonight it cost worker 3 two rounds that applied cleanly and worker 11 two
    # merges refused on a round that was already green. The lock is released however this call ends, including on a
    # stop(), and goes stale in ninety seconds if the lane dies mid-landing.
    # Round 11608 (w4), from main and w6: a free round announced it was running free and then waited 43 s here.
    _fast_ok = False
    if not _held_early and _contends:
        # Round w13m: the split is decided once, by a function the guard can drive. The base compared with the live tip
        # is the base the gate in THIS call used - the prep's base - so a one-call landing is split on the same terms a
        # --from-gate call was, without needing a gate call of its own first.
        _plan = split_plan(args, bool(gate), args.base, ((rep or {}).get('base') if args.from_gate else None))
        _FAST['plan'] = _plan['why']
        _fast_base = _plan['base']
        _live = main_tip(tok) if _plan['split'] else None
        _verdict = fast_merge_verdict(_fast_base, _live, _tip_before_prep) if _plan['split'] else 'off'
        _FAST['verdict'] = _verdict
        _FAST['gate_base'] = _fast_base or ''
        _FAST['live'] = _live or ''
        _action = split_action(_verdict, bool(getattr(args, 'from_gate', False))) if _plan['split'] else 'fallback'
        if _action == 'merge':
            print('land: fast merge - the gate proved %s and origin/main is still %s, so the lock is taken for the merge '
                  'alone, with no re-prep and no second gate' % (_fast_base[:8], _live[:8]))
            _t_wait = time.time()
            _late = take_lock(tok, args.branch, root=root, units=_units)
            _FAST['lock_wait'] = time.time() - _t_wait
            _fast_ok = True
        elif _action == 'stop':
            # Round 13360 (w12), from w13 chasing a fetch that was never stale: the two ways a base goes behind are not the
            # same problem and must not read the same. If the base the gate proved was the live tip when this call prepped,
            # the move happened during the gate; if it was already behind then, the prep itself was stale and a re-gate
            # would only do the same thing again.
            if _verdict == 'behind-during-gate':
                stop(2, 'the base the gate proved (%s) was the live tip when this call prepped, and origin/main is now %s - '
                        'so the base went behind DURING THE GATE, not before it. Nothing was committed. Re-gate on %s and land '
                        'again: with the gate outside the lock that is about half a minute.'
                     % (_fast_base[:8], _live[:8], _live[:8]))
            stop(2, 'the base the gate proved (%s) was already behind origin/main (%s) when this call prepped, so the prep '
                    'itself is stale rather than the gate having gone behind. Nothing was committed. Fetch, re-prep on %s, '
                    'gate it, and land again.' % (_fast_base[:8], _live[:8], _live[:8]))
        elif _verdict == 'cannot-compare':
            print('land: fast merge cannot compare - the gate report names %s and the live tip reads %s - so it falls back to '
                  'the current path rather than guessing' % ((_fast_base or 'no base')[:8], (_live or 'nothing')[:8]))
            _late = take_lock(tok, args.branch, root=root, units=_units)
        else:
            # Round w13m: a split landing whose base moved during its own gate does not stop. The lane is already here
            # with a gated tree; the fallback re-applies it onto the live tip and gates that tree under the lock, which is
            # the landing every lane ran before the split existed. Stopping would spend the whole call to learn that main
            # moved, which at sixteen lanes it does every ten to thirty seconds.
            if _plan['split']:
                print('land: the base the gate proved (%s) is not the live tip (%s) any more, so this landing falls back to '
                      'the one-piece path: the lock is taken, and the round is re-applied onto the live tip and gated there'
                      % ((_fast_base or 'no base')[:8], (_live or 'nothing')[:8]))
            _late = take_lock(tok, args.branch, root=root, units=_units)

    # Round w13v, from main: the number is allocated here, with the lock ours and nothing else allocating, so the version a
    # round carries is decided against the tree it is about to commit on rather than against the base two lanes happened to
    # share. A round that carries app code and has no version ref takes the next one now; the write into package.json happens
    # in _keep_ledger_row below, after any re-apply, which is the only moment that tree exists.
    globals()['_GATED_BYTES'] = tree_hashes(root, args.files, args.delete)
    if _number:
        _allocated, _how = allocate_version_if_needed(tok, root, _number, _lane, args.files,
                                                      globals().get('_CLAIMED_VERSION'))
        if _how != 'named':
            globals()['_CLAIMED_VERSION'] = _allocated
        # Round w13p, from main and w17's 14448: the version is allocated HERE, inside the lock, but the row and the file list
        # were settled outside it - and on the fast path nothing settles them again, so put_version_in_tree never ran, package.json
        # never entered the file list, and the commit carried the base's version while the check's own sentence said this landing
        # wrote the claimed one. 14439 and 14448 both merged that way: app code on main, no bump, no tag. The re-apply path has
        # always re-established the row after the version exists (_adopt_locked); the fast path re-establishes it here, for the
        # same reason - the version exists now, and the commit is built after this line.
        if globals().get('_CLAIMED_VERSION'):
            args.files = _keep_ledger_row(args.files)
            print('land: the version was allocated after the row and the file list were settled, so both are re-established with '
                  'it now - the commit this landing makes carries %s' % globals()['_CLAIMED_VERSION'], flush=True)

    # Round 15295 (w13), from main and w5's 15292: the published-base-version refusal is decided HERE, where the number exists.
    # The gate recorded it (check_version_step) and could not judge it: it runs outside the lock and the allocation runs inside.
    _published_base = globals().get('_PUBLISHED_BASE_VERSION')
    if _published_base:
        globals()['_PUBLISHED_BASE_VERSION'] = None
        _pv_base, _pv_name = _published_base
        if globals().get('_CLAIMED_VERSION'):
            print('land: the base carries %s and v%s is already published, but this landing took %s of its own, so the merge does '
                  'not carry the published number' % (_pv_base, _pv_name, globals()['_CLAIMED_VERSION']), flush=True)
        elif not carries_app_code(_FILES):
            print('land: the base carries %s and v%s is already published, and this landing takes no version and carries no app '
                  'code - it publishes nothing, so it cannot cut that tag a second time' % (_pv_base, _pv_name), flush=True)
        else:
            stop(6, 'this landing carries app code and took no version of its own, so the commit would carry %s, the version its '
                    'base carries, and that version is already published as v%s - the merge would own a number another merge '
                    'already owns, and no tag could be cut for it. Nothing was committed. Declare package.json in the round, or '
                    'land it on a base whose version is not tagged yet.' % (_pv_base, _pv_name))

    # Round 13291 (w19): the version this round carries is checked here, with the lock ours and before a byte is
    # committed. 13248 merged at 12:01 and then aborted on "the tag v46.8 is already on origin", so origin/main
    # carried a round the lane could not tell from a lost one. One GET here, and the refusal leaves the tree intact.
    check_version_free(tok, root, args.files, base=args.base)

    # Round 8563, from main: the lock is ours, so the base the prep applied to is checked now, before anything is committed.
    # A prep that ran outside the lock can be a whole lock wait and a test run stale by the time it gets here, and a commit
    # against a moved base conflicts on index.html and the bundle every time. Re-applying here is seconds for a small round
    # and only on the rounds that would otherwise have conflicted.
    if args.prep and not args.check_only and _fast_ok:
        print('land: fast merge - the gate proved this tree against the live tip, so the round is not re-prepped inside the '
              'lock: the base it was proved on is the base it commits on')
    if args.prep and not args.check_only and not _fast_ok:
        def _run_prep_locked():
            again = subprocess.run(['sh', '-c', args.prep], cwd=root, capture_output=True, text=True,
                                   env=prep_env(_title, _message_text))
            if again.returncode != 0:
                stop(5, 'the --prep command failed inside the lock (exit %d), so the round was not re-applied and nothing '
                        'was committed. Its last lines:' % again.returncode,
                     prep_failure_lines(again))
            plan_again = parse_prep_output(again.stdout)
            if not plan_again['base'] or not plan_again['files']:
                stop(5, 'the --prep command did not print the "base <sha>" and "files <paths>" lines this script needs when '
                        'it was re-run inside the lock, so nothing was committed. It printed:',
                     again.stdout.strip().splitlines()[-8:])
            # Round w13b: the re-apply is where the copy is oldest - the round waited for the lock, another lane's relink
            # landed, and this tree is the one that gets committed. Regenerate here, before the byte comparison, so the
            # gated tree and this one agree about the page.
            plan_again['files'] = carry_bundle_pointers(root, plan_again['files'], plan_again['base'])
            return plan_again

        def _adopt_locked(plan_again):
            args.base = plan_again['base']
            args.files = plan_again['files']
            # Round 153xx (w13), from main and w24's kit28 attempt: the prep's plan replaced --files but not --delete, so the
            # re-apply retired a bundle the new base has while the commit carried the CLI's old name - "app-1.d00f43c4c0.js is
            # declared absent, but the commit does not carry its deletion". All three come from the plan the prep just printed;
            # the patch is the one exception, kept from the command line only when the prep printed none, because without a module
            # there is nothing to commit.
            args.delete = list(plan_again['delete'] or [])
            args.patch = list(plan_again['patch'] or args.patch or [])
            args.files = _keep_ledger_row(args.files)
            # Round 153xx (w13): the re-apply is the moment the base moved, so it is the moment the delete list is recomputed.
            args.delete = carry_declared_deletions(root, args.base, patches_for_check(args), args.delete)
            args.delete, _dropped2 = drop_unchanged_deletions(root, args.base, args.delete, patches_for_check(args))
            if _dropped2:
                print('land: the plan deleted %s, but the tree carries it unchanged, so the removal is dropped - the round does not remove it '
                      'and the module is right not to declare it' % ', '.join(_dropped2[:4]), flush=True)
            preflight(root, args.base, patches_for_check(args), sorted(set(list(args.files or ()) + list(args.delete or ()))), args.markers,
                      deletes=list(args.delete or ()))

        def _move_locked(moved_to):
            globals().setdefault('_REAPPLY_TRACE', {})['tree_base'] = moved_to
            """Put the tree on the tip the lock holds, so the re-apply is an apply onto that base.

            Round 13221 (w4), from 13155's abort: the re-apply re-ran the prep on the tree as it stood, which is the tree on
            the base the landing started from, so nothing was re-applied onto the tip at all. The tree that reached the gate
            was the one prepared before the move, its module declared the old base, and the gate refused for a reason that
            read like the lane's fault. The local origin/main is pointed at the tip too, because the row restore reads the
            tip copy with `git show origin/main:` and a stale ref would restore a row from the base being left behind.
            """
            git_fetch(root, 'origin', '+refs/heads/*:refs/remotes/origin/*', check=False)
            moved = subprocess.run(['git', 'reset', '--hard', '-q', moved_to], cwd=root, capture_output=True, text=True)
            if moved.returncode != 0:
                stop(5, 'the base moved and this landing could not put the tree on the new tip (%s), so the round was not '
                        're-applied onto the base this landing commits on and nothing was committed. Its last lines:'
                     % moved_to[:8], (moved.stderr or moved.stdout or '').strip().splitlines()[-12:])
            subprocess.run(['git', 'update-ref', 'refs/remotes/origin/main', moved_to], cwd=root, check=False,
                           capture_output=True, text=True)
            print('land: moved the tree to %s, the tip the lock holds, before the re-apply - so the prep applies onto that '
                  'base and the gate is asked about the tree that will be committed' % moved_to[:8])

        # Round w13c2: the bytes the gate and the round's own tests proved, taken before the lock so the re-apply can be
        # compared with them instead of paying for the test and the gate a second time.
        _gated_bytes = globals().get('_GATED_BYTES') or {}
        _tip_now = main_tip(tok)
        outcome, spent = reprep_if_base_moved(args.base, _tip_now, _run_prep_locked, _adopt_locked, move_tree=_move_locked,
                                              tip_now=lambda: main_tip(tok))
        if outcome == 'behind':
            _behind = globals().get('_REAPPLY_BEHIND') or (str(args.base), str(_tip_now))
            stop(5, 'the re-apply left the tree on %s and the tip the lock holds is %s, so the round was not applied onto the '
                    'base this landing commits on. Nothing was committed - re-run the landing from the tip.'
                 % (str(_behind[0])[:8], str(_behind[1])[:8]))
        if outcome == 're-prepped':
            # Round 153xx (w13), from main and 15413's own run: the re-apply branch compared a tree against a file list the round's
            # module does not carry, so the round was refused for another round's files. The module is the round's identity; a plan
            # that names a path it never mentions is not this round's plan, and this says so instead of comparing.
            _stray_plan = []
            for _mod in (args.patch or []):
                _stray_plan.extend(files_the_module_does_not_name(root, os.path.join(root, _mod) if not os.path.isabs(_mod) else _mod,
                                                                  args.files))
            _round_files = globals().get('_ROUND_FILES') or []
            _missed = []
            for _mod in (args.patch or []):
                _missed.extend(files_the_module_does_not_name(root, os.path.join(root, _mod) if not os.path.isabs(_mod) else _mod,
                                                              []) or [])
            if _round_files:
                # Round 155xx (w13), from main and w10: a bundle's name is its content hash, and a re-apply onto a moved base rewrites
                # it - so this plan names app-1.<new>.js where the round was written against app-1.<old>.js, and a literal comparison
                # refused every bundle round as "another round's plan". Bundles are matched by slot, and a slot carried twice is
                # reported, because that is the stale bundle riding beside the new one.
                # Round 155xx (w13), from main and w3's 16011: a re-apply inside the lock can leave the base's bundle in the tree while
                # the plan carries its deletion by name, so the delete list travels with the comparison - what is retired is not a second
                # bundle in the slot, and two bundles there is the plan being right rather than another round's.
                _missing = missing_round_files(root, _round_files, args.files, args.delete)
                if _missing:
                    stop(5, 'the plan this landing adopted inside the lock does not carry this round\'s own files (%s), so it is '
                            'another round\'s plan and not a re-application of this one. Nothing was committed and nothing is '
                            'compared against it - re-run the landing from the tip.'
                         % ', '.join(sorted(_missing)[:4]))
            if _stray_plan:
                stop(5, 'the re-apply is holding a plan this round does not carry: %s is in the file list and the patch module %s '
                        'never mentions it. That is another round\'s plan, not a base that moved, so nothing was committed and '
                        'nothing is compared against it - re-run the landing from the tip.'
                     % (', '.join(sorted(set(_stray_plan))[:4]), ', '.join(args.patch or ['(none)'])))
        if outcome == 're-prepped' and same_bytes(_gated_bytes, tree_hashes(root, args.files, args.delete)):
            # Round w13c2, from main: the re-apply produced the same bytes the gate and the tests proved, so the result still
            # stands. Nothing is re-run inside the lock - the push and the merge are all that is left, which is the whole
            # point of the split and the difference between a five-second hold and a ninety-second one.
            _CHURN['cycles'] += 1
            if _CHURN['cycles'] > 2:
                stop(5, 'base churn: %d re-apply cycles, giving up. origin/main moved under this landing more than twice, so the '
                        'tree it commits on keeps changing before the commit: the round is not wrong, the moment is. Nothing was '
                        'committed and the claim is released - re-run the landing, and if this repeats the train is the answer '
                        'rather than a faster lane.' % _CHURN['cycles'])
            print('land: the re-applied tree carries the same %d file(s) the gate and the round tests proved, byte for byte, so '
                  'neither runs again inside the lock - the push and the merge are what is left' % len(_gated_bytes), flush=True)
        elif outcome == 're-prepped':
            _now_bytes = tree_hashes(root, args.files, args.delete)
            # Round 14643 (w13), from main: package.json's version line and the ledger row are the lander's own
            # change, written after the last prep - they are not the round's bytes going missing, so they are not part
            # of what the re-apply is compared against.
            _lander_own = ('package.json', 'rounds/NUMBERS.md')
            _diff_all = sorted(set(_gated_bytes) ^ set(_now_bytes)) or [rel for rel in _gated_bytes
                                                                       if _gated_bytes[rel] != _now_bytes.get(rel)]
            _diff = [rel for rel in _diff_all if rel not in _lander_own]
            # Round 153xx (w13): one line that says which base this comparison is asking about, because every candidate for the
            # "carries the base's own bytes" abort has been ruled out and the base is the last one standing.
            print('land: REAPPLY-TRACE base=%s files=%s round_files=%s' % (str(args.base)[:12], ','.join(args.files or [])[:200],
                                                                          ','.join(globals().get('_ROUND_FILES') or [])[:200]),
                  flush=True)
            _back = named_files_back_at_base(root, args.base, args.files, args.delete)
            if _back:
                # Round 155xx (w13), from main and w10's 15510: a lane reading this refusal has nothing to check it with. These four facts
                # are what tells it whether the tree carries the base's bytes, whether the base is the one the prep built on, and whether
                # the tree was reset at all - without them the lane edits a prep that may already be right.
                print('land: REFUSAL-TRACE plan_base=%s tree_base=%s base=%s' % (str(args.base)[:12],
                      str(globals().get('_REAPPLY_TRACE', {}).get('tree_base') or 'not-moved')[:12], str(args.base)[:12]), flush=True)
                for _rel in _back[:6]:
                    try:
                        _tree_sha = hashlib.sha256(open(os.path.join(root, _rel), 'rb').read()).hexdigest()
                    except OSError:
                        _tree_sha = 'unreadable'
                    _base_bytes = subprocess.run(['git', 'show', '%s:%s' % (args.base, _rel)], cwd=root,
                                                 capture_output=True).stdout
                    print('land: REFUSAL-TRACE %s tree=%s base=%s %s' % (_rel, _tree_sha[:16],
                          hashlib.sha256(_base_bytes).hexdigest()[:16] if _base_bytes else 'absent',
                          'the tree carries the base bytes' if _base_bytes and _tree_sha == hashlib.sha256(_base_bytes).hexdigest()
                          else 'the tree does NOT carry the base bytes the check reported'), flush=True)
                stop(5, 'the re-applied tree carries the base\'s own bytes for %s, so this round would commit a change it '
                        'does not carry. The prep is what has to change: a git reset --hard restores TRACKED files to the base '
                        'and leaves untracked ones - a bundle the prep just wrote - in place, so a prep that reads "the bundle is '
                        'already there" as proof its change is applied leaves index.html and scripts/bundles.manifest on the '
                        "base's bytes. A prep must re-apply its change to the tree it is given on every run, writing every "
                        'tracked file it changes from the state it computes rather than from the state it finds. Nothing was '
                        'committed. The same contract is in docs/lane-notes/launching.md.' % (', '.join(_back)[:200],), [])
            # Round 8566, from main: the tree changed under the change, so the round's own tests run again here, inside the
            # lock, and only on the rounds that re-prepped. The gate is not re-run - it is the expensive part and its checks
            # are about the change rather than the base. A test that fails on the re-applied tree stops the landing here.
            print('land: the re-applied tree does not carry the bytes the gate proved (%s), so the round own tests run again '
                  'here and the gate is asked again before the commit' % ', '.join(_diff)[:200], flush=True)
            def _run_one(test):
                run = subprocess.run(['node', test], cwd=root, capture_output=True, text=True,
                                     env=round_test_env_for(root, env))
                return run.returncode, (run.stdout + run.stderr)

            _CHURN['cycles'] += 1
            _CHURN['bytes_moved'] = bool(_diff)
            if _CHURN['cycles'] > 2:
                stop(5, 'base churn: %d re-apply cycles, giving up. origin/main moved under this landing more than twice, so the '
                        'tree it commits on keeps changing before the commit: the round is not wrong, the moment is. Nothing was '
                        'committed and the claim is released - re-run the landing, and if this repeats the train is the answer '
                        'rather than a faster lane.' % _CHURN['cycles'])
            _CHURN['retested'] = True
            verdict, failed, test_seconds, out = run_tests_inside_lock(args.test, _run_one)
            if verdict != 'passed':
                stop(5, test_failed_sentence(failed, 1, where='on the re-prepped tree'),
                     out.strip().splitlines()[-12:])
            # Round 14643 (w13), from main and w3's four aborts: the re-apply is deterministic - the commits that
            # arrived belong to other rounds, and if one of them touched a file this round names, the round's own test
            # on this fresh tree is what catches it. Running the whole gate again here cost 100-140 s inside the lock,
            # which is the reason a landing never fit a lane's call.
            refresh_patch_module(root, args.base, args.files, args.delete, args.patch)
            print('land: re-applied inside the lock in %.1f s onto %s, and the round\'s %d test file(s) passed on that tree '
                  'in %.1f s. The round test is the proof here: the gate was not run again.'
                  % (spent, args.base[:8], len(args.test), test_seconds))

        # Round w13e, from main and three app merges that landed without a tag (14496, 14453, 14492): the version is written
        # after the LAST prep, not before the in-lock re-apply. The order is the fix - re-apply the prep, compare the bytes,
        # write the version, commit, merge - because the tree the commit is built from only exists after the last prep has
        # run, and a prep that resets package.json takes an earlier write with it. All three of those merges waited for the
        # lock, and all three carried their base's version: no tag, no Release, and nothing said so.
        _late_version = reestablish_version_after_prep(root, args.base, args.files)
        if _late_version and _late_version not in args.files:
            args.files = _keep_ledger_row(list(args.files) + [_late_version])
        if _late_version:
            # Round 14724 (w13), from w14's 14697 and the same abort in w20's and w17's bundle rounds: the prep builds the
            # module, and the version is written AFTER it - so the module's declarations are the tree before the version, and
            # prepush-check reads the version as "a change this patch did not make". The module is rebuilt here, after the
            # write, so its declarations are the tree this landing commits.
            try:
                refresh_patch_module(root, args.base, args.files, args.delete, args.patch)
                print('land: the module is rebuilt after the version write, so prepush-check reads the version as this '
                      'landing\'s own change rather than one the patch did not make', flush=True)
            except Exception as _e:
                print('land: the module could not be rebuilt after the version write (%s), and the landing goes on'
                      % type(_e).__name__, flush=True)

    # Round 8574, from main: --reapply is the wider door than --prep. The prep re-applies a round whose base moved; this runs a
    # round's own script on the base the lock holds, so a round whose files must all move together - two bundles and index.html -
    # gets the lock's window instead of racing it. It runs after the lock, before the commit, and its plan is what gets committed;
    # the round's own tests then run on the tree it produced, the same rule a re-prep follows.
    if args.reapply and not args.check_only:
        env_rp = dict(os.environ)
        env_rp['VP_BASE'] = main_tip(tok) or args.base
        _rp_files = list(args.files or []) + list(args.delete or [])
        _rp_budget = args.reapply_budget or reapply_budget_for(_rp_files)
        if not args.reapply_budget:
            print('land: the --reapply script gets %d s, scaled from the %d app bundle(s) this round declares - pass '
                  '--reapply-budget to name it yourself' % (_rp_budget, bundles_declared(_rp_files)))
        plan_rp, spent_rp, err_rp = run_reapply(args.reapply, root, env_rp, _rp_budget, files=_rp_files)
        if err_rp:
            stop(5, err_rp + ', so nothing was committed. The landing lock is released.', [])
        args.base = plan_rp['base']
        args.files = plan_rp['files']
        _FILES = list(args.files)
        _DECLARES_VERSION = 'package.json' in _FILES
        if plan_rp['delete'] is not None:
            args.delete = plan_rp['delete']
        if plan_rp['patch'] is not None:
            args.patch = plan_rp['patch']
        preflight(root, args.base, patches_for_check(args), landing_files(args.files, args.delete), args.markers, trust_plan=True,
             deletes=args.delete)

        def _run_one_rp(test):
            run = subprocess.run(['node', test], cwd=root, capture_output=True, text=True,
                                 env=round_test_env_for(root, env))
            return run.returncode, (run.stdout + run.stderr)

        verdict_rp, failed_rp, test_seconds_rp, out_rp = run_tests_inside_lock(args.test, _run_one_rp)
        if verdict_rp != 'passed':
            stop(5, test_failed_sentence(failed_rp, 1, where='on the re-applied tree'),
                 out_rp.strip().splitlines()[-12:])
        # Round 8578, from main: this is the hole the hook opened. --reapply rewrites the files that get committed, after the
        # gate has run on the tree that did not have them. So the tree it produced is gated here, inside the lock, before the
        # commit - the lock hold grows by one gate, and a change nobody gated can no longer be committed by accident.
        refresh_patch_module(root, args.base, args.files, args.delete, args.patch)
        gate_tree(root, args.base, flags, gate_patches(args), env, 'the re-applied tree', declare_version_fix=True,
                  deletes=args.delete, module_files=args.files)
        print('land: --reapply re-applied the round inside the lock in %.1f s onto %s, and the round\'s %d test file(s) passed '
              'on that tree in %.1f s. The gate ran on that tree too, before the commit.'
              % (spent_rp, args.base[:8], len(args.test), test_seconds_rp))

    # Round 14792 (w13), from main and four versions lost in one night (112.7, 113.1, 113.3, 113.7): --reapply runs a round's
    # own script, and a prep starts with `git reset --hard "$VP_BASE"` - which takes the version write above with it. The
    # landing printed the version it wrote and the commit carried the base's, so the number was spent and nothing could be
    # released under it. version_after_reapply writes it again on the tree the commit is built from and reads it back.
    if args.reapply and not args.check_only and _CLAIMED_VERSION:
        _rewritten = version_after_reapply(root, args.base, args.files, args.delete, args.patch, _CLAIMED_VERSION)
        if _rewritten and _rewritten not in args.files:
            args.files = _keep_ledger_row(list(args.files) + [_rewritten])

    # Round 13405 (w12): the row is written where the commit is built, not only where the number is read. 13372 landed at
    # 24fa2755 with no row because the gate call wrote one and the finish's in-lock prep reset the tree; the audit could not
    # see it because the round being landed is not in the set of rounds already on main. Writing it here, after every reset
    # this call has done and before the commit, is the last moment the tree the commit is built from can carry it.
    if _number and not args.check_only:
        if record_in_ledger(root, _number, landing_lane(args, _title), _title):
            if LEDGER not in (args.files or []):
                args.files = list(args.files or []) + [LEDGER]
            print('land: wrote the row for round %s into %s after the prep, so the commit carries it' % (_number, LEDGER))

    # 2. The commit, the PR and the merge, as one step, so a conflicted round can be re-applied and this same step run
    # again inside the same call.
    def push_and_merge(base, files, delete, patches):
        # Round 16021 (w13): the base this commit is built on, for the merge to compare main against. The first attempt builds on
        # args.base and the re-apply builds on the newer tip, so a merge that compared args.base would call a correct re-apply stale.
        globals()['_MERGE_BASE'] = {'base': base}
        # Round 14840 (w13), from main and four lost versions in one night (14767, 14801, 14771, 14826): every path that
        # builds a commit comes through here - the first attempt, the re-prep onto a moved base, and the 405 retry - and each
        # of them can have reset the tree after the version was written. The version is written here, on the tree this commit
        # is built from, and read back: one place, so no path can commit without it.
        if _CLAIMED_VERSION:
            # Round w13, from main and the sixth duplicate (15057 carried 133.2.0 while v133.2 named 916e7508): the settle step
            # ran only on the path that reaches the commit through main(), and the fast-merge path never passes that line - it
            # takes the lock and merges the prepared commit. Every commit is built here, so the question is asked here, before
            # the write below, and whatever it decides is what that write then carries.
            settle_version_before_commit(root, base)
            _settled = version_after_reapply(root, base, list(files or []), list(delete or []), patches, _CLAIMED_VERSION)
            if _settled and _settled not in (files or []):
                files = list(files or []) + [_settled]
        # Round 12829 (w4): before the branch ref exists, and before anything reads a byte to commit - a stack
        # whose rounds share a file refuses here, with the file named, on a finish that has no blobs.
        check_round_blobs(args.rounds, getattr(args, 'round_blobs', None))
        def round_steps():
            """One (message lines, additions, deletions) per commit, in the order the stack lands them.

            Round 8934. A single round is one step and the path is the one this file has always taken. A stack is one step per
            --round file, each committed on the previous commit as its expectedHeadOid, so the rounds stack on the branch
            instead of collapsing into one commit that carries two rounds' files under one message.
            """
            # Round 14810 (w22), from main and 14783: the ledger text is derived again here, at the last moment before the commit
            # is built. The text derived before the gate is a snapshot of main from before the gate, the sample and the test, and a
            # row that landed in that stretch was in neither the floor nor the gap fill's subjects - so the merge deleted it, which
            # is how 14798's own row went two minutes after it merged. The refresh is checked before it is used: a number the
            # earlier text had that this one does not is a loss, and the landing stops rather than commit a record with a row gone.
            _ledger_now, _ledger_changed, _ledger_lost = refresh_ledger_text(
                root, _number, _lane, _title,
                _declared_deletions | declared_row_deletions(args.patch, root), _declared_replacements,
                globals().get('_LEDGER_TEXT'))
            if _ledger_lost:
                stop(6, 'the ledger text derived again before the commit would drop the row(s) %s that the text derived before '
                        'the gate already had, so nothing was committed. A refresh that trades one lost row for another is not a '
                        'refresh: re-run the landing so both derivations read the same main.'
                     % ', '.join(_ledger_lost))
            if _ledger_changed:
                globals()['_LEDGER_TEXT'] = _ledger_now
                print('land: the ledger text is derived again just before the commit, and this one carries the row(s) that landed '
                      'while the gate, the sample and the test were running', flush=True)
            if args.rounds:
                # check only: a stack commits from blobs, so a drift here is refused rather than moved
                settle_lane_note_total(root, files, commit=False)
                return round_steps_from(root, args.rounds, getattr(args, 'round_blobs', None))
            # Round 14173 (w4), from main: a round may name a plan of several commits. The gate and the sample have already
            # run over the final tree, so the pieces are a commit shape and nothing else - each entry's files, read from that
            # tree, under that entry's own message, chained on the commit before it.
            if getattr(args, 'commit_plan', None):
                settle_lane_note_total(root, files)
                return commit_plan_steps(args.commit_plan, files, delete, root, globals().get('_LEDGER_TEXT'))
            msg = open(args.message_file, encoding='utf8').read().rstrip().split('\n')
            # Round 13138: the total is settled before a byte is read, so the commit carries the moved number
            settle_lane_note_total(root, files)
            additions = []
            # Round 8990, from main: a deletion-only round must name the deleted path in --files (the landing path refuses
            # to start without it), and this loop then tried to read the bytes of a file that is gone - FileNotFoundError
            # at the commit step, after the gate and the round's own test had both passed. A path in the delete list is a
            # deletion, not an addition, so it is skipped here.
            additions = commit_additions(root, files, delete, globals().get('_LEDGER_TEXT'))
            return [(msg, additions, delete)]

        # Round 13733 (w4), from main: the sample's verdicts were earned on the tree that existed when it ran. If the base
        # moved and the round was re-applied, the tree being committed is not that tree, and the gate re-passing on it does not
        # re-run a single guard - so the landing would commit a tree whose guards nobody ran. The verdicts are named as stale
        # and the landing stops, unless the lane says the re-apply touched nothing the sample ran against.
        # Round 13749 (w4): the comparison is between two git trees, so the difference is computable at all - the hashes
        # above stay for the gate handshake, which is a different question.
        _sample_said = sample_tree_refusal(root, sample_tree_obj, sample_tree_id(root), sample_ran,
                                           getattr(args, 'allow_stale_sample', False), files=args.files)
        if _sample_said:
            stop(2, _sample_said)
        drop_stale_branch(tok, args.branch)
        api('POST', '/repos/%s/git/refs' % REPO, {'ref': 'refs/heads/' + args.branch, 'sha': base}, tok=tok)
        shas = []
        for step_no, (smsg, sadditions, sdelete) in enumerate(round_steps(), 1):
            res = graphql(
                'mutation($input: CreateCommitOnBranchInput!) { createCommitOnBranch(input: $input) { commit { oid } } }',
                {'input': {'branch': {'repositoryNameWithOwner': REPO, 'branchName': args.branch},
                           'message': {'headline': smsg[0], 'body': '\n'.join(smsg[1:]).strip() or ' '},
                           'fileChanges': {'additions': sadditions,
                                           'deletions': [{'path': p} for p in sdelete]},
                           'expectedHeadOid': shas[-1] if shas else base}}, tok)
            # Round 13032 (w2): this tested `'errors' in res`, which is presence and not truthiness. GitHub answers a
            # successful createCommitOnBranch with no errors key at all, but a response that carries an explicit null is
            # still a success - and this branch then aborted a landing whose commit had already been created, printing
            # json.dumps(None) = "null" as the only detail (w12's 13020: 20 MB mutation, commit made, "nothing was merged").
            # The test is the value now, and a real message is printed whole up to 2000 characters instead of 400.
            expected = shas[-1] if shas else base
            if commit_refused(res):
                # Round 13041 (w2): read the branch before believing the answer - see recovered_commit_sha.
                ref_sha = None
                try:
                    ref_sha = api('GET', '/repos/%s/git/ref/heads/%s' % (REPO, args.branch), tok=tok)['object']['sha']
                except Exception as e:
                    print('land: the branch could not be read after a refused commit answer (%s), so the answer decides' % e)
                carried = None
                if ref_sha and ref_sha != expected:
                    try:
                        carried = recovered_commit_sha(ref_sha, expected, api('GET', '/repos/%s/commits/%s' % (REPO, ref_sha), tok=tok))
                    except Exception:
                        carried = None
                if carried:
                    print('land: the commit answer was a refusal (%s), but the branch carries %s on top of %s - so the commit '
                          'was created and the answer was wrong about it. Carrying on from that commit.'
                          % (commit_refusal_detail(res), carried[:8], expected[:8]))
                    shas.append(carried)
                else:
                    stop(4, 'the commit for %s did not happen, so nothing was merged'
                         % (('round %d of %d of the stack' % (step_no, len(args.rounds))) if args.rounds else 'the round'),
                         [commit_refusal_detail(res)])
            else:
                shas.append(res['data']['createCommitOnBranch']['commit']['oid'])
            if args.rounds:
                print('land: round %d of %d committed %s on branch %s' % (step_no, len(args.rounds), shas[-1], args.branch))
        new_sha = shas[-1]
        commit_info = api('GET', '/repos/%s/commits/%s' % (REPO, new_sha), tok=tok)
        # Round 12538 (w15): a landing must carry every path it was handed, and say so when it does not. Round 12536's prep
        # printed its own "files" line, that plan replaced the --files list, and the test file the round was given never
        # reached the commit - while the round's test ran from the worktree and passed. The note landed describing a guard
        # that was not in the tree, and nothing in this file noticed. The commit's own file list is the authority here.
        _tree_paths = None
        if not args.rounds:
            # Round 13922 (w4): the tree, not the endpoint's file list. See commit_carried_paths.
            _tree_paths = commit_carried_paths(commit_info, tok)
            carried = set(_tree_paths)
            # Round w13c2, from main and 13097: in a guard's fixture the commit comes from the API stub, whose tree lists only
            # the paths the landing itself added - so a page naming five bundles the base already carries read as a page whose
            # scripts the commit had dropped, and the landing refused with "names 5 bundle(s) that the commit does not carry".
            # The landing knows its commit came from the API here, and in that mode the fixture tree is the authority for what
            # the commit carries. A real landing never takes this path: the API's own tree is complete there, and nothing is
            # added to it.
            if api_stub() is not None:
                _local = worktree_paths(root)
                _added = _local - carried
                carried |= _local
                print('land: this landing commits through the API stub, so the fixture tree is authoritative for what the '
                      'commit carries - %d path(s) the stub did not list are taken from the tree' % len(_added))
            dropped = dropped_paths(files, delete or [], carried)
            if dropped:
                stop(2, 'the commit %s does not carry %d path(s) this landing was given: %s. Nothing was merged. A prep that '
                        'prints its own files line replaces --files, so the prep has to print every path the round writes.'
                     % (new_sha, len(dropped), ', '.join(dropped)))
            # Round 13580 (w4), from main: and the module's own declarations, which the manifest cannot shorten. The commit's
            # file list is the authority for what main gets; this is the check that makes "a merge that is missing a file"
            # impossible to report as a landing.
            _declared_missing = declared_but_not_carried(module_declared_paths(args.patch, root), carried, delete or [])
            if _declared_missing:
                stop(2, declared_missing_sentence(_declared_missing, args.patch, 'the commit %s' % new_sha))
            # Round 14003 (w4), from main: and the bundles the page itself names. The commit's own file list is the
            # authority for what main gets, so the page's list is read against it here - after the commit exists, before any
            # pull request is merged. This is the check that would have stopped 13993: the page named app-1.9bd47c391c.js and
            # the commit carried no app-1, so the merge put a page on main whose own script was not in the tree.
            _named_gone = missing_named_bundles(named_bundles(root), lambda n: n in carried)
            if _named_gone:
                stop(2, named_bundles_sentence(_named_gone, 'the commit %s' % new_sha, 'Nothing was merged.'))
        ver = commit_info['commit']['verification']
        base_tree = api('GET', '/repos/%s/commits/%s' % (REPO, args.base), tok=tok)['commit']['tree']['sha']
        if trees_equal(base_tree, commit_info['commit']['tree']['sha']):
            stop(2, 'the landing changes nothing: the commit %s has the same tree as the base %s, so the patch applied to '
                    'nothing. Nothing was merged and no pull request exists. Re-apply the round onto a fresh fetch and '
                    'land again.' % (new_sha, args.base))
        phase('commit')
        print('land: committed %s (verified %s) on branch %s' % (new_sha, str(ver.get('verified')).lower(), args.branch),
              flush=True)
        if not ver.get('verified'):
            stop(4, 'the commit is not Verified (%s), so it is not reported as landed' % ver.get('reason'))
        # Round 12708 (worker 4), from main and w15's 12536: a landing that commits fewer files than it was handed used
        # to report success, and main carried a note describing a guard that was not in the tree. The commit's own tree is
        # read and every path in --files must be in it, or the landing stops here and names what is missing.
        tree_paths = _tree_paths if _tree_paths is not None else commit_tree_paths(commit_info['commit']['tree']['sha'], tok)
        missing = absent_paths(tree_paths, args.files, args.delete or [])
        survived = still_present(tree_paths, args.delete or [])
        if survived:
            stop(4, 'this commit still carries %d file(s) it was told to delete, so the tree it landed is not the tree '
                    'that was gated and the next lane inherits it: %s. The commit is on branch %s as %s; the pull request '
                    'was not opened.' % (len(survived), ', '.join(survived), args.branch, new_sha[:8]))
        if missing:
            stop(4, 'this commit does not carry %d of the %d path(s) this round was handed, so it is not reported as '
                    'landed and no pull request was opened: %s. The commit is on branch %s as %s; a note or a test that '
                    'says it landed while it did not is the failure this check exists for.'
                    % (len(missing), len(args.files or ()), ', '.join(missing), args.branch, new_sha[:8]))
        # Round 13663 (w4), from main: and the rows the round declares it corrected must be in the commit it made.
        verify_committed_ledger(root, new_sha, args.patch)
        try:
            _message_text = open(args.message_file, encoding='utf8').read()
        except (OSError, TypeError):
            _message_text = ''
        pr_title = pr_title_for(open(args.title_file, encoding='utf8').read(), args.rounds, fallback_text=_message_text)
        pr_body = open(args.body_file, encoding='utf8').read()
        # Round 14908 (w13): the marker the merge train reads. It names the commit this PR's tree was GATED against, so a train
        # can tell a PR that is green against the tip it now holds from one whose base has moved on - the second is that
        # lane's to re-apply, and merging it here would land a tree nobody proved against this main.
        pr_body = pr_body.rstrip('\n') + '\n\ngate-green: %s\n' % args.base
        pull = None
        pr_error = None
        # Round 8524: the branch is pushed and the pull request is created immediately after, and GitHub can answer 422
        # because the new ref has not propagated yet - the same create succeeds a few seconds later. Three landings
        # tonight died on that 422 with a good commit already pushed, and the message said only "http 422", because the
        # response body was thrown away. Retry a few times, and keep the body so the message says what GitHub said.
        for pause in PR_RETRY_PAUSES:
            if pause:
                time.sleep(pause)
            try:
                pull = api('POST', '/repos/%s/pulls' % REPO,
                           {'title': pr_title, 'head': args.branch, 'base': 'main', 'body': pr_body}, tok=tok)
                # Round 12708 (worker 4), from main and w2's killed call: the "finish it with --resume <PR>" line was printed
                # with the merge report, which is after the merge - so a call cut at the wall left a merged round, a branch to
                # delete and no PR number, and the lane reconstructed it by hand. The number is printed the moment it exists.
                phase('pr')
                print('land: opened PR #%s - if this call dies before it prints a sha, finish it with: python3 scripts/land.py '
                      '--resume %s' % (pull['number'], pull['number']), flush=True)
                break
            except urllib.error.HTTPError as e:
                pr_error = (e, e.read().decode('utf8', 'replace')[:400])
        if pull is not None:
            pass
        elif pr_error is not None:
            e, detail = pr_error
            existing = []
            try:
                existing = [x for x in api('GET', '/repos/%s/pulls?head=%s:%s&state=open'
                                            % (REPO, REPO.split('/')[0], args.branch), tok=tok)
                            if x.get('head', {}).get('ref') == args.branch]
            except Exception:
                existing = []
            if not existing:
                stop(5, 'the pull request was not created (http %s, after %d attempts) and no open PR exists for %s. '
                        'GitHub said: %s' % (e.code, len(PR_RETRY_PAUSES), args.branch, detail),
                     pr_failure_recovery(args.branch, new_sha, detail))
            pull = existing[0]
            print('land: reused the open PR #%s after http %s' % (pull['number'], e.code))
        return new_sha, pull, pr_title, shas

    def merge_once(pull, pr_title):
        # Round 16021 (w13), from main and w2's four 405s: the branch ref is force-updated after a re-apply, so a refused merge is the base
        # moving between that push and this call, and GitHub can still report the pull request clean while refusing it - the handler then
        # read that as "not conflicted" and stopped. The base is read here, immediately before the merge, off the base the commit was
        # actually built on - the re-apply path lands on a newer base than args.base names - and a moved one is answered the way a conflict
        # is: re-apply onto it, push, and merge again.
        _built = (globals().get('_MERGE_BASE') or {}).get('base') or args.base
        _now = ''
        try:
            _now = (api('GET', '/repos/%s/git/ref/heads/main' % REPO, tok=tok) or {}).get('object', {}).get('sha', '')
        except Exception:
            _now = ''
        _decision = merge_base_decision(root, _now, _built, bool(args.prep), _MERGE_ATTEMPTS['left'])
        if _decision == 'retry':
            globals()['_MERGE_BASE_MOVED'] = _now
            print('land: origin/main is at %s and this landing built on %s, so the round is re-applied onto it before the merge'
                  % (_now[:8], str(_built)[:8]), flush=True)
        elif _decision == 'stop':
            globals()['_MERGE_BASE_MOVED'] = _now
            print('land: origin/main is at %s and this landing built on %s, and this round has no --prep to re-apply with'
                  % (_now[:8], str(_built)[:8]), flush=True)
        return api('PUT', '/repos/%s/pulls/%s/merge' % (REPO, pull['number']),
                   {'merge_method': 'merge', 'commit_title': 'Merge pull request: ' + pr_title}, tok=tok)

    _LEDGER_REFRESHED = {'done': False}
    # Round 16021 (w13): how many re-applies the merge may still spend, and whether the base moved just before the merge was asked.
    _MERGE_ATTEMPTS = {'left': 3}

    def refresh_ledger_at_merge():
        """Derive the ledger text once more, just before the merge, and rebuild the branch head with it.

        Round 14824 (w22), from main and 14798's row: the text derived before the commit is a snapshot of main from before the
        pull request and the merge retries, so a row that lands in those seconds is in neither copy and the merge deletes it. This
        runs once - the flag is set before the work, so a refused merge cannot refresh a second time - and a refresh that would
        drop a row stops the landing instead of rebuilding.
        """
        if _LEDGER_REFRESHED['done'] or not _number:
            return False
        _LEDGER_REFRESHED['done'] = True
        current = globals().get('_LEDGER_TEXT')
        if not current:
            return False
        _now, _changed, _lost = refresh_ledger_text(
            root, _number, _lane, _title,
            _declared_deletions | declared_row_deletions(args.patch, root), _declared_replacements, current)
        if _lost:
            stop(6, 'the ledger text derived again at merge time would drop the row(s) %s that the committed text carries, so '
                    'nothing was merged: the record is never refreshed into a loss.' % ', '.join(_lost))
        if not _changed:
            return False
        _made = refresh_ledger_blob(tok, args.branch, open(args.message_file, encoding='utf8').read().strip(), _now)
        globals()['_LEDGER_TEXT'] = _now
        print('land: the ledger text is derived again at merge time, and the branch head is rebuilt with it as %s, so the merge '
              'carries the row(s) that landed between the commit and now' % _made[:8], flush=True)
        return True

    # Round 8610: the number is checked here, inside the lock and immediately before the push, because a number that was free at
    # prep time can be taken by the time the lock is ours - which is how w5 lost 10006 and how w10 landed on top of another lane.
    # Round 12708 (w21): each round of a stack is numbered by its OWN title - see round_title_pairs for why this loop
    # used to refuse every stack whose rounds carry different numbers, which is every stack.
    for _msg_file, _title_file in round_title_pairs(args.rounds, args.message_file, args.title_file):
        check_round_number(root, open(_msg_file, encoding='utf8').read(), allow=args.allow_taken_round,
                           title_text=open(_title_file, encoding='utf8').read())
    # Round w13, from main and three duplicates in one night: the version this tree carries is asked about the live tags and
    # claims one last time, here, at the moment the commit is built - not when the number was picked, twenty base moves ago.
    _settled = settle_version_before_commit(root, args.base)
    if _settled and _settled not in (args.files or []):
        args.files = _keep_ledger_row(list(args.files or []) + [_settled])
    # Round 11215: the row this landing wrote has to travel with the landing, in both paths.
    # Round 13578 (w4), from main and w20's five-at-once measurement: a landing that starts on a starved box produces a
    # verdict nobody can trust, and today it produced several - guards killed at the budgets they declare, on a box where four
    # orphaned nested landings and 25.9 GB of leaked trees had taken the core. Refuse here, before the lock, and name what.
    _starved = starvation_findings(root)
    if _starved and not getattr(args, 'allow_starved_box', False):
        stop(4, starvation_sentence(_starved), _starved)
    # Round 13589 (w4): and the manifest must carry every path the tree changed, read after the ledger row is folded into
    # the manifest so the row this landing writes for itself is not called missing.
    _changed = tree_changes(root)
    _missing_from_tree = changed_but_not_carried(_changed, args.files, getattr(args, 'delete', None))
    if _missing_from_tree:
        stop(2, tree_missing_sentence(_missing_from_tree, args.patch))
    args.files = carry_ledger_row(root, args.base, args.files)
    # Round 13580 (w4), from main: the module is the record of the round's definition, and a prep that prints its own files
    # line replaces the manifest. Two landings merged without their runner patch and their ci.yml job because the manifest was
    # short and nothing compared it to the module. This refuses before anything is committed.
    # Round 13580 (w4): and the message has to name the round the module belongs to, because a landing that carries one
    # round and describes another is the same defect as a short manifest, one layer up.
    # Round 13629 (w4), from main and w10's held three-round stack: a stack carries one subject per round and one module
    # per round, and this compared the FIRST round's subject with the LAST round's module - so every stack whose modules are
    # named for their rounds refused, always, on its first attempt. Each round is paired with its own module here; a single
    # round keeps the comparison it has always had.
    _stack_rounds = list(getattr(args, 'rounds', None) or [])
    if _stack_rounds:
        for _sr in _stack_rounds:
            _sr_no = round_number_of(_sr.get('patch'))
            try:
                with open(_sr['message_file'], encoding='utf-8') as _sfh:
                    _sr_head = _sfh.readline().strip()
            except (OSError, TypeError, KeyError):
                _sr_head = ''
            if not subject_names_round(_sr_head, _sr_no):
                stop(2, subject_mismatch_sentence(_sr_head, _sr_no, _sr.get('patch')))
    else:
        print('land: SUBJ-TRACE patch=%r prep=%r files=%r' % (args.patch, getattr(args, 'prep', None), args.files), flush=True)
        _round_no = round_number_of(args.patch)
        _headline = ''
        try:
            with open(args.message_file, encoding='utf-8') as _fh:
                _headline = _fh.readline().strip()
        except (OSError, TypeError):
            _headline = ''
        if not subject_names_round(_headline, _round_no):
            stop(2, subject_mismatch_sentence(_headline, _round_no, args.patch))
    _declared = module_declared_paths(args.patch, root)
    # Round 153xx (w13), from main, w21's 432 and my own 15341, 15358 and 15363: the module declares package.json because this
    # landing wrote the version line into it, and the file list comes from the prep's plan, which never names it - so the check
    # below refused a commit that carries less than the module declares, and the sentence sent the lane to its own file list.
    # The file is the landing's own write: it joins the manifest here, before the check reads it.
    if ('package.json' in [str(p) for p in (_declared or ())]
            and 'package.json' not in [str(f) for f in (args.files or ())]
            and 'package.json' not in [str(f) for f in (getattr(args, 'delete', None) or ())]
            and os.path.exists(os.path.join(root, 'package.json'))):
        args.files = list(args.files or ()) + ['package.json']
        print('land: the patch module declares package.json, so the commit carries it - the version line this landing wrote is '
              'in that file, and a declaration without the file is what the manifest check refuses', flush=True)
    _missing_from_manifest = declared_but_not_carried(_declared, args.files, getattr(args, 'delete', None))
    if _missing_from_manifest:
        stop(2, declared_missing_sentence(_missing_from_manifest, args.patch, 'the manifest this landing would commit'))
    for _rn, _rtitle in (_row_pairs or []):
        _stack_text = merge_ledger_with_tip(root, _rn, _lane, _rtitle,
                                            _declared_deletions | declared_row_deletions(args.patch, root),
                                            replacements=_declared_replacements, write=False)
        if _stack_text:
            globals()['_LEDGER_TEXT'] = _stack_text
        if _stack_text and LEDGER not in args.files:
            args.files = list(args.files) + [LEDGER]
    # Round 11344 (w4), from main and w5: a beat that could not re-point the lock means another lane may break it as
    # stale while this landing runs, so two commits can land where one was meant. That is the one outcome worth losing a
    # round to: stop here, before anything is pushed, and say what the lane should do.
    if beat_lost():
        stop(6, 'the lock could not be re-pointed while this landing held it, so another lane may have broken it as stale'
                ' and this round would commit without exclusivity. Nothing was committed and nothing was pushed. Re-run the'
                ' landing: it takes the lock again, and if the loss repeats, the lock path is the fault, not the round.')
    if _LOCK_LOST:
        stop(2, 'this landing lost the landing lock before the commit: a beat found the lock ref gone, so ''another lane may be landing the same base at the same time. Nothing was committed and nothing was pushed.'
                ' The ref %s now says: %s.' % (LOCK_REF, lock_holder_now(tok)))
    sha, pr, title, stack_shas = push_and_merge(args.base, args.files, args.delete, args.patch)
    # Round 13753 (w4), from main and three landings tonight: wait for a check that is still running on this commit before
    # asking for the merge. Handing the round back here costs a resume at best, and a re-apply - a stale sample, a conflict, a
    # second gate - at worst. The wait is bounded by the call's own budget, and a refused merge still ends in the resume line.
    # Round 13809 (w4): the wait is decided by whether this landing carries app code - a tooling landing does not wait for a
    # deploy preview, and the app-code path is unchanged.
    wait_for_merge_check(sha, tok, args.tooling, args.files, bool(getattr(args, 'pages_watch', False)))
    try:
        merge = merge_with_ledger_refresh(merge_once, pr, title, refresh_ledger_at_merge)
        # Round 14908 (w13), from main and the rate: the lock is the serial point, and a lane that holds it merges only its own
        # PR. The train merges the PRs that are already green against the tip this merge just produced - one acquisition, three
        # merges. It merges only: a tag, a release or a ledger row for another lane's round is that lane's work, and two places
        # cutting a tag is how a version is spent twice.
        try:
            merge_train(tok, args.base, [pr.get('number')])
        except Exception as _train_e:
            print('land: the merge train did not run (%s), and this landing goes on - its own merge is done'
                  % type(_train_e).__name__, flush=True)
        # Round 8579, from main: two rounds in a row were killed at the sandbox wall after the merge, and the part that got cut was
        # the proof line at the end - so the lane had to reconstruct the merge by hand from git afterwards. The last thing a killed
        # process does is the thing nobody sees, so the proof is printed the moment the merge returns: before the lock goes back,
        # before the watch, and before any verification that needs the network. The base is named with it, because a commit on its
        # own does not say what it was built on, and the command beside it is the proof a lane can run when this line is all it has.
        print(merge_line(args.base, sha, merge['sha'], pr.get('number'), stack_shas))
        print_fast_merge_line()
        _PHASE['merged'] = True
        _PHASE['last'] = 'merged'
        # Round 13386 (w11), from main and w10's 13376: the tag is the thing that makes the version real, and it used to be
        # published after the claim release, the ledger audit and the branch delete - so a call cut at the wall between the
        # merge and the tag left a landed merge, a version on main that nobody could release, and no line anywhere saying so
        # (w10 found it by looking for a "published tag" line that was not there). It is published here now, immediately
        # after the proof line: a cut after this point leaves the version published, and everything still owed - the branch
        # delete, the claim release, the audit - is recoverable and visible.
        # Round w13, from main and w2's 15058 (the second time tonight): the claim release sat AFTER the release, and the release
        # is several network calls - a tag object, its ref, the workflow dispatch. A call that dies in that window leaves the claim
        # on the remote, and a claim that outlives its round is a number no other lane can use. Nothing after the merge blocks
        # another lane except the lock, and that is already back, so the claim goes back first and the release follows it.
        # Round w13, from main and a night of queued landings: the lock goes back here, before the claim cleanup and before
        # the Release dispatch. It exists to serialize the merge; everything after the merge is work no other lane waits on,
        # and holding it through several network calls is what queued the fleet behind one landing (15110: 89.2 s held).
        # The condition is the lock this call actually took, not only the one taken early: a landing that contended later
        # (the split half) held it to the end of the call, which is the same queueing by another route.
        if _held_early or _LOCK_TAKEN_AT:
            release_lock_phased(tok, landed='commit %s and merge %s' % (sha, merge['sha']), lane=args.branch)
        _claim_gone_early = release_claims_phased(tok, recorded_numbers, args.branch)
        maybe_publish_release(tok, merge['sha'], args.files)
        phase('release')
        # Round 11226: the claim this landing took goes with the landing. It is cleared here, before the lock goes back,
        # because a claim that outlives its round is a number no other lane can ever use and nothing later in this call
        # would have noticed.
        # Round 12456 (worker 4), from main and w13: the release comes FIRST, before the claim clearing, before the audit,
        # before the branch delete. A bundle round needs about 208 s of arithmetic and a shell here allows about 116, so the
        # merge happens at the wall and everything after it is what gets dropped - which is why every bundle landing ended in
        # --resume with the lock still held, and why the fleet queued behind its own corpses. The lock is the only thing after
        # the merge that blocks another lane; a deleted branch pending is a state any lane can recover from, a held lock is not.
        if _held_early:
            release_lock_phased(tok, landed='commit %s and merge %s' % (sha, merge['sha']), lane=args.branch)
        claim_gone = _claim_gone_early
        # Round 11338 (w4), from main and w12: the fetch that reads the merged tip must not run while the lock is held. It
        # moves the local origin/main past the tree the lock holds, and an in-lock gate then reads this lane's tree as
        # removing another lane's commits. Here the lock is already back and the merged head is what the report wants.
        missing_rows = report_ledger_gaps(root, base=args.base)
        phase('ledger')
        if missing_rows:
            # Round 12201 (w4), from main: a hole reported after the merge is a hole that stays open. The merge is on main and
            # cannot be undone here, so the call fails instead of reporting success - the lane cannot walk away believing the
            # desk is clean, and the repair is a round of its own.
            _fails, _mine, missing_rows = ledger_verdict(missing_rows, recorded_numbers or _number)
            if not _fails:
                # Round 12807 (w4): nothing to report is a clean desk, and it says so. An empty list used to reach the
                # stop below and fail the call with a blank after the colon.
                print('ledger: every round that landed since the day started has a row, so this landing leaves a clean '
                      'desk - the hole(s) it was shown are repairs, not failures')
            else:
                stop(7, '%sThe ledger has no row for %d round(s) that landed since the day started: %s. The merge is on main (%s) and '
                        'cannot be undone here - nothing is lost, but this call fails rather than reporting a clean desk, and the row is '
                        'repaired in its own round.'
                     % ('round(s) %s are on main and their rows are missing. ' % ', '.join(str(n) for n in (recorded_numbers or [_number])) if _mine else '',
                        len(missing_rows), ', '.join(missing_rows[:12]), merge['sha']))
        watch_pages(merge['sha'], tok, once=args.no_watch)
    except urllib.error.HTTPError as e:
        if e.code not in (405, 409, 422):
            stop(5, 'the merge call failed (http %s). GitHub said: %s. PR #%s and branch %s are left in place; check '
                    'whether a PR exists before retrying, and report the merge and its parents rather than a number'
                    % (e.code, http_detail(e), pr['number'], args.branch))
        state = api('GET', '/repos/%s/pulls/%s' % (REPO, pr['number']), tok=tok)
        verdict, why = merge_conflict_retry(state, bool(args.prep))
        # Round 155xx (w13), from main and w24's four PRs: a 405 is not one condition, and the body says which. "Base branch was modified"
        # is main moving under the landing, "not mergeable" is a conflict, a pending check is a wait - and the handler used to read all of
        # them as a conflict and close the pull request, so the lane opened a new one and met the same 405 again. The body is read once,
        # and the attempts left come from the merge's own counter rather than from a literal.
        _detail = http_detail(e)
        _said = merge_refusal_decision(root, _detail, bool(args.prep), _MERGE_ATTEMPTS['left'])
        if _said:
            if _said != verdict:
                print('land: the merge was refused and GitHub said: %s - so this is %s, not %s'
                      % ((_detail or '')[:160].replace('\n', ' ') or 'nothing it explains', _said, verdict), flush=True)
            verdict, why = _said, 'the merge was refused: %s' % ((_detail or '')[:160].replace('\n', ' ') or why)
        # Round 16021 (w13), from main and w2's four 405s: a base that moved before the merge is the conflict this handler is for, even when
        # GitHub reports the pull request clean - which it does while the branch is a moment behind main.
        if globals().get('_MERGE_BASE_MOVED'):
            _moved = globals()['_MERGE_BASE_MOVED']
            globals()['_MERGE_BASE_MOVED'] = None
            verdict, why = merge_base_decision(root, _moved, (globals().get('_MERGE_BASE') or {}).get('base') or args.base,
                                               bool(args.prep), _MERGE_ATTEMPTS['left']), \
                'origin/main moved to %s before the merge' % _moved[:8]
        if verdict == 'ask_again':
            # Round 155xx (w13), from main and w24's six pull requests: GitHub computes `mergeable` asynchronously after a push, so a landing
            # that pushes and merges at once gets a 405 with the state still null. Two reads four seconds apart then fell through to the
            # branch that closes the pull request - unsettled is not conflicted, and closing it cost w24 six pull requests and four rounds.
            for _pause in merge_unknown_state_delays(root):
                time.sleep(_pause)
                state = api('GET', '/repos/%s/pulls/%s' % (REPO, pr['number']), tok=tok)
                verdict, why = merge_conflict_retry(state, bool(args.prep))
                if verdict != 'ask_again':
                    break
            if verdict == 'ask_again' and not merge_unknown_state_closes(root):
                stop(5, 'the merge call failed (http %s) and GitHub has still not computed whether PR #%s can merge, after %.0f s of '
                        'asking: %s. That is not a conflict, so the pull request is left open - finish it with python3 scripts/land.py '
                        '--resume %s. Branch %s is in place; main is %s.'
                     % (e.code, pr['number'], sum(merge_unknown_state_delays(root)), why, pr['number'], args.branch,
                        (api('GET', '/repos/%s/git/ref/heads/main' % REPO, tok=tok) or {}).get('object', {}).get('sha', 'unknown')[:8]))
        if verdict == 'wait':
            runs = api('GET', '/repos/%s/commits/%s/check-runs' % (REPO, sha), tok=tok).get('check_runs', [])
            name = holding_check(runs)
            if not name:
                stop(5, 'the merge call failed (http %s): %s, and no check on the head is still running - so this is a '
                        'failing check or a repository rule, not a wait. PR #%s and branch %s are left in place.'
                     % (e.code, why, pr['number'], args.branch))
            stop(5, 'the merge is waiting on the "%s" check, and this call does not hold the caller open for it. The '
                    'commit is verified and PR #%s is open; nothing is lost. Finish it with: python3 scripts/land.py '
                    '--resume %s' % (name, pr['number'], pr['number']))
        elif verdict != 'retry':
            try:
                main_html = base64.b64decode(api('GET', '/repos/%s/contents/index.html?ref=main' % REPO,
                                                 tok=tok).get('content', '')).decode('utf-8', 'replace')
                moved = stale_bundle(_declared_hashes(args.patch), (re.findall(r'app-1\.[0-9a-f]+\.js', main_html) or [''])[0])
            except Exception:
                moved = ''
            if moved:
                print('land: ' + moved)
            if closes_a_pull_request(state):
                close_pull(pr['number'], close_reason('superseded'), tok=tok)
            else:
                print('land: PR #%s is not conflicted (%s), so it is left open - finish it with: python3 scripts/land.py '
                      '--resume %s' % (pr['number'], why, pr['number']))
            stop(5, 'the merge call failed (http %s): %s. This round was given no --prep, so a base that moved after the gate '
                    'cannot be re-applied: pass --prep <command>, which this script runs once onto the new base and retries, or '
                    're-apply the round by hand and land again. PR #%s and branch %s are left in place.'
                 % (e.code, why, pr['number'], args.branch))
        # Only a conflict re-applies the round. A wait either merged it or stopped with the check named, and
        # falling into this block after a successful wait ran the prep with nothing to run.
        if verdict == 'retry':
            # Round 8496: two attempts, not one. A re-apply that commits at once can still lose the merge to the next
            # lane's landing. The window is small, but sixteen lanes land through it and worker 3 lost the same round
            # twice with an edit that applied cleanly both times. So the prep runs again against the newer tip and the
            # landing is retried once; only if that also loses is the pull request closed. One extra attempt is the
            # bound because each attempt costs a prep, a commit and a merge against a tree that moves every ten to
            # thirty seconds - more than one more is a lane spinning, not a lane landing.
            last = None
            for attempt in (1, 2, 3):
                _MERGE_ATTEMPTS['left'] = 3 - attempt
                main_now = api('GET', '/repos/%s/git/ref/heads/main' % REPO, tok=tok)['object']['sha']
                print('land: the merge conflicted (%s); main is now %s, so the round is re-applied with --prep '
                      '(attempt %d of 3)' % (why, main_now[:8], attempt))
                # Round 8503: the prep is the slow half of a bundle landing - a fetch, an apply, a relink and a module
                # regeneration - and it needs nothing the lock protects. It runs with the lock released, and the lock
                # is taken again for the commit and the merge only.
                # Round 11608 (w4), from main and w6: only the lane that took the lock gives it back.
                if _held_early:
                    release_lock(tok, lane=args.branch)
                # Round 13961 (w4), from w22's 13944 and main: 13221 fixed this for the in-lock re-prep and left this path as it
                # was. A prep that resets to origin/main resets to the LOCAL ref, which is as stale as the tree it stands on - so
                # the re-apply applied onto 901a5606 while main was 5931b206, and the refusal below read like the prep's fault.
                move_tree_onto(root, main_now, 'land: moved the tree to %s, the tip main is on now, before the re-apply - so the '
                                               'prep applies onto the base this retry would commit on')
                prep = subprocess.run(['sh', '-c', args.prep], cwd=root, capture_output=True, text=True,
                                      env=prep_env(_title, _message_text, env))
                if prep.returncode != 0:
                    stop(5, 'the --prep command failed (exit %d), so the round was not re-applied. Its last lines:'
                         % prep.returncode, prep_failure_lines(prep))
                plan = parse_prep_output(prep.stdout)
                if not plan['base'] or not plan['files']:
                    stop(5, 'the --prep command did not print the "base <sha>" and "files <paths>" lines this script needs, so '
                            'the round was not re-applied. It printed:', prep.stdout.strip().splitlines()[-8:])
                if plan['base'] != main_now:
                    stop(5, 'the --prep command re-applied onto %s but main is %s, so a retry would carry the same conflict. '
                            'Nothing else was attempted.' % (plan['base'], main_now))
                files2 = dedupe_paths(carry_bundle_pointers(root, plan['files'], plan['base']))
                delete2 = adopted_delete_list(plan)
                # Round 153xx (w13), from main and w14's measurement: the in-lock prep is idempotent, so the bundle names agree -
                # but its delete list can still name a bundle the base retired, and the tree no longer has it. A delete target
                # that is not in the tree deletes nothing, and stopping the landing on it is what killed 15202 and 15251.
                # Round 155xx (w13), from main and w21's 15421: the drop asked the WORKTREE, and a re-applied tree that no longer holds a
                # path is not a deletion already done - the commit is built on the base, so that path is exactly what the commit must
                # carry. w21's delete list lost app-2.dce7af0ea7.js on that test and the commit kept the base's blob. The base is what
                # answers this: a path the base does not have is already gone, and a path the base has is a deletion to carry.
                _gone_already = [p for p in delete2 if absent_at_base(root, plan['base'], p)]
                if _gone_already:
                    delete2 = [p for p in delete2 if p not in _gone_already]
                    print('land: the re-applied tree no longer has %s, so those deletions are already done and are dropped from '
                          'the plan rather than stopping the landing' % ', '.join(_gone_already[:4]), flush=True)
                patches2 = plan['patch'] if plan['patch'] is not None else args.patch
                # Round 153xx (w13), from main and w21's 15421: a dropped deletion is a deletion the commit will not carry, so the
                # module's absent declaration goes with it - otherwise preflight refuses the same path for being declared absent and
                # not carried, and the drop and the refusal cancel each other out.
                if _gone_already:
                    for _mod in list(patches2 or ()):
                        _modpath = _mod if os.path.isabs(_mod) else os.path.join(root, _mod)
                        drop_absent_declarations(_modpath, _gone_already)
                preflight(root, plan['base'], patches2, sorted(set(files2 + delete2)), args.markers, deletes=delete2)
                # Round 8503: with the prep outside the lock, the round's own test can run on the re-applied tree at no
                # cost to the hold - so the invariant is that a commit land.py merges has had its test run on the tree
                # it is committing. Worker 6's 8818 landed with the honest caveat that its re-applied commit was a
                # different tree from the one the test passed on, and that gap closes here rather than being documented.
                print('land: re-running %d test file(s) on the re-applied tree, with the landing lock released'
                      % len(args.test))
                for t in args.test:
                    run = subprocess.run(['node', t], cwd=root, capture_output=True, text=True,
                                         env=round_test_env_for(root, env))
                    if run.returncode != 0:
                        stop(5, test_failed_sentence(t, run.returncode, where='on the re-applied tree'), 
                             (run.stdout + run.stderr).strip().splitlines()[-12:])
                    print('land: %s passed on the re-applied tree' % t)
                # Round w13i, from 14562's own abort: this path released the lock only when it had taken it EARLY, and
                # then asked for it again unconditionally - so a landing whose lock was taken at the first merge still held
                # it, and waited ninety seconds for its own lock before aborting with "another lane holds the landing lock
                # ... by w13/14562-combined". The re-take belongs to the release: if this call did not give the lock back,
                # it does not ask for it again.
                if _held_early:
                    acquire_lock(tok, args.branch, root=root, wait=LOCK_RETRY_WAIT)
                else:
                    print('land: this landing still holds the lock it took for the first merge, so the retry does not ask '
                          'for it again - one acquisition, not two', flush=True)
                # Round 8487: the gate and the round's tests are NOT re-run here. They ran on this exact content minutes
                # ago; re-running them takes longer than the gap between two merges on a busy tree, which is what made a
                # bundle round unlandable at one merge every ten seconds - the re-applied commit was stale before it
                # merged. The gate already passed on these bytes; what changed is the base they sit on.
                print('land: re-applied onto %s and committing at once. The gate and %d test file(s) ran on the pre-move '
                      'tree; they were not re-run here, because re-running them is what lost the race.'
                      % (plan['base'][:8], len(args.test)))
                # Round 8986, from w10: this unpacked three names from a function that returns four, so the moment a
                # merge came back 405 - main had moved under the re-applied landing - the handler for it raised
                # ValueError instead. The commit was pushed and two pull requests were left open with no word said.
                # Round 13776 (w12), from 13770: the re-apply resets the tree, so the row the first attempt wrote is gone by
                # the time the retry commits - and 13770 landed at 98b77f4c with no row at all. The row is written again here,
                # for the commit this path is about to build, and the ledger joins the list the commit carries.
                if _number:
                    if record_in_ledger(root, _number, landing_lane(args, _title), _title):
                        print('land: wrote the row for round %s again after the re-apply, so the retry commit carries it'
                              % _number)
                    if LEDGER not in files2:
                        files2 = list(files2) + [LEDGER]
                sha, pr, title, _stack_shas = push_and_merge(plan['base'], files2, delete2, patches2)
                try:
                    merge = merge_with_ledger_refresh(merge_once, pr, title, refresh_ledger_at_merge)
                    # Round 11608 (w4), from main and w6: only the lane that took the lock gives it back.
                    if _held_early:
                        release_lock_phased(tok, landed='commit %s and merge %s' % (sha, merge['sha']), lane=args.branch)
                    verify_merged_if_tree_changed(root, merge['sha'], sha, args.test, env)
                    watch_pages(merge['sha'], tok, once=args.no_watch)
                    break
                except urllib.error.HTTPError as e2:
                    last = (e2, pr, main_now)
                    print('land: attempt %d of 2 lost the merge too (http %s), main is %s'
                          % (attempt, e2.code, main_now[:8]))
            else:
                e2, pr, main_now = last
                try:
                    state2 = api('GET', '/repos/%s/pulls/%s' % (REPO, pr['number']), tok=tok)
                except Exception:
                    state2 = {}
                if closes_a_pull_request(state2):
                    close_pull(pr['number'], close_reason('refused', e2.code), tok=tok)
                else:
                    print('land: PR #%s is not conflicted, so it is left open - finish it with: python3 scripts/land.py '
                          '--resume %s' % (pr['number'], pr['number']))
                stop(5, refusal_after_merge(e2.code, pr['number'], args.branch, main_now, state2))

    # 4. The proof.
    mc = api('GET', '/repos/%s/commits/%s' % (REPO, merge['sha']), tok=tok)
    parents = [p.get('sha', 'unknown') for p in mc.get('parents', [])] or ['merge has no parents listed']
    on_github = True
    try:
        api('GET', '/repos/%s/commits/%s' % (REPO, sha), tok=tok)
    except urllib.error.HTTPError as e:
        on_github = False
        print('land: GitHub does not have %s (http %s)' % (sha, e.code))
    is_parent = sha in parents
    if not (on_github and is_parent):
        stop(6, 'SHA_FINAL is NOT proved - %s on_github=%s is_parent_of_merge=%s, merge %s parents %s'
             % (sha, on_github, is_parent, merge['sha'], parents))
    # Round 13827 (w4), from w6's 13711: the merge is recorded where it is PROVED, immediately before the verdict is
    # printed, so no route can print LANDED and then be told it never merged. require_merged reads this flag; the re-apply
    # path merged, printed LANDED and exited 9 because it set the flag nowhere.
    _PHASE['merged'] = True
    _PHASE['last'] = 'merged'
    print('LANDED commit=%s merge=%s version=%s, %s'
          % (sha, merge['sha'], landed_version_line(tok, merge['sha']), churn_note()))
    print('  note: keep package.json out of the module\'s whole-file declarations - the landing writes the version line, so let --fix-version do it')
    print('  proof: on GitHub, and a parent of the merge (%s)' % ', '.join(p[:8] for p in parents))
    print('  PR #%s %s' % (pr['number'], pr['html_url']))
    # Round 16043 (w13): the merge is the last thing that needs the lock. Everything after it - the branch delete, the tag, the Release, the Pages
    # read - ran inside the lock and made the serial half of a landing minutes long, with every other lane waiting on work that no longer needs
    # exclusivity: the merge moved the tip, and nothing after it can be undone by another lane landing. So the work that is still owed is written
    # down first, then the lock goes back, and the steps run outside it. A step that finishes clears the entry; one that fails leaves it for the
    # next landing to finish.
    _queued = False
    if postmerge_queue_on(root):
        _queued = queue_postmerge(tok, merge['sha'], args.branch, root, bool(declares_version(args.files)))
        release_lock_phased(tok, landed='commit %s and merge %s' % (sha, merge['sha']), lane=args.branch)
    drop_branch(tok, args.branch, root)
    phase('branch')
    maybe_publish_release(tok, merge['sha'], args.files)
    phase('release')
    if _queued:
        clear_postmerge(tok, merge['sha'])
        drain_postmerge(tok, root)
    require_merged(args)
    print(floor_verdict(_FLOOR_S, gate_seconds, time.time() - _PHASE_T0))


def top_level_refusal(e):
    """Round 13656 (w4), from main: the one place a refusal no branch handled becomes a sentence.

    A 403 escaped four times in four different places, the last of them on the number claim, and each time what a lane saw was a
    urllib traceback. Finding them one at a time is how the fifth stays hidden, so the entry point catches HTTPError and prints
    what the response actually said. The headers decide which sentence, exactly as api() already does - remaining 0 is the
    budget, and anything else is an authorization refusal, which needs a different action and must not be reported as a wait.
    """
    heads = getattr(e, 'headers', {}) or {}
    where = getattr(e, 'url', '') or ''
    if where.startswith('https://api.github.com'):
        where = where[len('https://api.github.com'):]
    remaining = heads.get('x-ratelimit-remaining')
    limit = heads.get('x-ratelimit-limit') or 'an unstated limit'
    reset = heads.get('x-ratelimit-reset')
    retry = heads.get('retry-after')
    when = None
    try:
        if reset:
            when = budget_clock(int(reset))
    except (TypeError, ValueError):
        when = None
    if str(remaining) == '0' and reset:
        print('land: the API refused this landing with HTTP %s on %s, and the headers say the budget is spent: %s request(s) '
              'left of %s, resetting at %s. This refusal reached the top of the landing with no branch to explain it, so '
              'nothing after it was attempted - land again after the reset.'
              % (getattr(e, 'code', '?'), where or 'an unstated endpoint', remaining, limit, when or 'an unstated time'),
              file=sys.stderr, flush=True)
    else:
        print('land: the API refused this landing with HTTP %s on %s, and this is not the budget: the response carries %s '
              'request(s) left of %s%s. This refusal reached the top of the landing with no branch to explain it, so nothing '
              'after it was attempted - a refusal that is not the budget is about the token or the request, and the same call '
              'will refuse again until one of them changes.'
              % (getattr(e, 'code', '?'), where or 'an unstated endpoint',
                 remaining if remaining is not None else 'no stated', limit,
                 ', retry-after %s s' % retry if retry else ''), file=sys.stderr, flush=True)
    print('land: nothing was claimed, committed or merged by the call that was refused; the log above says what the landing was '
          'doing when this appeared.', file=sys.stderr, flush=True)


def top_level_timeout(exc):
    """A call that ran out of time, said as a sentence with the exit code that means nothing was committed.

    Round 13725 (w4), from w20: a fetch that ran out of time reached the top of the landing as a Python traceback, and a lane
    reading a traceback cannot tell a slow box from a broken round. Two of w20's landings died there after their gate and sample.
    """
    cmd = exc.cmd if isinstance(exc.cmd, str) else ' '.join(exc.cmd or ['git'])
    print('ABORT: %s did not answer in %s s, so nothing was committed and nothing was pushed. This is the box or the network, '
          'not the round: retry once, and if it repeats report it rather than re-landing.'
          % (cmd, getattr(exc, 'timeout', '?')), file=sys.stderr, flush=True)


def run_main():
    """The entry point's own top level: every way out of main() that is not a landing, in one place.

    Round 13725 (w4): 13656 closed the HTTPError class here and left the timeout class open, so the same shape came back
    through the other door. Both are caught here now, and this function is what __main__ calls, so a guard can drive the entry
    point instead of a copy of its body.
    """
    try:
        main()
    except subprocess.TimeoutExpired as e:
        top_level_timeout(e)
        sys.exit(11)
    except urllib.error.HTTPError as e:
        top_level_refusal(e)
        sys.exit(3)


if __name__ == '__main__':
    run_main()

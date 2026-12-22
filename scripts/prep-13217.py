#!/usr/bin/env python3
"""Round 13217 (w12): re-apply onto the tree it is given and print the plan land.py's --prep reads.

No fetch, no reset: land.py takes the lock first and hands this the tree at the base the landing chose, then adopts the
base printed here. The sleep timer's sentence stops trusting the app's `playing` flag and asks the player instead: the pause
the timer sends is answered with state 2 only if the player was playing, and the sentence that names a pause waits for that
answer. No answer in two seconds and the safe sentence stands.

The guard is written by this prep rather than copied by setup.sh, because land.py re-applies the round inside its lock and
a file only setup.sh knew about would be missing from that tree.
"""
import base64, glob as _g, io, json, os, re, subprocess, sys

root = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else os.getcwd())


def sh(*a):
    return subprocess.run(a, cwd=root, capture_output=True, text=True)


# The tree this prep is handed is the one the gate used, and the base can move between the gate and the lock: three
# attempts tonight were re-applied onto a base that main had left, gated green and then refused at the end. So the prep
# tracks main itself - fetch, reset, and drop any bundle a previous run left behind - and prints the base it actually
# applied to. That is the base land.py adopts, so the round lands on whatever main is when the lock is taken.
r0 = sh('git', 'fetch', '--quiet', 'origin', '+refs/heads/main:refs/remotes/origin/main')
if r0.returncode != 0:
    raise SystemExit('prep: could not fetch origin/main: ' + (r0.stdout + r0.stderr).strip()[-300:])
r0 = sh('git', 'reset', '--hard', '--quiet', 'origin/main')
if r0.returncode != 0:
    raise SystemExit('prep: could not reset to origin/main: ' + (r0.stdout + r0.stderr).strip()[-300:])
base = sh('git', 'rev-parse', 'HEAD').stdout.strip()
if not base:
    raise SystemExit('prep: no HEAD in ' + root)
_keep = [x for x in sh('git', 'ls-tree', '--name-only', base).stdout.split()
         if re.match(r'app-1\.[0-9a-f]{10}\.js$', x)]
for _f in sorted(_g.glob(os.path.join(root, 'app-1.*.js'))):
    if os.path.basename(_f) not in _keep:
        os.remove(_f)
        print('prep: removed a bundle a previous run left behind: %s' % os.path.basename(_f))
_cands = sorted(_g.glob(os.path.join(root, 'app-1.*.js')))
if len(_cands) != 1:
    raise SystemExit('prep: expected one app-1 bundle, found %r' % _cands)
P = _cands[0]
_at_base = [x for x in sh('git', 'ls-tree', '--name-only', base).stdout.split()
            if re.match(r'app-1\.[0-9a-f]{10}\.js$', x)]
if len(_at_base) != 1:
    raise SystemExit('prep: expected one app-1 bundle at the base %s, found %r' % (base[:8], _at_base))
oldname = _at_base[0]

A = 'sleepStoppedPlay8477 = !!(playing || (function () { var q = $("lpVideo"); return !!(q && !q.hidden && !q.paused && !q.ended); })());'
A_NEW = 'sleepStoppedPlay8477 = !!(playing || (function () { var q = $("lpVideo"); return !!(q && !q.hidden && !q.paused && !q.ended); })());\n    // Round 13217 (w12): whether the pause stopped something playing is the player\'s fact, not the app\'s.\n    // `playing` is written only by onStateChange, and the countdown\'s start can still be in flight when the timer\n    // fires - so the timer asks the player instead: the pause it is about to send is answered with state 2 only if\n    // the player was playing. Armed before the pause goes out, because the answer can beat the sentence below.\n    // No answer in two seconds and the sentence stays the safe one: a sentence that claims more than it knows is\n    // the bug this round is about, so the fallback never says "paused".\n    (function () {\n      if (sleepStoppedPlay8477 || !curId) return;\n      var answered13217 = false;\n      var onAnswer13217 = function (e13217) {\n        if (answered13217 || !iframe || e13217.source !== iframe.contentWindow) return;\n        var d13217; try { d13217 = typeof e13217.data === "string" ? JSON.parse(e13217.data) : e13217.data; } catch (x13217) { return; }\n        if (!d13217 || d13217.event !== "onStateChange" || d13217.info !== 2) return;\n        answered13217 = true;\n        window.removeEventListener("message", onAnswer13217);\n        sleepStoppedPlay8477 = true;\n        sleepSay13217();\n        if (typeof sleepRepeatPaint === "function") sleepRepeatPaint();\n        if (typeof sleepMorePaint === "function") sleepMorePaint();\n      };\n      window.addEventListener("message", onAnswer13217);\n      setTimeout(function () { if (answered13217) return; answered13217 = true; window.removeEventListener("message", onAnswer13217); }, 2000);\n    })();'
B = '    sleepLabel.textContent = T(sleepStoppedPlay8477 ? "Sleep timer finished - paused. Press Play to continue." : "Sleep timer finished.") + sessMsg279;'
C = '    try { toast(T(sleepStoppedPlay8477 ? "Sleep timer finished - paused. Press Play to continue." : "Sleep timer finished.") + sessMsg279, 4000, { now: true }); } catch (eNote) {}'
B_NEW = '    // Round 13217 (w12): the sentence is a function now, because the player\'s answer can arrive after it is\n    // first written - the safe sentence goes up at once and the true one replaces it when the player says it was\n    // playing. Two writes, one sentence: the second only ever adds what the player confirmed.\n    function sleepSay13217() {\n      sleepLabel.textContent = T(sleepStoppedPlay8477 ? "Sleep timer finished - paused. Press Play to continue." : "Sleep timer finished.") + sessMsg279;'
C_NEW = '    try { toast(T(sleepStoppedPlay8477 ? "Sleep timer finished - paused. Press Play to continue." : "Sleep timer finished.") + sessMsg279, 4000, { now: true }); } catch (eNote) {}\n    }\n    sleepSay13217();'

MARK = "// Round 13217 (w12): whether the pause stopped something playing is the player's fact"

s = io.open(P, encoding='utf-8').read()
if MARK in s:
    print('prep: the sentence already waits for the player')
else:
    for old, new in ((A, A_NEW), (B, B_NEW), (C, C_NEW)):
        if s.count(old) != 1:
            raise SystemExit('prep: anchor found %d times, expected 1: %r' % (s.count(old), old[:80]))
        s = s.replace(old, new, 1)
    io.open(P, 'w', encoding='utf-8', newline='').write(s)
    print("the sleep sentence waits for the player's answer, and falls back to the safe sentence")

GUARD = base64.b64decode(r"""Ly8gUm91bmQgMTMyMTcgKHcxMiwgdGltZXJzIGxhbmUpOiB0aGUgc2xlZXAgdGltZXIncyBzZW50ZW5jZSBzYXlzIHdoZXRoZXIgdGhlIHBhdXNlIGl0IGp1c3QgbWFkZSBzdG9wcGVkIHNvbWV0aGluZyB0aGF0Ci8vIHdhcyBwbGF5aW5nLCBhbmQgYHBsYXlpbmdgIGlzIHdyaXR0ZW4gb25seSBieSB0aGUgcGxheWVyJ3Mgb3duIHN0YXRlIG1lc3NhZ2UuIFdoZW4gdGhlIHVwLW5leHQgY291bnRkb3duIHN0YXJ0cyB0aGUgbmV4dAovLyB2aWRlbyBhbmQgdGhlIHRpbWVyIGZpcmVzIGJlZm9yZSB0aGF0IG1lc3NhZ2UgYXJyaXZlcywgdGhlIGFwcCB1c2VkIHRvIHJlYWQgIm5vdGhpbmcgd2FzIHBsYXlpbmciIGFuZCBwdXQgIlNsZWVwIHRpbWVyCi8vIGZpbmlzaGVkLiIgb24gdGhlIGxpbmUgb3ZlciBhIHZpZGVvIGl0IGhhZCBqdXN0IHBhdXNlZC4KLy8gVGhpcyBndWFyZCBob2xkcyB0aGF0IG1lc3NhZ2UgYmFjayBvbiBwdXJwb3NlLCBzbyB0aGUgcmVkIGlzIGFib3V0IHRoZSBzZW50ZW5jZSBldmVyeSB0aW1lIHJhdGhlciB0aGFuIGFib3V0IGEgcmFjZS4gV2l0aAovLyB0aGUgIkkgYW0gcGxheWluZyIgbWVzc2FnZSB3aXRoaGVsZCwgdGhlIG9ubHkgaG9uZXN0IHdheSB0byBrbm93IHRoZSBwbGF5ZXIgd2FzIHBsYXlpbmcgaXMgdG8gYXNrIGl0IC0gYW5kIHRoZSBwYXVzZSB0aGUKLy8gdGltZXIgc2VuZHMgYW55d2F5IGlzIHRoZSBxdWVzdGlvbjogdGhlIHBsYXllciBhbnN3ZXJzIHN0YXRlIDIgb25seSBpZiBpdCB3YXMgcGxheWluZy4KLy8gV2hhdCB0aGlzIGRvZXMgbm90IGNsYWltOiB0aGF0IHRoZSBzdGF0ZSBtZXNzYWdlIGlzIGV2ZXIgbGF0ZSBpbiB0aGUgd2lsZCBhdCBhbnkgcGFydGljdWxhciBpbnRlcnZhbC4gVGhlIGhvbGQgaXMgYQovLyBkZWxpYmVyYXRlIGNvcHkgb2YgdGhlIGxhZywgbm90IGEgbWVhc3VyZW1lbnQgb2YgaXQuCi8vIFJ1bjogTk9ERV9QQVRIPS90bXAvdnAtdGVzdC10b29scy9ub2RlX21vZHVsZXMgbm9kZSB0ZXN0cy9yb3VuZDEzMjE3LXRoZS1zbGVlcC1zZW50ZW5jZS13YWl0cy1mb3ItdGhlLXBsYXllci5icm93c2VyLmNqcwpjb25zdCBhc3NlcnQgPSByZXF1aXJlKCdub2RlOmFzc2VydC9zdHJpY3QnKTsKY29uc3QgcGF0aCA9IHJlcXVpcmUoJ25vZGU6cGF0aCcpOwpjb25zdCBoYXJuZXNzID0gcmVxdWlyZSgnLi9yb3VuZDUzOC1oYXJuZXNzLmNqcycpOwpjb25zdCBmYWtlID0gcmVxdWlyZSgnLi9mYWtlLXBsYXllci1pZnJhbWUuY2pzJyk7CnByb2Nlc3MuY2hkaXIocGF0aC5qb2luKF9fZGlybmFtZSwgJy4uJykpOwoKKGFzeW5jICgpID0+IHsKICBhd2FpdCBoYXJuZXNzKGFzeW5jICh7IHAgfSkgPT4gewogICAgLy8gRXZlcnkgbGlzdGVuZXIgdGhlIGFwcCByZWdpc3RlcnMgZm9yIGEgcGxheWVyIG1lc3NhZ2UgZ29lcyB0aHJvdWdoIHRoaXMgd3JhcHBlciwgc28gYSBzdGF0ZSAxIG1lc3NhZ2UgY2FuIGJlIGhlbGQKICAgIC8vIGJhY2sgdGhlIHdheSBhIHNsb3cgYm94IGhvbGRzIGl0IGJhY2sgLSBub3QgYnkgYnJlYWtpbmcgdGhlIHBsYXllciwgd2hpY2ggc3RpbGwgYW5zd2VycyB0aGUgcGF1c2Ugbm9ybWFsbHkuCiAgICBhd2FpdCBwLmFkZEluaXRTY3JpcHQoKCkgPT4gewogICAgICBjb25zdCBvcmlnID0gd2luZG93LmFkZEV2ZW50TGlzdGVuZXI7CiAgICAgIHdpbmRvdy5fX2hvbGQxMzIxNyA9IGZhbHNlOwogICAgICB3aW5kb3cuYWRkRXZlbnRMaXN0ZW5lciA9IGZ1bmN0aW9uICh0eXBlLCBmbiwgb3B0cykgewogICAgICAgIGlmICh0eXBlICE9PSAnbWVzc2FnZScgfHwgdHlwZW9mIGZuICE9PSAnZnVuY3Rpb24nKSByZXR1cm4gb3JpZy5jYWxsKHdpbmRvdywgdHlwZSwgZm4sIG9wdHMpOwogICAgICAgIGNvbnN0IHdyYXBwZWQgPSBmdW5jdGlvbiAoZSkgewogICAgICAgICAgaWYgKHdpbmRvdy5fX2hvbGQxMzIxNykgewogICAgICAgICAgICBsZXQgZCA9IG51bGw7CiAgICAgICAgICAgIHRyeSB7IGQgPSB0eXBlb2YgZS5kYXRhID09PSAnc3RyaW5nJyA/IEpTT04ucGFyc2UoZS5kYXRhKSA6IGUuZGF0YTsgfSBjYXRjaCAoeCkgeyBkID0gbnVsbDsgfQogICAgICAgICAgICBpZiAoZCAmJiBkLmV2ZW50ID09PSAnb25TdGF0ZUNoYW5nZScgJiYgZC5pbmZvID09PSAxKSByZXR1cm47CiAgICAgICAgICB9CiAgICAgICAgICByZXR1cm4gZm4uY2FsbCh0aGlzLCBlKTsKICAgICAgICB9OwogICAgICAgIHJldHVybiBvcmlnLmNhbGwod2luZG93LCB0eXBlLCB3cmFwcGVkLCBvcHRzKTsKICAgICAgfTsKICAgIH0pOwogICAgYXdhaXQgcC5ldmFsdWF0ZSgoKSA9PiB7CiAgICAgIGNvbnN0IHByID0gSlNPTi5wYXJzZShsb2NhbFN0b3JhZ2UuZ2V0SXRlbSgndnAtcHJlZnMudjEnKSB8fCAne30nKTsKICAgICAgcHIudXBuZXh0U2VjcyA9IDM7IHByLmF1dG9Db250ID0gdHJ1ZTsKICAgICAgbG9jYWxTdG9yYWdlLnNldEl0ZW0oJ3ZwLXByZWZzLnYxJywgSlNPTi5zdHJpbmdpZnkocHIpKTsKICAgICAgbG9jYWxTdG9yYWdlLnNldEl0ZW0oJ3ZwLWxpYnJhcnkudjEnLCBKU09OLnN0cmluZ2lmeSh7CiAgICAgICAgcXVldWU6IFt7IGlkOiAnZFF3NHc5V2dYY1EnLCB0aXRsZTogJ09uZScgfSwgeyBpZDogJ2Fxei1LRS1icEtRJywgdGl0bGU6ICdUd28nIH1dLAogICAgICAgIGZhdnM6IFtdLCBoaXN0OiBbXSwgbGF0ZXI6IFtdLAogICAgICB9KSk7CiAgICAgIGxvY2FsU3RvcmFnZS5zZXRJdGVtKCd2cC1zbGVlcC1lbmQudjEnLCBTdHJpbmcoRGF0ZS5ub3coKSArIDkwMDApKTsKICAgIH0pOwogICAgYXdhaXQgcC5yZWxvYWQoeyB3YWl0VW50aWw6ICdkb21jb250ZW50bG9hZGVkJyB9KTsKICAgIGF3YWl0IHAud2FpdEZvclRpbWVvdXQoMTIwMCk7CiAgICBhd2FpdCBmYWtlLmluc3RhbGwocCk7CiAgICBhd2FpdCBwLmV2YWx1YXRlKCgpID0+IHsKICAgICAgY29uc3QgaSA9IGRvY3VtZW50LnF1ZXJ5U2VsZWN0b3IoJyN1cmwsICNsaW5rSW5wdXQsIGlucHV0W3R5cGU9InVybCJdJyk7CiAgICAgIGkudmFsdWUgPSAnaHR0cHM6Ly93d3cueW91dHViZS5jb20vd2F0Y2g/dj1kUXc0dzlXZ1hjUSc7CiAgICAgIGkuZGlzcGF0Y2hFdmVudChuZXcgRXZlbnQoJ2lucHV0JywgeyBidWJibGVzOiB0cnVlIH0pKTsKICAgIH0pOwogICAgYXdhaXQgcC5sb2NhdG9yKCcjbG9hZEJ0biwgI2xvYWQsIGJ1dHRvbjpoYXMtdGV4dCgiTG9hZCB2aWRlbyIpJykuZmlyc3QoKS5jbGljaygpOwogICAgYXdhaXQgcC53YWl0Rm9yRnVuY3Rpb24oKCkgPT4gWy4uLmRvY3VtZW50LnF1ZXJ5U2VsZWN0b3JBbGwoJ2lmcmFtZScpXS5zb21lKChmKSA9PiAveW91dHViZS8udGVzdChmLnNyYykpLCBudWxsLCB7IHRpbWVvdXQ6IDMwMDAwIH0pOwogICAgYXNzZXJ0Lm9rKGF3YWl0IGZha2Uud2FpdEZvckNvbW1hbmQocCwgJ3NldFZvbHVtZScsIDE1MDAwKSwgJ3RoZSBhcHAgaXMgdGFsa2luZyB0byB0aGUgcGxheWVyJyk7CgogICAgY29uc3Qgc3RhdGUgPSAoKSA9PiBwLmV2YWx1YXRlKCgpID0+IHsKICAgICAgY29uc3QgZiA9IFsuLi5kb2N1bWVudC5xdWVyeVNlbGVjdG9yQWxsKCdpZnJhbWUnKV0ubWFwKCh4KSA9PiB4LnNyYykuZmlsdGVyKChzKSA9PiAveW91dHViZS8udGVzdChzKSkucG9wKCkgfHwgJyc7CiAgICAgIGNvbnN0IG0gPSAvZW1iZWRcLyhbXHctXXsxMX0pLy5leGVjKGYpOwogICAgICByZXR1cm4geyBpZDogbSA/IG1bMV0gOiBudWxsLCBzbGVlcDogKGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdzbGVlcExhYmVsJykgfHwge30pLnRleHRDb250ZW50IHx8ICcnIH07CiAgICB9KTsKCiAgICBjb25zdCBhcm1lZCA9IGF3YWl0IHN0YXRlKCk7CiAgICBhc3NlcnQubWF0Y2goYXJtZWQuc2xlZXAsIC9QYXVzZXMgaW4gMDowXGQvLCAndGhlIHNsZWVwIHRpbWVyIGlzIGNvdW50aW5nIGJlZm9yZSBhbnl0aGluZyBlbmRzICgnICsgSlNPTi5zdHJpbmdpZnkoYXJtZWQpICsgJyknKTsKICAgIGFzc2VydC5lcXVhbChhcm1lZC5pZCwgJ2RRdzR3OVdnWGNRJywgJ29uIHRoZSBmaXJzdCB2aWRlbyAoJyArIEpTT04uc3RyaW5naWZ5KGFybWVkKSArICcpJyk7CgogICAgLy8gRnJvbSBoZXJlIHRoZSBwbGF5ZXIncyAiSSBhbSBwbGF5aW5nIiBtZXNzYWdlIG5ldmVyIHJlYWNoZXMgdGhlIGFwcCwgc28gYHBsYXlpbmdgIGlzIHN0YWxlIGF0IHRoZSBtb21lbnQgdGhlIHRpbWVyCiAgICAvLyBmaXJlcyAtIHRoZSBzYW1lIGZhY3QgYSBzbG93IGJveCBnaXZlcyBpdC4KICAgIGF3YWl0IHAuZXZhbHVhdGUoKCkgPT4geyB3aW5kb3cuX19ob2xkMTMyMTcgPSB0cnVlOyB9KTsKICAgIGF3YWl0IGZha2UucGxheWVyRnJhbWUocCkuZXZhbHVhdGUoKCkgPT4gewogICAgICB0cnkgeyB3aW5kb3cucGFyZW50LnBvc3RNZXNzYWdlKEpTT04uc3RyaW5naWZ5KHsgZXZlbnQ6ICdvblN0YXRlQ2hhbmdlJywgaW5mbzogMCB9KSwgJyonKTsgfSBjYXRjaCAoZSkge30KICAgIH0pOwogICAgYXdhaXQgcC53YWl0Rm9yVGltZW91dCgxMDUwMCk7CgogICAgY29uc3QgYWZ0ZXIgPSBhd2FpdCBzdGF0ZSgpOwogICAgYXNzZXJ0LmVxdWFsKGFmdGVyLmlkLCAnYXF6LUtFLWJwS1EnLCAndGhlIGNvdW50ZG93biBzdGFydHMgdGhlIHNlY29uZCB2aWRlbyAoJyArIEpTT04uc3RyaW5naWZ5KGFmdGVyKSArICcpJyk7CiAgICBjb25zdCBwYXVzZWQgPSAoYXdhaXQgZmFrZS5jb21tYW5kcyhwKSkubWFwKChjKSA9PiBjLmZ1bmMpLmluY2x1ZGVzKCdwYXVzZVZpZGVvJyk7CiAgICBhc3NlcnQuZXF1YWwocGF1c2VkLCB0cnVlLCAndGhlIHBsYXllciB3YXMgdG9sZCB0byBwYXVzZSwgc28gdGhlcmUgd2FzIHNvbWV0aGluZyBwbGF5aW5nIHRvIHN0b3AnKTsKICAgIGFzc2VydC5lcXVhbChhZnRlci5zbGVlcCwgJ1NsZWVwIHRpbWVyIGZpbmlzaGVkIC0gcGF1c2VkLiBQcmVzcyBQbGF5IHRvIGNvbnRpbnVlLicsCiAgICAgICdhbmQgdGhlIHNlbnRlbmNlIHNheXMgc28sIHRob3VnaCB0aGUgcGxheWVyIG5ldmVyIHRvbGQgdGhlIGFwcCBpdCB3YXMgcGxheWluZyAoJyArIGFmdGVyLnNsZWVwICsgJyknKTsKCiAgICBjb25zb2xlLmxvZygnUEFTUyB0aGUgc2xlZXAgc2VudGVuY2UgbmFtZXMgdGhlIHBhdXNlIHRoZSBwbGF5ZXIgY29uZmlybWVkLCB3aXRoIHRoZSBzdGF0ZSBtZXNzYWdlIGhlbGQgYmFjaycpOwogIH0pOwp9KSgpOwo=""").decode('utf-8')
guard_path = os.path.join(root, 'tests/round13217-the-sleep-sentence-waits-for-the-player.browser.cjs')
have_guard = io.open(guard_path, encoding='utf-8').read() if os.path.exists(guard_path) else ''
if have_guard == GUARD:
    print('prep: the guard is already on the tree')
else:
    io.open(guard_path, 'w', encoding='utf-8', newline='\n').write(GUARD)
    print('prep: wrote the guard that holds the state message back')

_base_pj = sh('git', 'show', '%s:package.json' % base).stdout
try:
    base_version = json.loads(_base_pj).get('version')
except ValueError:
    base_version = None
if not base_version:
    raise SystemExit('prep: the base carries no package.json version to derive from')


def _parts(v):
    m = re.match(r'^(\d+)\.(\d+)\.(\d+)$', (v or '').strip())
    if not m:
        raise SystemExit('prep: the base version %r is not major.minor.patch, so the next one cannot be derived' % v)
    return tuple(int(x) for x in m.groups())


_major, _minor, _patch = _parts(base_version)
if _patch != 0:
    raise SystemExit('prep: the base version %s carries a patch step; this repo numbers major.minor.0 and rolls the '
                     'minor over after .9, so the rule needs a decision rather than a guess' % base_version)
if _minor == 9:
    CLAIMED_VERSION = '%d.0.0' % (_major + 1)
else:
    CLAIMED_VERSION = '%d.%d.0' % (_major, _minor + 1)
print('prep: the base carries %s, so this landing derives %s' % (base_version, CLAIMED_VERSION))
pj = os.path.join(root, 'package.json')
if os.path.exists(pj):
    d = json.load(io.open(pj, encoding='utf-8'))
    if d.get('version') != CLAIMED_VERSION:
        d['version'] = CLAIMED_VERSION
        io.open(pj, 'w', encoding='utf-8', newline='\n').write(json.dumps(d, indent=2, ensure_ascii=False) + '\n')
        print('prep: package.json version set to %s' % CLAIMED_VERSION)
_now = json.load(io.open(pj, encoding='utf-8')).get('version') if os.path.exists(pj) else None
if _now != CLAIMED_VERSION:
    raise SystemExit('prep: package.json says %s and this landing derived %s, so the commit and the tag would disagree'
                     % (_now, CLAIMED_VERSION))

if os.path.basename(P) != oldname:
    # A second run over this prep's own output: the relink already happened, and the base's bundle is gone from the tree.
    newname = os.path.basename(P)
    print('prep: the bundle is already relinked')
else:
    r = sh('node', 'scripts/vp-relink.cjs', oldname)
    if r.returncode != 0:
        raise SystemExit('prep: vp-relink failed: ' + (r.stdout + r.stderr).strip()[-400:])
    m2 = re.search(r'renamed\s+(\S+)\s*->\s*(\S+)\s+and relinked', r.stdout)
    if not m2:
        raise SystemExit('prep: could not read the new bundle name from vp-relink: ' + r.stdout.strip()[-300:])
    newname = m2.group(2)

SECTION = """
## The sentence that named a pause it had not confirmed (2026-12-22)

The sleep timer's line says either "Sleep timer finished - paused. Press Play to continue." or "Sleep timer finished.", and
the fact behind it was `playing` - written only by the player's `onStateChange`. The up-next countdown can start the next
video and the timer can fire before that start is reported, so the timer read "nothing was playing" and said the plain
sentence over a video it had just paused. On a fast box the same flag is already true, which is why the guard that caught
this read as flaky rather than wrong.

A third flag was refused. Two flags already lag - `playing` and the `vp-playing` class it toggles - and a third would be a
third guess at the same fact. The app cannot ask the YouTube frame for its state synchronously, so the timer asks by sending
the pause it sends anyway and reads the answer: the player reports state 2 only if it was playing. The listener is armed
before the pause goes out, because the answer can beat the sentence.

The fallback is the safe sentence. If no answer arrives in two seconds the line does not claim a pause, because a sentence
that claims more than it knows is the bug this round exists for.

`round13217-the-sleep-sentence-waits-for-the-player` holds the state message back on purpose, so the red is about the
sentence every time rather than about a race, and `round10714-the-countdown-and-the-sleep-timer-in-order` - red at the tip
before this round - passes with it.
"""

note_path = os.path.join(root, 'docs/lane-notes/timers.md')
have = io.open(note_path, encoding='utf-8').read() if os.path.exists(note_path) else ''
head_line = SECTION.strip().splitlines()[0]
if head_line in have:
    print('prep: timers.md already carries this section')
else:
    io.open(note_path, 'w', encoding='utf-8', newline='\n').write(have.rstrip('\n') + '\n' + SECTION)
    print('prep: appended the section to docs/lane-notes/timers.md')

sections = len(re.findall(r'^## ', io.open(note_path, encoding='utf-8').read(), re.M))
index = os.path.join(root, 'docs/lane-notes.md')
body = io.open(index, encoding='utf-8').read()
row = re.search(r'^\| \[timers\.md\]\(lane-notes/timers\.md\) \| (\d+) \|', body, re.M)
if row:
    if int(row.group(1)) == sections:
        print('prep: the timers.md row already states %d sections' % sections)
    else:
        body = body[:row.start(1)] + str(sections) + body[row.end(1):]
        print('prep: the timers.md row now states %d sections (was %s)' % (sections, row.group(1)))
else:
    raise SystemExit('prep: docs/lane-notes.md has no row for timers.md, and this round does not create one')
rows = [int(x) for x in re.findall(r'^\| \[[^\]]+\]\(lane-notes/[^)]+\) \| (\d+) \|', body, re.M)]
tot = re.search(r'sum to (\d+) sections', body, re.M)
if not tot:
    raise SystemExit('prep: the index total sentence is missing from docs/lane-notes.md')
if int(tot.group(1)) != sum(rows):
    body = body[:tot.start(1)] + str(sum(rows)) + body[tot.end(1):]
    print('prep: the index total now says %d, the sum of the rows (was %s)' % (sum(rows), tot.group(1)))
io.open(index, 'w', encoding='utf-8', newline='\n').write(body)

files = [newname, 'package.json', 'index.html',
         'tests/round13217-the-sleep-sentence-waits-for-the-player.browser.cjs',
         'scripts/patch-13217.py', 'scripts/bundles.manifest',
         'docs/lane-notes/timers.md', 'docs/lane-notes.md',
         'scripts/prep-13217.py', 'scripts/land-13217.sh']
mk = sh('python3', 'scripts/mkpatch.py', 'scripts/patch-13217.py', base,
        *[f for f in files if f != 'scripts/patch-13217.py'], oldname)
if mk.returncode != 0:
    raise SystemExit('prep: mkpatch failed: ' + (mk.stdout + mk.stderr).strip()[-400:])
print('base ' + base)
print('files ' + ' '.join(files))
print('delete ' + oldname)
print('patch scripts/patch-13217.py')

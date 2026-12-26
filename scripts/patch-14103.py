# Written by scripts/mkpatch.py - declarations for land.py; a file that removes a line carries the hash pair that authorises the removal.
import base64, io, os
BASEFILE_0 = "rounds/NUMBERS.md 93a2524c5ab9b237f5d1e6595ac66df63c422d35d3b9e934eeba848947b5038b"
HUNKS_0 = "rounds/NUMBERS.md 1 671"
WHOLEFILE_1 = "scripts/land.py b5eba5cfa8d0e3b9529a5c49205538a57d1a4c6455f3a36aa9f44066909036e5 599f1fac28b625b7bba70a28d38f3fe0315edc4054942c7bbd4384fdf508bdce"
HUNKS_1 = "scripts/land.py 2 4129"
WHOLEFILE_2 = "tests/round14103-lock-wait-budget.test.cjs absent 0aaf238299c3b1ec1193043c760a08e6281cebdc93ea7591acad11a0a637e58a"
HUNK_0 = r"""
diff --git a/rounds/NUMBERS.md b/rounds/NUMBERS.md
index 90486894f..c61061e0b 100644
--- a/rounds/NUMBERS.md
+++ b/rounds/NUMBERS.md
@@ -2378,3 +2378,4 @@ deliberately with `--break-claim N --why`, never swept away by a machine.
 | 14101 | w11 | 2026-12-25 | Round 14101: queueing one item says one item |
 | 14035 | queue | 2026-12-25 | Round 14035: a list the browser would not open says so, and a Clear with nothing to clear answers |
 | 14099 | w4 | 2026-12-25 | Round 14099 (w4): a tooling round that only drops a files entry carries its base version |
+| 14103 | w4 | 2026-12-25 | Round 14103 (w4): the landing lock wait has one clock, one line and a clean abort |
"""
HUNK_1 = r"""
diff --git a/scripts/land.py b/scripts/land.py
index 745b32fac..08ce1c961 100644
--- a/scripts/land.py
+++ b/scripts/land.py
@@ -4115,8 +4115,25 @@ def acquire_lock(tok, lane, root='.', units=None):
     abandoned = False
     broke = False
     git_polled = [None]     # the sha git last said is on the lock ref, so a repeat poll needs no request
+    wait_said = [False]     # Round 14103 (w4): the wait says it once, whichever path gets there first
     stamp = [None]          # the holder's stamp, so the fast path can age it without reading the commit again
     while True:
+        # Round 14103 (w4): the wait clock is set here, before the branch below, because the branch is not the only way
+        # round this loop. A holder that beats its heartbeat rewrites the lock ref every few seconds, so git's sha and the
+        # sha REST last read stop agreeing, the git path is skipped, and the loop spins in the refusal path - which is where
+        # 14077's second attempt spent 262 s printing nothing. One clock, set once, checked on every turn.
+        if wait_deadline is None:
+            wait_deadline = time.monotonic() + lock_wait_budget(time.monotonic() - CALL_STARTED)
+            wait_started = wait_started or time.monotonic()
+            wait_line = ('land: the landing lock is still held (%s); waiting on remote claims since %s (up to %d s)'
+                         % (LOCK_REF, time.strftime('%H:%M:%S', time.localtime()), wait_deadline - time.monotonic()))
+            if wait_deadline > time.monotonic() and wait_said[0] is False:
+                print(wait_line, flush=True)
+                wait_said[0] = True
+        if time.monotonic() >= wait_deadline:
+            stop(5, lock_sentence(holder, _lock_age(stamp[0]),
+                                  waited=time.monotonic() - (wait_started or time.monotonic()),
+                                  retook=holder_retook))
         # Round 13741 (w4), from main and w2's measurement: while the same holder stays on the ref, the wait asks git and
         # nothing else. REST is asked when the answer changes - a new holder, or the ref gone - because that is the moment the
         # answer matters. The deadline, the lane offset and the refusal are the ones the REST path uses, so the two agree.
@@ -4124,17 +4141,14 @@ def acquire_lock(tok, lane, root='.', units=None):
             state, seen = lock_ref_via_git(root)
             if state == 'held' and seen == git_polled[0]:
                 now = time.monotonic()
-                if wait_deadline is None:
-                    wait_deadline = now + lock_wait_budget(now - CALL_STARTED)
-                    if wait_deadline > now:
-                        print('land: the landing lock is held (%s, held %s ago by %s); waiting up to %d s for it rather than '
-                              're-rolling this round'
-                              % (LOCK_REF, spell_seconds(_lock_age(stamp[0])), holder or 'a lane that did not name itself',
-                                 wait_deadline - now))
-                if now >= wait_deadline:
-                    stop(5, lock_sentence(holder, _lock_age(stamp[0]),
-                                          waited=now - wait_started if wait_started is not None else 0,
-                                          retook=holder_retook))
+                # Round 14103 (w4): the deadline and the waiting line are set at the top of the loop now, so this path
+                # only adds what it alone knows - who holds the lock, and how old the hold is.
+                if wait_deadline > now and not wait_said[0]:
+                    print('land: the landing lock is held (%s, held %s ago by %s); waiting up to %d s for it rather than '
+                          're-rolling this round'
+                          % (LOCK_REF, spell_seconds(_lock_age(stamp[0])), holder or 'a lane that did not name itself',
+                             wait_deadline - now))
+                    wait_said[0] = True
                 if wait_started is None:
                     wait_started = now
                     offset = lane_offset(lane)
"""
F2 = base64.b64decode(r'''IyEvdXNyL2Jpbi9lbnYgbm9kZQovLyBHVUFSRC1CVURHRVQ6IDQwCi8vIFJvdW5kIDE0MTAzICh3NCksIHRvb2xpbmc6IHRoZSBsb2NrIHdhaXQgaGFzIG9uZSBjbG9jaywgb25lIGxpbmUgYW5kIGEgY2xlYW4gYWJvcnQsIHdoaWNoZXZlciBwYXRoIGl0IHRha2VzLgovLwovLyBtYWluJ3MgZmluZCwgZnJvbSB3MTAncyB0d28gc3RhbGxzIGFuZCByZXByb2R1Y2VkIGxpdmUgb24gMTQwNzcncyBzZWNvbmQgYXR0ZW1wdDogdGhlIGxhbmRpbmcgd2FpdGVkIDI2MiBzIGZvciB0aGUgbG9jayBhbmQKLy8gcHJpbnRlZCBub3RoaW5nLiBzdHJhY2Ugb24gdGhlIGxpdmUgcHJvY2VzcyBzaG93ZWQgR0VUIC9naXQvcmVmL2xvY2tzL2xhbmQsIEdFVCAvZ2l0L2NvbW1pdHMvPGhvbGRlcj4sIG9uZSBnaXQgbHMtcmVtb3RlLAovLyBhIHF1aWV0IDQyMiwgcmVwZWF0LiBUaGUgY2xvY2sgYW5kIHRoZSBzZW50ZW5jZSBib3RoIHNhdCBpbnNpZGUgdGhlIGJyYW5jaCB0aGF0IG9ubHkgcnVucyB3aGVuIGdpdCdzIHNoYSBmb3IgdGhlIGxvY2sgcmVmCi8vIG1hdGNoZXMgdGhlIHNoYSBSRVNUIGxhc3QgcmVhZCAtIGFuZCBhIGhvbGRlciBiZWF0aW5nIGl0cyBoZWFydGJlYXQgbW92ZXMgdGhhdCBzaGEgZXZlcnkgZmV3IHNlY29uZHMsIHNvIHRoZSBicmFuY2ggaXMKLy8gc2tpcHBlZCBhbmQgdGhlIHJlZnVzYWwgcGF0aCBzcGlucyB3aXRoIG5vdGhpbmcgY2hlY2tlZCBhbmQgbm90aGluZyBzYWlkLgovLwovLyBUaGlzIGRyaXZlcyBhY3F1aXJlX2xvY2sgLSB0aGUgcmVhbCBlbnRyeSBwYXRoIC0gd2l0aCB0aGUgQVBJIHN0dWJiZWQgYW5kIGxvY2tfcmVmX3ZpYV9naXQgbWFkZSB0byByZXR1cm4gYSBORVcgaG9sZGVyIHNoYQovLyBvbiBldmVyeSByZWFkLCB3aGljaCBpcyB0aGUgc3RhdGUgdGhhdCBza2lwcGVkIHRoZSBjbG9jay4gVHdvIGNhc2VzLCBiZWNhdXNlIHRoZSB3YWl0IG11c3Qgc3RpbGwgdGFrZSBhIGxvY2sgdGhhdCBmcmVlczoKLy8gICBSRUZVU0U6IHRoZSBsb2NrIG5ldmVyIGZyZWVzIC0+IHRoZSB3YWl0IHNheXMgaXQgb25jZSBhbmQgc3RvcHMgYXQgaXRzIGJ1ZGdldCBpbnN0ZWFkIG9mIHNwaW5uaW5nLiBPbiB0aGUgYmFzZSB0aGlzIGNhc2UKLy8gICAgICAgICAgIG5ldmVyIHJldHVybnMsIHdoaWNoIGlzIGhvdyB0aGUgZ3VhcmQgZmFpbHMgdGhlcmUgKHRoZSBkcml2ZXIgaXMgcnVuIHVuZGVyIGEgd2FsbCwgYW5kIGEgZHJpdmVyIHRoYXQgb3V0bGl2ZXMgaXQKLy8gICAgICAgICAgIGlzIHRoZSBmYWlsdXJlKS4KLy8gICBBQ0NFUFQ6IHRoZSByZWYgaXMgZnJlZSBvbiB0aGUgdGhpcmQgYXR0ZW1wdCAtPiBhY3F1aXJlX2xvY2sgcmV0dXJucyB0aGUgbG9jayBjb21taXQgYW5kIHNheXMgaXQgdG9vayB0aGUgbG9jay4KY29uc3QgYXNzZXJ0ID0gcmVxdWlyZSgnbm9kZTphc3NlcnQvc3RyaWN0Jyk7CmNvbnN0IHsgc3Bhd25TeW5jIH0gPSByZXF1aXJlKCdub2RlOmNoaWxkX3Byb2Nlc3MnKTsKY29uc3QgcGF0aCA9IHJlcXVpcmUoJ25vZGU6cGF0aCcpOwoKY29uc3QgUk9PVCA9IHBhdGgucmVzb2x2ZShwcm9jZXNzLmFyZ3ZbMl0gfHwgcGF0aC5qb2luKF9fZGlybmFtZSwgJy4uJykpOwpjb25zdCBMQU5EID0gcGF0aC5qb2luKFJPT1QsICdzY3JpcHRzJywgJ2xhbmQucHknKTsKY29uc3QgV0FMTCA9IDYwOyAvLyBzZWNvbmRzIHRoZSBkcml2ZXIgbWF5IHRha2U7IGEgd2FpdCB0aGF0IG5ldmVyIHN0b3BzIGlzIHRoZSBkZWZlY3QgdGhpcyByb3VuZCByZW1vdmVzCgpjb25zdCBEUklWRVIgPSBTdHJpbmcucmF3YAppbXBvcnQgaW1wb3J0bGliLnV0aWwsIGpzb24sIHN5cywgdXJsbGliLmVycm9yCgpzcGVjID0gaW1wb3J0bGliLnV0aWwuc3BlY19mcm9tX2ZpbGVfbG9jYXRpb24oJ2xhbmQnLCBzeXMuYXJndlsxXSkKbGFuZCA9IGltcG9ydGxpYi51dGlsLm1vZHVsZV9mcm9tX3NwZWMoc3BlYykKc3BlYy5sb2FkZXIuZXhlY19tb2R1bGUobGFuZCkKCkNBU0UgPSBzeXMuYXJndlsyXQoKIyBBIHNtYWxsIGJ1ZGdldCBzbyB0aGUgd2FpdCBpcyBzZWNvbmRzLCBub3QgbWludXRlczsgdGhlIGxvb3AgcmVhZHMgdGhlc2UgdGhyb3VnaCB0aGUgbW9kdWxlLgpsYW5kLkxPQ0tfUE9MTCA9IDAuMDIKbGFuZC5MT0NLX1BPTExfUEFVU0UgPSAwLjAyCmxhbmQubG9ja193YWl0X2J1ZGdldCA9IGxhbWJkYSBlbGFwc2VkLCB3YWl0PU5vbmUsIGJ1ZGdldD1Ob25lLCByZXNlcnZlPU5vbmU6IDIuMAoKcG9zdF90cmllcyA9IFswXQpyZWFkcyA9IFswXQoKZGVmIGZha2VfYXBpKG1ldGhvZCwgcGF0aCwgYm9keT1Ob25lLCB0b2s9Tm9uZSwgcXVpZXQ9RmFsc2UpOgogICAgaWYgbWV0aG9kID09ICdHRVQnIGFuZCBwYXRoLmVuZHN3aXRoKCcvZ2l0L3JlZi9oZWFkcy9tYWluJyk6CiAgICAgICAgcmV0dXJuIHsnb2JqZWN0JzogeydzaGEnOiAnYScgKiA0MH19CiAgICBpZiBtZXRob2QgPT0gJ0dFVCcgYW5kICcvY29tbWl0cy8nIGluIHBhdGggYW5kICdnaXQnIG5vdCBpbiBwYXRoOgogICAgICAgIHJldHVybiB7J2NvbW1pdCc6IHsndHJlZSc6IHsnc2hhJzogJ2InICogNDB9fX0KICAgIGlmIG1ldGhvZCA9PSAnUE9TVCcgYW5kIHBhdGguZW5kc3dpdGgoJy9naXQvY29tbWl0cycpOgogICAgICAgIHJldHVybiB7J3NoYSc6ICdjJyAqIDQwfQogICAgaWYgbWV0aG9kID09ICdQT1NUJyBhbmQgcGF0aC5lbmRzd2l0aCgnL2dpdC9yZWZzJyk6CiAgICAgICAgcG9zdF90cmllc1swXSArPSAxCiAgICAgICAgaWYgQ0FTRSA9PSAnYWNjZXB0JyBhbmQgcG9zdF90cmllc1swXSA+PSAzOgogICAgICAgICAgICByZXR1cm4geydyZWYnOiBsYW5kLkxPQ0tfUkVGLCAnb2JqZWN0JzogeydzaGEnOiAnYycgKiA0MH19CiAgICAgICAgcmFpc2UgdXJsbGliLmVycm9yLkhUVFBFcnJvcignaHR0cDovL3gnLCA0MjIsICdSZWZlcmVuY2UgYWxyZWFkeSBleGlzdHMnLCB7fSwgTm9uZSkKICAgIGlmIG1ldGhvZCA9PSAnR0VUJyBhbmQgJy9naXQvcmVmLycgaW4gcGF0aDoKICAgICAgICByZXR1cm4geydvYmplY3QnOiB7J3NoYSc6ICdob2xkZXItJyArIHN0cihyZWFkc1swXSl9fQogICAgaWYgbWV0aG9kID09ICdHRVQnIGFuZCAnL2dpdC9jb21taXRzLycgaW4gcGF0aDoKICAgICAgICByZXR1cm4geydtZXNzYWdlJzogJ2xhbmQgbG9jayAyMDI2LTEyLTI1VDAxOjAwOjAwWiBieSB3OSB1bml0IGFsbCBwaWQgMSBydW4gYWJjJywKICAgICAgICAgICAgICAgICdjb21taXR0ZXInOiB7J2RhdGUnOiAnMjAyNi0xMi0yNVQwMTowMDowMFonfX0KICAgIGlmIG1ldGhvZCA9PSAnREVMRVRFJzoKICAgICAgICByZXR1cm4ge30KICAgIHJhaXNlIEFzc2VydGlvbkVycm9yKCd1bmV4cGVjdGVkIGFwaSBjYWxsOiAnICsgbWV0aG9kICsgJyAnICsgcGF0aCkKCmxhbmQuYXBpID0gZmFrZV9hcGkKIyBUaGUgaG9sZGVyIGJlYXRzIGl0cyBoZWFydGJlYXQ6IGV2ZXJ5IHJlYWQgb2YgdGhlIHJlZiBvdmVyIGdpdCBuYW1lcyBhIGRpZmZlcmVudCBjb21taXQsIHNvIHRoZSBicmFuY2ggdGhhdCBob2xkcyB0aGUKIyBjbG9jayBuZXZlciBtYXRjaGVzIGFuZCB0aGUgbG9vcCBzdGF5cyBpbiB0aGUgcmVmdXNhbCBwYXRoLgpkZWYgZmFrZV9naXQocm9vdCk6CiAgICByZWFkc1swXSArPSAxCiAgICByZXR1cm4gJ2hlbGQnLCAnaG9sZGVyLScgKyBzdHIocmVhZHNbMF0pCmxhbmQubG9ja19yZWZfdmlhX2dpdCA9IGZha2VfZ2l0CmxhbmQuc3RhcnRfaGVhcnRiZWF0ID0gbGFtYmRhICphLCAqKms6IE5vbmUKbGFuZC5pbnN0YWxsX3Rlcm1fcmVsZWFzZSA9IGxhbWJkYSAqYSwgKiprOiBOb25lCgpvdXQgPSB7J3JldHVybmVkJzogTm9uZSwgJ3N0b3BwZWQnOiBOb25lfQp0cnk6CiAgICBvdXRbJ3JldHVybmVkJ10gPSBsYW5kLmFjcXVpcmVfbG9jaygndG9rJywgJ3c0Jywgcm9vdD0nLicpCmV4Y2VwdCBTeXN0ZW1FeGl0IGFzIGU6CiAgICBvdXRbJ3N0b3BwZWQnXSA9IGUuY29kZQpleGNlcHQgQmFzZUV4Y2VwdGlvbiBhcyBlOgogICAgb3V0WydzdG9wcGVkJ10gPSAncmFpc2VkICcgKyB0eXBlKGUpLl9fbmFtZV9fICsgJzogJyArIHN0cihlKVs6MjAwXQpvdXRbJ3Bvc3RfdHJpZXMnXSA9IHBvc3RfdHJpZXNbMF0KcHJpbnQoanNvbi5kdW1wcyhvdXQpKQpgOwoKZnVuY3Rpb24gZHJpdmUoa2FzZSwgc2Vjb25kcykgewogIGNvbnN0IHIgPSBzcGF3blN5bmMoJ3B5dGhvbjMnLCBbJy1jJywgRFJJVkVSLCBMQU5ELCBrYXNlXSwgeyBlbmNvZGluZzogJ3V0ZjgnLCB0aW1lb3V0OiBzZWNvbmRzICogMTAwMCB9KTsKICByZXR1cm4gcjsKfQoKLy8gUkVGVVNFOiB0aGUgbG9jayBuZXZlciBmcmVlcy4gVGhlIHdhaXQgbXVzdCBzdG9wIGF0IGl0cyBidWRnZXQsIG9uIGl0cyBvd24sIHdpdGggYSBsaW5lIHRoYXQgc2F5cyBpdCBpcyB3YWl0aW5nLgpjb25zdCByZWZ1c2UgPSBkcml2ZSgncmVmdXNlJywgV0FMTCk7CmFzc2VydC5lcXVhbChyZWZ1c2UuZXJyb3IgJiYgcmVmdXNlLmVycm9yLmNvZGUsIHVuZGVmaW5lZCwKICAndGhlIGxvY2sgd2FpdCBuZXZlciBzdG9wcGVkOiB0aGUgZHJpdmVyIHdhcyBzdGlsbCBydW5uaW5nIGFmdGVyICcgKyBXQUxMICsgJyBzLCB3aGljaCBpcyB0aGUgc3BpbiB0aGlzIHJvdW5kIHJlbW92ZXMnKTsKY29uc3QgcmVmdXNlT3V0ID0gKHJlZnVzZS5zdGRvdXQgfHwgJycpLnNwbGl0KCdcbicpLm1hcCgobCkgPT4gbC50cmltKCkpLmZpbHRlcigobCkgPT4gbC5zdGFydHNXaXRoKCd7JykgJiYgbC5lbmRzV2l0aCgnfScpKS5wb3AoKTsKbGV0IHJlZnVzZVZlcmRpY3Q7CnRyeSB7IHJlZnVzZVZlcmRpY3QgPSBKU09OLnBhcnNlKHJlZnVzZU91dCk7IH0gY2F0Y2ggKGUpIHsKICBjb25zb2xlLmVycm9yKCd0aGUgcmVmdXNlIGNhc2UgcHJpbnRlZCBubyB2ZXJkaWN0OlxuJyArIChyZWZ1c2Uuc3Rkb3V0IHx8ICcnKSArIChyZWZ1c2Uuc3RkZXJyIHx8ICcnKSk7CiAgcHJvY2Vzcy5leGl0KDEpOwp9CmFzc2VydC5ub3RFcXVhbChyZWZ1c2VWZXJkaWN0LnN0b3BwZWQsIG51bGwsCiAgJ3RoZSB3YWl0IGRpZCBub3Qgc3RvcCBvbiBhIGxvY2sgdGhhdCBuZXZlciBmcmVlZDsgaXQgY2FtZSBiYWNrIHdpdGggJyArIEpTT04uc3RyaW5naWZ5KHJlZnVzZVZlcmRpY3QucmV0dXJuZWQpKTsKYXNzZXJ0LmVxdWFsKHJlZnVzZVZlcmRpY3Quc3RvcHBlZCwgNSwgJ3RoZSB3YWl0IHN0b3BwZWQgd2l0aCAnICsgSlNPTi5zdHJpbmdpZnkocmVmdXNlVmVyZGljdC5zdG9wcGVkKSArICcgcmF0aGVyIHRoYW4gYSBsb2NrIHJlZnVzYWwgKDUpJyk7CmNvbnN0IHNhaWQgPSAocmVmdXNlLnN0ZG91dCB8fCAnJykuc3BsaXQoJ1xuJykuZmlsdGVyKChsKSA9PiBsLmluY2x1ZGVzKCd3YWl0aW5nIG9uIHJlbW90ZSBjbGFpbXMgc2luY2UnKSk7CmFzc2VydC5vayhzYWlkLmxlbmd0aCA+PSAxLCAndGhlIHdhaXQgbmV2ZXIgc2FpZCBpdCB3YXMgd2FpdGluZyBvbiB0aGUgcmVtb3RlIC0gdGhhdCBzaWxlbmNlIGlzIHdoYXQgdzEwIGFuZCAxNDA3NyBzYXQgdGhyb3VnaCcpOwphc3NlcnQuZXF1YWwoc2FpZC5sZW5ndGgsIDEsICd0aGUgd2FpdCBzYWlkIGl0ICcgKyBzYWlkLmxlbmd0aCArICcgdGltZXM7IGl0IHNheXMgaXQgb25jZScpOwoKLy8gQUNDRVBUOiB0aGUgcmVmIGZyZWVzIG9uIHRoZSB0aGlyZCBhdHRlbXB0LiBUaGUgd2FpdCBtdXN0IHRha2UgdGhlIGxvY2sgYW5kIHNheSBzbywgbm90IHN0b3AuCmNvbnN0IGFjY2VwdCA9IGRyaXZlKCdhY2NlcHQnLCBXQUxMKTsKY29uc3QgYWNjZXB0T3V0ID0gKGFjY2VwdC5zdGRvdXQgfHwgJycpLnNwbGl0KCdcbicpLm1hcCgobCkgPT4gbC50cmltKCkpLmZpbHRlcigobCkgPT4gbC5zdGFydHNXaXRoKCd7JykgJiYgbC5lbmRzV2l0aCgnfScpKS5wb3AoKTsKbGV0IGFjY2VwdFZlcmRpY3Q7CnRyeSB7IGFjY2VwdFZlcmRpY3QgPSBKU09OLnBhcnNlKGFjY2VwdE91dCk7IH0gY2F0Y2ggKGUpIHsKICBjb25zb2xlLmVycm9yKCd0aGUgYWNjZXB0IGNhc2UgcHJpbnRlZCBubyB2ZXJkaWN0OlxuJyArIChhY2NlcHQuc3Rkb3V0IHx8ICcnKSArIChhY2NlcHQuc3RkZXJyIHx8ICcnKSk7CiAgcHJvY2Vzcy5leGl0KDEpOwp9CmFzc2VydC5lcXVhbChhY2NlcHRWZXJkaWN0LnN0b3BwZWQsIG51bGwsICdhIGxvY2sgdGhhdCBmcmVlZCBvbiB0aGUgdGhpcmQgYXR0ZW1wdCB3YXMgcmVmdXNlZCAoc3RvcCAnICsgYWNjZXB0VmVyZGljdC5zdG9wcGVkICsgJyknKTsKYXNzZXJ0Lm9rKGFjY2VwdFZlcmRpY3QucmV0dXJuZWQsICdhY3F1aXJlX2xvY2sgcmV0dXJuZWQgbm90aGluZyBmb3IgYSBsb2NrIGl0IHRvb2snKTsKYXNzZXJ0Lm9rKChhY2NlcHQuc3Rkb3V0IHx8ICcnKS5pbmNsdWRlcygndG9vayB0aGUgbGFuZGluZyBsb2NrJyksICd0aGUgd2FpdCB0b29rIHRoZSBsb2NrIHdpdGhvdXQgc2F5aW5nIHNvJyk7CmFzc2VydC5lcXVhbChhY2NlcHRWZXJkaWN0LnBvc3RfdHJpZXMsIDMsICd0aGUgd2FpdCB0b29rICcgKyBhY2NlcHRWZXJkaWN0LnBvc3RfdHJpZXMgKyAnIGF0dGVtcHRzIHRvIHRha2UgYSBsb2NrIHRoYXQgZnJlZWQgb24gdGhlIHRoaXJkJyk7Cgpjb25zb2xlLmxvZygnUEFTUyBhIGxvY2sgdGhhdCBuZXZlciBmcmVlcyBzdG9wcyBhdCBpdHMgYnVkZ2V0LCBzYXlzIGl0IGlzIHdhaXRpbmcgb25jZSwgYW5kIGdpdmVzIHRoZSBsb2NrIGJhY2snKTsKY29uc29sZS5sb2coJ1BBU1MgYSBsb2NrIHRoYXQgZnJlZXMgb24gdGhlIHRoaXJkIGF0dGVtcHQgaXMgdGFrZW4gYW5kIG5hbWVkJyk7Cg==''').decode('utf-8')
os.makedirs(os.path.dirname('tests/round14103-lock-wait-budget.test.cjs') or '.', exist_ok=True)
io.open('tests/round14103-lock-wait-budget.test.cjs', 'w', encoding='utf-8', newline='\n').write(F2)
REMOVED = r"""
                                          retook=holder_retook))
                                          waited=now - wait_started if wait_started is not None else 0,
                                 wait_deadline - now))
                              % (LOCK_REF, spell_seconds(_lock_age(stamp[0])), holder or 'a lane that did not name itself',
                              're-rolling this round'
                        print('land: the landing lock is held (%s, held %s ago by %s); waiting up to %d s for it rather than '
                    if wait_deadline > now:
                    stop(5, lock_sentence(holder, _lock_age(stamp[0]),
                    wait_deadline = now + lock_wait_budget(now - CALL_STARTED)
                if now >= wait_deadline:
                if wait_deadline is None:
"""

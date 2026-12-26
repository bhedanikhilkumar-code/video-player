# Written by scripts/mkpatch.py - declarations for land.py; a file that removes a line carries the hash pair that authorises the removal.
import base64, io, os
WHOLEFILE_0 = "tests/round14032-the-rename-prompt-says-the-row-was-removed.test.cjs 7640745e55f18d69432698445b86077962519819ffc84b3c8704c0cf52f7762d 8706690534b7a92b4fe95c27cd104aa2dc20f0a6cdf1abc6057398c58ea93308"
WHOLEFILE_1 = "tests/round14119-a-due-reminder-rings-once.test.cjs 039b1d64d94f20dc05f458b5206c1c04c6967f5ee8fd04c6963aeb3de628e150 c1d35ed095fd8ba57c5a099a5600b34cd46abd45c81914f8c0ae50ec5e573dee"
BASEFILE_2 = "docs/lane-notes/w16.md 67af4bba108b4a9ca69cbeb70a62263c5b7c588679a64c8121b31f946684df52"
HUNKS_2 = "docs/lane-notes/w16.md 1 1864"
WHOLEFILE_3 = "docs/lane-notes.md af624fc0b69021005913caf957478c92ad4f070b544566ca7604711388f3fd58 55010ee06ed5dca3c36640d307de5686022d9116055f8eb23e1a3847365ae032"
HUNKS_3 = "docs/lane-notes.md 1 1572"
BASEFILE_4 = "rounds/NUMBERS.md 3989991c91268b208579c31f417ac0e4b2b6152790021a3340a7c71b87475c82"
HUNK_2 = r"""
diff --git a/docs/lane-notes/w16.md b/docs/lane-notes/w16.md
index 8d83a2ddd..a82beb15f 100644
--- a/docs/lane-notes/w16.md
+++ b/docs/lane-notes/w16.md
@@ -1608,3 +1608,20 @@ The guard (`?a2hs=1`, the sheet's own trigger) checks all three faces: focus lan
 Escape dismisses it, and a control that already had focus keeps it when the sheet comes up. It holds focus on `#langBtn` in a
 loop until the sheet appears rather than sleeping a guessed number of milliseconds, so the third check does not race the
 reveal.
+
+## The two straggler bundle readers go through the helper
+
+`tests/round9351-no-test-reads-index-html-directly.test.cjs` was red on main with one offender,
+`tests/round14032-the-rename-prompt-says-the-row-was-removed.test.cjs:11`, and a second appeared while this round was
+staged: `tests/round14119-a-due-reminder-rings-once.test.cjs:11`. Both are one shape. Each reads `index.html` for exactly
+one thing - the name of the bundle the page loads - then reads that bundle and asserts on the bundle's own text. Neither is
+a test quietly measuring a page with no script in it.
+
+The repo already has the door for this: `tests/page-source.cjs` exports `namedScripts()`, the list of scripts the page
+names, and round 14031 (w14) moved the other bundle readers onto it. These two merged after that sweep, which is why they
+are the stragglers rather than a new kind of reader.
+
+So the repair is the same one line the siblings already carry - the name comes from the helper, and the test no longer
+opens `index.html` at all - rather than two more entries in the guard's list of deliberate exceptions. A list that grows by
+one per lane is the rot that guard's own comments warn about; the helper is the thing that keeps the rule strict. The
+guard file itself is unchanged, and it still fails on the next test that measures the page directly.
"""
HUNK_3 = r"""
diff --git a/docs/lane-notes.md b/docs/lane-notes.md
index 1cfb713a7..f8d06f9fc 100644
--- a/docs/lane-notes.md
+++ b/docs/lane-notes.md
@@ -42,7 +42,7 @@ got it wrong first, with that round named beside it so the sentence can be check
 | [launching.md](lane-notes/launching.md) | 35 | Launching a landing and knowing it finished: the 120-second call cap, `VP_CALL_BUDGET`, the detached process question, and how a lane reads what its landing did. |
 | [stacks.md](lane-notes/stacks.md) | 7 | Stacks: two rounds in one landing - the shapes that landed, and the three gates that stopped the fleet's first lane stack. |
 | [timers.md](lane-notes/timers.md) | 47 | The timers and reminders: the sleep timer, the break reminder, the Take a break chip, the stall watch and the snooze - what each one does when the time it promises arrives. |
-| [w16.md](lane-notes/w16.md) | 87 | Screen-reader semantics and live regions: roles, labels, announcements and focus order. |
+| [w16.md](lane-notes/w16.md) | 88 | Screen-reader semantics and live regions: roles, labels, announcements and focus order. |
 | [w21.md](lane-notes/w21.md) | 1 | The landing tool's own rounds: the stack clean-check that refused work no commit can carry. |
 | [empty-states.md](lane-notes/empty-states.md) | 2 | Empty states across the app: what each surface says when it holds nothing, and whether it offers the control it asks for. |
 | [w22.md](lane-notes/w22.md) | 8 | The landing path's own bytes: what a patch module carried before this lane, what it costs now, and the rule a round here follows. |
"""
F0 = base64.b64decode(r'''LyogUm91bmQgMTQwMzIgKHcxMik6IHRoZSByZW5hbWUgcHJvbXB0IHJlYWRzIHRoZSByb3cgYmVmb3JlIGl0IG9wZW5zLCBhbmQgc2F5cyBzbyB3aGVuIHRoZSByb3cgaXMgZ29uZS4KCiAgIFRoZSBicm93c2VyIGd1YXJkIGRyaXZlcyB0aGUgcmVhbCBwcm9tcHQgYWNyb3NzIHR3byB0YWJzOyB0aGlzIG9uZSBob2xkcyB0aGUgdHdvIHRoaW5ncyB0aGF0IGNhbiBvbmx5IGJlIHJlYWQgZnJvbSB0aGUgcGFnZSdzCiAgIG93biBzb3VyY2U6IHRoZSBzZW50ZW5jZSBleGlzdHMgaW4gYWxsIHRocmVlIGNvbHVtbnMgb2YgdGhlIHRyYW5zbGF0aW9uIHRhYmxlLCBhbmQgdGhlIHByb21wdCBjaGVja3MgdGhlIHJvdyBvbiBib3RoIHNpZGVzCiAgIG9mIHRoZSBhd2FpdC4gQSBzZW50ZW5jZSBmaXhlZCBvbmx5IGluIEVuZ2xpc2ggbGVhdmVzIHRoZSBvdGhlciB0d28gcmVhZGVycyB3aXRoIHRoZSBzaWxlbmNlIHRoZSByb3VuZCBpcyBhYm91dC4gKi8KY29uc3QgYXNzZXJ0ID0gcmVxdWlyZSgnbm9kZTphc3NlcnQvc3RyaWN0Jyk7CmNvbnN0IGZzID0gcmVxdWlyZSgnZnMnKTsKY29uc3QgcGF0aCA9IHJlcXVpcmUoJ3BhdGgnKTsKCmNvbnN0IHJvb3QgPSBwYXRoLnJlc29sdmUoX19kaXJuYW1lLCAnLi4nKTsKLy8gUm91bmQgMTQxMzEgKHcxNik6IHRoZSBidW5kbGUncyBuYW1lIGNvbWVzIGZyb20gdGhlIGhlbHBlcidzIG93biBsaXN0IG9mIHRoZSBzY3JpcHRzIHRoZSBwYWdlIG5hbWVzLCBzbyB0aGlzIHRlc3QKLy8gcmVhZHMgdGhlIHBhZ2UgdGhyb3VnaCB0ZXN0cy9wYWdlLXNvdXJjZS5janMgbGlrZSB0aGUgb3RoZXIgYnVuZGxlIHJlYWRlcnMsIG5vdCBpbmRleC5odG1sIGRpcmVjdGx5Lgpjb25zdCBuYW1lZCA9IHJlcXVpcmUoJy4vcGFnZS1zb3VyY2UuY2pzJykubmFtZWRTY3JpcHRzKHJvb3QpLmZpbmQoKGYpID0+IC9eYXBwLTFcLlswLTlhLWZdK1wuanMkLy50ZXN0KGYpKTsKYXNzZXJ0Lm9rKG5hbWVkLCAndGhlIHBhZ2UgbmFtZXMgYW4gYXBwLTEgYnVuZGxlJyk7CmNvbnN0IGFwcCA9IGZzLnJlYWRGaWxlU3luYyhwYXRoLmpvaW4ocm9vdCwgbmFtZWQpLCAndXRmOCcpOwoKY29uc3QgU0VOVCA9ICdUaGF0IHZpZGVvIHdhcyByZW1vdmVkIGluIGFub3RoZXIgdGFiLiBZb3VyIG5hbWUgd2FzIG5vdCBzYXZlZC4nOwpjb25zdCByb3cgPSBhcHAubWF0Y2gobmV3IFJlZ0V4cCgnIicgKyBTRU5ULnJlcGxhY2UoL1suKis/XiR7fSgpfFtcXVxcXS9nLCAnXFwkJicpICsgJyI6IFxcWyIoW14iXSspIiwgIihbXiJdKykiXFxdJykpOwphc3NlcnQub2socm93LCAndGhlIHRyYW5zbGF0aW9uIHRhYmxlIGNhcnJpZXMgYSByb3cga2V5ZWQgYnkgdGhlIHNlbnRlbmNlIGEgcGVyc29uIHJlYWRzJyk7CmFzc2VydC5vayhyb3dbMV0uaW5jbHVkZXMoJ1x1MDkyNlx1MDk0Mlx1MDkzOFx1MDkzMFx1MDk0NyBcdTA5MWZcdTA5NDhcdTA5MmMnKSwgJ3RoZSBIaW5kaSBjb2x1bW4gc2F5cyB0aGUgb3RoZXIgdGFiOiAnICsgcm93WzFdKTsKYXNzZXJ0Lm9rKHJvd1syXS5pbmNsdWRlcygnXHUwYWFjXHUwYWMwXHUwYTljXHUwYWJlIFx1MGE5Zlx1MGFjZFx1MGFhZlx1MGFiZVx1MGFhYycpLCAndGhlIEd1amFyYXRpIGNvbHVtbiBzYXlzIHRoZSBvdGhlciB0YWI6ICcgKyByb3dbMl0pOwoKY29uc3QgaSA9IGFwcC5pbmRleE9mKCdhc3luYyBmdW5jdGlvbiByZW5hbWVWaWRlbzQ4MChpZCkgeycpOwphc3NlcnQub2soaSA+PSAwLCAndGhlIGJ1bmRsZSBzdGlsbCBoYXMgdGhlIHJlbmFtZSBwcm9tcHQnKTsKY29uc3QgYm9keSA9IGFwcC5zbGljZShpLCBhcHAuaW5kZXhPZignXG4gIH1cbicsIGkpICsgNCk7CmFzc2VydC5vayhib2R5LmluY2x1ZGVzKCdoYWRSb3cxNDAzMiA9ICF2cFJvd0dvbmUxNDAzMihpZCknKSwgJ3RoZSBwcm9tcHQgcmVjb3JkcyB3aGV0aGVyIHRoZSByb3cgd2FzIHRoZXJlIHdoZW4gaXQgb3BlbmVkJyk7CmFzc2VydC5vayhib2R5LmluY2x1ZGVzKCdpZiAoaGFkUm93MTQwMzIgJiYgdnBSb3dHb25lMTQwMzIoaWQpKSB7IHRvYXN0KFQoIicgKyBTRU5UICsgJyIpLCB1bmRlZmluZWQsIHsgbm93OiB0cnVlIH0pOyByZXR1cm47IH0nKSwKICAnYW5kIHNheXMgc28gYXQgb25jZSwgYW5kIHJldHVybnMgYmVmb3JlIGFueXRoaW5nIGlzIHdyaXR0ZW4sIHdoZW4gdGhlIHJvdyBsZWZ0IHdoaWxlIGl0IHdhcyBvcGVuJyk7CmNvbnN0IGNoZWNrID0gYm9keS5pbmRleE9mKCdoYWRSb3cxNDAzMiAmJiB2cFJvd0dvbmUxNDAzMihpZCknKTsKY29uc3QgYXNrID0gYm9keS5pbmRleE9mKCdhd2FpdCB2cEFzaygnKTsKY29uc3Qgd3JpdGUgPSBib2R5LmluZGV4T2YoJ3ByZWZzLmN1c3RvbU5hbWVzNDgwW2lkXScpOwphc3NlcnQub2soYXNrID4gMCAmJiBjaGVjayA+IGFzayAmJiB3cml0ZSA+IGNoZWNrLCAndGhlIGNoZWNrIHJ1bnMgYWZ0ZXIgdGhlIHByb21wdCByZXNvbHZlcyBhbmQgYmVmb3JlIHRoZSBuYW1lIGlzIHdyaXR0ZW4nKTsKY29uc29sZS5sb2coJ1BBU1MgdGhlIHNlbnRlbmNlIGhhcyBhbiBFbmdsaXNoLCBIaW5kaSBhbmQgR3VqYXJhdGkgY29sdW1uLCB0aGUgcHJvbXB0IHJlYWRzIHRoZSByb3cgYmVmb3JlIGl0IG9wZW5zLCBhbmQgdGhlIGNoZWNrIHJ1bnMgYWZ0ZXIgdGhlIHByb21wdCBhbmQgYmVmb3JlIHRoZSB3cml0ZScpOwo=''').decode('utf-8')
os.makedirs(os.path.dirname('tests/round14032-the-rename-prompt-says-the-row-was-removed.test.cjs') or '.', exist_ok=True)
io.open('tests/round14032-the-rename-prompt-says-the-row-was-removed.test.cjs', 'w', encoding='utf-8', newline='\n').write(F0)
F1 = base64.b64decode(r'''LyogUm91bmQgMTQxMTkgKHcxMik6IHRoZSBkdWUgY2hlY2sgcmVhZHMgdGhlIHN0b3JlJ3MgZmlyZWQgbWFwLCBhbmQgdGhlIGNsYWltIGlzIHdyaXR0ZW4gYmVmb3JlIHRoZSBjYXJkLgoKICAgVGhlIGJyb3dzZXIgZ3VhcmQgZHJpdmVzIHRoZSBmb3VyIHN0YXRlcyBhIHBlcnNvbiBzZWVzLiBUaGlzIG9uZSBob2xkcyB0aGUgdHdvIHRoaW5ncyBvbmx5IHRoZSBzb3VyY2UgY2FuIHNob3c6IHRoZSBkdWUKICAgZmlsdGVyIHJlYWRzIHRoZSBwZXJzaXN0ZWQgbWFwIGFzIHdlbGwgYXMgdGhpcyB0YWIncyBtZW1vcnksIGFuZCB0aGUgY2xhaW0gaXMgd3JpdHRlbiBhbmQgcmVhZCBiYWNrIGJlZm9yZSBzaG93RHVlNTE3IC0KICAgd2hpY2ggaXMgd2hhdCBtYWtlcyB0d28gcmFjaW5nIHRhYnMgc2V0dGxlIG9uIG9uZSByaW5nIGluc3RlYWQgb2YgdHdvLiAqLwpjb25zdCBhc3NlcnQgPSByZXF1aXJlKCdub2RlOmFzc2VydC9zdHJpY3QnKTsKY29uc3QgZnMgPSByZXF1aXJlKCdmcycpOwpjb25zdCBwYXRoID0gcmVxdWlyZSgncGF0aCcpOwoKY29uc3Qgcm9vdCA9IHBhdGgucmVzb2x2ZShfX2Rpcm5hbWUsICcuLicpOwovLyBSb3VuZCAxNDEzMSAodzE2KTogdGhlIGJ1bmRsZSdzIG5hbWUgY29tZXMgZnJvbSB0aGUgaGVscGVyJ3Mgb3duIGxpc3Qgb2YgdGhlIHNjcmlwdHMgdGhlIHBhZ2UgbmFtZXMsIHNvIHRoaXMgdGVzdAovLyByZWFkcyB0aGUgcGFnZSB0aHJvdWdoIHRlc3RzL3BhZ2Utc291cmNlLmNqcyBsaWtlIHRoZSBvdGhlciBidW5kbGUgcmVhZGVycywgbm90IGluZGV4Lmh0bWwgZGlyZWN0bHkuCmNvbnN0IG5hbWVkID0gcmVxdWlyZSgnLi9wYWdlLXNvdXJjZS5janMnKS5uYW1lZFNjcmlwdHMocm9vdCkuZmluZCgoZikgPT4gL15hcHAtMVwuWzAtOWEtZl0rXC5qcyQvLnRlc3QoZikpOwphc3NlcnQub2sobmFtZWQsICd0aGUgcGFnZSBuYW1lcyBhbiBhcHAtMSBidW5kbGUnKTsKY29uc3QgYXBwID0gZnMucmVhZEZpbGVTeW5jKHBhdGguam9pbihyb290LCBuYW1lZCksICd1dGY4Jyk7Cgphc3NlcnQub2soYXBwLmluY2x1ZGVzKCd2YXIgRklSRUQ1MTcgPSAidnAtcmVtaW5kLWZpcmVkNTE3LnYxIicpLCAndGhlIGZpcmVkIG1hcmtlciBoYXMgaXRzIG93biBzdG9yZScpOwphc3NlcnQub2soYXBwLmluY2x1ZGVzKCdmdW5jdGlvbiBmaXJlZE1hcDUxNygpJyksICdhbmQgYSByZWFkZXIgdGhhdCBzdXJ2aXZlcyBhIHJlbG9hZCcpOwphc3NlcnQub2soYXBwLmluY2x1ZGVzKCdmdW5jdGlvbiBjbGFpbTUxNyhrZXkpJyksICdhbmQgYSBjbGFpbScpOwoKY29uc3QgaSA9IGFwcC5pbmRleE9mKCdmdW5jdGlvbiBjaGVjazUxNygpIHsnKTsKYXNzZXJ0Lm9rKGkgPj0gMCwgJ3RoZSBidW5kbGUgc3RpbGwgaGFzIHRoZSBkdWUgY2hlY2snKTsKY29uc3QgYm9keSA9IGFwcC5zbGljZShpLCBhcHAuaW5kZXhPZignXG4gICAgfVxuJywgaSkgKyA2KTsKYXNzZXJ0Lm9rKGJvZHkuaW5jbHVkZXMoJ2ZpcmVkNTE3ID0gZmlyZWRNYXA1MTcoKScpLCAndGhlIGR1ZSBjaGVjayByZWFkcyB0aGUgc3RvcmUsIG5vdCBvbmx5IHRoaXMgdGFiXCdzIG1lbW9yeScpOwphc3NlcnQub2soLyFmaXJlZDUxN1xbclwuaWQgXCsgIkAiIFwrIHJcLmF0XF0vLnRlc3QoYm9keSksICdhIHJlbWluZGVyIGFscmVhZHkgaW4gdGhlIHN0b3JlIGlzIG5vdCBkdWUgYWdhaW4nKTsKYXNzZXJ0Lm9rKGJvZHkuaW5jbHVkZXMoJ2lmICghY2xhaW01MTcoa2V5NTE3KSkgcmV0dXJuOycpLCAndGhlIGNhcmQgaXMgZ2F0ZWQgb24gdGhlIGNsYWltJyk7CmNvbnN0IGNsYWltID0gYm9keS5pbmRleE9mKCdjbGFpbTUxNyhrZXk1MTcpJyk7CmNvbnN0IHNob3cgPSBib2R5LmluZGV4T2YoJ3Nob3dEdWU1MTcoZHVlKScpOwphc3NlcnQub2soY2xhaW0gPiAwICYmIHNob3cgPiBjbGFpbSwgJ3RoZSBjbGFpbSBpcyB3cml0dGVuIGJlZm9yZSB0aGUgY2FyZCBpcyBzaG93bicpOwoKLy8gdGhlIGNsYWltIGl0c2VsZjogd3JpdGUsIHJlYWQgYmFjaywgYW5kIG9ubHkgdGhlIGxhc3Qgd3JpdGVyIGtlZXBzIGl0CmNvbnN0IGMgPSBhcHAuaW5kZXhPZignZnVuY3Rpb24gY2xhaW01MTcoa2V5KSB7Jyk7CmNvbnN0IGNsYWltQm9keSA9IGFwcC5zbGljZShjLCBhcHAuaW5kZXhPZignXG4gICAgfVxuJywgYykgKyA2KTsKYXNzZXJ0Lm9rKGNsYWltQm9keS5pbmNsdWRlcygnYnk6IHRhYjUxNycpLCAndGhlIGNsYWltIHJlY29yZHMgd2hpY2ggdGFiIHdyb3RlIGl0Jyk7CmFzc2VydC5vayhjbGFpbUJvZHkuaW5jbHVkZXMoJ2xvY2FsU3RvcmFnZS5zZXRJdGVtKEZJUkVENTE3JyksICdhbmQgaXMgd3JpdHRlbiB0byB0aGUgc3RvcmUnKTsKYXNzZXJ0Lm9rKGNsYWltQm9keS5pbmNsdWRlcygnYmFja1trZXldLmJ5ID09PSB0YWI1MTcnKSwgJ2FuZCByZWFkIGJhY2ssIHNvIHRoZSB0YWIgdGhhdCBsb3N0IHRoZSByYWNlIGRvZXMgbm90IHJpbmcnKTsKY29uc29sZS5sb2coJ1BBU1MgdGhlIGR1ZSBjaGVjayByZWFkcyB0aGUgc3RvcmVcJ3MgZmlyZWQgbWFwLCB0aGUgY2xhaW0gaXMgd3JpdHRlbiBhbmQgcmVhZCBiYWNrIGJlZm9yZSB0aGUgY2FyZCwgYW5kIGEgcmVtaW5kZXIgYWxyZWFkeSBmaXJlZCBpcyBub3QgZHVlIGFnYWluJyk7Cg==''').decode('utf-8')
os.makedirs(os.path.dirname('tests/round14119-a-due-reminder-rings-once.test.cjs') or '.', exist_ok=True)
io.open('tests/round14119-a-due-reminder-rings-once.test.cjs', 'w', encoding='utf-8', newline='\n').write(F1)
REMOVED = r"""
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const named = (html.match(/app-1\.[0-9a-f]+\.js/) || [])[0];
| [w16.md](lane-notes/w16.md) | 87 | Screen-reader semantics and live regions: roles, labels, announcements and focus order. |
"""

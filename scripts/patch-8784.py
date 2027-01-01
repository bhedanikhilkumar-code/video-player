# Round 8784 (w6): the 8777 guard seeds its stamps from the faked clock's local midnight, not from hour offsets on the
# real clock. "now - 17 h" against a clock faked eight hours back is 23:24 last night only while the real clock is
# before 17:00, so the guard passed at landing and failed on the 17:53 sweep - looking exactly like a cross-lane break.
# Test: tests/round8777-a-day-word-counts-days-not-hours.browser.cjs
BASEFILE_0 = "tests/round8777-a-day-word-counts-days-not-hours.browser.cjs ea0370f337e173fdf7698a8fd97da624e4fd6f6d194d9b9130390c772baa1c96"
BASEFILE_1 = "docs/lane-notes/w6.md 9b0829ec39a03daf3c7f2e673ff2454fbf9a9cda179936187d674d8acc093a4b"
# Removed lines, verbatim:
#         { id: 'M7lc1UVf-VE', title: 'LastNight', t: 0, dur: 60, ts: now - 17 * H },
#         { id: 'aqz-KE-bpKQ', title: 'EarlyYesterday', t: 0, dur: 60, ts: now - 38 * H },
#         { id: 'jNQXAC9IVRw', title: 'AheadOfNow', t: 0, dur: 60, ts: now + 22 * H }
#     // The clock is faked to 08:24 local, so the row 17 hours back is 23:24 yesterday, the row 38 hours back is 02:24
#     // yesterday, and the row 22 hours ahead is 06:24 tomorrow. Seeding runs on every navigation, so the store is only written when the key is absent.
#     } catch (e) {} }, { lib, offset: -8 * H });

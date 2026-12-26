# Written by scripts/mkpatch.py - declarations for land.py; a file that removes a line carries the hash pair that authorises the removal.
import base64, io, os
WHOLEFILE_0 = "tests/round10273-the-toast-queue-drops-and-counts.browser.cjs 50934e63abc4b6935c4151c9a8d7d8631dd4b30e020c4018a3917a347fc262f5 54345fb873b5f960a2c47a33be1457f1b3b5d6ccf41db0e4563cb5f1998c3cf5"
HUNKS_0 = "tests/round10273-the-toast-queue-drops-and-counts.browser.cjs 1 2018"
WHOLEFILE_1 = "docs/lane-notes.md f2029c4b02f3757d02d29ae6afbe49f0a5b36a65ca987e2eb85bc25e26bc8b80 426072b628228e1b8cac2a18b56c81be89a0d59c8e3ff526880af90e08b57c8c"
HUNKS_1 = "docs/lane-notes.md 1 2082"
BASEFILE_2 = "docs/lane-notes/w11.md f95633625b3999d27fcf0454c8d185e6e6edf93ef096263c4ade23881d5dbd4a"
HUNKS_2 = "docs/lane-notes/w11.md 1 1754"
WHOLEFILE_3 = "scripts/round-w11-toast-prep-apply.py absent 5a957c5628a8ac80e3861eb51f6ac7e386800fc8ebc3772f0e12a4f566829a31"
BASEFILE_4 = "rounds/NUMBERS.md c8d204038ebf7ace52c851294939c3b490d37538f50a9c7e06b60bbb18fad510"
HUNK_0 = r"""
diff --git a/tests/round10273-the-toast-queue-drops-and-counts.browser.cjs b/tests/round10273-the-toast-queue-drops-and-counts.browser.cjs
index d4baa204c..76a19dfc1 100644
--- a/tests/round10273-the-toast-queue-drops-and-counts.browser.cjs
+++ b/tests/round10273-the-toast-queue-drops-and-counts.browser.cjs
@@ -33,13 +33,18 @@ const root = path.resolve(__dirname, '..');
     const ctx = await br.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
     await ctx.route('**/*', (r) => r.request().url().startsWith(origin) ? r.continue() : r.abort());
     await ctx.addInitScript(() => { if (location.hostname !== '127.0.0.1') return;
-      localStorage.setItem('vp-tour.v1', '1'); localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en' })); });
+      localStorage.setItem('vp-tour.v1', '1'); localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', lowFxHinted: true })); });
     const p = await ctx.newPage(); p.setDefaultTimeout(25000);
     await p.goto(origin + '/', { waitUntil: 'domcontentloaded' });
     await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
     await p.waitForTimeout(900);
 
     const read = () => p.evaluate(() => ((document.querySelector('#vpToast') || {}).textContent || '').trim());
+    // Round 14018 (w11): the page raises its own notes at load - the Low-end mode offer sits in the toast for 12 s - and a
+    // quiet queue is what this test measures the ordering of. Wait for the element to be clear before firing the probes,
+    // so a startup note is not read as a missing probe. lowFxHinted above keeps the offer from being raised again.
+    for (let i = 0; i < 40 && (await read()) !== ''; i++) await p.waitForTimeout(500);
+    assert.equal(await read(), '', 'the toast is clear before the probes are fired');
     await p.evaluate(() => { window.__seen = []; });
     await p.evaluate(() => { ['Alpha', 'Bravo', 'Charlie', 'Delta', 'Echo'].forEach((n) => window.toast('Probe ' + n, 1200)); });
 
"""
HUNK_1 = r"""
diff --git a/docs/lane-notes.md b/docs/lane-notes.md
index b14096200..7273e91c7 100644
--- a/docs/lane-notes.md
+++ b/docs/lane-notes.md
@@ -31,7 +31,7 @@ got it wrong first, with that round named beside it so the sentence can be check
 | [w4.md](lane-notes/w4.md) | 51 | The player's visual design and accessibility: focus, contrast, tap targets, the sweeps that measure them, the widths where a layout stops holding, what a measuring instrument owes the page, and how a count about the suite can be wrong. |
 | [w17.md](lane-notes/w17.md) | 161 | Long strings and mixed direction: a number inside a sentence (the count-of-a-set audit and the Getting started line that ignored its count), the two sites that still shorten a name by UTF-16 units, and the placeholder audit that came back clean. |
 | [playlists.md](lane-notes/playlists.md) | 111 | The playlists card: create, rename, playlist order, row order, the .m3u import, and what a row that is unavailable does. |
-| [w11.md](lane-notes/w11.md) | 193 | The channel chips, the ratings, and the feed stop rule: what the surfaces promise at 390 wide, the round that found the Feed limit describing two of its five feeds, and the traps this lane paid for. |
+| [w11.md](lane-notes/w11.md) | 194 | The channel chips, the ratings, and the feed stop rule: what the surfaces promise at 390 wide, the round that found the Feed limit describing two of its five feeds, and the traps this lane paid for. |
 | [w13.md](lane-notes/w13.md) | 147 | Full screen, picture-in-picture and the media session: what the OS is handed, what each surface promises, and the file that had no picture to float. |
 | [w14.md](lane-notes/w14.md) | 119 | Offline and update: the service worker, the cache, the update prompt, what a person sees with no network, and the round that found the update check claiming the latest version with the network down. |
 | [w15.md](lane-notes/w15.md) | 101 | Performance and long sessions: big stores, 200+ rows, scroll and render cost, memory over an hour of use, and the clear that a no-op guard turned into nothing. |
"""
HUNK_2 = r"""
diff --git a/docs/lane-notes/w11.md b/docs/lane-notes/w11.md
index 3c0f762e7..a75712c88 100644
--- a/docs/lane-notes/w11.md
+++ b/docs/lane-notes/w11.md
@@ -3513,3 +3513,19 @@ after the file lands.
 
 For every bundle round from now on: the file list must name the bundle the commit's index.html points at, and after the merge
 `git cat-file -e <merge>:<that name>` has to succeed. `sh /tmp/verify-commit-bundle.sh <sha>` checks all five.
+
+## Round 14018 (w11, test): the toast-queue guard was measuring a startup offer, not the queue
+
+tests/round10273-the-toast-queue-drops-and-counts.browser.cjs has been red on a clean base for every bundle round that
+sampled it: "FAIL four or more notes were shown: []". The queue is not at fault. The page raises its own Low-end mode offer
+at load with a 12 s life, and the probe loop reads `#vpToast` for 6.4 s, so every probe waited behind that offer and the
+guard saw an empty element. Measured: the element showed the Low-end offer from 0.0 s to 12.0 s, unchanged, with no probes
+fired at all - so the guard's silence was its own instrument, not a dropped note.
+
+With the offer suppressed (`lowFxHinted: true`) and the element waited clear before firing, the guard passes with exactly the
+sequence it documents: Probe Alpha, Probe Charlie - 1 earlier update skipped, Probe Delta, Probe Echo. One note dropped, the
+count says so, the order kept - the queue does what the test says it should.
+
+The lesson is the same one the What's new round taught, from the other side: a guard that reads a shared element has to own
+the state of that element first. A page that raises its own notes at load is not a quiet queue, and a red guard on a clean
+base is an instrument error before it is an app defect.
"""
F3 = base64.b64decode(r'''IyEvdXNyL2Jpbi9lbnYgcHl0aG9uMwojIHcxMSB0b2FzdCBndWFyZCAobnVtYmVyIHNlZCdkIGF0IGxhbmRpbmcpOiB0aGUgdG9hc3QtcXVldWUgZ3VhcmQgbWVhc3VyZWQgdGhlIHBhZ2UncyBvd24gTG93LWVuZCBvZmZlciBhcyBtaXNzaW5nIHByb2Jlcy4KIyBJdCBmaXJlcyBmaXZlIG5vdGVzIGFuZCByZWFkcyAjdnBUb2FzdCBmb3IgNi40IHMsIGJ1dCB0aGUgcGFnZSByYWlzZXMgYSBMb3ctZW5kIG1vZGUgb2ZmZXIgYXQgbG9hZCB3aXRoIGEgMTIgcyBsaWZlLCBzbwojIGV2ZXJ5IHByb2JlIHF1ZXVlZCBiZWhpbmQgaXQgYW5kIHRoZSBndWFyZCBzYXcgbm90aGluZy4gVGhlIHF1ZXVlIGlzIHJpZ2h0IC0gd2l0aCBhIGNsZWFyIGVsZW1lbnQgdGhlIHByb2JlcyBhcnJpdmUgYXMKIyBkb2N1bWVudGVkIC0gc28gdGhlIGZpeCBpcyBpbiB0aGUgZ3VhcmQuIFByZXAgcnVsZSAobWFpbik6IGFzc2VydCB0aGUgdGFyZ2V0IGluIHRoZSBmaWxlIGJlZm9yZSBjaGFuZ2luZyBpdCwgYW5kIHJlZnVzZS4KaW1wb3J0IHN5cwoKR1VBUkQgPSAndGVzdHMvcm91bmQxMDI3My10aGUtdG9hc3QtcXVldWUtZHJvcHMtYW5kLWNvdW50cy5icm93c2VyLmNqcycKT0xEX0lOSVQgPSAibG9jYWxTdG9yYWdlLnNldEl0ZW0oJ3ZwLXByZWZzLnYxJywgSlNPTi5zdHJpbmdpZnkoeyBsYW5nOiAnZW4nIH0pKTsgfSk7IgpORVdfSU5JVCA9ICJsb2NhbFN0b3JhZ2Uuc2V0SXRlbSgndnAtcHJlZnMudjEnLCBKU09OLnN0cmluZ2lmeSh7IGxhbmc6ICdlbicsIGxvd0Z4SGludGVkOiB0cnVlIH0pKTsgfSk7IgpPTERfUkVBRCA9ICIiIiAgICBjb25zdCByZWFkID0gKCkgPT4gcC5ldmFsdWF0ZSgoKSA9PiAoKGRvY3VtZW50LnF1ZXJ5U2VsZWN0b3IoJyN2cFRvYXN0JykgfHwge30pLnRleHRDb250ZW50IHx8ICcnKS50cmltKCkpOyIiIgpORVdfUkVBRCA9ICIiIiAgICBjb25zdCByZWFkID0gKCkgPT4gcC5ldmFsdWF0ZSgoKSA9PiAoKGRvY3VtZW50LnF1ZXJ5U2VsZWN0b3IoJyN2cFRvYXN0JykgfHwge30pLnRleHRDb250ZW50IHx8ICcnKS50cmltKCkpOwogICAgLy8gUm91bmQgMTQwMTggKHcxMSk6IHRoZSBwYWdlIHJhaXNlcyBpdHMgb3duIG5vdGVzIGF0IGxvYWQgLSB0aGUgTG93LWVuZCBtb2RlIG9mZmVyIHNpdHMgaW4gdGhlIHRvYXN0IGZvciAxMiBzIC0gYW5kIGEKICAgIC8vIHF1aWV0IHF1ZXVlIGlzIHdoYXQgdGhpcyB0ZXN0IG1lYXN1cmVzIHRoZSBvcmRlcmluZyBvZi4gV2FpdCBmb3IgdGhlIGVsZW1lbnQgdG8gYmUgY2xlYXIgYmVmb3JlIGZpcmluZyB0aGUgcHJvYmVzLAogICAgLy8gc28gYSBzdGFydHVwIG5vdGUgaXMgbm90IHJlYWQgYXMgYSBtaXNzaW5nIHByb2JlLiBsb3dGeEhpbnRlZCBhYm92ZSBrZWVwcyB0aGUgb2ZmZXIgZnJvbSBiZWluZyByYWlzZWQgYWdhaW4uCiAgICBmb3IgKGxldCBpID0gMDsgaSA8IDQwICYmIChhd2FpdCByZWFkKCkpICE9PSAnJzsgaSsrKSBhd2FpdCBwLndhaXRGb3JUaW1lb3V0KDUwMCk7CiAgICBhc3NlcnQuZXF1YWwoYXdhaXQgcmVhZCgpLCAnJywgJ3RoZSB0b2FzdCBpcyBjbGVhciBiZWZvcmUgdGhlIHByb2JlcyBhcmUgZmlyZWQnKTsiIiIKCgpkZWYgbWFpbigpOgogICAgdHJ5OgogICAgICAgIHNyYyA9IG9wZW4oR1VBUkQsIGVuY29kaW5nPSd1dGY4JykucmVhZCgpCiAgICBleGNlcHQgT1NFcnJvcjoKICAgICAgICBwcmludCgnYXBwbHk6ICcgKyBHVUFSRCArICcgaXMgbm90IGluIHRoZSB0cmVlJykKICAgICAgICByZXR1cm4gMgogICAgaWYgJ2xvd0Z4SGludGVkOiB0cnVlJyBpbiBzcmM6CiAgICAgICAgcHJpbnQoJ2FwcGx5OiB0aGUgZ3VhcmQgYWxyZWFkeSBzdXBwcmVzc2VzIHRoZSBvZmZlcicpCiAgICAgICAgcmV0dXJuIDAKICAgIGZvciBsYWJlbCwgbmVlZGxlIGluICgoJ3RoZSBpbml0IHByZWZzJywgT0xEX0lOSVQpLCAoJ3RoZSByZWFkIGhlbHBlcicsIE9MRF9SRUFEKSk6CiAgICAgICAgaWYgc3JjLmNvdW50KG5lZWRsZSkgIT0gMToKICAgICAgICAgICAgcHJpbnQoJ2FwcGx5OiBSRUZVU0VEIC0gJyArIGxhYmVsICsgJyBpcyBub3QgaW4gJyArIEdVQVJEICsgJyBleGFjdGx5IG9uY2UgKCcgKyBzdHIoc3JjLmNvdW50KG5lZWRsZSkpICsgJyknKQogICAgICAgICAgICByZXR1cm4gMwogICAgICAgIHByaW50KCdhcHBseTogdGFyZ2V0IGZvdW5kOiAnICsgbmVlZGxlLnN0cmlwKClbOjcwXSkKICAgIHNyYyA9IHNyYy5yZXBsYWNlKE9MRF9JTklULCBORVdfSU5JVCkucmVwbGFjZShPTERfUkVBRCwgTkVXX1JFQUQpCiAgICBvcGVuKEdVQVJELCAndycsIGVuY29kaW5nPSd1dGY4Jykud3JpdGUoc3JjKQogICAgcHJpbnQoJ2FwcGx5OiB0aGUgdG9hc3QgZ3VhcmQgd2FpdHMgZm9yIGEgY2xlYXIgZWxlbWVudCBhbmQgc3VwcHJlc3NlcyB0aGUgTG93LWVuZCBvZmZlcicpCiAgICByZXR1cm4gMAoKCmlmIF9fbmFtZV9fID09ICdfX21haW5fXyc6CiAgICBzeXMuZXhpdChtYWluKCkpCg==''').decode('utf-8')
os.makedirs(os.path.dirname('scripts/round-w11-toast-prep-apply.py') or '.', exist_ok=True)
io.open('scripts/round-w11-toast-prep-apply.py', 'w', encoding='utf-8', newline='\n').write(F3)
REMOVED = r"""
      localStorage.setItem('vp-tour.v1', '1'); localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en' })); });
| [w11.md](lane-notes/w11.md) | 193 | The channel chips, the ratings, and the feed stop rule: what the surfaces promise at 390 wide, the round that found the Feed limit describing two of its five feeds, and the traps this lane paid for. |
"""
BASEFILE_9 = "rounds/NUMBERS.md c8d204038ebf7ace52c851294939c3b490d37538f50a9c7e06b60bbb18fad510"

#!/usr/bin/env python3
# {{N}} (w28): the Speed card's speed reaches the file that is playing.
#
# With a local file open, every control in the Speed card applied its pick with send("setPlaybackRate", ...) - the
# embedded player's channel - and nothing else: the card lit 1.5x over a file still running at 1x, and nothing said so.
# This round adds one setter (vpCardSpeed) beside markActive in app-1 and routes the card's five call sites through it,
# so the pick reaches the player it already reached and the file when the file is the source.
#
# The prep resets the tree, so the guard and the lane note are written here, and the bundle is rebuilt from the bytes of
# the tree it is given (never from a scratch copy), so a second run on a new base produces the same plan.
#
#   python3 scripts/round-{{N}}-card-speed-apply.py <old app-1 bundle> {{N}}
import base64, os, sys

GUARD = 'tests/round-w28-the-speed-card-reaches-a-local-file.browser.cjs'
GUARD_B64 = (
    "Ly8gUnVuOiBub2RlIHRlc3RzL3JvdW5kLXcyOC10aGUtc3BlZWQtY2FyZC1yZWFjaGVzLWEtbG9jYWwtZmlsZS5icm93c2Vy"
    "LmNqcwovLwovLyB3Mjg6IHRoZSBTcGVlZCBjYXJkIGlzIHRoZSBhcHAncyBzcGVlZCBzZXR0aW5nLCBhbmQgcm91bmQgOTcx"
    "NCBtYWRlIGl0IHRoZSBzcGVlZCBhIGxvY2FsIGZpbGUgb3BlbnMgYXQgKCJUaGUgU3BlZWQKLy8gc2V0dGluZyBpcyBhIGRl"
    "ZmF1bHQgZm9yIGV2ZXJ5IHBsYXllciwgbm90IGp1c3QgdGhlIGVtYmVkZGVkIG9uZSIpLiBCdXQgZXZlcnkgY29udHJvbCBp"
    "biB0aGF0IGNhcmQgYXBwbGllZCB0aGUgcGljawovLyB3aXRoIGBzZW5kKCJzZXRQbGF5YmFja1JhdGUiKWAgLSB0aGUgZW1i"
    "ZWRkZWQgcGxheWVyJ3MgY2hhbm5lbCAtIGFuZCBub3RoaW5nIGVsc2UuIFNvIHdpdGggYSBmaWxlIG9wZW4sIHRhcHBpbmcg"
    "MS41eAovLyBsaXQgdGhlIDEuNXggY2hpcCwgd3JvdGUgcHJlZnMuc3BlZWQgYW5kIGxlZnQgdGhlIGZpbGUgcnVubmluZyBh"
    "dCAxeCwgYW5kIHRoZSBhcHAgc2FpZCBub3RoaW5nLiBUaGUgY2FyZCBjbGFpbWVkIGEKLy8gc3BlZWQgdGhlIHZpZGVvIHdh"
    "cyBub3QgcGxheWluZyBhdC4KLy8KLy8gTWVhc3VyZWQgb24gdGhlIHBhZ2UgYSBwZXJzb24gZHJpdmVzOiB0aGUgZmlsZSdz"
    "IG93biByYXRlLCB0aGUgY2FyZCdzIGxpdCBjaGlwLCBhbmQgdGhlIGxvY2FsIGNhcmQncyByb3cuIFRoZSBzZWNvbmQKLy8g"
    "c2NlbmFyaW8gaXMgdGhlIGNvbnRyb2wgLSBhIGxpbmsgc3RpbGwgZ2V0cyBpdHMgc3BlZWQgdGhyb3VnaCB0aGUgcGxheWVy"
    "IC0gc28gYSBmaXggdGhhdCBvbmx5IGV2ZXIgd3JpdGVzIHRoZSBsb2NhbAovLyBlbGVtZW50IGNhbm5vdCBwYXNzIHRoaXMg"
    "Z3VhcmQuCmNvbnN0IGFzc2VydCA9IHJlcXVpcmUoJ25vZGU6YXNzZXJ0L3N0cmljdCcpOwpyZXF1aXJlKCcuL3JvdW5kNTM4"
    "LWhhcm5lc3MuY2pzJykoYXN5bmMgKHsgcCwgYm9vdCwgb3BlblNvdXJjZSB9KSA9PiB7CiAgY29uc3QgZmFrZSA9IHJlcXVp"
    "cmUoJy4vZmFrZS1wbGF5ZXItaWZyYW1lLmNqcycpOwogIGNvbnN0IHBsYXkgPSByZXF1aXJlKCcuL3BsYXktbGluay5janMn"
    "KTsKICBhd2FpdCBwLnNldFZpZXdwb3J0U2l6ZSh7IHdpZHRoOiAxMjgwLCBoZWlnaHQ6IDkwMCB9KTsKICBhd2FpdCBib290"
    "KCk7CiAgYXdhaXQgZmFrZS5pbnN0YWxsKHApOwoKICBjb25zdCByZWFkID0gKCkgPT4gcC5ldmFsdWF0ZSgoKSA9PiB7CiAg"
    "ICBjb25zdCBsaXQgPSAoaWQpID0+IFsuLi5kb2N1bWVudC5xdWVyeVNlbGVjdG9yQWxsKCcjJyArIGlkICsgJyAuY2hpcCcp"
    "XS5maWx0ZXIoKGMpID0+IGMuY2xhc3NMaXN0LmNvbnRhaW5zKCdhY3RpdmUnKSkubWFwKChjKSA9PiBjLmRhdGFzZXQudmFs"
    "dWUgfHwgYy50ZXh0Q29udGVudCk7CiAgICByZXR1cm4gewogICAgICByYXRlOiB3aW5kb3cubHBWaWRlbyA/IHdpbmRvdy5s"
    "cFZpZGVvLnBsYXliYWNrUmF0ZSA6IG51bGwsCiAgICAgIGNhcmQ6IGxpdCgnc3BlZWRDaGlwcycpLAogICAgICBsb2NhbFJv"
    "dzogbGl0KCdscFNwZWVkcycpLAogICAgICBwcmVmczogKCgpID0+IHsgdHJ5IHsgcmV0dXJuIEpTT04ucGFyc2UobG9jYWxT"
    "dG9yYWdlLmdldEl0ZW0oJ3ZwLXByZWZzLnYxJykgfHwgJ3t9Jykuc3BlZWQ7IH0gY2F0Y2ggKGUpIHsgcmV0dXJuICd1bnJl"
    "YWRhYmxlJzsgfSB9KSgpCiAgICB9OwogIH0pOwoKICBjb25zdCBvcGVuZWQgPSBhd2FpdCBvcGVuU291cmNlKCk7CiAgYXNz"
    "ZXJ0Lm9rKG9wZW5lZC5yZWFkeSA+PSAyLCAncHJlbWlzZTogYSBsb2NhbCBmaWxlIGlzIG9wZW4gYW5kIHJlYWRhYmxlOiAn"
    "ICsgSlNPTi5zdHJpbmdpZnkob3BlbmVkKSk7CiAgYXdhaXQgcC53YWl0Rm9yVGltZW91dCg2MDApOwogIGNvbnN0IGJlZm9y"
    "ZSA9IGF3YWl0IHJlYWQoKTsKICBhc3NlcnQuZXF1YWwoYmVmb3JlLnJhdGUsIDEsICdwcmVtaXNlOiB0aGUgZmlsZSBvcGVu"
    "cyBhdCAxeCwgaXQgb3BlbmVkIGF0ICcgKyBiZWZvcmUucmF0ZSk7CiAgYXNzZXJ0LmRlZXBFcXVhbChiZWZvcmUuY2FyZCwg"
    "WycxJ10sICdwcmVtaXNlOiBhbmQgdGhlIGNhcmQgc2hvd3MgMXggYXMgdGhlIHNwZWVkIGluIHVzZTogJyArIEpTT04uc3Ry"
    "aW5naWZ5KGJlZm9yZS5jYXJkKSk7CgogIC8vIDEuIGEgY2hpcCBpbiB0aGUgU3BlZWQgY2FyZAogIGNvbnN0IGNsaWNrZWQg"
    "PSBhd2FpdCBwLmV2YWx1YXRlKCgpID0+IHsKICAgIGNvbnN0IGMgPSBbLi4uZG9jdW1lbnQucXVlcnlTZWxlY3RvckFsbCgn"
    "I3NwZWVkQ2hpcHMgLmNoaXAnKV0uZmluZCgoeCkgPT4gU3RyaW5nKHguZGF0YXNldC52YWx1ZSkgPT09ICcxLjUnKTsKICAg"
    "IGlmICghYykgcmV0dXJuIGZhbHNlOwogICAgYy5jbGljaygpOyByZXR1cm4gdHJ1ZTsKICB9KTsKICBhc3NlcnQuZXF1YWwo"
    "Y2xpY2tlZCwgdHJ1ZSwgJ3ByZW1pc2U6IHRoZSBjYXJkIGhhcyBhIDEuNXggY2hpcCB0byBwcmVzcycpOwogIGF3YWl0IHAu"
    "d2FpdEZvclRpbWVvdXQoNTAwKTsKICBjb25zdCBhZnRlckNoaXAgPSBhd2FpdCByZWFkKCk7CiAgYXNzZXJ0LmRlZXBFcXVh"
    "bChhZnRlckNoaXAuY2FyZCwgWycxLjUnXSwgJ3RoZSBjYXJkIGxpZ2h0cyB0aGUgc3BlZWQgdGhlIHBlcnNvbiBqdXN0IHBp"
    "Y2tlZDogJyArIEpTT04uc3RyaW5naWZ5KGFmdGVyQ2hpcC5jYXJkKSk7CiAgYXNzZXJ0LmVxdWFsKGFmdGVyQ2hpcC5yYXRl"
    "LCAxLjUsICd0aGUgZmlsZSBwbGF5cyBhdCB0aGUgc3BlZWQgdGhlIGNhcmQgc2hvd3MgLSB0aGUgY2FyZCBzYWlkIDEuNXgg"
    "YW5kIHRoZSBmaWxlIHJhbiBhdCAnICsgYWZ0ZXJDaGlwLnJhdGUgKyAneCcpOwogIGFzc2VydC5kZWVwRXF1YWwoYWZ0ZXJD"
    "aGlwLmxvY2FsUm93LCBbJzEuNXgnXSwgJ2FuZCB0aGUgbG9jYWwgY2FyZFwncyBvd24gcm93IGFncmVlcyB3aXRoIGl0OiAn"
    "ICsgSlNPTi5zdHJpbmdpZnkoYWZ0ZXJDaGlwLmxvY2FsUm93KSk7CgogIC8vIDIuIHRoZSBjYXJkJ3MgY3VzdG9tIHNwZWVk"
    "IGJveAogIGF3YWl0IHAuZXZhbHVhdGUoKCkgPT4geyBjb25zdCBpID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ3NwZWVk"
    "Q3VzdG9tJyk7IGkudmFsdWUgPSAnMC43NSc7IGkuZGlzcGF0Y2hFdmVudChuZXcgRXZlbnQoJ2lucHV0JywgeyBidWJibGVz"
    "OiB0cnVlIH0pKTsgfSk7CiAgYXdhaXQgcC5jbGljaygnI3NwZWVkQ3VzdG9tR28nKTsKICBhd2FpdCBwLndhaXRGb3JUaW1l"
    "b3V0KDUwMCk7CiAgY29uc3QgYWZ0ZXJDdXN0b20gPSBhd2FpdCByZWFkKCk7CiAgYXNzZXJ0LmVxdWFsKGFmdGVyQ3VzdG9t"
    "LnJhdGUsIDAuNzUsICdhIGN1c3RvbSBzcGVlZCB0eXBlZCBpbnRvIHRoZSBjYXJkIHJlYWNoZXMgdGhlIGZpbGUgdG9vIC0g"
    "aXQgdHlwZWQgMC43NSBhbmQgdGhlIGZpbGUgcmFuIGF0ICcgKyBhZnRlckN1c3RvbS5yYXRlICsgJ3gnKTsKICBhc3NlcnQu"
    "ZGVlcEVxdWFsKGFmdGVyQ3VzdG9tLmNhcmQsIFsnMC43NSddLCAnYW5kIHRoZSBjYXJkIGxpZ2h0cyBpdDogJyArIEpTT04u"
    "c3RyaW5naWZ5KGFmdGVyQ3VzdG9tLmNhcmQpKTsKCiAgLy8gMy4gdGhlIGNvbnRyb2w6IGEgbGluayBzdGlsbCBnZXRzIGl0"
    "cyBzcGVlZCB0aHJvdWdoIHRoZSBwbGF5ZXIKICBhd2FpdCBwbGF5LnBsYXlMaW5rKHAsIHsgaW5zdGFsbGVkOiB0cnVlLCB1"
    "cmw6ICdodHRwczovL3d3dy55b3V0dWJlLmNvbS93YXRjaD92PWVlZWVlZWVlZWVlJyB9KTsKICBhd2FpdCBwLndhaXRGb3JU"
    "aW1lb3V0KDEyMDApOwogIGF3YWl0IHAuZXZhbHVhdGUoKCkgPT4geyBjb25zdCBjID0gWy4uLmRvY3VtZW50LnF1ZXJ5U2Vs"
    "ZWN0b3JBbGwoJyNzcGVlZENoaXBzIC5jaGlwJyldLmZpbmQoKHgpID0+IFN0cmluZyh4LmRhdGFzZXQudmFsdWUpID09PSAn"
    "MS43NScpOyBpZiAoYykgYy5jbGljaygpOyB9KTsKICBhd2FpdCBwLndhaXRGb3JUaW1lb3V0KDgwMCk7CiAgY29uc3Qgc3Qg"
    "PSBhd2FpdCBmYWtlLnBsYXllckZyYW1lKHApLmV2YWx1YXRlKCgpID0+IHdpbmRvdy5fX2Zha2VTdGF0ZSk7CiAgYXNzZXJ0"
    "LmVxdWFsKHN0LnJhdGUsIDEuNzUsICdhIGxpbmsgcGxheXMgYXQgdGhlIHNwZWVkIHRoZSBjYXJkIHNob3dzOiB0aGUgY2Fy"
    "ZCBzYWlkIDEuNzV4IGFuZCB0aGUgcGxheWVyIHdhcyB0b2xkICcgKyBzdC5yYXRlICsgJ3gnKTsKICBjb25zb2xlLmxvZygn"
    "UEFTUyB0aGUgU3BlZWQgY2FyZCByZWFjaGVzIHRoZSBmaWxlIHRoYXQgaXMgcGxheWluZyAoJyArIGFmdGVyQ2hpcC5yYXRl"
    "ICsgJ3gsIHRoZW4gJyArIGFmdGVyQ3VzdG9tLnJhdGUgKyAneCkgYW5kIHN0aWxsIHJlYWNoZXMgYSBsaW5rICgnICsgc3Qu"
    "cmF0ZSArICd4KScpOwp9KS5jYXRjaCgoZSkgPT4geyBjb25zb2xlLmVycm9yKGUpOyBwcm9jZXNzLmV4aXRDb2RlID0gMTsg"
    "fSk7Cg=="
)

ANCHOR = """  function markActive(container, value) {
    Array.prototype.forEach.call(container.children, function (chip) {
      var on = chip.dataset.value === String(value);
      chip.classList.toggle("active", on);
      chip.setAttribute("aria-pressed", on ? "true" : "false");
    });
  }
"""

HELPER = """
  // Round {N} (w28): the Speed card is the app's speed setting - round 9714 made it the speed a local file opens at -
  // but every control in it applied the pick with send("setPlaybackRate") and nothing else. With a file open, tapping
  // 1.5x lit the chip, wrote prefs.speed and left the file running at 1x, and nothing said so: the card claimed a speed
  // the video was not playing at. One setter now applies the card's pick to whichever source is playing - the player it
  // already reached, and the file when the file is the source (through the local card's own setter, so that card's row,
  // its saved rate and the per-file memory follow the same number).
  function vpCardSpeed(s) {
    var n = Number(s);
    if (!(n > 0)) return;
    prefs.speed = n; savePrefs(); send("setPlaybackRate", [n]); markActive(speedChips, String(n));
    if (window.__vpSourceLocal12980 === true) {
      var lv = window.lpVideo;
      if (lv && (lv.currentSrc || lv.src) && Math.abs((lv.playbackRate || 1) - n) > 0.001) {
        if (typeof window.__vpSetRate3364 === "function") window.__vpSetRate3364(n); else lv.playbackRate = n;
      }
    }
  }
"""

EDITS = [
    ("the chip row",
     'return; } prefs.speed = s; savePrefs(); send("setPlaybackRate", [s]); markActive(speedChips, String(s)); });',
     'return; } vpCardSpeed(s); });'),
    ("the finder row that clicks a chip",
     'if (chip) chip.click(); else { prefs.speed = s; savePrefs(); send("setPlaybackRate", [s]); markActive(speedChips, String(s)); }',
     'if (chip) chip.click(); else vpCardSpeed(s);'),
    ("the custom speed box",
     '      prefs.speed = v; savePrefs(); send("setPlaybackRate", [v]); markActive(speedChips, String(v));\n',
     '      vpCardSpeed(v);\n'),
    ("the keyboard speed step",
     'if (SPEEDS.indexOf(v) >= 0 && v !== cur) { prefs.speed = v; savePrefs(); send("setPlaybackRate", [v]); markActive(speedChips, String(v)); }',
     'if (SPEEDS.indexOf(v) >= 0 && v !== cur) vpCardSpeed(v);'),
    ("the step up/down buttons",
     'prefs.speed = v2; savePrefs(); send("setPlaybackRate", [v2]); markActive(speedChips, String(v2));',
     'vpCardSpeed(v2);'),
]

NOTE = '## Round {{N}} (w28): the Speed card\'s speed reaches the file that is playing\n\nThis lane\'s seam is playback settings truth - speed, quality, captions and volume - measured as five questions: does\nchanging a setting change the video, does it come back after a reload, does the label match the state, does changing the\nvideo leak it, and when a setting cannot apply to this video does the app stay quiet or say so.\n\n**Measured on the booted page first, with the fake player and with a local file.** The four per-channel memories behave\nas rounds 9836-9838 left them: a channel speed, volume and captions apply on their channel and are put back on a channel\nwith no entry; a quality is a fresh player per link, so nothing carries; a reload brings speed, volume and CC back, and\nthe chips name what is on. What did not behave is the Speed card over a local file.\n\n**The defect.** With a file open, every control in the Speed card applied the pick with `send("setPlaybackRate", ...)` -\nthe embedded player\'s channel - and nothing else. Measured: tapping 1.5x lit the 1.5x chip, wrote `prefs.speed` 1.5, and\n`lpVideo.playbackRate` stayed 1. The card claimed a speed the file was not playing at, and the app said nothing. Round\n9714 had already made this same setting the speed a local file opens at ("a default for every player, not just the\nembedded one"), so the card\'s own promise was going one way only: on open, never while playing.\n\n**The fix.** One setter, `vpCardSpeed`, beside `markActive` in app-1. It writes `prefs.speed`, sends to the player, lights\nthe card\'s chip, and - when `window.__vpSourceLocal12980` is true and the local element holds a source - applies the rate\nthrough the local card\'s own setter (`__vpSetRate3364`), so that card\'s row, its saved rate and the per-file memory follow\nthe same number instead of becoming a third answer. Five call sites route through it: the chip row, the finder row that\nclicks a chip, the custom speed box, the +/- steps and the keyboard step.\n\n`window.__vpSourceLocal12980` is the app\'s own answer to "is the file the source": set on `vp-local-playing` and\n`vp-local-video-ready`, cleared on `vp-youtube-selected`. A link therefore still gets its speed through the player, and\nthe guard measures that direction too so a fix that only ever writes the local element cannot pass.\n\n**What this round did not change, and why.** The other direction is still asymmetric: the local card\'s own 1.5x moves the\nfile and its row but not the global card, because that control is the file\'s speed while `prefs.speed` is the default a\nfile opens at (round 9717: the per-file memory beats the default). Making the local row write the default would break\n9717\'s measured step, so the asymmetry stays and is written down here rather than papered over.\n\n**Seen in the same probe and not fixed.** On a local file, tapping 1080p in the Quality card lights the chip and nothing\nelse happens, and nothing is said; the CC chip says "CC on" over a file with no captions, and nothing is said. Both cards\nbelong to the embedded player and a file has no quality to choose, so whether they should speak is a wording decision\nthis round did not take - recorded so the next lane does not read the silence as unmeasured.\n\n**Traps for the next lane.** The Speed card\'s controls are five, not one: the chip row, the finder\'s own path that clicks\na chip or writes the speed when there is none, the custom box, the +/- steps and the keyboard step all wrote\n`prefs.speed` themselves. A guard that drives only the chip row measures one fifth of the promise. And `send()` is not\nthe app\'s speed setter - it is the player\'s channel; the local element has its own setter in app-3, and only that one\nkeeps the local row and the saved rate in step.\n'


def add_index_row(note_path):
    """One row for this lane, and its section count taken from the file itself."""
    idx = 'docs/lane-notes.md'
    text = open(idx, encoding='utf8').read()
    if '](lane-notes/w28.md)' in text:
        return 'index row already there'
    count = sum(1 for line in open(note_path, encoding='utf8') if line.startswith('## '))
    row = ('| [w28.md](lane-notes/w28.md) | %d | Playback settings truth: whether the Speed card reaches the file that '
           'is playing, what the local speed setter owns, and the four card controls that wrote the preference themselves. |' % count)
    lines = text.split('\n')
    last = max(i for i, l in enumerate(lines) if l.startswith('|'))
    lines.insert(last + 1, row)
    open(idx, 'w', encoding='utf8').write('\n'.join(lines))
    return 'index row added with %d section(s)' % count


def main():
    if len(sys.argv) < 3:
        print('usage: apply.py <old app-1 bundle> <round number>')
        return 2
    old, num = sys.argv[1], sys.argv[2]

    guard = base64.b64decode(GUARD_B64).decode('utf8')
    if 'speedChips' not in guard or 'lpVideo' not in guard:
        print('apply: the guard payload does not look like the guard')
        return 2
    open(GUARD, 'w', encoding='utf8').write(guard)
    print('apply: wrote ' + GUARD)

    if not os.path.exists(old):
        print('apply: REFUSED - no bundle named ' + old + ' in this tree')
        return 3
    src = open(old, encoding='utf8').read()
    if 'function vpCardSpeed(s)' in src:
        print('apply: the bundle already carries vpCardSpeed')
    else:
        if src.count(ANCHOR) != 1:
            print('apply: REFUSED - markActive is not where this round says (%d)' % src.count(ANCHOR))
            return 3
        for name, anchor, _new in EDITS:
            c = src.count(anchor)
            print('apply: %-36s %dx' % (name, c))
            if c != 1:
                print('apply: REFUSED - expected exactly one occurrence of ' + name)
                return 3
        src = src.replace(ANCHOR, ANCHOR + HELPER.replace('{N}', num))
        for _name, anchor, new in EDITS:
            src = src.replace(anchor, new)
        open(old, 'w', encoding='utf8').write(src)
        print('apply: the Speed card now applies its speed to the source that is playing')

    note = 'docs/lane-notes/w28.md'
    if not os.path.exists(note):
        open(note, 'w', encoding='utf8').write(NOTE.replace('{{N}}', num))
        print('apply: wrote ' + note)
    print('apply: ' + add_index_row(note))
    return 0


if __name__ == '__main__':
    sys.exit(main())

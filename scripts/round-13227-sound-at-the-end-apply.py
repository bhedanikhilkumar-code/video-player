#!/usr/bin/env python3
# Round NNNNN (w11): a short file whose sound this browser cannot decode ends before the rule that would have said so.
import sys

ROUND = '13227'

OLD = """  vid.addEventListener("emptied", function () { silentFor = ""; });"""

NEW = """  // Round ROUNDNUM (w11): the rule above only fires while the file is playing past 3 s, and the app answers a file that
  // ends with "Finished - press play to watch again." over whatever the status line said - so the sound fact was lost
  // twice over: a clip shorter than 3 s never had it, and a longer one had it for a moment and then lost it at the end.
  // Measured on the tip: a 3 s H.264 + AC-3 .mkv plays, decodes 0 audio bytes, and ends saying only "Finished"; a 6 s
  // file with the same audio says "No sound: this file's audio is AC-3..." while it plays and "Finished" once it ends.
  // The same test runs when the file ends - it has decoded everything it was going to decode - and a codec already
  // named for this source is named again rather than looked up twice. info.audio is what keeps a file with no sound
  // track at all (a silent video) from being accused.
  var silentCodec = "";
  vid.addEventListener("ended", async function () {
    var src = vid.currentSrc || vid.getAttribute("src") || "";
    if (!src || vid.muted || vid.volume === 0) return;
    if (typeof vid.webkitAudioDecodedByteCount !== "number" || vid.webkitAudioDecodedByteCount > 0) return;
    if (silentFor === src && silentCodec) { say5573(SILENT, { codec: silentCodec }); return; }
    silentFor = src;
    try {
      var info = await window.vpSniffMedia(await (await fetch(src)).blob());
      if (!info.audio || (vid.currentSrc || vid.getAttribute("src") || "") !== src || vid.webkitAudioDecodedByteCount !== 0) return;
      silentCodec = info.audio;
      say5573(SILENT, { codec: info.audio });
    } catch (e) {}
  });
  vid.addEventListener("emptied", function () { silentFor = ""; silentCodec = ""; });"""


def apply(path):
    with open(path, encoding='utf8') as fh:
        s = fh.read()
    if 'Round ' + ROUND + ' (w11): the rule above only fires' in s:
        print('apply: already applied')
        return 0
    if s.count(OLD) != 1:
        print('apply: index.html has %d emptied anchors, expected 1' % s.count(OLD))
        return 2
    with open(path, 'w', encoding='utf8') as fh:
        fh.write(s.replace(OLD, NEW.replace('ROUNDNUM', ROUND)))
    print('apply: the sound is named when the file ends too')
    return 0


if __name__ == '__main__':
    sys.exit(apply(sys.argv[1] if len(sys.argv) > 1 else 'index.html'))

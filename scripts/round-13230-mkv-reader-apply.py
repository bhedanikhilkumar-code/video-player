#!/usr/bin/env python3
# Round 13230 (w11): the Matroska reader - hand back HEVC NAL units and the track's CodecPrivate from a real .mkv, with
# no decoder anywhere. The parameter sets are the reason this is its own piece: Matroska keeps VPS/SPS/PPS in the track's
# CodecPrivate (an hvcC box), not in the stream, so a decoder handed only frame data could never be configured.
import sys

ROUND = '13230'
ANCHOR = '</body>'

BLOCK = r'''<script id="roundROUNDNUM-mkv-reader">
/* Round ROUNDNUM (w11): a Matroska reader, so the app can hand an elementary HEVC stream to a decoder when it has one.
   Measured on this box with real files: the first frame of an HEVC .mkv is an IDR (NAL type 20) and carries no parameter
   sets, because Matroska keeps VPS/SPS/PPS in the track's CodecPrivate hvcC box. A decoder given only the frames could
   never be configured, which is why this returns the CodecPrivate with them. No decoder, no dependency: an EBML walk. */
(function () {
  "use strict";
  var MASTER = { 0x1A45DFA3: 1, 0x18538067: 1, 0x1654AE6B: 1, 0xAE: 1, 0xE0: 1, 0x1F43B675: 1, 0xA0: 1, 0xE1: 1 };
  function vint(b, i, keep) {
    if (i >= b.length) return null;
    var first = b[i];
    if (first === 0) return null;
    var len = 1, mask = 0x80;
    while (!(first & mask)) { len += 1; mask >>= 1; if (len > 8) return null; }
    var val = keep ? first : (first & (mask - 1));
    for (var k = 1; k < len; k++) {
      if (i + k >= b.length) return null;
      val = val * 256 + b[i + k];
    }
    return { val: val, len: len };
  }
  function walk(b, start, end, out) {
    var i = start;
    while (i < end) {
      var id = vint(b, i, true);
      if (!id) return;
      var size = vint(b, i + id.len);
      if (!size) return;
      var body = i + id.len + size.len;
      var next = Math.min(body + size.val, end);
      out.push({ id: id.val, start: body, end: next });
      if (MASTER[id.val]) walk(b, body, next, out);
      if (!size.val) return;
      i = body + size.val;
    }
  }
  function text(b, e) {
    var s = "";
    for (var i = e.start; i < e.end; i++) { if (!b[i]) break; s += String.fromCharCode(b[i]); }
    return s;
  }
  // CodecPrivate lives inside the TrackEntry that carries the video CodecID. The reader keeps the pair together.
  function tracks(b, all) {
    var out = [];
    for (var i = 0; i < all.length; i++) {
      if (all[i].id !== 0xAE) continue;
      var entry = { start: all[i].start, end: all[i].end, codec: "", private: null };
      for (var j = 0; j < all.length; j++) {
        var e = all[j];
        if (e.start < entry.start || e.end > entry.end) continue;
        if (e.id === 0x86) entry.codec = text(b, e);
        if (e.id === 0x63A2) entry.private = b.slice(e.start, e.end);
      }
      out.push(entry);
    }
    return out;
  }
  window.vpMkvRead = async function (blob) {
    var b = new Uint8Array(await blob.arrayBuffer());
    var all = [];
    walk(b, 0, b.length, all);
    var t = tracks(b, all);
    var frames = [], laced = 0;
    for (var i = 0; i < all.length; i++) {
      if (all[i].id !== 0xA3) continue;
      var tr = vint(b, all[i].start, false);
      if (!tr) continue;
      var q = all[i].start + tr.len;
      if (q + 3 > b.length) continue;
      var ts = ((b[q] << 8 | b[q + 1]) << 16) >> 16;
      var flags = b[q + 2];
      if (flags & 0x06) { laced += 1; continue; }
      frames.push({ track: tr.val, ts: ts, data: b.slice(q + 3, all[i].end) });
    }
    var video = null;
    for (var k = 0; k < t.length; k++) if (/HEVC|AVC/.test(t[k].codec)) { video = t[k]; break; }
    return { tracks: t, frames: frames, laced: laced, video: video,
             codecs: t.map(function (x) { return x.codec; }) };
  };
  // The parameter sets a decoder needs, read out of the hvcC box: numOfArrays at byte 22, then each array's NAL units.
  window.vpMkvParamSets = function (hvcC) {
    if (!hvcC || hvcC.length < 23) return [];
    var n = hvcC[22], pos = 23, out = [];
    for (var a = 0; a < n && pos + 3 <= hvcC.length; a++) {
      var count = (hvcC[pos + 1] << 8) | hvcC[pos + 2];
      pos += 3;
      for (var c = 0; c < count && pos + 2 <= hvcC.length; c++) {
        var len = (hvcC[pos] << 8) | hvcC[pos + 1];
        pos += 2;
        if (pos + len > hvcC.length) break;
        out.push({ type: (hvcC[pos] >> 1) & 0x3f, data: hvcC.slice(pos, pos + len) });
        pos += len;
      }
    }
    return out;
  };
})();
</script>
'''.replace('ROUNDNUM', ROUND)


def apply(path):
    with open(path, encoding='utf8') as fh:
        s = fh.read()
    if 'round' + ROUND + '-mkv-reader' in s:
        print('apply: already applied')
        return 0
    if s.count(ANCHOR) != 1:
        print('apply: index.html has %d </body> anchors, expected 1' % s.count(ANCHOR))
        return 2
    with open(path, 'w', encoding='utf8') as fh:
        fh.write(s.replace(ANCHOR, BLOCK + ANCHOR))
    print('apply: the Matroska reader is in the page')
    return 0


if __name__ == '__main__':
    sys.exit(apply(sys.argv[1] if len(sys.argv) > 1 else 'index.html'))

#!/usr/bin/env python3
# Round 13218 (w11): a video whose container the app does not know is called "This file is not a video or audio file".
# Measured on 59025cfd through the app's own file input: .wmv (ASF), .flv and .vob (MPEG-PS) all get that sentence, while
# .avi already gets the sentence that names the container and says what to convert to. Two places decide it, and both
# looked at a list that stops at AVI: app-3's first-bytes media test (which is what raises the not-media flag) and the
# page's own sniffer plus the branch that chooses the named-container sentence.
import glob
import sys

ROUND = '13218'

APP3_OLD = '''          var isMedia = /^(RIFF|OggS|fLaC|ID3)/.test(s16) || s16.slice(4, 8) === "ftyp" ||
            (b[0] === 0x1A && b[1] === 0x45 && b[2] === 0xDF && b[3] === 0xA3) ||
            (b[0] === 0xFF && (b[1] & 0xE0) === 0xE0);'''
APP3_NEW = '''          var isMedia = /^(RIFF|OggS|fLaC|ID3)/.test(s16) || s16.slice(4, 8) === "ftyp" ||
            (b[0] === 0x1A && b[1] === 0x45 && b[2] === 0xDF && b[3] === 0xA3) ||
            (b[0] === 0xFF && (b[1] & 0xE0) === 0xE0) ||
            // Round ROUNDNUM (w11): three video containers that were not on this list, so a .wmv, a .flv and a .vob were
            // told they were "not a video or audio file" - a false sentence that blames the person who chose the file and
            // hides the one that names the container. ASF/WMV's GUID, FLV's "FLV", MPEG-PS's pack start code.
            (b[0] === 0x30 && b[1] === 0x26 && b[2] === 0xB2 && b[3] === 0x75) ||
            (b[0] === 0x46 && b[1] === 0x4C && b[2] === 0x56) ||
            (b[0] === 0x00 && b[1] === 0x00 && b[2] === 0x01 && b[3] === 0xBA);'''

HTML_OLD = '''      } else if (head.length >= 12 && fourcc(head, 0) === "RIFF" && fourcc(head, 8) === "AVI ") out.kind = "AVI";'''
HTML_NEW = '''      } else if (head.length >= 12 && fourcc(head, 0) === "RIFF" && fourcc(head, 8) === "AVI ") out.kind = "AVI";
      // Round ROUNDNUM (w11): the same three containers, named here so the failure can say which one it is.
      else if (head.length >= 16 && head[0] === 0x30 && head[1] === 0x26 && head[2] === 0xb2 && head[3] === 0x75) out.kind = "WMV";
      else if (head.length >= 3 && head[0] === 0x46 && head[1] === 0x4C && head[2] === 0x56) out.kind = "FLV";
      else if (head.length >= 4 && head[0] === 0 && head[1] === 0 && head[2] === 1 && head[3] === 0xba) out.kind = "MPEG";'''

KIND_OLD = '''      else if (info.kind === "MKV" || info.kind === "AVI") say5573(KIND, { kind: info.kind });'''
KIND_NEW = '''      else if (["MKV", "AVI", "WMV", "FLV", "MPEG"].indexOf(info.kind) >= 0) say5573(KIND, { kind: info.kind });'''


def edit(path, old, new, label):
    with open(path, encoding='utf8') as fh:
        s = fh.read()
    if new.replace('ROUNDNUM', ROUND) in s:
        print('apply: %s already applied' % label)
        return 0
    if s.count(old) != 1:
        print('apply: %s has %d anchors, expected 1' % (label, s.count(old)))
        return 2
    with open(path, 'w', encoding='utf8') as fh:
        fh.write(s.replace(old, new.replace('ROUNDNUM', ROUND)))
    print('apply: %s done' % label)
    return 0


if __name__ == '__main__':
    app3 = sys.argv[1] if len(sys.argv) > 1 else (glob.glob('app-3.*.js') or [''])[0]
    if not app3:
        print('apply: no app-3 bundle in the tree')
        sys.exit(3)
    for rc in (edit(app3, APP3_OLD, APP3_NEW, 'the first-bytes media test'),
               edit('index.html', HTML_OLD, HTML_NEW, 'the sniffer signatures'),
               edit('index.html', KIND_OLD, KIND_NEW, 'the named-container sentence')):
        if rc:
            sys.exit(rc)

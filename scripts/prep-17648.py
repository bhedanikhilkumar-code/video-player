#!/usr/bin/env python3
"""Round: a note that has a line of dashes survives the notes file round trip."""
import io, os, re, subprocess, sys

HELPERS = '''  /* Round 17648 (w9-notes): the notes file joins its blocks with a line of dashes and the importer splits on any line
     of four or more, so a note whose own text had such a line was cut in two on the way back in - measured with the
     app's own parser: "line one\\n----\\nline two" came back as "line one". A line of dashes, and a leading backslash, are
     escaped on the way out and unescaped on the way in; a file written before this change carries no escapes and reads
     exactly as it did. */
  window.__vpNoteEscW9 = function (t) {
    return String(t == null ? "" : t).split("\\n").map(function (ln) {
      return /^\\s*-{4,}\\s*$/.test(ln) || ln.charAt(0) === "\\\\" ? "\\\\" + ln : ln;
    }).join("\\n");
  }
  window.__vpNoteUnescW9 = function (t) {
    return String(t == null ? "" : t).split("\\n").map(function (ln) {
      return ln.charAt(0) === "\\\\" ? ln.slice(1) : ln;
    }).join("\\n");
  }
'''

def main():
    tracked = subprocess.run(['git', 'ls-files', 'app-1.*.js'], capture_output=True, text=True).stdout.split()
    cands = [n for n in tracked if re.match(r'app-1\.[a-z0-9]+\.js$', n)]
    if not cands:
        sys.exit('no app-1 bundle')
    b = cands[0]
    s = io.open(b, encoding='utf-8').read()
    changed = 0

    # 1) helpers, inserted once, just before the notes text-file chip block
    anchor = '    var nb = $("noteTxtBtn");'
    if 'window.__vpNoteEscW9 = function (t) {' not in s:
        assert s.count(anchor) == 1, 'helper anchor %d' % s.count(anchor)
        s = s.replace(anchor, HELPERS + anchor)
        changed += 1

    # 2) escape on the two exports that join blocks with the separator
    old_file = 'notes[id].trim(); }).join("\\n\\n----\\n\\n") + "\\n", "video-player-notes.txt"'
    new_file = 'window.__vpNoteEscW9(notes[id].trim()); }).join("\\n\\n----\\n\\n") + "\\n", "video-player-notes.txt"'
    if s.count(old_file) == 1:
        s = s.replace(old_file, new_file); changed += 1
    else:
        assert new_file in s, 'file export anchor %d' % s.count(old_file)

    old_copy = 'var text = ids.map(function (id) { return (titleFor(id) || id) + "\\nhttps://youtu.be/" + id + "\\n" + notes[id].trim(); }).join("\\n\\n----\\n\\n") + "\\n";'
    new_copy = 'var text = ids.map(function (id) { return (titleFor(id) || id) + "\\nhttps://youtu.be/" + id + "\\n" + window.__vpNoteEscW9(notes[id].trim()); }).join("\\n\\n----\\n\\n") + "\\n";'
    if s.count(old_copy) == 1:
        s = s.replace(old_copy, new_copy); changed += 1
    else:
        assert new_copy in s, 'copy export anchor %d' % s.count(old_copy)

    # 3) unescape on the way in
    old_parse = 'if (m && m[2].trim()) out.push({ id: m[1], note: m[2].trim().slice(0, 600) });'
    new_parse = 'if (m && m[2].trim()) out.push({ id: m[1], note: window.__vpNoteUnescW9(m[2].trim()).slice(0, 600) });'
    if s.count(old_parse) == 1:
        s = s.replace(old_parse, new_parse); changed += 1
    else:
        assert new_parse in s, 'parse anchor %d' % s.count(old_parse)

    if changed == 0:
        print('already applied')
    io.open(b, 'w', encoding='utf-8', newline='').write(s)
    out = subprocess.run(['node', 'scripts/vp-relink.cjs', b], capture_output=True, text=True)
    sys.stderr.write((out.stdout or '')[-300:] + (out.stderr or '')[-300:])
    if out.returncode != 0:
        sys.exit('relink failed rc=%d' % out.returncode)
    new = None
    for name in sorted(os.listdir('.')):
        if re.match(r'app-1\.[a-z0-9]+\.js$', name) and name != b:
            new = name
    print('bundle %s -> %s' % (b, new or b))

main()

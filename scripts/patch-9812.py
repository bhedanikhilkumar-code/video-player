# Round 9812 (moments/notes/lyrics lane): a single note and a single set of lyrics claim the clear only when the
# device took it.
#
# The Note card's Clear and the Lyrics card's Clear lyrics both emptied the box, wrote, and then said the thing was
# cleared without reading what the write answered. On a device that refused the write the store kept the words - and
# the lyrics came straight back into the box under "Lyrics cleared", because the round-467 merge helper returns the
# stored value on a refusal. Round 9322 gave the Clear-all chip this reading; these two single-item clears were left
# behind. The two flush functions now return what the store answered, and each clear reads it: a refusal puts the words
# back, offers no Undo for a clear that did not happen, and says the app's one refusal sentence (round 9445).
#
# The app's first bundle is content-hashed (sha1 of its bytes, first 10 hex), so this renames it and repoints index.html
# the way round 9811 did. Run it after `git reset --hard origin/main`, then run
# tests/round9812-a-clear-claims-the-clear.browser.cjs. Every replacement asserts it matched exactly once, so a base
# that has moved under one of them stops here instead of shipping a silent no-op.
import glob
import hashlib
import io
import os
import re
import sys

LONG = 'T("Could not save: browser storage is full or blocked. Your latest changes may be lost - export a backup.")'

EDITS = []

# 1. noteFlush reports what the store answered.
EDITS.append((
    '''    if (st) st.textContent = T(stored ? "Note saved" : "Not saved - export a backup before closing.");
  }''',
    '''    if (st) st.textContent = T(stored ? "Note saved" : "Not saved - export a backup before closing.");
    return stored; // Round 9812: a caller that claims something about this write can read what the store answered.
  }''',
))

# 2. The Note card's Clear reads its write.
EDITS.append((
    '''    $("noteClearBtn").addEventListener("click", function () {
      var id = noteShown, old = b.value; if (!id || !old.trim()) return;
      b.value = ""; noteFlush(); renderNotes();
      toastUndo(T("Note cleared"), function () {''',
    '''    $("noteClearBtn").addEventListener("click", function () {
      var id = noteShown, old = b.value; if (!id || !old.trim()) return;
      b.value = "";
      var okClear9812 = noteFlush();
      // Round 9812: the clear said "Note cleared" over a write the device refused - the box emptied, the store kept
      // the note, and the next reload brought it back under a note that said it was gone. The clear reads its own
      // write now: a refusal puts the note back on screen, offers no Undo for a clear that did not happen, and says
      // why in the app's one refusal sentence.
      if (okClear9812 === false) {
        notes[id] = old; noteShown = id; renderNotes();
        window.toastFail9064(%s);
        return;
      }
      renderNotes();
      toastUndo(T("Note cleared"), function () {''' % LONG,
))

# 3. lyricsFlush reports what the store answered.
EDITS.append((
    '''    var st2 = $("lyricsStatus"); if (st2) st2.textContent = T(stored ? "Lyrics saved" : "Not saved - export a backup before closing.");
    lyrForId = null; lyricsPaintBtns(); lyricsPaintOv();
  }''',
    '''    var st2 = $("lyricsStatus"); if (st2) st2.textContent = T(stored ? "Lyrics saved" : "Not saved - export a backup before closing.");
    lyrForId = null; lyricsPaintBtns(); lyricsPaintOv();
    return stored; // Round 9812: a caller that claims something about this write can read what the store answered.
  }''',
))

# 4. The Lyrics card's Clear lyrics reads its write.
EDITS.append((
    '''      var id = lyricsShown, old = b.value; if (!id || !old.trim()) return;
      b.value = ""; lyricsFlush(); renderLyrics();
      toastUndo(T("Lyrics cleared"), function () {''',
    '''      var id = lyricsShown, old = b.value; if (!id || !old.trim()) return;
      b.value = "";
      var okClear9812 = lyricsFlush();
      // Round 9812: same claim, same card shape one section up - "Lyrics cleared" went up while the words were still
      // in the store and back in the box. The clear reads its write: a refusal leaves the words where they are, offers
      // no Undo, and names the refusal.
      if (okClear9812 === false) {
        renderLyrics();
        window.toastFail9064(%s);
        return;
      }
      renderLyrics();
      toastUndo(T("Lyrics cleared"), function () {''' % LONG,
))


def main():
    page = io.open("index.html", encoding="utf-8").read()
    m = re.search(r'src="(app-1\.[0-9a-f]{10}\.js)"', page)
    if not m:
        print("index.html names no app-1 bundle", file=sys.stderr)
        return 1
    old_name = m.group(1)
    text = io.open(old_name, encoding="utf-8").read()
    for n, (old, new) in enumerate(EDITS, 1):
        if text.count(new) == 1 and text.count(old) == 0:
            print("edit %d: already applied" % n)
            continue
        if text.count(old) != 1:
            print("edit %d: expected exactly one match, found %d - the base has moved" % (n, text.count(old)),
                  file=sys.stderr)
            return 1
        text = text.replace(old, new, 1)
        print("edit %d: applied" % n)
    io.open(old_name, "w", encoding="utf-8").write(text)
    new_name = "app-1." + hashlib.sha1(text.encode("utf-8")).hexdigest()[:10] + ".js"
    if new_name != old_name:
        os.rename(old_name, new_name)
        page = page.replace(old_name, new_name)
        io.open("index.html", "w", encoding="utf-8").write(page)
        print("bundle renamed %s -> %s" % (old_name, new_name))
    else:
        print("bundle name unchanged: %s" % old_name)
    return 0


if __name__ == "__main__":
    sys.exit(main())

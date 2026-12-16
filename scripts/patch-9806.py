# Round 9806 (moments/notes/lyrics lane): a single note and a single set of lyrics claim the clear only when the
# device took it.
#
# The Note card's Clear and the Lyrics card's Clear lyrics both emptied the box, wrote, and then said the thing was
# cleared without reading what the write answered. On a device that refused the write the store kept the words - and
# the lyrics came straight back into the box under "Lyrics cleared", because the round-467 merge helper returns the
# stored value on a refusal. Round 9322 gave the Clear-all chip this reading; these two single-item clears were left
# behind. The two flush functions now return what the store answered, and each clear reads it: a refusal puts the words
# back, offers no Undo for a clear that did not happen, and says the app's one refusal sentence (round 9445).
#
# Apply this to the worktree after `git reset --hard origin/main`, then run
# tests/round9806-a-clear-claims-the-clear.browser.cjs. Every replacement asserts it matched exactly once, so a base
# that has moved under one of them stops here instead of shipping a silent no-op.
import io
import sys

PATH = "app-1.c6a6457d64.js"
LONG = 'T("Could not save: browser storage is full or blocked. Your latest changes may be lost - export a backup.")'

EDITS = []

# 1. noteFlush reports what the store answered.
EDITS.append((
    '''    if (st) st.textContent = T(stored ? "Note saved" : "Not saved - export a backup before closing.");
  }''',
    '''    if (st) st.textContent = T(stored ? "Note saved" : "Not saved - export a backup before closing.");
    return stored; // Round 9806: a caller that claims something about this write can read what the store answered.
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
      var okClear9806 = noteFlush();
      // Round 9806: the clear said "Note cleared" over a write the device refused - the box emptied, the store kept
      // the note, and the next reload brought it back under a note that said it was gone. The clear reads its own
      // write now: a refusal puts the note back on screen, offers no Undo for a clear that did not happen, and says
      // why in the app's one refusal sentence.
      if (okClear9806 === false) {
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
    return stored; // Round 9806: a caller that claims something about this write can read what the store answered.
  }''',
))

# 4. The Lyrics card's Clear lyrics reads its write.
EDITS.append((
    '''      var id = lyricsShown, old = b.value; if (!id || !old.trim()) return;
      b.value = ""; lyricsFlush(); renderLyrics();
      toastUndo(T("Lyrics cleared"), function () {''',
    '''      var id = lyricsShown, old = b.value; if (!id || !old.trim()) return;
      b.value = "";
      var okClear9806 = lyricsFlush();
      // Round 9806: same claim, same card shape one section up - "Lyrics cleared" went up while the words were still
      // in the store and back in the box. The clear reads its write: a refusal leaves the words where they are, offers
      // no Undo, and names the refusal.
      if (okClear9806 === false) {
        renderLyrics();
        window.toastFail9064(%s);
        return;
      }
      renderLyrics();
      toastUndo(T("Lyrics cleared"), function () {''' % LONG,
))


def main():
    text = io.open(PATH, encoding="utf-8").read()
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
    io.open(PATH, "w", encoding="utf-8").write(text)
    return 0


if __name__ == "__main__":
    sys.exit(main())

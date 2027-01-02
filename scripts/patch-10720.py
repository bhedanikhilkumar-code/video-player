#!/usr/bin/env python3
# Round 10720 (w12): the break card counts the minutes the box was given. This module is written by
# prep-10720.py so its base hash is the index.html it actually read.
BASEFILE_0 = "index.html 0bb44865f3d1436da910ff3541596502a2fb335babcb0737b8383a568dc2f1b8"

OLD = '      var n = parseInt(ans, 10);\n      if ([1, 2, 5].indexOf(n) < 0) n = 2;\n      openCard301(n);'
NEW = '      var n = parseInt(ans, 10);\n      // Round 10720 (w12): the answer was read and then thrown away unless it was 1, 2 or 5 - a person who typed ten\n      // got a two-minute card and no word about it, which is a timer quietly taking a number that is not the one it was\n      // given. The number in the box is theirs: it is taken as typed, a blank or a word falls back to the two minutes\n      // the box offered, and above the twelve hours the sleep timer already refuses the app says the sentence it says\n      // there and opens the longest break it will run rather than dropping silently back to two.\n      if (!(n > 0)) n = 2;\n      if (n * 60000 > 12 * 3600 * 1000) { window.toast(T("The timer can\'t run longer than 12 hours.")); n = 12 * 60; }\n      openCard301(n);'

if __name__ == "__main__":
    import sys
    page = "index.html"
    text = open(page, encoding="utf-8").read()
    if NEW in text:
        print("already applied")
        sys.exit(0)
    if text.count(OLD) != 1:
        print("ANCHOR: the break chip answer is not in this tree exactly once (%d)" % text.count(OLD))
        sys.exit(1)
    open(page, "w", encoding="utf-8", newline="\n").write(text.replace(OLD, NEW))
    print("applied to index.html")

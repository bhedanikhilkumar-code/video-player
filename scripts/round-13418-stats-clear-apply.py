#!/usr/bin/env python3
# Round 13418 (w11): the finish rate goes with the stats it was earned from.
import os, sys
MARK = 'dn > 0 && s && s.plays > 0'
OLD = """          if (dn > 0) {
            var pct7521 = Math.round(dn / libD.hist.length * 100);"""
NEW = """          // Round 13418 (w11): the finish rate read the library's history, which Clear does not touch - so after the card's
          // own Clear the panel read "Nothing counted yet. Watch a video and your stats appear here." over a finish rate and
          // a started count: one sentence saying nothing has been counted, and the next one counting. Measured through the
          // app's own path (a real play writes the stats, Clear empties them, the rate stayed). The rate is a record earned
          // from the watch data, so it goes with the data it was earned from - the rule round 7640 set for the best streak -
          // and it comes back with the next play, because the history it describes is still there.
          if (dn > 0 && s && s.plays > 0) {
            var pct7521 = Math.round(dn / libD.hist.length * 100);"""


def main():
    s = open('index.html', encoding='utf8').read()
    if MARK in s:
        print('apply: already applied')
        return 0
    if s.count(OLD) != 1:
        print('apply: the finish-rate anchor appears %d times, expected 1' % s.count(OLD))
        return 2
    open('index.html', 'w', encoding='utf8').write(s.replace(OLD, NEW))
    print('apply: the finish rate is gated on the stats it was earned from')
    return 0


if __name__ == '__main__':
    sys.exit(main())

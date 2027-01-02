#!/usr/bin/env python3
# Round 13425 (w11): the shared week card counts the watching it has.
import os, sys
MARK = 'totalW13425'
OLD_PUSH = """      days.push({ secs: Math.floor(st.days[dayKey(dt)] || 0),
"""
NEW_PUSH = """      days.push({ secs: Math.floor(st.days[dayKey(dt)] || 0), raw: st.days[dayKey(dt)] || 0,
"""
OLD_SUM = """    var total = 0, best = days[0];
    days.forEach(function (d) { total += d.secs; if (d.secs > best.secs) best = d; });
"""
NEW_SUM = """    var total = 0, rawTotal = 0, best = days[0];
    days.forEach(function (d) { total += d.secs; rawTotal += d.raw; if (d.secs > best.secs) best = d; });
"""
OLD_DRAW = """    c.fillStyle = "#fff"; c.font = "800 120px " + FF; c.fillText(fmtW(total), 130, 520);
"""
NEW_DRAW = """    // Round 13425 (w11): the big number was the sum of the seven days after each was floored to whole seconds, so a week
    // whose watching was under a second drew "0 sec" over the words "watched in the last 7 days" - while the panel the
    // picture is made from calls that same watching "under a minute" (round 9606: "No watching" about a day holding 0.4 s
    // was false). Measured through the app's own path: one play and 0.4 s of watching, the panel reads "Today: under a
    // minute" and its chart "Wednesday, Dec 23 under a minute", and the shared card read "0 sec". The card follows the
    // panel's rule now, on the window's own raw sum: whole seconds when it has them, "under a minute" when it has watching
    // that floors to none, and "0 sec" only for a window that really holds nothing. The phrase is longer than a number, so
    // the figure shrinks to fit the card's inner width instead of running off it.
    var totalW13425 = total > 0 ? total : Math.floor(rawTotal);
    var big13425 = totalW13425 > 0 ? fmtW(totalW13425) : (rawTotal > 0 ? T("under a minute") : fmtW(0));
    var bigPx13425 = 120;
    c.fillStyle = "#fff"; c.font = "800 " + bigPx13425 + "px " + FF;
    while (bigPx13425 > 48 && c.measureText(big13425).width > W - 260) { bigPx13425 -= 4; c.font = "800 " + bigPx13425 + "px " + FF; }
    c.fillText(big13425, 130, 520);
"""


def main():
    s = open('index.html', encoding='utf8').read()
    if MARK in s:
        print('apply: already applied')
        return 0
    for name, old in (('the day rows', OLD_PUSH), ('the window total', OLD_SUM), ('the big number', OLD_DRAW)):
        if s.count(old) != 1:
            print('apply: %s anchor appears %d times, expected 1' % (name, s.count(old)))
            return 2
    s = s.replace(OLD_PUSH, NEW_PUSH).replace(OLD_SUM, NEW_SUM).replace(OLD_DRAW, NEW_DRAW)
    open('index.html', 'w', encoding='utf8').write(s)
    print('apply: the week card counts the watching it has')
    return 0


if __name__ == '__main__':
    sys.exit(main())

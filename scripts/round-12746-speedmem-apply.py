#!/usr/bin/env python3
"""Round N (core lane): the Remembered videos list holds the speed memory, and forgets it.

The card says "Every video the app remembers something for - its speed, volume, rotation, picture look, A-B loop, intro or
outro skips - in one list. Play one again, or forget it here." The "Remember this speed" chip (round 278) keeps its own
per-video store, vp-speedmem.v1, and that store was in neither the list nor the clear: a video remembered only for its
speed opened at that speed for ever, under a card that said nothing was remembered and offered no way to forget it.

Measured on the tip with vp-speedmem.v1 = {"dQw4w9WgXcQ": 1.75} and nothing else on the device: the video opened at 1.75x,
the chip read "Remember this speed: on", the list held 0 rows, "Nothing remembered yet" was on screen, and "Forget
everything" was hidden.

The store joins the card's KEYS and its row's bits, and the card forgets through the module that owns the memory - the shape
the lyric times already use - so the running page forgets too, not only the store, and an Undo puts it back into the page.
No new sentence and no new T() key: the card's own words already name speed.
"""
import glob, sys

src = glob.glob('app-1.*.js')[0]
s = open(src, encoding='utf-8').read()


def must(old, new, why):
    global s
    if s.count(old) != 1:
        sys.exit('apply: %s is not where this round expects it (%d)' % (why, s.count(old)))
    s = s.replace(old, new)


must(
    '      if (Math.abs(prefs.speed - lastSet) > 0.001) { mem[curId] = prefs.speed; touch(curId); persist(); lastSet = prefs.speed; }\n'
    '    }, 1000);\n',
    '      if (Math.abs(prefs.speed - lastSet) > 0.001) { mem[curId] = prefs.speed; touch(curId); persist(); lastSet = prefs.speed; }\n'
    '    }, 1000);\n'
    '    // Round N (core): the Remembered videos card is the one place that answers "what does the app remember, and where\n'
    '    // do I clean it up?", and it could neither show nor forget this memory: the chip\'s store was in neither its list nor\n'
    '    // its clear, so a video remembered only for its speed opened at that speed for ever, under a card that said nothing\n'
    '    // was remembered. These hooks are the shape the lyric times already use - the card forgets through the module that\n'
    '    // owns the memory, so the running page forgets with the store, and an Undo puts it back into the page, not only into\n'
    '    // the store.\n'
    '    window.__vpSpeedMemForget278 = function (id) {\n'
    '      if (!Object.prototype.hasOwnProperty.call(mem, id)) return { had: false, kept: false, val: undefined };\n'
    '      var valN = mem[id];\n'
    '      delete mem[id];\n'
    '      order = order.filter(function (x) { return x !== id; });\n'
    '      var keptN = persist() === false;\n'
    '      paint();\n'
    '      return { had: true, kept: keptN, val: valN };\n'
    '    };\n'
    '    window.__vpSpeedMemRestore278 = function (id, val) {\n'
    '      if (typeof val !== "number") return;\n'
    '      mem[id] = val; touch(id); persist(); paint();\n'
    '    };\n',
    'the speed memory interval')

must(
    '    var KEYS = ["vp-vmem.v1", "vp-abmem.v1", "vp-rotmem.v1", "vp-picmem.v1", "vp-zoommem.v1"];',
    '    // Round N (core): the "Remember this speed" chip keeps a per-video store of its own (vp-speedmem.v1, round 278).\n'
    '    // The card above it lists every video the app remembers something for, "its speed" among them, and this store was in\n'
    '    // neither the list nor the clear - so the card said nothing was remembered while a video still opened at its saved\n'
    '    // speed, and "Forget everything" left that memory behind. It is listed, forgotten and undone with the rest now.\n'
    '    var KEYS = ["vp-vmem.v1", "vp-abmem.v1", "vp-rotmem.v1", "vp-picmem.v1", "vp-zoommem.v1", "vp-speedmem.v1"];',
    'the card KEYS')

must(
    '      if (read("vp-zoommem.v1")[id] != null) bits.push(T("Zoom memory"));',
    '      if (read("vp-zoommem.v1")[id] != null) bits.push(T("Zoom memory"));\n'
    '      // Round N (core): the chip\'s store is a speed memory too, and the word is said once even when both stores hold one.\n'
    '      var spdMemN = read("vp-speedmem.v1")[id];\n'
    '      if (typeof spdMemN === "number" && !(vm && typeof vm.speed === "number")) bits.push(T("speed"));',
    'the row bits')

must(
    '          var lyrTook12506 = (window.__vpLyrSyncForget && window.__vpLyrSyncForget(id)) || null;\n'
    '          var forgotOk8241 = forget(id); paint();',
    '          var lyrTook12506 = (window.__vpLyrSyncForget && window.__vpLyrSyncForget(id)) || null;\n'
    '          var spdTookN = (window.__vpSpeedMemForget278 && window.__vpSpeedMemForget278(id)) || null;\n'
    '          var forgotOk8241 = forget(id); paint();\n'
    '          if (spdTookN && spdTookN.kept) forgotOk8241 = false;',
    'the row remove')

must(
    '            if (lyrTook12506 && lyrTook12506.had && window.__vpLyrSyncRestore) window.__vpLyrSyncRestore(id, lyrTook12506.res);\n'
    '            paint();',
    '            if (lyrTook12506 && lyrTook12506.had && window.__vpLyrSyncRestore) window.__vpLyrSyncRestore(id, lyrTook12506.res);\n'
    '            if (spdTookN && spdTookN.had && window.__vpSpeedMemRestore278) window.__vpSpeedMemRestore278(id, spdTookN.val);\n'
    '            paint();',
    'the row undo')

must(
    '      var lyrTookAll12506 = [];',
    '      var lyrTookAll12506 = [];\n'
    '      var spdTookAllN = [];',
    'the clear list')

must(
    '        if (took12506 && took12506.kept) okClear8243 = false;\n'
    '        if (forget(vid) !== true) okClear8243 = false;',
    '        if (took12506 && took12506.kept) okClear8243 = false;\n'
    '        var spdTookN = (window.__vpSpeedMemForget278 && window.__vpSpeedMemForget278(vid)) || null;\n'
    '        if (spdTookN && spdTookN.had) spdTookAllN.push({ id: vid, val: spdTookN.val });\n'
    '        if (spdTookN && spdTookN.kept) okClear8243 = false;\n'
    '        if (forget(vid) !== true) okClear8243 = false;',
    'the clear loop')

must(
    '        if (window.__vpLyrSyncRestore) lyrTookAll12506.forEach(function (t) { window.__vpLyrSyncRestore(t.id, t.res); });',
    '        if (window.__vpLyrSyncRestore) lyrTookAll12506.forEach(function (t) { window.__vpLyrSyncRestore(t.id, t.res); });\n'
    '        if (window.__vpSpeedMemRestore278) spdTookAllN.forEach(function (t) { window.__vpSpeedMemRestore278(t.id, t.val); });',
    'the clear undo')

open(src, 'w', encoding='utf-8').write(s)

NOTE_PATH = 'docs/lane-notes/core.md'
NOTE_HEAD = "## Round N (core lane): the Remembered videos list holds the speed memory, and forgets it"
NOTE_TEXT = NOTE_HEAD + """

The card says "Every video the app remembers something for - its speed, volume, rotation, picture look, A-B loop, intro or
outro skips - in one list. Play one again, or forget it here." The "Remember this speed" chip (round 278) keeps a per-video
store of its own, `vp-speedmem.v1`, and that store was in neither the card's `KEYS` nor its clear.

Measured on the tip, with `vp-speedmem.v1 = {"dQw4w9WgXcQ": 1.75}` and nothing else on the device: the video opened at 1.75x
(`setPlaybackRate [1.75]` reached the player), the chip read "Remember this speed: on", the list held 0 rows, "Nothing
remembered yet" was on screen, and "Forget everything" was hidden - so there was no control anywhere that forgot that memory.

`vp-speedmem.v1` is in `KEYS` and its row says "speed" once even when `vp-vmem.v1` also holds one. The card forgets through
the module that owns the memory (`__vpSpeedMemForget278`, the shape the lyric times use), so the running page forgets with the
store: without it the closure keeps its copy, the chip goes on saying "on", and the next speed change writes the memory back.
An Undo restores it into the page as well as into the store.

This is the same disease round 12504 found for the zoom memory and round 12506 for the lyric times; the speed store was the
one left. The card's own sentence needed no change - it already names speed.
"""
_note = open(NOTE_PATH, encoding='utf-8').read() if glob.glob(NOTE_PATH) else ''
if NOTE_HEAD not in _note:
    open(NOTE_PATH, 'a', encoding='utf-8').write(("" if not _note else "\n") + NOTE_TEXT)

idx = 'docs/lane-notes.md'
row = '| [core.md](lane-notes/core.md) | 1 | The core playback lane: the player, the speed and quality controls, loop and A-B, seeking, and the per-video memories those controls write. |\n'
t = open(idx, encoding='utf-8').read()
if 'lane-notes/core.md' not in t:
    t = t.replace('| file | sections | what it holds |\n| --- | --- | --- |\n',
                  '| file | sections | what it holds |\n| --- | --- | --- |\n' + row, 1)
    t = t.replace('1467 sections in all', '1468 sections in all', 1)
    open(idx, 'w', encoding='utf-8').write(t)

num = 'rounds/NUMBERS.md'
line = '| N | core | 2026-12-19 | Round N (core lane): the Remembered videos list holds the speed memory, and forgets it |\n'
_cur = open(num, encoding='utf-8').read()
if line not in _cur:
    open(num, 'a', encoding='utf-8').write(line)
print('apply: patched %s' % src)

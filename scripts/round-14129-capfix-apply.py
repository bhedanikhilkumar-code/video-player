#!/usr/bin/env python3
# 14129 (w11): the channel-cap guards run the page instead of a copy of its assumptions.
# Six guards read the channel cap from the page and run it in a vm sandbox. The body reads CHAN_CAP, the page
# declares it (var CHAN_CAP = 30;), and none of the sandboxes carried it - so each guard threw ReferenceError before a single
# assertion. They also built their "full list" from a literal 30. This round makes them read the page's value and use it.
# Prep rule (main): assert each target before changing it, and refuse if any is missing.
import json, sys

SPEC = json.loads(r"""{"tests/round10090-the-channel-undo-does-not-claim-a-restore-it-could-not-make.test.cjs": [["const html = require('./page-source.cjs')();\n", "const html = require('./page-source.cjs')();\n// 14129 (w11): the page declares the cap; the guard reads it instead of carrying a copy of 30.\nconst CHAN_CAP = Number((html.match(/var CHAN_CAP = (\\d+);/) || [])[1]);\nassert.ok(CHAN_CAP > 0, 'the page declares CHAN_CAP');\n"], ["  const ctx = vm.createContext({\n", "  const ctx = vm.createContext({\n    CHAN_CAP: CHAN_CAP,\n"], ["const full = run(30);", "const full = run(CHAN_CAP);"]], "tests/round11010-the-channel-undo-asks-the-store.test.cjs": [["const html = require('./page-source.cjs')();\n", "const html = require('./page-source.cjs')();\n// 14129 (w11): the page declares the cap; the guard reads it instead of carrying a copy of 30.\nconst CHAN_CAP = Number((html.match(/var CHAN_CAP = (\\d+);/) || [])[1]);\nassert.ok(CHAN_CAP > 0, 'the page declares CHAN_CAP');\n"], ["  const ctx = vm.createContext({\n", "  const ctx = vm.createContext({\n    CHAN_CAP: CHAN_CAP,\n"], ["for (let i = 0; i < 30; i++) full.push({ n: 'Chan ' + i, u: '' });", "for (let i = 0; i < CHAN_CAP; i++) full.push({ n: 'Chan ' + i, u: '' });"], ["assert.equal(capped.list.length, 30, 'a full list keeps its 30 channels');", "assert.equal(capped.list.length, CHAN_CAP, 'a full list keeps its ' + CHAN_CAP + ' channels');"]], "tests/round11011-the-stars-undo-asks-the-store.test.cjs": [["const html = require('./page-source.cjs')();\n", "const html = require('./page-source.cjs')();\n// 14129 (w11): the page declares the cap; the guard reads it instead of carrying a copy of 30.\nconst CHAN_CAP = Number((html.match(/var CHAN_CAP = (\\d+);/) || [])[1]);\nassert.ok(CHAN_CAP > 0, 'the page declares CHAN_CAP');\n"], ["  const ctx = vm.createContext({\n", "  const ctx = vm.createContext({\n    CHAN_CAP: CHAN_CAP,\n"], ["for (let i = 0; i < 30; i++) full.push({ n: 'Chan ' + i, u: '' });", "for (let i = 0; i < CHAN_CAP; i++) full.push({ n: 'Chan ' + i, u: '' });"], ["assert.equal(capped.list.length, 30, 'a full list keeps its 30 channels');", "assert.equal(capped.list.length, CHAN_CAP, 'a full list keeps its ' + CHAN_CAP + ' channels');"]], "tests/round10091-the-star-undo-answers-like-the-chip-undo.test.cjs": [["const html = require('./page-source.cjs')();\n", "const html = require('./page-source.cjs')();\n// 14129 (w11): the page declares the cap; the guard reads it instead of carrying a copy of 30.\nconst CHAN_CAP = Number((html.match(/var CHAN_CAP = (\\d+);/) || [])[1]);\nassert.ok(CHAN_CAP > 0, 'the page declares CHAN_CAP');\n"], ["const mark = 'goneC.n) < 0 && vpChans.length < 30';", "const mark = 'goneC.n) < 0 && vpChans.length < CHAN_CAP';"], ["  const ctx = vm.createContext({\n", "  const ctx = vm.createContext({\n    CHAN_CAP: CHAN_CAP,\n"], ["const room = run(29);", "const room = run(CHAN_CAP - 1);"], ["const full = run(30);", "const full = run(CHAN_CAP);"], ["assert.ok(full.toasts.some((t) => /saved channels stop at 30/.test(t)),", "assert.ok(full.toasts.some((t) => t.indexOf('saved channels stop at ' + CHAN_CAP) >= 0),"]], "tests/round11016-both-channel-undos-ask-the-store.test.cjs": [["const html = require('./page-source.cjs')();\n", "const html = require('./page-source.cjs')();\n// 14129 (w11): the page declares the cap; the guard reads it instead of carrying a copy of 30.\nconst CHAN_CAP = Number((html.match(/var CHAN_CAP = (\\d+);/) || [])[1]);\nassert.ok(CHAN_CAP > 0, 'the page declares CHAN_CAP');\n"], ["  assert.ok(/stop at 30/.test(body), 'and still says why when the list is full');", "  assert.ok(/stop at /.test(body) && /CHAN_CAP/.test(body), 'and still says why when the list is full, off the page cap');"]], "tests/round11022-every-chip-names-what-the-cap-dropped.test.cjs": [["const html = require('./page-source.cjs')();\n", "const html = require('./page-source.cjs')();\n// 14129 (w11): the page declares the cap; the guard reads it instead of carrying a copy of 30.\nconst CHAN_CAP = Number((html.match(/var CHAN_CAP = (\\d+);/) || [])[1]);\nassert.ok(CHAN_CAP > 0, 'the page declares CHAN_CAP');\n"], ["  assert.ok(/Some did not fit - saved channels stop at 30\\./.test(body), 'and says why');", "  assert.ok(/Some did not fit - saved channels stop at /.test(body) && /CHAN_CAP/.test(body), 'and says why, off the page cap');"]]}""")


def main():
    for path, edits in SPEC.items():
        try:
            src = open(path, encoding='utf8').read()
        except OSError:
            print('apply: ' + path + ' is not in the tree')
            return 2
        if 'const CHAN_CAP = Number(' in src:
            print('apply: ' + path + ' already reads the page')
            continue
        for old, new in edits:
            c = src.count(old)
            print('apply: ' + path.split('/')[-1][:34] + ' target ' + str(c) + 'x: ' + old.strip().split('\n')[0][:60])
            if c != 1:
                print('apply: REFUSED - expected exactly one occurrence in ' + path)
                return 3
            src = src.replace(old, new)
        open(path, 'w', encoding='utf8').write(src)
        print('apply: patched ' + path)
    print('apply: six channel-cap guards now read CHAN_CAP from the page')
    return 0


if __name__ == '__main__':
    sys.exit(main())

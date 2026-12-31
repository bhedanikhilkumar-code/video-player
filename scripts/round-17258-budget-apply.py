#!/usr/bin/env python3
import io, sys
NUM = sys.argv[1] if len(sys.argv) > 1 else 'BUDGET'
P = 'tests/round3467-insights-one-fact-per-line.browser.cjs'
t = io.open(P, encoding='utf8').read()
if 'GUARD-BUDGET' in t:
    print('apply: already declares a budget'); sys.exit(0)
HEAD = ("// GUARD-BUDGET: 240 s\n"
        "// Round " + NUM + " (w11): this guard boots the page three times (two languages, then the coarse-pointer pass), and measured on\n"
        "// the base it finishes in 111 s - under land.py's 120 s default only by luck, so a loaded box called it slow. It declares the\n"
        "// budget its own work needs instead.\n")
io.open(P, 'w', encoding='utf8', newline='\n').write(HEAD + t)
print('apply: the insights guard declares a 240 s budget')

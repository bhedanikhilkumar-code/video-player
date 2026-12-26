# 14425 (w11): the fragment rule goes into guard-discipline as section 79, and the 14404 lane note gets corrected.
import io, sys
p = 'docs/guard-discipline.md'
t = io.open(p, encoding='utf-8').read()
if '## 79. A sentence built with `+`' in t:
    print('apply: section 79 already there')
else:
    anchor = '## 77. A round that lands as several commits'
    if anchor not in t:
        sys.exit('apply: the section 77 anchor is gone, so the new section has no place to go')
    if not t.endswith('\n'):
        t += '\n'
    t += io.open('/tmp/sec79.md', encoding='utf-8').read()
    io.open(p, 'w', encoding='utf-8').write(t)
    print('apply: appended section 79')

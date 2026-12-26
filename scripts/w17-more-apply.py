#!/usr/bin/env python3
"""Round w17: the storage card's show-more chip keeps the keyboard."""
import glob, sys

OLD = '''        more7668.addEventListener("click", function () { showAll7668 = !showAll7668; paint(); });'''
NEW = '''        more7668.addEventListener("click", function () {
          /* Round w17: the card is rebuilt on every toggle, so the chip that was pressed is gone and the keyboard fell
             to the page body - the next Tab started again at the top of the page. The rebuilt chip carries the new label
             and takes the keyboard back, so a second press closes the list again from where the person is. */
          showAll7668 = !showAll7668; paint();
          var again7668 = document.getElementById("storMore7668");
          if (again7668) { try { again7668.focus(); } catch (e7668) {} }
        });'''

def main():
    files = [f for f in glob.glob('app-1.*.js') if 'again7668' not in open(f, encoding='utf-8').read()]
    if len(files) != 1:
        sys.exit('w17-more-apply: expected one app-1 bundle without this fix, found %r' % (files,))
    path = files[0]
    text = open(path, encoding='utf-8').read()
    n = text.count(OLD)
    if n != 1:
        sys.exit('w17-more-apply: anchor occurs %d times in %s' % (n, path))
    open(path, 'w', encoding='utf-8').write(text.replace(OLD, NEW, 1))
    print('w17-more-apply: patched ' + path)

if __name__ == '__main__':
    main()

#!/usr/bin/env python3
"""Round w17: the favourite chip keeps the keyboard after it is pressed."""
import glob, sys
OLD = '''      fn: function (item) { toggleFav(item.id); } };'''
NEW = '''      /* Round w17: pressing this chip repaints the row, so the button that had the keyboard is gone and the keyboard fell
         to another control in the same row (measured: the move chip). The chip a person pressed takes the keyboard back. */
      fn: function (item) {
        var chipFav12466 = document.activeElement;
        var ulFav12466 = chipFav12466 && chipFav12466.closest ? chipFav12466.closest("ul") : null;
        toggleFav(item.id);
        if (!ulFav12466) return;
        setTimeout(function () { try {
          var againFav12466 = ulFav12466.querySelector('.lib-item[data-vid="' + item.id + '"] .fav-row-chip');
          if (againFav12466) againFav12466.focus();
        } catch (e2) {} }, 0);
      } };'''
def main():
    files = [f for f in glob.glob('app-1.*.js') if 'the chip a person pressed is the chip they are still on' not in open(f, encoding='utf-8').read()]
    if len(files) != 1:
        sys.exit('w17-fav-apply: expected one app-1 bundle without this fix, found %r' % (files,))
    path = files[0]
    text = open(path, encoding='utf-8').read()
    n = text.count(OLD)
    if n != 1:
        sys.exit('w17-fav-apply: anchor occurs %d times in %s' % (n, path))
    open(path, 'w', encoding='utf-8').write(text.replace(OLD, NEW, 1))
    print('w17-fav-apply: patched ' + path)
if __name__ == '__main__':
    main()

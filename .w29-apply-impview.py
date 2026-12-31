#!/usr/bin/env python3
"""Round ROUND (w29): the import preview names a list it cannot read instead of dropping it from the dialog."""
import glob, os, sys
cwd = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else os.getcwd())
b = sorted(glob.glob(os.path.join(cwd, 'app-1.*.js')))
assert len(b) == 1, b
path = b[0]
s = open(path, encoding='utf-8').read()

anchor = "      if(a)parts.push(T('Queue')+' +'+a);"
assert s.count(anchor) == 1, s.count(anchor)
add = """      /* Round ROUND (w29): a list in the file that is present but is not a list - a hand-edited file, or one written
         by a different version - was counted as 0 by news() and then simply left out of the sentence, so the dialog a
         person approves never said that part would not come back. Measured on the base with a good export whose
         "queue" was set to the string "not a list": the dialog read "would add: Favourites +1, Watch later +1,
         Playlists +1, History +1, Restore points +1" and the queue was gone after Import, with no note. The preview
         names it now, in the same words the backup check uses for the same damage. */
      var unreadImp = [];
      var impBadImp = function (v, label) { if (v !== undefined && v !== null && !Array.isArray(v)) unreadImp.push(T(label)); };
      impBadImp(d.queue, 'Queue'); impBadImp(d.favourites, 'Favourites'); impBadImp(d.favs, 'Favourites');
      impBadImp(d.later, 'Watch later'); impBadImp(d.history, 'History'); impBadImp(d.playlists, 'Playlists');
      unreadImp = unreadImp.filter(function (x, i, arr) { return arr.indexOf(x) === i; });
      if (unreadImp.length) parts.push(T('Could not be read from this file: ') + unreadImp.join(', '));
"""
s = s.replace(anchor, add + anchor)

tr_anchor = '    "This backup file would add": ['
assert s.count(tr_anchor) == 1, s.count(tr_anchor)
tr_add = ('    "Could not be read from this file: ": ["\\u0907\\u0938 \\u092b\\u093c\\u093e\\u0907\\u0932 \\u0938\\u0947 \\u092f\\u0939 \\u092a\\u0922\\u093c\\u093e \\u0928\\u0939\\u0940\\u0902 \\u091c\\u093e \\u0938\\u0915\\u093e: ", "\\u0a86 \\u0aab\\u0abe\\u0a87\\u0ab2\\u0aae\\u0abe\\u0a82\\u0aa5\\u0ac0 \\u0a86 \\u0ab5\\u0a82\\u0a9a\\u0ac0 \\u0ab6\\u0a95\\u0abe\\u0aaf\\u0ac1\\u0a82 \\u0aa8\\u0ab9\\u0ac0\\u0a82: "],\n')
s = s.replace(tr_anchor, tr_add + tr_anchor)
open(path, 'w', encoding='utf-8', newline='\n').write(s)
print('patched the import preview into ' + os.path.basename(path))

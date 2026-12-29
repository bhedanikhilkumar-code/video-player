#!/usr/bin/env python3
# Round NNNNN (w11): a local file whose video track this browser cannot decode plays as a black frame with sound and
# said nothing about it. The patch adds one inline block to index.html. Applied onto the tree the prep is given.
import sys

ROUND = '13212'

ANCHOR = '</body>'

BLOCK = '''<script id="roundROUNDNUM-picture-undecodable">
/* Round ROUNDNUM (w11): a local file whose video track this browser cannot decode plays as a black frame with sound and
   said nothing about it. Measured on this box's Chrome with real files: HEVC in .mkv decodes 0 video bytes and reports
   videoWidth 0x0 while its AAC audio plays (24,035 bytes), and the same file in H.264 decodes 36,887 video bytes and
   shows a picture. AC-3 audio decodes 0 audio bytes the same way, but Chrome reports zero audio bytes for a silent
   video too, so this says nothing about sound - it claims only the half it can prove. */
(function () {
  var v = document.getElementById('lpVideo');
  if (!v || document.getElementById('lpPicMsg')) return;
  // A file with no picture at all is not a file whose picture failed: an audio file is meant to have none.
  var AUDIO_FILE = /\\.(mp3|m4a|aac|flac|ogg|oga|opus|wav|weba)$/i;
  var host = document.getElementById('frameBox');
  if (!host || !host.parentNode) return;
  var line = document.createElement('p');
  line.id = 'lpPicMsg';
  line.className = 'hint';
  line.setAttribute('role', 'status');
  line.hidden = true;
  host.parentNode.insertBefore(line, host.nextSibling);
  var chosen = '';
  var input = document.getElementById('lpFile');
  if (input) input.addEventListener('change', function () {
    chosen = (input.files && input.files[0]) ? input.files[0].name : '';
    line.hidden = true;
  });
  function paint() {
    if (!line.isConnected) return;
    var txt = window.T ? T("This file's picture can't be played here - its video format is not supported by this browser. The sound still plays.") : "This file's picture can't be played here - its video format is not supported by this browser. The sound still plays.";
    if (line.textContent !== txt) line.textContent = txt;
  }
  function check() {
    if (AUDIO_FILE.test(chosen)) { line.hidden = true; return; }
    var playing = !v.paused && v.currentTime > 0.5;
    var bytes = (typeof v.webkitVideoDecodedByteCount === 'number') ? v.webkitVideoDecodedByteCount : null;
    var noPicture = v.videoWidth === 0 && (bytes === null || bytes === 0);
    line.hidden = !(playing && noPicture);
    if (!line.hidden) paint();
  }
  setInterval(check, 500);
  v.addEventListener('timeupdate', check);
  v.addEventListener('emptied', function () { line.hidden = true; });
  (window.__relang = window.__relang || []).push(paint);
})();
</script>
'''.replace('ROUNDNUM', ROUND)


def apply(path):
    with open(path, encoding='utf8') as fh:
        s = fh.read()
    if 'round' + ROUND + '-picture-undecodable' in s:
        print('apply: already applied')
        return 0
    if s.count(ANCHOR) != 1:
        print('apply: index.html has %d %s anchors, expected 1' % (s.count(ANCHOR), ANCHOR))
        return 2
    s = s.replace(ANCHOR, BLOCK + ANCHOR)
    with open(path, 'w', encoding='utf8') as fh:
        fh.write(s)
    print('apply: the picture that cannot be decoded now says so')
    return 0


KEY = "This file's picture can't be played here - its video format is not supported by this browser. The sound still plays."
ROW = ('  TR_MSG["' + KEY + '"] = ["\u0907\u0938 \u092b\u093c\u093e\u0907\u0932 \u0915\u093e \u091a\u093f\u0924\u094d\u0930 \u092f\u0939\u093e\u0901 \u0928\u0939\u0940\u0902 \u091a\u0932 \u0938\u0915\u0924\u093e - \u0907\u0938\u0915\u093e \u0935\u0940\u0921\u093f\u092f\u094b \u092b\u093c\u0949\u0930\u094d\u092e\u0948\u091f \u0907\u0938 \u092c\u094d\u0930\u093e\u0909\u091c\u093c\u0930 \u092e\u0947\u0902 \u0938\u092e\u0930\u094d\u0925\u093f\u0924 \u0928\u0939\u0940\u0902 \u0939\u0948\u0964 \u0906\u0935\u093e\u091c\u093c \u0905\u092d \u0940 \u091a\u0932\u0947\u0917\u0940\u0964", '
       '"\u0a86 \u0aab\u0a3e\u0a87\u0ab2\u0aa8\u0ac1\u0a82 \u0a9a\u0abf\u0aa4\u0acd\u0ab0 \u0a85\u0ab9\u0ac0\u0a82 \u0a9a\u0abe\u0ab2\u0ac0 \u0ab6\u0a95\u0aa4\u0ac1\u0a82 \u0aa8\u0aa5\u0ac0 - \u0aa4\u0ac7\u0aa8\u0ac1\u0a82 \u0ab5\u0ac0\u0aa1\u0abf\u0aaf\u0acb \u0aab\u0acb\u0ab0\u0acd\u0aae\u0ac7\u0a9f \u0a86 \u0aac\u0acd\u0ab0\u0abe\u0a89\u0a9d\u0ab0\u0aae\u0abe\u0a82 \u0ab8\u0aaa\u0acb\u0ab0\u0acd\u0a9f\u0ac7\u0aa1 \u0aa8\u0aa5\u0ac0. \u0a85\u0ab5\u0abe\u0a9c \u0ab9\u0a9c\u0ac0 \u0a9a\u0abe\u0ab2\u0ab6\u0ac7."];\n')

DICT = 'app-1.721505088f.js'
ANCHOR_ROW = '  TR_MSG["Volume {n}%"] = ['


def rows(path):
    """The Hindi and Gujarati row for this round's sentence, in the app's own table.

    Round 373's guard reads every literal T() key in the page and refuses a key with no row, and T() falls back to the
    English key, so a missing row is a sentence that quietly stops answering in Hindi and Gujarati - which is what the
    language switch did for the whole first version of this round.
    """
    with open(path, encoding='utf8') as fh:
        s = fh.read()
    if ('TR_MSG["' + KEY + '"]') in s:
        print('apply: the translation row is already there')
        return 0
    if s.count(ANCHOR_ROW) != 1:
        print('apply: %s has %d anchor rows, expected 1' % (DICT, s.count(ANCHOR_ROW)))
        return 2
    i = s.index(ANCHOR_ROW)
    j = s.index('\n', i) + 1
    s = s[:j] + ROW + s[j:]
    with open(path, 'w', encoding='utf8') as fh:
        fh.write(s)
    print('apply: the sentence now answers in Hindi and Gujarati')
    return 0


if __name__ == '__main__':
    if len(sys.argv) > 2 and sys.argv[1] == '--rows':
        sys.exit(rows(sys.argv[2]))
    sys.exit(apply(sys.argv[1] if len(sys.argv) > 1 else 'index.html'))

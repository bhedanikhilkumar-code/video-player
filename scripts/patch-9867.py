# Round 9867 (worker 14): the exported backup now carries `notIncluded`, a sentence naming the offline shelf copies
# it leaves out - the shelf card promised it and the file said nothing. Test:
# tests/round9867-the-backup-says-what-it-leaves-out.browser.cjs (red before, red with the field removed, green).
import base64, io, os
BASEFILE_0 = "index.html 16376be463e117f50bf9bcf0ed8a0058d797eb3b27a2cf44124b1ec80ac145aa"
WHOLEFILE_0 = "index.html 16376be463e117f50bf9bcf0ed8a0058d797eb3b27a2cf44124b1ec80ac145aa d4d12150baf3f27589825e51270e7a56484798c2da8a6fd7618b26e6ef1e1de5"
BASEFILE_1 = "app-1.e4877266e9.js 41a500db1400ae8edef673ec0fe14524a6e6a85e19a30773651008b4af24eb67"
WHOLEFILE_1 = "app-1.e4877266e9.js 41a500db1400ae8edef673ec0fe14524a6e6a85e19a30773651008b4af24eb67 absent"
BASEFILE_2 = "docs/lane-notes/w14.md 55e079275ca4efb20630ea7f3e7cfa30ef56db0ab07e74ed38ef1061532bfa35"
# Removed lines, verbatim:
# <script src="app-1.e4877266e9.js"></script>

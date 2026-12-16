# Round 9867 (worker 14): the exported backup now carries `notIncluded`, a sentence naming the offline shelf copies
# it leaves out - the shelf card promised it and the file said nothing. Test:
# tests/round9867-the-backup-says-what-it-leaves-out.browser.cjs (red before, red with the field removed, green).
import base64, io, os
BASEFILE_0 = "index.html 46be9445024e1921161cf19b9127d23b26a925f64f2b8d115b07884c9b0d39de"
WHOLEFILE_0 = "index.html 46be9445024e1921161cf19b9127d23b26a925f64f2b8d115b07884c9b0d39de af3fd553a6dd2447fbbfa8d11dd02ee6d3f198f532d4a0ecf7d21f8065d29721"
BASEFILE_1 = "app-1.8b077ac30a.js 94687dfe4a70ff196cca2a4ec84d9f866b5947ab88385e07fdf1e2a2fa91421f"
WHOLEFILE_1 = "app-1.8b077ac30a.js 94687dfe4a70ff196cca2a4ec84d9f866b5947ab88385e07fdf1e2a2fa91421f absent"
BASEFILE_2 = "docs/lane-notes/w14.md 55e079275ca4efb20630ea7f3e7cfa30ef56db0ab07e74ed38ef1061532bfa35"
# Removed lines, verbatim:
# <script src="app-1.8b077ac30a.js"></script>

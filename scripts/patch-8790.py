# Round 8790 (w6): the tour's third step says when the language button works, instead of asking for it while the tour
# covers it. Measured with hit-testing while each step was on screen: every control the tour names is under the tour's own
# overlay, and the third step named the language button a second after the person had already chosen a language in the
# picker that now comes first. Steps one and two are left alone - they describe what the app is for and the person acts on
# them after closing the tour; that choice is recorded in the lane note.
# Test: tests/round8790-the-tour-does-not-ask-for-a-control-it-covers.browser.cjs
WHOLEFILE_0 = "index.html 7e91916c06498e88a1d44203efd99449eb8e17de74bdf61b8bb8bca4dffb0260 de5ca366a06a2cf913fa3e68c8c531cf588afca4a8c2c991a4246953de43363c"
WHOLEFILE_1 = "app-1.c5a6e78412.js 93ab5bb2d48f9fe99f62333ee02cd871cecadff668a16ef58b686d2ba54f4bc1 absent"
# Removed lines, verbatim:
#     { icon: "\u2699", t: "Make it yours", b: "Use the language button to switch between English, \u0939\u093F\u0902\u0926\u0940 and \u0A97\u0AC1\u0A9C\u0AB0\u0ABE\u0AA4\u0AC0. Open Settings for themes, shortcuts and more." }
BASEFILE_0 = "index.html 7e91916c06498e88a1d44203efd99449eb8e17de74bdf61b8bb8bca4dffb0260"
BASEFILE_1 = "app-1.c5a6e78412.js 93ab5bb2d48f9fe99f62333ee02cd871cecadff668a16ef58b686d2ba54f4bc1"

# Round 9840 (timers lane): the break reminder's 5-second tick was an anonymous interval, so the card's promise
# ("Suggests a rest after this much active watching.") could not be reached by any test. The tick is a named
# function now, and the guard drives 15 minutes of watching through it. Declaration-only: the WHOLEFILE pair is
# the stronger claim for files this size, and the old setInterval line is recorded here verbatim.
# Test: tests/round9840-the-break-reminder-fires-at-its-minute.browser.cjs
# Removed line, verbatim (the anonymous tick in index.html):
#  setInterval(function(){var now=Date.now(),delta=Math.min(5,Math.max(0,(now-last)/1000));last=now;if(!minutes||card||document.hidden)return;var v=document.getElementById("lpVideo"),active=(window.__vpIsPlaying&&window.__vpIsPlaying())||(v&&!v.hidden&&!v.paused&&!v.ended&&v.readyState>=2);if(active){elapsed+=delta;if(elapsed>=minutes*60)show();}},5000);
BASEFILE_0 = "index.html ae1b6924fc46f15ffb877cf923058e42724f5292db86f0770675648a17ba8189"
WHOLEFILE_0 = "index.html ae1b6924fc46f15ffb877cf923058e42724f5292db86f0770675648a17ba8189 dfa38d759d83e6340ff936b12f014eb2222f07bc24a5cbbc86945ec449204732"
WHOLEFILE_1 = "tests/round9840-the-break-reminder-fires-at-its-minute.browser.cjs absent c256e9078e644862e74897c7ace75f97b7e16101872007d3678472adfc1b693d"
BASEFILE_2 = "docs/lane-notes/timers.md 7494282cf7d155f46f9bd55a3310511c56d9b1e6fd604e263284be8ece39411e"
WHOLEFILE_2 = "docs/lane-notes/timers.md 7494282cf7d155f46f9bd55a3310511c56d9b1e6fd604e263284be8ece39411e 77cc8a754e6d38f2030729023b416715843132cd5bbfc4ba935c81407c07c784"

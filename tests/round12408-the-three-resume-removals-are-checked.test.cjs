// Round NEXTG: rounds 12200 (Clear history), 12301 (Clear today) and 12401 (the Continue card's X) were the same defect at
// three controls: the resume record was removed inside a catch that said nothing, the card was hidden anyway, and the person
// was told the history was cleared. This pin keeps all three checked - each site has its own flag and its own sentence.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const pageSource = require('./page-source.cjs');

const source = process.argv[2] ? fs.readFileSync(process.argv[2], 'utf8') : pageSource();
// each of the three controls checks its own removal and keeps its own flag
assert.match(source, /var resKeptNEXT = false; try \{ localStorage\.removeItem\("vp-resume\.v1"\); \} catch \(e\) \{ resKeptNEXT = true; \}/, 'Clear history checks its removal');
assert.match(source, /try \{ localStorage\.removeItem\("vp-resume\.v1"\); resGone = true; \} catch \(e2\) \{ resKeptTODAY = true; \}/, 'Clear today checks its removal');
assert.match(source, /var keptX = false;\s*\n\s*try \{ localStorage\.removeItem\(RK\); \} catch \(e\) \{ keptX = true; \}/, 'the Continue card\'s X checks its removal');
// and each one says what it could not do instead of hiding the card over a record that is still there
assert.match(source, /History cleared, but the Continue card could not be removed and may come back\./, 'Clear history names the card it could not remove');
assert.match(source, /The Continue card could not be removed and may come back\./, 'Clear today names the card it could not remove');
assert.match(source, /Could not remove the Continue card - the browser is blocking this device's storage\./, 'the X names the removal it could not make');
console.log('PASS the three resume-record removals are checked and each says what it could not do');

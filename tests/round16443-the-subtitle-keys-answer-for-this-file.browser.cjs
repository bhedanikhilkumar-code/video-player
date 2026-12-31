// Round 16443 (w4): the subtitle-timing keys answer for the subtitles this file actually has.
//
// Measured on origin/main with a device file that carries no subtitle track: the panel's own line already said "This file
// has no subtitles. Load a subtitle file with the button below.", and in the same state F6, F7 and F8 answered "Subtitles:
// 0.0 s" - a sentence about subtitles that do not exist - while F9, whose sheet row promises "save the subtitles with the
// new timing", said nothing at all. A person pressing those keys was told about a timing they cannot see, or told nothing.
//
// Cases, on the real entry path (a fresh profile, the app's own language card closed with its own Escape, the app's own
// file picker, the player's own keys):
//   A  with no subtitle track, F6/F7/F8 say "Subtitle timing needs a subtitle file." instead of "Subtitles: 0.0 s"
//   B  with no subtitle track, F9 says the same instead of staying silent
//   C  the accept case: a real .vtt loaded, F6 nudges the timing and says the new value, so the keys still work
const path = require('node:path'), fs = require('node:fs'), http = require('node:http');
const { chromium } = require('playwright');
const ROOT = process.env.VP_APP || path.resolve(__dirname, '..');
const CLIP = Buffer.from('GkXfo59ChoEBQveBAULygQRC84EIQoKEd2VibUKHgQJChYECGFOAZwEAAAAAACIjEU2bdLpNu4tTq4QVSalmU6yBoU27i1OrhBZUrmtTrIHYTbuMU6uEElTDZ1OsggElTbuMU6uEHFO7a1OsgiH67AEAAAAAAABZAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAVSalmsirXsYMPQkBNgI1MYXZmNjIuMTIuMTAzV0GNTGF2ZjYyLjEyLjEwM0SJiEDTiAAAAAAAFlSua8iuAQAAAAAAAD/XgQFzxYjZZPLTTBU5DJyBACK1nIN1bmSIgQCGhVZfVlA4g4EBI+ODhAX14QDgkLCBoLqBWpqBAlWwhFW5gQESVMNn/HNzoGPAgGfImkWjh0VOQ09ERVJEh41MYXZmNjIuMTIuMTAzc3PWY8CLY8WI2WTy00wVOQxnyKFFo4dFTkNPREVSRIeUTGF2YzYyLjI4LjEwMyBsaWJ2cHhnyKFFo4hEVVJBVElPTkSHkzAwOjAwOjIwLjAwMDAwMDAwMAAfQ7Z1SD7ngQCjvYEAAIBQBQCdASqgAFoAAQcIhYWImYSIBgIABigPCHVUmu4h1VJruIdVSa7iHVUmu4h1VJruIbwA/v58lACjpoEAZABxAwAIERwAGAAYt/QMAAAVgArABWACsAFYAKwAVeD+8Bggo6aBAMgAcQMACBD0ABgAGLf0DAAAFYAKwAVgArABWACsAFXg/vD4AKOmgQEsAHEDAAgQzAAYABi39AwAABWACsAFYAKwAVgArABV4P70EYCjpoEBkABxAwAIEJgAGAAYt/QMAAAVgArABWACsAFYAKwAVeD++B+Ao6aBAfQAcQMACBB0ABgAGLf0DAAAFYAKwAVgArABWACsAFXg/vtAAKOmgQJYAHEDAAgQVAAYABi39AwAABWACsAFYAKwAVgArABV4P7875Cjp4ECvABxAwAIEDwAGAAYt/QMAAAVgArABWACsAFYAKwAVeD+/gbQAKOngQMgAHEDAAgQLAAYABi39AwAABWACsAFYAKwAVgArABV4P7+pTYAo6eBA4QAcQMACBAcABgAGLf0DAAAFYAKwAVgArABWACsAFXg/v9gGACjp4ED6ABxAwAIEBQAGAAYt/QMAAAVgArABWACsAFYAKwAVeD+/4+8AKOngQRMAHEDAAgQEAAYABi39AwAABWACsAFYAKwAVgArABV4P7/q1CAo6eBBLAAcQMACBAQABgAGLf0DAAAFYAKwAVgArABWACsAFXg/v+rUICjp4EFFABxAwAIEBAAGAAYt/QMAAAVgArABWACsAFYAKwAVeD+/6tQgKOngQV4AHEDAAgQEAAYABi39AwAABWACsAFYAKwAVgArABV4P7/q1CAo6eBBdwAcQMACBAQABgAGLf0DAAAFYAKwAVgArABWACsAFXg/v+rUICjp4EGQABxAwAIEBAAGAAYt/QMAAAVgArABWACsAFYAKwAVeD+/6tQgKOngQakAHEDAAgQEAAYABi39AwAABWACsAFYAKwAVgArABV4P7/q1CAo6eBBwgAcQMACBAQABgAGLf0DAAAFYAKwAVgArABWACsAFXg/v+rUICjp4EHbABxAwAIEBAAGAAYt/QMAAAVgArABWACsAFYAKwAVeD+/6tQgKOngQfQAHEDAAgQEAAYABi39AwAABWACsAFYAKwAVgArABV4P7/q1CAo6eBCDQAcQMACBAQABgAGLf0DAAAFYAKwAVgArABWACsAFXg/v+rUICjp4EImABxAwAIEBAAGAAYt/QMAAAVgArABWACsAFYAKwAVeD+/6tQgKOngQj8AHEDAAgQEAAYABi39AwAABWACsAFYAKwAVgArABV4P7/q1CAo6eBCWAAcQMACBAQABgAGLf0DAAAFYAKwAVgArABWACsAFXg/v+rUICjp4EJxABxAwAIEBAAGAAYt/QMAAAVgArABWACsAFYAKwAVeD+/6tQgKOngQooAHEDAAgQEAAYABi39AwAABWACsAFYAKwAVgArABV4P7/q1CAo6eBCowAcQMACBAQABgAGLf0DAAAFYAKwAVgArABWACsAFXg/v+rUICjp4EK8ABxAwAIEBAAGAAYt/QMAAAVgArABWACsAFYAKwAVeD+/6tQgKOngQtUAHEDAAgQEAAYABi39AwAABWACsAFYAKwAVgArABV4P7/q1CAo6eBC7gAcQMACBAQABgAGLf0DAAAFYAKwAVgArABWACsAFXg/v+rUICjp4EMHABxAwAIEBAAGAAYt/QMAAAVgArABWACsAFYAKwAVeD+/6tQgKOngQyAAHEDAAgQEAAYABi39AwAABWACsAFYAKwAVgArABV4P7/q1CAo6eBDOQAcQMACBAQABgAGLf0DAAAFYAKwAVgArABWACsAFXg/v+rUICjp4ENSABxAwAIEBAAGAAYt/QMAAAVgArABWACsAFYAKwAVeD+/6tQgKOngQ2sAHEDAAgQEAAYABi39AwAABWACsAFYAKwAVgArABV4P7/q1CAo6eBDhAAcQMACBAQABgAGLf0DAAAFYAKwAVgArABWACsAFXg/v+rUICjp4EOdABxAwAIEBAAGAAYt/QMAAAVgArABWACsAFYAKwAVeD+/6tQgKOngQ7YAHEDAAgQEAAYABi39AwAABWACsAFYAKwAVgArABV4P7/q1CAo6eBDzwAcQMACBAQABgAGLf0DAAAFYAKwAVgArABWACsAFXg/v+rUICjp4EPoABxAwAIEBAAGAAYt/QMAAAVgArABWACsAFYAKwAVeD+/6tQgKOngRAEAHEDAAgQEAAYABi39AwAABWACsAFYAKwAVgArABV4P7/q1CAo6eBEGgAcQMACBAQABgAGLf0DAAAFYAKwAVgArABWACsAFXg/v+rUICjp4EQzABxAwAIEBAAGAAYt/QMAAAVgArABWACsAFYAKwAVeD+/6tQgKOngREwAHEDAAgQEAAYABi39AwAABWACsAFYAKwAVgArABV4P7/q1CAo6eBEZQAcQMACBAQABgAGLf0DAAAFYAKwAVgArABWACsAFXg/v+rUICjp4ER+ABxAwAIEBAAGAAYt/QMAAAVgArABWACsAFYAKwAVeD+/6tQgKOngRJcAHEDAAgQEAAYABi39AwAABWACsAFYAKwAVgArABV4P7/q1CAo6eBEsAAcQMACBAQABgAGLf0DAAAFYAKwAVgArABWACsAFXg/v+rUICjp4ETJABxAwAIEBAAGAAYt/QMAAAVgArABWACsAFYAKwAVeD+/6tQgKOngROIAHEDAAgQEAAYABi39AwAABWACsAFYAKwAVgArABV4P7/q1CAH0O2dUgv54IT7KOngQAAAHEDAAgQEAAYABi39AwAABWACsAFYAKwAVgArABV4P7/q1CAo6eBAGQAcQMACBAQABgAGLf0DAAAFYAKwAVgArABWACsAFXg/v+rUICjp4EAyABxAwAIEBAAGAAYt/QMAAAVgArABWACsAFYAKwAVeD+/6tQgKOngQEsAHEDAAgQEAAYABi39AwAABWACsAFYAKwAVgArABV4P7/q1CAo6eBAZAAcQMACBAQABgAGLf0DAAAFYAKwAVgArABWACsAFXg/v+rUICjp4EB9ABxAwAIEBAAGAAYt/QMAAAVgArABWACsAFYAKwAVeD+/6tQgKOngQJYAHEDAAgQEAAYABi39AwAABWACsAFYAKwAVgArABV4P7/q1CAo6eBArwAcQMACBAQABgAGLf0DAAAFYAKwAVgArABWACsAFXg/v+rUICjp4EDIABxAwAIEBAAGAAYt/QMAAAVgArABWACsAFYAKwAVeD+/6tQgKOngQOEAHEDAAgQEAAYABi39AwAABWACsAFYAKwAVgArABV4P7/q1CAo6eBA+gAcQMACBAQABgAGLf0DAAAFYAKwAVgArABWACsAFXg/v+rUICjp4EETABxAwAIEBAAGAAYt/QMAAAVgArABWACsAFYAKwAVeD+/6tQgKOngQSwAHEDAAgQEAAYABi39AwAABWACsAFYAKwAVgArABV4P7/q1CAo6eBBRQAcQMACBAQABgAGLf0DAAAFYAKwAVgArABWACsAFXg/v+rUICjp4EFeABxAwAIEBAAGAAYt/QMAAAVgArABWACsAFYAKwAVeD+/6tQgKOngQXcAHEDAAgQEAAYABi39AwAABWACsAFYAKwAVgArABV4P7/q1CAo6eBBkAAcQMACBAQABgAGLf0DAAAFYAKwAVgArABWACsAFXg/v+rUICjp4EGpABxAwAIEBAAGAAYt/QMAAAVgArABWACsAFYAKwAVeD+/6tQgKOngQcIAHEDAAgQEAAYABi39AwAABWACsAFYAKwAVgArABV4P7/q1CAo6eBB2wAcQMACBAQABgAGLf0DAAAFYAKwAVgArABWACsAFXg/v+rUICjp4EH0ABxAwAIEBAAGAAYt/QMAAAVgArABWACsAFYAKwAVeD+/6tQgKOngQg0AHEDAAgQEAAYABi39AwAABWACsAFYAKwAVgArABV4P7/q1CAo6eBCJgAcQMACBAQABgAGLf0DAAAFYAKwAVgArABWACsAFXg/v+rUICjp4EI/ABxAwAIEBAAGAAYt/QMAAAVgArABWACsAFYAKwAVeD+/6tQgKOngQlgAHEDAAgQEAAYABi39AwAABWACsAFYAKwAVgArABV4P7/q1CAo6eBCcQAcQMACBAQABgAGLf0DAAAFYAKwAVgArABWACsAFXg/v+rUICjp4EKKABxAwAIEBAAGAAYt/QMAAAVgArABWACsAFYAKwAVeD+/6tQgKOngQqMAHEDAAgQEAAYABi39AwAABWACsAFYAKwAVgArABV4P7/q1CAo6eBCvAAcQMACBAQABgAGLf0DAAAFYAKwAVgArABWACsAFXg/v+rUICjp4ELVABxAwAIEBAAGAAYt/QMAAAVgArABWACsAFYAKwAVeD+/6tQgKOngQu4AHEDAAgQEAAYABi39AwAABWACsAFYAKwAVgArABV4P7/q1CAo6eBDBwAcQMACBAQABgAGLf0DAAAFYAKwAVgArABWACsAFXg/v+rUICjp4EMgABxAwAIEBAAGAAYt/QMAAAVgArABWACsAFYAKwAVeD+/6tQgKOngQzkAHEDAAgQEAAYABi39AwAABWACsAFYAKwAVgArABV4P7/q1CAo6eBDUgAcQMACBAQABgAGLf0DAAAFYAKwAVgArABWACsAFXg/v+rUICjp4ENrABxAwAIEBAAGAAYt/QMAAAVgArABWACsAFYAKwAVeD+/6tQgKOngQ4QAHEDAAgQEAAYABi39AwAABWACsAFYAKwAVgArABV4P7/q1CAo6eBDnQAcQMACBAQABgAGLf0DAAAFYAKwAVgArABWACsAFXg/v+rUICjp4EO2ABxAwAIEBAAGAAYt/QMAAAVgArABWACsAFYAKwAVeD+/6tQgKOngQ88AHEDAAgQEAAYABi39AwAABWACsAFYAKwAVgArABV4P7/q1CAo6eBD6AAcQMACBAQABgAGLf0DAAAFYAKwAVgArABWACsAFXg/v+rUICjp4EQBABxAwAIEBAAGAAYt/QMAAAVgArABWACsAFYAKwAVeD+/6tQgKOngRBoAHEDAAgQEAAYABi39AwAABWACsAFYAKwAVgArABV4P7/q1CAo6eBEMwAcQMACBAQABgAGLf0DAAAFYAKwAVgArABWACsAFXg/v+rUICjp4ERMABxAwAIEBAAGAAYt/QMAAAVgArABWACsAFYAKwAVeD+/6tQgKOngRGUAHEDAAgQEAAYABi39AwAABWACsAFYAKwAVgArABV4P7/q1CAo6eBEfgAcQMACBAQABgAGLf0DAAAFYAKwAVgArABWACsAFXg/v+rUICjp4ESXABxAwAIEBAAGAAYt/QMAAAVgArABWACsAFYAKwAVeD+/6tQgKOngRLAAHEDAAgQEAAYABi39AwAABWACsAFYAKwAVgArABV4P7/q1CAo6eBEyQAcQMACBAQABgAGLf0DAAAFYAKwAVgArABWACsAFXg/v+rUICjp4ETiABxAwAIEBAAGAAYt/QMAAAVgArABWACsAFYAKwAVeD+/6tQgB9DtnVIROeCJ9ijp4EAAABxAwAIEBAAGAAYt/QMAAAVgArABWACsAFYAKwAVeD+/6tQgKOngQBkAHEDAAgQEAAYABi39AwAABWACsAFYAKwAVgArABV4P7/q1CAo6eBAMgAcQMACBAQABgAGLf0DAAAFYAKwAVgArABWACsAFXg/v+rUICjp4EBLABxAwAIEBAAGAAYt/QMAAAVgArABWACsAFYAKwAVeD+/6tQgKOngQGQAHEDAAgQEAAYABi39AwAABWACsAFYAKwAVgArABV4P7/q1CAo6eBAfQAcQMACBAQABgAGLf0DAAAFYAKwAVgArABWACsAFXg/v+rUICjp4ECWABxAwAIEBAAGAAYt/QMAAAVgArABWACsAFYAKwAVeD+/6tQgKOngQK8AHEDAAgQEAAYABi39AwAABWACsAFYAKwAVgArABV4P7/q1CAo6eBAyAAcQMACBAQABgAGLf0DAAAFYAKwAVgArABWACsAFXg/v+rUICjp4EDhABxAwAIEBAAGAAYt/QMAAAVgArABWACsAFYAKwAVeD+/6tQgKOngQPoAHEDAAgQEAAYABi39AwAABWACsAFYAKwAVgArABV4P7/q1CAo6eBBEwAcQMACBAQABgAGLf0DAAAFYAKwAVgArABWACsAFXg/v+rUICjp4EEsABxAwAIEBAAGAAYt/QMAAAVgArABWACsAFYAKwAVeD+/6tQgKOngQUUAHEDAAgQEAAYABi39AwAABWACsAFYAKwAVgArABV4P7/q1CAo6eBBXgAcQMACBAQABgAGLf0DAAAFYAKwAVgArABWACsAFXg/v+rUICjp4EF3ABxAwAIEBAAGAAYt/QMAAAVgArABWACsAFYAKwAVeD+/6tQgKOngQZAAHEDAAgQEAAYABi39AwAABWACsAFYAKwAVgArABV4P7/q1CAo6eBBqQAcQMACBAQABgAGLf0DAAAFYAKwAVgArABWACsAFXg/v+rUICjp4EHCABxAwAIEBAAGAAYt/QMAAAVgArABWACsAFYAKwAVeD+/6tQgKOngQdsAHEDAAgQEAAYABi39AwAABWACsAFYAKwAVgArABV4P7/q1CAo6eBB9AAcQMACBAQABgAGLf0DAAAFYAKwAVgArABWACsAFXg/v+rUICjp4EINABxAwAIEBAAGAAYt/QMAAAVgArABWACsAFYAKwAVeD+/6tQgKOngQiYAHEDAAgQEAAYABi39AwAABWACsAFYAKwAVgArABV4P7/q1CAo6eBCPwAcQMACBAQABgAGLf0DAAAFYAKwAVgArABWACsAFXg/v+rUICjp4EJYABxAwAIEBAAGAAYt/QMAAAVgArABWACsAFYAKwAVeD+/6tQgKOngQnEAHEDAAgQEAAYABi39AwAABWACsAFYAKwAVgArABV4P7/q1CAo7yBCiiAUAUAnQEqoABaAANHCIWFiJmEiBKCAAYoDwh1VJruIdVSa7iHVUmu4h1VJruIdVSa7iG8AP74eQCjp4EKjABxAwANEBAAGAAYt/QMAAAVgArABWACsAFYAKwAVeD+/6tQgKOngQrwAHEDAA0QEAAYABi39AwAABWACsAFYAKwAVgArABV4P7/q1CAo6eBC1QAcQMADRAQABgAGLf0DAAAFYAKwAVgArABWACsAFXg/v+rUICjp4ELuABxAwANEBAAGAAYt/QMAAAVgArABWACsAFYAKwAVeD+/6tQgKOngQwcAHEDAA0QEAAYABi39AwAABWACsAFYAKwAVgArABV4P7/q1CAo6eBDIAAcQMADRAQABgAGLf0DAAAFYAKwAVgArABWACsAFXg/v+rUICjp4EM5ABxAwANEBAAGAAYt/QMAAAVgArABWACsAFYAKwAVeD+/6tQgKOngQ1IAHEDAA0QEAAYABi39AwAABWACsAFYAKwAVgArABV4P7/q1CAo6eBDawAcQMADRAQABgAGLf0DAAAFYAKwAVgArABWACsAFXg/v+rUICjp4EOEABxAwANEBAAGAAYt/QMAAAVgArABWACsAFYAKwAVeD+/6tQgKOngQ50AHEDAA0QEAAYABi39AwAABWACsAFYAKwAVgArABV4P7/q1CAo6eBDtgAcQMADRAQABgAGLf0DAAAFYAKwAVgArABWACsAFXg/v+rUICjp4EPPABxAwANEBAAGAAYt/QMAAAVgArABWACsAFYAKwAVeD+/6tQgKOngQ+gAHEDAA0QEAAYABi39AwAABWACsAFYAKwAVgArABV4P7/q1CAo6eBEAQAcQMADRAQABgAGLf0DAAAFYAKwAVgArABWACsAFXg/v+rUICjp4EQaABxAwANEBAAGAAYt/QMAAAVgArABWACsAFYAKwAVeD+/6tQgKOngRDMAHEDAA0QEAAYABi39AwAABWACsAFYAKwAVgArABV4P7/q1CAo6eBETAAcQMADRAQABgAGLf0DAAAFYAKwAVgArABWACsAFXg/v+rUICjp4ERlABxAwANEBAAGAAYt/QMAAAVgArABWACsAFYAKwAVeD+/6tQgKOngRH4AHEDAA0QEAAYABi39AwAABWACsAFYAKwAVgArABV4P7/q1CAo6eBElwAcQMADRAQABgAGLf0DAAAFYAKwAVgArABWACsAFXg/v+rUICjp4ESwABxAwANEBAAGAAYt/QMAAAVgArABWACsAFYAKwAVeD+/6tQgKOngRMkAHEDAA0QEAAYABi39AwAABWACsAFYAKwAVgArABV4P7/q1CAo6eBE4gAcQMADRAQABgAGLf0DAAAFYAKwAVgArABWACsAFXg/v+rUIAfQ7Z1R4vngjvEo6eBAAAAcQMADRAQABgAGLf0DAAAFYAKwAVgArABWACsAFXg/v+rUICjp4EAZABxAwANEBAAGAAYt/QMAAAVgArABWACsAFYAKwAVeD+/6tQgKOngQDIAHEDAA0QEAAYABi39AwAABWACsAFYAKwAVgArABV4P7/q1CAo6eBASwAcQMADRAQABgAGLf0DAAAFYAKwAVgArABWACsAFXg/v+rUICjp4EBkABxAwANEBAAGAAYt/QMAAAVgArABWACsAFYAKwAVeD+/6tQgKOngQH0AHEDAA0QEAAYABi39AwAABWACsAFYAKwAVgArABV4P7/q1CAo6eBAlgAcQMADRAQABgAGLf0DAAAFYAKwAVgArABWACsAFXg/v+rUICjp4ECvABxAwANEBAAGAAYt/QMAAAVgArABWACsAFYAKwAVeD+/6tQgKOngQMgAHEDAA0QEAAYABi39AwAABWACsAFYAKwAVgArABV4P7/q1CAo6eBA4QAcQMADRAQABgAGLf0DAAAFYAKwAVgArABWACsAFXg/v+rUICjp4ED6ABxAwANEBAAGAAYt/QMAAAVgArABWACsAFYAKwAVeD+/6tQgKOngQRMAHEDAA0QEAAYABi39AwAABWACsAFYAKwAVgArABV4P7/q1CAo6eBBLAAcQMADRAQABgAGLf0DAAAFYAKwAVgArABWACsAFXg/v+rUICjp4EFFABxAwANEBAAGAAYt/QMAAAVgArABWACsAFYAKwAVeD+/6tQgKOngQV4AHEDAA0QEAAYABi39AwAABWACsAFYAKwAVgArABV4P7/q1CAo6eBBdwAcQMADRAQABgAGLf0DAAAFYAKwAVgArABWACsAFXg/v+rUICjp4EGQABxAwANEBAAGAAYt/QMAAAVgArABWACsAFYAKwAVeD+/6tQgKOngQakAHEDAA0QEAAYABi39AwAABWACsAFYAKwAVgArABV4P7/q1CAo6eBBwgAcQMADRAQABgAGLf0DAAAFYAKwAVgArABWACsAFXg/v+rUICjp4EHbABxAwANEBAAGAAYt/QMAAAVgArABWACsAFYAKwAVeD+/6tQgKOngQfQAHEDAA0QEAAYABi39AwAABWACsAFYAKwAVgArABV4P7/q1CAo6eBCDQAcQMADRAQABgAGLf0DAAAFYAKwAVgArABWACsAFXg/v+rUICjp4EImABxAwANEBAAGAAYt/QMAAAVgArABWACsAFYAKwAVeD+/6tQgKOngQj8AHEDAA0QEAAYABi39AwAABWACsAFYAKwAVgArABV4P7/q1CAo6eBCWAAcQMADRAQABgAGLf0DAAAFYAKwAVgArABWACsAFXg/v+rUICjp4EJxABxAwANEBAAGAAYt/QMAAAVgArABWACsAFYAKwAVeD+/6tQgKOngQooAHEDAA0QEAAYABi39AwAABWACsAFYAKwAVgArABV4P7/q1CAo6eBCowAcQMADRAQABgAGLf0DAAAFYAKwAVgArABWACsAFXg/v+rUICjp4EK8ABxAwANEBAAGAAYt/QMAAAVgArABWACsAFYAKwAVeD+/6tQgKOngQtUAHEDAA0QEAAYABi39AwAABWACsAFYAKwAVgArABV4P7/q1CAo6eBC7gAcQMADRAQABgAGLf0DAAAFYAKwAVgArABWACsAFXg/v+rUICjp4EMHABxAwANEBAAGAAYt/QMAAAVgArABWACsAFYAKwAVeD+/6tQgKOngQyAAHEDAA0QEAAYABi39AwAABWACsAFYAKwAVgArABV4P7/q1CAo6eBDOQAcQMADRAQABgAGLf0DAAAFYAKwAVgArABWACsAFXg/v+rUICjp4ENSABxAwANEBAAGAAYt/QMAAAVgArABWACsAFYAKwAVeD+/6tQgKOngQ2sAHEDAA0QEAAYABi39AwAABWACsAFYAKwAVgArABV4P7/q1CAo6eBDhAAcQMADRAQABgAGLf0DAAAFYAKwAVgArABWACsAFXg/v+rUICjp4EOdABxAwANEBAAGAAYt/QMAAAVgArABWACsAFYAKwAVeD+/6tQgKOngQ7YAHEDAA0QEAAYABi39AwAABWACsAFYAKwAVgArABV4P7/q1CAo6eBDzwAcQMADRAQABgAGLf0DAAAFYAKwAVgArABWACsAFXg/v+rUICjp4EPoABxAwANEBAAGAAYt/QMAAAVgArABWACsAFYAKwAVeD+/6tQgKOngRAEAHEDAA0QEAAYABi39AwAABWACsAFYAKwAVgArABV4P7/q1CAo6eBEGgAcQMADRAQABgAGLf0DAAAFYAKwAVgArABWACsAFXg/v+rUICjp4EQzABxAwANEBAAGAAYt/QMAAAVgArABWACsAFYAKwAVeD+/6tQgKOngREwAHEDAA0QEAAYABi39AwAABWACsAFYAKwAVgArABV4P7/q1CAo6eBEZQAcQMADRAQABgAGLf0DAAAFYAKwAVgArABWACsAFXg/v+rUICjp4ER+ABxAwANEBAAGAAYt/QMAAAVgArABWACsAFYAKwAVeD+/6tQgBxTu2uku4+zgQC3iveBAfGCAabwgQO7kbOCMgC3i/eBAfGCEh/wggQu', 'base64');
const VTT = Buffer.from('WEBVTT\n\n00:00:01.000 --> 00:00:03.000\nhello\n\n00:00:05.000 --> 00:00:07.000\nworld\n', 'utf8');
const T = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webm': 'video/webm' };
const fails = [];
const say = (s) => console.log(s);
function want(cond, msg) { if (cond) say('  ok   ' + msg); else { say('  FAIL ' + msg); fails.push(msg); } }
const server = http.createServer((q, r) => {
  const u = decodeURIComponent((q.url || '/').split('?')[0]);
  if (u === '/a.webm') { r.writeHead(200, { 'Content-Type': 'video/webm', 'Content-Length': CLIP.length }); r.end(CLIP); return; }
  const f = path.join(ROOT, u === '/' ? 'index.html' : u);
  if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); r.end(); return; }
  r.writeHead(200, { 'Content-Type': T[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r);
});
server.listen(0, '127.0.0.1', async () => {
  const port = server.address().port;
  say('guard: measuring ' + ROOT);
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox', '--disable-gpu', '--autoplay-policy=no-user-gesture-required'] });
  try {
    const ctx = await b.newContext({ serviceWorkers: 'block', viewport: { width: 1280, height: 1000 } });
    await ctx.addInitScript(() => { try { localStorage.setItem('vp-tour.v1', '1'); localStorage.setItem('vp-tips-off.v1', '1'); } catch (e) {} });
    const p = await ctx.newPage();
    const toast = () => p.evaluate(() => { const t = document.getElementById('vpToast'); return t ? (t.textContent || '').trim().slice(0, 140) : ''; });
    // The app queues its notices (it says "- N earlier updates skipped"), so a line can arrive seconds after the key.
    const waitToast = async (re, ms) => {
      const end = Date.now() + (ms || 5000); let last = '';
      while (Date.now() < end) { last = await toast(); if (re.test(last)) return last; await p.waitForTimeout(200); }
      return last;
    };
    // Every distinct notice the toast shows in the window, so a badge or a tip landing in between cannot hide the answer.
    const collectToast = async (ms) => {
      const seen = new Set(); const end = Date.now() + (ms || 6000);
      while (Date.now() < end) { const t = await toast(); if (t) seen.add(t); await p.waitForTimeout(150); }
      return [...seen];
    };
    const said = () => p.evaluate(() => {
      const bits = [];
      const t = document.getElementById('vpToast'); if (t && t.textContent) bits.push(t.textContent.trim());
      const m = document.getElementById('lpSubMsg'); if (m && m.textContent) bits.push(m.textContent.trim());
      document.querySelectorAll('[role="status"]').forEach((e) => { const s = (e.textContent || '').trim(); if (s && s.length < 140 && /subtitle/i.test(s)) bits.push(s); });
      return bits.join(' | ').slice(0, 300);
    });
    const clear = () => p.evaluate(() => { const t = document.getElementById('vpToast'); if (t) t.textContent = ''; });
    const syncVal = () => p.evaluate(() => { const e = document.getElementById('lpSubSyncVal'); return e ? (e.textContent || '').trim() : null; });
    await p.goto('http://127.0.0.1:' + port + '/index.html');
    await p.waitForTimeout(1400);
    await p.keyboard.press('Escape');
    await p.waitForTimeout(400);
    await p.setInputFiles('#lpFile', { name: 'a.webm', mimeType: 'video/webm', buffer: CLIP });
    let ready = 0;
    for (let i = 0; i < 40; i++) { ready = await p.evaluate(() => { const v = document.querySelector('video#lpVideo'); return v ? v.readyState : 0; }); if (ready >= 2) break; await p.waitForTimeout(250); }
    want(ready >= 2, 'a file from this device is loaded and decodable (readyState ' + ready + ')');
    if (ready < 2) throw new Error('no playable file');
    await p.evaluate(() => { const v = document.getElementById('lpVideo'); v.muted = true; v.play().catch(() => {}); });
    await p.waitForTimeout(700);
    const panel = await said();
    want(/no subtitles/i.test(panel), 'the panel itself already says this file has no subtitles (said: "' + panel.slice(0, 80) + '")');
    for (const k of ['F6', 'F7', 'F8']) {
      await clear();
      await p.keyboard.press(k);
      await p.waitForTimeout(200);
      let lines = await collectToast(9000);
      // The app queues its notices and the first press can land behind the page's own tips, so one more press is allowed
      // to put the answer on screen. A key that answers at all answers again.
      if (!lines.some((t) => /needs a subtitle file|Subtitles:/.test(t))) {
        await p.keyboard.press(k); await p.waitForTimeout(200);
        lines = lines.concat(await collectToast(5000));
      }
      const line = lines.join(' | ');
      want(!/Subtitles: *0\.0 s/.test(line), 'A: ' + k + ' does not answer "Subtitles: 0.0 s" on a file with no subtitles (said: "' + line.slice(0, 90) + '")');
      want(/needs a subtitle file/i.test(line), 'A: ' + k + ' says the file has no subtitles (said: "' + line.slice(0, 90) + '")');
    }
    await clear();
    await p.keyboard.press('F9');
    await p.waitForTimeout(200);
    let f9l = await collectToast(9000);
    if (!f9l.some((t) => /needs a subtitle file|Subtitles:/.test(t))) {
      await p.keyboard.press('F9'); await p.waitForTimeout(200);
      f9l = f9l.concat(await collectToast(5000));
    }
    const f9 = f9l.join(' | ');
    want(/needs a subtitle file/i.test(f9), 'B: F9 answers on a file with no subtitles instead of staying silent (said: "' + f9.slice(0, 90) + '")');
    // C: a real subtitle file, and the keys work
    await p.setInputFiles('#lpSubFile', { name: 'two.vtt', mimeType: 'text/vtt', buffer: VTT });
    await p.waitForTimeout(900);
    const afterLoad = await said();
    want(!/no subtitles/i.test(afterLoad), 'C: the subtitle file loaded, so the panel no longer says the file has none (said: "' + afterLoad.slice(0, 90) + '")');
    const v0 = await syncVal();
    await clear();
    await p.keyboard.press('F6');
    await p.waitForTimeout(250);
    const nudge = await waitToast(/Subtitles:/, 5000);
    const v1 = await syncVal();
    want(/Subtitles:/i.test(nudge) && !/no subtitles/i.test(nudge), 'C: with subtitles loaded F6 still nudges and says the timing (said: "' + nudge.slice(0, 90) + '")');
    want(String(v0) !== String(v1), 'C: and the sync value really moved (' + v0 + ' -> ' + v1 + ')');
  } catch (e) {
    say('  FAIL ' + (e && e.message ? e.message : e));
    fails.push(String(e && e.message ? e.message : e));
  } finally {
    await b.close(); server.close();
  }
  if (fails.length) { say('GUARD FAILED: ' + fails.length + ' check(s)'); process.exit(1); }
  say('GUARD PASSED');
});

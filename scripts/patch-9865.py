# Round 9865 (worker 14): "Nothing is uploaded" on the shelf card, watched with a recording proxy that is proved
# able to catch an upload (a beacon before and after the window) and shown to fail against a deliberate leak.
# Test: tests/round9865-a-saved-copy-never-leaves-the-device.browser.cjs - no app file changes, so this module
# authorises the lane note only and declares the base hash of the one file it touches.
import base64, io, os
BASEFILE_0 = "docs/lane-notes/w14.md ef76e4c0c07e8a314ef57ab016927bf79cdd9264be7a0bcef228dee280cf832a"

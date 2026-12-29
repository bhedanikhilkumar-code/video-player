
## A field hears its own help (round w17)

Three fields carry a static help sentence in a paragraph beside them, and none of them was tied to it:

| field | help it never heard |
| --- | --- |
| `#linkInput` | "Any YouTube link works: a video, a Shorts clip, a live stream, or one you copied with Share." (`#linkHint`) |
| `#mediaExportPreview349` | "Link selection is a snapshot. Refresh after editing a link." (`#mediaExportSnapshot349`) |
| `#lcOffset445` | "Reference time equals main time plus this offset..." (`#lcOffsetHint445`) |

Measured on the base: 130 visible fields, 32 with a hint paragraph right beside them, and exactly one of those tied to
its field with `aria-describedby` (`#dlNamePat` -> `#dlNameHint`). That one is what makes the other three a defect
rather than a style: the app already does this where it remembered to.

The other sixteen are live status lines - "No media folder selected.", "No playlist preview yet.", "The list could not be
loaded." - and they must not be described, because they change under the person and already live in a status region.
The guard reads three of them and requires them to stay out, so a fix that wired every hint would fail it. Hints with no
id, and the ones shared by a group of controls, are left alone for now and are named in the guard's census.

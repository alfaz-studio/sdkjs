# Sonacove viewer fork of ONLYOFFICE sdkjs

ONLYOFFICE's presentation engine, changed to run as a low-memory, sync-able slideshow player on a bare page.
Based on tag v10.0.0.169. Licensed AGPL-3.0 like upstream; anyone we serve it to can get this source.

Sonacove chose to build its own player instead (see `docs/presentation-player-research.md` in the
`alfaz-studio/sonacove` repo). This branch is kept as the reference implementation and for its measurements.

## What changed

- **Player-only mode** (`new Asc.asc_docs_api({ playerOnly: true, ... })`). It skips the editor's slide cache,
  chart-style presets, layout/theme thumbnails, the layout of unused layouts, placeholders and notes, and spell checking.
- **`asc_openDocumentFromBin(bytes, mediaUrls)`** opens a deck converted ahead of time (`Editor.bin` from `x2t`) with no
  document server.
- **Click routing:** a shape an animation has hidden takes no clicks.
- **Sync:** `asc_SlideShowSetSync(true)` reports each accepted input as `asc_onSlideShowAnimEvent(type, shapeId)`, and
  `asc_SlideShowApplyEvent(type, shapeId, instant)` replays it on another viewer.
- **Low-memory drawing** (`asc_SetLowMemorySlideShow`, on by default):
  - plain objects are drawn directly instead of through per-object canvases;
  - only the changed area of a frame is redrawn;
  - Morph fades and backgrounds need no working canvases, and textures free their canvases at once;
  - what lies under a GIF is kept, so a GIF frame redraws only the GIF.
- **GIF:** frames decode into one buffer, hidden GIFs are not decoded, and only `.gif` files are fetched.
- **Fonts:** only the faces the laid-out text uses are loaded.

## Files here

- `build.sh`: build and Closure-compile `sdk-all-min.js` / `sdk-all.js`.
- `player.html`: the bare player page. Serve it from a document server's `web-apps/apps/presentationeditor/raw/`, with
  converted decks under `raw/bin/<deck>/{Editor.bin,media.txt,media/}`.
- `deck-slim.py`: scales every picture in a PPTX to the largest size it is shown at.

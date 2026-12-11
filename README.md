# NOVA 104 — scroll-scrubbed product page

Live: https://instinctai-dev.github.io/nova-104/ (GitHub Pages, public repo
`instinctai-dev/nova-104`). The site is plain static files at the repo root.

## Open it

Double-click `index.html`, or serve the folder:

```bash
python3 -m http.server 8000
# then open http://localhost:8000
```

Serving is only needed if a browser blocks local files; the page works from `file://` too.

## How the scroll effect works

The reference clip (10 s, 24 fps) is cut into 240 stills. They are drawn to a
`<canvas>` whose frame index follows the scroll position inside the tall
`.seq` section (420vh, sticky stage). A small amount of easing on the scroll
value keeps the motion continuous instead of stepping frame to frame, and a
gentle push-in is added while the single switch is in the air so it reads well
on a phone.

- 240 frames, 720×406 WebP, 3.3 MB total, preloaded behind a progress loader.
- Drawn at device pixel ratio (capped at 2), never upscaled past 1.45× source.
- One `requestAnimationFrame` loop; it repaints only when the frame index or the
  zoom actually changes.
- Captions, the stage counter and the progress rail are driven from the same
  scroll value, so there are no dead zones in the sequence.

## Files

```
index.html
assets/css/style.css
assets/js/main.js
assets/frames/f0001.webp … f0240.webp
assets/fonts/   Space Grotesk + Inter (latin subset, self-hosted)
assets/img/noise.png
```

## Swapping in a different clip

```bash
ffmpeg -i new-clip.mp4 -vsync 0 -vf scale=720:-1 /tmp/f_%04d.png
# then convert each PNG to WebP q70 and name it f0001.webp … f0NNN.webp
```

Then set `FRAME_COUNT` in `assets/js/main.js` and the frame dimensions
(`IMG_W`, `IMG_H`) to match. Stage labels live in the `STAGES` array; captions
are the six `.cap` blocks in `index.html`.

## Placeholder content

The brand, copy and spec table are placeholders written to fit the footage.
Specs are plausible, not real: the page footer says so.

The call to action points at in-page actions only (replay the sequence, copy the
page link) because there is no store URL yet. Every control on the page does
something; nothing is a dead button.

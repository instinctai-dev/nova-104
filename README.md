# NOVA 104 — scroll-scrubbed keyboard page

A static product page for a full-size mechanical keyboard. The scroll position
drives a 240-frame film of the board coming apart and going back together, and
five numbered stages explain what is happening.

Live: https://instinctai-dev.github.io/nova-104/ (GitHub Pages, public repo
`instinctai-dev/nova-104`). The site is plain static files at the repo root.

## Open it

Double-click `index.html`, or serve the folder:

```bash
python3 -m http.server 8000
# then open http://localhost:8000
```

Serving is only needed if a browser blocks local files; the page works from
`file://` too.

## Page shape

1. Fixed nav — brand, Design / Performance / Specs, stage counter, Request access.
2. Hero inside the sticky film — eyebrow, oversized headline, one-line product
   line, "scroll to disassemble" cue.
3. Five stages (01 Lift, 02 Switch, 03 Field, 04 Return, 05 Together), each with
   a short headline and one paragraph, over the scrubbed footage. A progress
   rail (00–05) sits on the right on desktop and along the bottom on phones.
4. Design — three lettered cards (A Gasket mount, B Hot-swap sockets,
   C South-facing light).
5. Performance — headline, paragraph, four big figures.
6. Technical data — label/value spec table.
7. Reserve — closing form (name + email), footer.

## How the scroll effect works

The source clip (10 s, 24 fps, 848×478) is cut into 240 stills and drawn to a
`<canvas>` whose frame index follows scroll progress inside the tall `.film`
section (760vh, sticky stage). The hero is a 2-second video loop; the canvas
takes over as the first stage arrives.

- 240 frames, WebP at native 848 px width, 3.4 MB total, preloaded behind a
  top progress bar.
- Drawn at device pixel ratio (capped at 2); cover on wide screens, contain on
  portrait so the 16:9 footage is never cropped into a letterbox strip.
- Scroll progress is damped (`1 - exp(-dt * 6.2)`) so the motion is continuous
  and reads as deliberate rather than stepped.
- A gentle push-in is applied while the single switch is in the air.
- Chapters, the counter and the rail are all driven from the same scroll value,
  so there are no dead zones.
- `prefers-reduced-motion` falls back to a plain stacked layout with the frames
  shown as a still and every chapter visible.

## Files

```
index.html
assets/css/style.css
assets/js/main.js
assets/frames/f0001.webp … f0240.webp
assets/video/hero.mp4          (2 s loop for the hero)
assets/video/hero-poster.jpg
assets/fonts/BigShoulders.woff2   (display, 900)
assets/fonts/InstrumentSans.woff2 (body)
```

## Rebuilding the frames

```bash
ffmpeg -i clip.mp4 -vsync 0 -vf scale=848:-1 /tmp/f_%04d.png
# convert each PNG to WebP q72 and name it f0001.webp … f0NNN.webp
```

Then set `FRAME_COUNT`, `IMG_W` and `IMG_H` in `assets/js/main.js`. Stage copy
lives in the `.chapter` blocks in `index.html`; their `data-start` / `data-end`
values decide which frame range each stage sits over, and the rail `data-at`
values must match.

## Placeholder content

The brand, copy and spec table are placeholders written to fit the footage.
Specs are plausible, not real; the footer says so. The Reserve form validates
and then states plainly that nothing was sent and no email is stored — it does
not pretend to sign anyone up. There is no store link yet, so no control on the
page claims to sell anything.

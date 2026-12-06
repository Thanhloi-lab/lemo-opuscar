# Hybrid Workflow Guide (`image-generation` + Lemo-Opuscar 2.5D Engine)

`pastoral-cel-anime` supports **two compositing modes** directly on [`demo/pastoral_engine.js`](demo/pastoral_engine.js):

1. **Pure-Code Mode (default):** Procedurally draws layered gouache cumulus clouds, hazy teal ridges, travelling wind-wave grass tufts, dappled overhead foliage canopies, weathered cedar planks, golden sunlight rays, drifting seeds (`24 fps`), and warm-ink two-tone cels (`12 fps`) in pure Canvas2D—zero external image dependencies.
2. **Hybrid `✦` Mode (`?hybrid=1`):** Uses an image generator (or your own hand-painted plates) to supply high-resolution painted backgrounds or cutouts inside `<film_dir>/assets/`, composited in 2.5D multiplane parallax beneath live wind motes, canopy sunbeams, subtitles, and brand logo.

---

## Asset Naming Convention in `<film_dir>/assets/`

When `?hybrid=1` is enabled (or plates are explicitly verified at build time), the engine loads optional plates from `<film_dir>/assets/`:

| Filename | Layer Role | Separation Requirements |
| :--- | :--- | :--- |
| `bg_sky.png` | Gouache sky & cumulus clouds (`Layer 1`) | `9:16` (`1080×1920`), keep top-left (`0–12% Y`) clean and light for dark-ink brand logo. |
| `bg_mid.png` | Distant misty hills / meadow / wooden porch (`Layer 2`) | Transparent PNG sky region above the horizon so drifting Layer 1 clouds show through. |
| `hero_prop.png` | Hero prop / footwear / focal object (`Layer 3`) | Clean transparent PNG silhouette, warm espresso-brown outline (`#3D2B1F`), sunlit from upper-right to match canopy rays. |

> **Important (No 404s):** Never let `index.html` speculatively fetch `./assets/*.png` when those files do not exist on disk—Lemo-Opuscar's `core/render/still.mjs` and `video.mjs` abort immediately on any HTTP `404`. Only enable `?hybrid=1` or load confirmed paths present inside `<film_dir>/assets/`.

---

## Copyright-Safe Prompt Templates (for Image Generation)

*(Never name any copyrighted studio, film, or character; describe physical gouache, daylight warmth, and two-tone cel craft directly.)*

### 1. Sky & Clouds Plate (`bg_sky.png`)
```text
Vertical 9:16 hand-painted Japanese pastoral anime background painting, traditional gouache and watercolor texture on paper. Luminous clear azure summer sky fading to warm cream horizon glow, towering sculpted cream-white cumulus clouds with soft periwinkle-lavender shadow undersides. Keep the upper-left sky corner bright, calm and airy without heavy dark branches. Warm nostalgic morning sunlight, painterly brush texture, zero text, zero logos, no characters.
```

### 2. Meadow & Porch Midground (`bg_mid.png`)
```text
Vertical 9:16 transparent-sky PNG foreground/midground background art in classic hand-painted Japanese countryside anime gouache style. Upper 45% completely clear sky area for compositing, bottom 55% showing soft sunlit green meadow hills fading into distant misty teal mountains, and in the lower foreground a warm weathered cedar wood porch step catching golden morning sunlight and soft leaf shadows. Painterly brush strokes, warm espresso-brown organic outlines, no characters, no shoes, no text.
```

### 3. Hero Cel Object / Sneaker (`hero_prop.png`)
```text
Isolated athletic sneaker in classic hand-painted cel anime illustration style, three-quarter side profile resting flat on a clean transparent background. Flat two-tone cel shading with crisp warm cream sunlight rim highlight on the upper edge and soft warm-plum shadow underside, subtle sculpted foam midsole, warm espresso-brown hand-drawn outlines (not pure black), coral-terracotta accent detail, soft gouache color harmony matching a sunlit morning porch. No floor, no text, no watermark.
```

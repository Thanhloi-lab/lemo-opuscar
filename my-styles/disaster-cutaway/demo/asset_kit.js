/**
 * Disaster Cutaway Documentary — Shared Asset Bank, Recolor Engine & Minimal-Motion Animator
 * Location: ~/lemo-my-styles/disaster-cutaway/demo/asset_kit.js
 *
 * Allows ANY accident documentary episode to reuse one shared asset library:
 *   1. Load shared textures, multi-frame character cycles (diver_swim, human_walk,
 *      human_crawl, human_drown, human_rescue, human_trapped), and modular tools
 *      (oxygen_tank, trekking_pole, backpack, flashlight, caving_helmet, shovel,
 *      wheelbarrow, stretcher, boat_red, catfish_giant) via catalog.json.
 *   2. Dynamically recolor ANY silhouette actor (fill + outline + neon glow +
 *      firefighter reflective stripes) OR selectively recolor ANY full-color cutout
 *      wetsuit/prop via pixel-accurate HSL hue remapping (leaving black tanks,
 *      masks, dark hardware, and ink outlines 100% untouched) + optional colored
 *      outer rim/alert outline.
 *   3. Animate actors via minimal stepped frame-cycles (3-8 fps) layered cleanly
 *      over smooth 24 fps path motion, camera moves, bubbles, and lighting.
 */

const _spriteCache = new Map();

function loadImage(src) {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

// ---------------------------------------------------------------------------
// RGB <-> HSL Helpers for Selective Cutout Recoloring
// ---------------------------------------------------------------------------
function rgbToHsl(r, g, b) {
  r /= 255;
  g /= 255;
  b /= 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  let h = 0;
  let s = 0;
  const l = (max + min) * 0.5;
  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case r:
        h = (g - b) / d + (g < b ? 6 : 0);
        break;
      case g:
        h = (b - r) / d + 2;
        break;
      default:
        h = (r - g) / d + 4;
        break;
    }
    h *= 60;
  }
  return [h, s, l];
}

function hslToRgb(h, s, l) {
  h = ((h % 360) + 360) % 360;
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = l - c * 0.5;
  let r = 0, g = 0, b = 0;
  if (h < 60) [r, g, b] = [c, x, 0];
  else if (h < 120) [r, g, b] = [x, c, 0];
  else if (h < 180) [r, g, b] = [0, c, x];
  else if (h < 240) [r, g, b] = [0, x, c];
  else if (h < 300) [r, g, b] = [x, 0, c];
  else [r, g, b] = [c, 0, x];
  return [
    Math.round((r + m) * 255),
    Math.round((g + m) * 255),
    Math.round((b + m) * 255),
  ];
}

function hueInRange(h, lo, hi) {
  h = ((h % 360) + 360) % 360;
  lo = ((lo % 360) + 360) % 360;
  hi = ((hi % 360) + 360) % 360;
  if (lo <= hi) return h >= lo && h <= hi;
  return h >= lo || h <= hi;
}

// ---------------------------------------------------------------------------
// Core Cached Recolor + Outline + Glow Synthesizer
// ---------------------------------------------------------------------------

/**
 * Render a pure-white silhouette mask with custom fillColor, crisp multi-angle
 * outlineColor/outlinePx, optional neon outer glow, and optional rescuer reflective bands.
 * Returns a cached offscreen canvas ready for fast drawImage().
 */
export function getStyledMask(img, opts = {}) {
  if (!img) return null;
  const {
    fillColor = '#ffffff',
    outlineColor = '#000000',
    outlinePx = 5,
    glowColor = '',
    glowBlur = 0,
    reflectiveStripes = false,
    stripeColor = '#ffffff',
    stripeRatios = [0.42, 0.58, 0.84],
  } = opts;

  const key = `mask|${img.src}|${fillColor}|${outlineColor}|${outlinePx}|${glowColor}|${glowBlur}|${reflectiveStripes}|${stripeColor}`;
  if (_spriteCache.has(key)) return _spriteCache.get(key);

  const pad = Math.ceil(outlinePx + glowBlur * 1.4 + 8);
  const cw = img.width + pad * 2;
  const ch = img.height + pad * 2;

  // Build tinted solid copies for fill & outline using source-in compositing
  const makeTinted = (color) => {
    const t = document.createElement('canvas');
    t.width = img.width;
    t.height = img.height;
    const g = t.getContext('2d');
    g.drawImage(img, 0, 0);
    g.globalCompositeOperation = 'source-in';
    g.fillStyle = color;
    g.fillRect(0, 0, t.width, t.height);
    return t;
  };

  const out = document.createElement('canvas');
  out.width = cw;
  out.height = ch;
  const ctx = out.getContext('2d');

  // 1. Optional neon outer bloom
  if (glowBlur > 0 && (glowColor || outlineColor)) {
    const glowSrc = makeTinted(glowColor || outlineColor);
    ctx.save();
    ctx.shadowColor = glowColor || outlineColor;
    ctx.shadowBlur = glowBlur;
    for (let i = 0; i < 2; i++) {
      ctx.drawImage(glowSrc, pad, pad);
    }
    ctx.restore();
  }

  // 2. Crisp uniform dilated silhouette outline (16 directions)
  if (outlinePx > 0 && outlineColor) {
    const strokeSrc = makeTinted(outlineColor);
    const steps = 16;
    for (let i = 0; i < steps; i++) {
      const a = (i / steps) * Math.PI * 2;
      ctx.drawImage(
        strokeSrc,
        pad + Math.cos(a) * outlinePx,
        pad + Math.sin(a) * outlinePx
      );
    }
  }

  // 3. Crisp solid inner silhouette fill
  const fillSrc = makeTinted(fillColor);
  if (reflectiveStripes) {
    const fg = fillSrc.getContext('2d');
    fg.globalCompositeOperation = 'source-atop';
    fg.fillStyle = stripeColor;
    const bandH = Math.max(4, Math.round(img.height * 0.036));
    for (const r of stripeRatios) {
      fg.fillRect(0, Math.round(img.height * r), img.width, bandH);
    }
  }
  ctx.drawImage(fillSrc, pad, pad);

  const result = { canvas: out, pad, origW: img.width, origH: img.height };
  _spriteCache.set(key, result);
  return result;
}

/**
 * Selectively recolor chromatic parts of a full-color cutout (e.g., yellow diver
 * wetsuit -> cobalt blue / rescue orange / emerald / red; or recolor a prop)
 * WITHOUT touching neutral black/grey gear, skin tones, or dark ink outlines,
 * and optionally add a crisp colored outer rim / alert glow.
 */
export function getStyledCutout(img, opts = {}) {
  if (!img) return null;
  const {
    targetHue = null,         // Desired new hue in degrees [0..360] (null = keep original)
    sourceHueRange = [32, 74],// Hue range of pixels to recolor (default: yellow wetsuit/gear)
    minSat = 0.28,            // Protects black/grey tanks, masks, ink outlines
    satScale = 1.0,
    lightOffset = 0.0,
    outlineColor = '',
    outlinePx = 0,
    glowColor = '',
    glowBlur = 0,
  } = opts;

  const key = `cut|${img.src}|${targetHue}|${sourceHueRange.join(',')}|${minSat}|${satScale}|${lightOffset}|${outlineColor}|${outlinePx}|${glowColor}|${glowBlur}`;
  if (_spriteCache.has(key)) return _spriteCache.get(key);

  // Step 1: Recolor sprite pixels into an offscreen buffer
  const base = document.createElement('canvas');
  base.width = img.width;
  base.height = img.height;
  const bg = base.getContext('2d');
  bg.drawImage(img, 0, 0);

  if (targetHue !== null && targetHue !== undefined) {
    const id = bg.getImageData(0, 0, base.width, base.height);
    const d = id.data;
    const [hLo, hHi] = sourceHueRange;
    const span = ((hHi - hLo) + 360) % 360;
    const srcMid = (hLo + span * 0.5) % 360;
    for (let i = 0; i < d.length; i += 4) {
      if (d[i + 3] < 12) continue;
      const [h, s, l] = rgbToHsl(d[i], d[i + 1], d[i + 2]);
      if (s >= minSat && l > 0.14 && l < 0.90 && hueInRange(h, hLo, hHi)) {
        const delta = ((h - srcMid + 540) % 360) - 180;
        const nh = targetHue + delta * 0.65;
        const ns = Math.max(0, Math.min(1, s * satScale));
        const nl = Math.max(0.08, Math.min(0.92, l + lightOffset));
        const [nr, ng, nb] = hslToRgb(nh, ns, nl);
        d[i] = nr;
        d[i + 1] = ng;
        d[i + 2] = nb;
      }
    }
    bg.putImageData(id, 0, 0);
  }

  const pad = Math.ceil(outlinePx + glowBlur * 1.4 + 6);
  const out = document.createElement('canvas');
  out.width = base.width + pad * 2;
  out.height = base.height + pad * 2;
  const ctx = out.getContext('2d');

  // Optional colored rim/alert outline around cutout or tool
  if ((outlinePx > 0 && outlineColor) || (glowBlur > 0 && (glowColor || outlineColor))) {
    const sil = document.createElement('canvas');
    sil.width = base.width;
    sil.height = base.height;
    const sg = sil.getContext('2d');
    sg.drawImage(base, 0, 0);
    sg.globalCompositeOperation = 'source-in';
    sg.fillStyle = outlineColor || glowColor;
    sg.fillRect(0, 0, sil.width, sil.height);

    if (glowBlur > 0) {
      ctx.save();
      ctx.shadowColor = glowColor || outlineColor;
      ctx.shadowBlur = glowBlur;
      ctx.drawImage(sil, pad, pad);
      ctx.restore();
    }
    if (outlinePx > 0 && outlineColor) {
      const steps = 16;
      for (let i = 0; i < steps; i++) {
        const a = (i / steps) * Math.PI * 2;
        ctx.drawImage(
          sil,
          pad + Math.cos(a) * outlinePx,
          pad + Math.sin(a) * outlinePx
        );
      }
    }
  }

  ctx.drawImage(base, pad, pad);
  const result = { canvas: out, pad, origW: base.width, origH: base.height };
  _spriteCache.set(key, result);
  return result;
}

// ---------------------------------------------------------------------------
// Shared Library Loader (reads assets/catalog.json)
// ---------------------------------------------------------------------------
export async function loadSharedAssetBank(assetsBaseUrl = './assets') {
  let catalog = null;
  try {
    const res = await fetch(`${assetsBaseUrl}/catalog.json`);
    if (res.ok) catalog = await res.json();
  } catch (_) {}

  const textures = {};
  const characters = {};
  const props = {};

  if (catalog) {
    const tasks = [];
    for (const [k, rel] of Object.entries(catalog.textures || {})) {
      tasks.push(
        loadImage(`${assetsBaseUrl}/${rel}`).then((im) => {
          textures[k] = im;
        })
      );
    }
    for (const [k, spec] of Object.entries(catalog.characters || {})) {
      const frames = new Array(spec.frames.length).fill(null);
      characters[k] = { ...spec, images: frames };
      spec.frames.forEach((rel, idx) => {
        tasks.push(
          loadImage(`${assetsBaseUrl}/${rel}`).then((im) => {
            frames[idx] = im;
          })
        );
      });
    }
    for (const [k, spec] of Object.entries(catalog.props || {})) {
      props[k] = { ...spec, image: null };
      tasks.push(
        loadImage(`${assetsBaseUrl}/${spec.file}`).then((im) => {
          props[k].image = im;
        })
      );
    }
    await Promise.all(tasks);
  }

  return { catalog, textures, characters, props };
}

// ---------------------------------------------------------------------------
// High-Level Minimal-Motion Drawing API
// ---------------------------------------------------------------------------

/**
 * Draw an animated multi-frame character (silhouette mask OR full-color cutout)
 * with minimal stepped frame cycling (default 4-6 fps), dynamic recoloring,
 * outline/glow styling, and anchor alignment ('feet' or 'center').
 */
export function drawAnimatedCharacter(ctx, bank, actorId, x, y, opts = {}) {
  const entry = bank?.characters?.[actorId];
  if (!entry || !entry.images || entry.images.length === 0) return;

  const {
    t = 0,
    fps = entry.defaultFps || 5,
    phaseOffset = 0,
    pingPong = entry.pingPong !== false,
    height = 160,
    angle = 0,
    flipX = false,
    anchor = entry.anchor || 'center',
    // Mask styling
    fillColor = '#ffffff',
    outlineColor = '#000000',
    outlinePx = 5,
    glowColor = '',
    glowBlur = 0,
    reflectiveStripes = false,
    // Cutout selective recolor
    targetHue = null,
    sourceHueRange = entry.sourceHueRange || [32, 74],
    minSat = 0.28,
    satScale = 1.0,
    lightOffset = 0.0,
    bobAmp = 0,
    bobFreq = 4.0,
  } = opts;

  // Deterministic stepped frame selection (minimal limited animation!)
  const n = entry.images.length;
  let frameIdx = 0;
  if (n > 1) {
    const step = Math.floor(Math.max(0, t + phaseOffset) * fps);
    if (pingPong && n >= 3) {
      const cycle = n * 2 - 2;
      const m = step % cycle;
      frameIdx = m < n ? m : cycle - m;
    } else {
      frameIdx = step % n;
    }
  }
  const rawImg = entry.images[frameIdx] || entry.images[0];
  if (!rawImg) return;

  const styled = entry.mask
    ? getStyledMask(rawImg, {
        fillColor,
        outlineColor,
        outlinePx,
        glowColor,
        glowBlur,
        reflectiveStripes,
      })
    : getStyledCutout(rawImg, {
        targetHue,
        sourceHueRange,
        minSat,
        satScale,
        lightOffset,
        outlineColor,
        outlinePx,
        glowColor,
        glowBlur,
      });

  if (!styled) return;

  const scale = height / styled.origH;
  const dw = styled.canvas.width * scale;
  const dh = styled.canvas.height * scale;
  const padScaled = styled.pad * scale;
  const bob = bobAmp ? Math.sin((t + phaseOffset) * bobFreq) * bobAmp : 0;

  ctx.save();
  ctx.translate(x, y + bob);
  ctx.rotate(angle);
  if (flipX) ctx.scale(-1, 1);

  if (anchor === 'feet') {
    // Bottom of the real figure (excluding outer outline pad) sits right on y = 0
    ctx.drawImage(styled.canvas, -dw * 0.5, -(dh - padScaled), dw, dh);
  } else {
    ctx.drawImage(styled.canvas, -dw * 0.5, -dh * 0.5, dw, dh);
  }
  ctx.restore();
}

/**
 * Draw a shared modular tool/prop from the Shared Asset Bank with optional
 * selective color remapping and colored outline/glow highlight.
 */
export function drawSharedProp(ctx, bank, propId, x, y, opts = {}) {
  const entry = bank?.props?.[propId];
  if (!entry || !entry.image) return;

  const {
    height = 72,
    angle = 0,
    flipX = false,
    anchor = entry.anchor || 'center',
    targetHue = null,
    sourceHueRange = entry.sourceHueRange || [0, 360],
    minSat = 0.25,
    satScale = 1.0,
    lightOffset = 0.0,
    outlineColor = '',
    outlinePx = 0,
    glowColor = '',
    glowBlur = 0,
    alpha = 1,
  } = opts;

  const styled = getStyledCutout(entry.image, {
    targetHue,
    sourceHueRange,
    minSat,
    satScale,
    lightOffset,
    outlineColor,
    outlinePx,
    glowColor,
    glowBlur,
  });
  if (!styled) return;

  const scale = height / styled.origH;
  const dw = styled.canvas.width * scale;
  const dh = styled.canvas.height * scale;
  const padScaled = styled.pad * scale;

  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(x, y);
  ctx.rotate(angle);
  if (flipX) ctx.scale(-1, 1);

  if (anchor === 'feet') {
    ctx.drawImage(styled.canvas, -dw * 0.5, -(dh - padScaled), dw, dh);
  } else {
    ctx.drawImage(styled.canvas, -dw * 0.5, -dh * 0.5, dw, dh);
  }
  ctx.restore();
}

/**
 * Convenience preset palettes for instantly distinguishing multiple actors/tools
 * using ONE shared asset.
 */
export const WETSUIT_HUES = {
  yellow: null,   // Original yellow (#E6C229)
  blue: 208,      // Deep cobalt blue
  orange: 22,     // Rescue hi-vis orange
  red: 354,       // Emergency crimson
  green: 146,     // Military/cave emerald
  teal: 184,      // Technical diving teal
  purple: 274,    // Distinct buddy purple
};

export const NEON_PALETTE = [
  '#4dc3ff', // Sky cyan
  '#ff8c42', // Warm amber-orange
  '#fff275', // Pale yellow
  '#ff7ae5', // Magenta pink
  '#d980ff', // Violet
  '#8cff7a', // Lime green
  '#ff5a5f', // Coral alert red
];

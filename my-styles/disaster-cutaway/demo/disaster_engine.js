/**
 * Disaster Cutaway Documentary — Production Canvas 2D Cutaway Engine (v2.2)
 * Style: ~/lemo-my-styles/disaster-cutaway/
 *
 * Driven by the Shared Asset Bank (`asset_kit.js` + `assets/catalog.json`):
 *   - Reusable photographic rock textures (dark slate & warm limestone) + world-space zoom lock
 *   - Multi-frame minimal-motion character cycles (diver_swim, human_walk,
 *     human_crawl, human_drown, rescuer_stand, rescuer_kneel, victim_trapped)
 *   - Shared modular tools/props (oxygen_tank, trekking_pole, backpack,
 *     flashlight, caving_helmet, shovel, wheelbarrow, stretcher, boat_red, catfish_giant)
 *   - Dynamic per-actor recoloring (fill/outline/neon/reflective stripes on masks;
 *     selective HSL hue-shifting + colored owner/alert outlines on full-color cutouts)
 *   - Documentary storytelling helpers: drawCastDossierCard, drawRealEvidencePlate,
 *     drawTimeRewindStamp (rights-cleared archival inserts & climax-first rewind)
 *   - Georeferenced Satellite + 3D Shaded-Relief Location Dive helpers (v2.2):
 *     loadLocationMapPack, projectGeoToScreen, geoDistanceKm, drawSatelliteLocationDive
 *   - Responsive 16:9 (1920x1080) & 9:16 (1080x1920) framing
 */

import {
  loadSharedAssetBank,
  drawAnimatedCharacter,
  drawSharedProp,
  WETSUIT_HUES,
  NEON_PALETTE,
} from './asset_kit.js';

export { loadSharedAssetBank, drawAnimatedCharacter, drawSharedProp, WETSUIT_HUES, NEON_PALETTE };

// Seeded PRNG (mulberry32) for deterministic frames across multi-worker renders
export function mulberry(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function clamp(x, a, b) {
  return x < a ? a : x > b ? b : x;
}

export function lerp(a, b, t) {
  return a + (b - a) * t;
}

// ---------------------------------------------------------------------------
// Organic Craggy Geometry Helpers
// ---------------------------------------------------------------------------
export function craggifyPolygon(points, opts = {}) {
  const { segmentLen = 18, roughness = 7, seed = 101, closed = true } = opts;
  const rnd = mulberry(seed);
  const out = [];
  const count = closed ? points.length : points.length - 1;
  for (let i = 0; i < count; i++) {
    const p0 = points[i];
    const p1 = points[(i + 1) % points.length];
    const dx = p1[0] - p0[0];
    const dy = p1[1] - p0[1];
    const dist = Math.hypot(dx, dy);
    const steps = Math.max(1, Math.round(dist / segmentLen));
    const nx = dist > 0.001 ? -dy / dist : 0;
    const ny = dist > 0.001 ? dx / dist : 0;
    for (let s = 0; s < steps; s++) {
      const u = s / steps;
      const edgeDamp = Math.sin(u * Math.PI);
      const jitter =
        s === 0
          ? 0
          : ((rnd() - 0.5) * 1.45 + Math.sin(u * 11.3 + i * 2.1) * 0.35) *
            roughness *
            (0.45 + 0.55 * edgeDamp);
      out.push([p0[0] + dx * u + nx * jitter, p0[1] + dy * u + ny * jitter]);
    }
  }
  if (!closed && points.length > 0) out.push(points[points.length - 1]);
  return out;
}

export function tracePath(ctx, pts, closed = true) {
  if (!pts || pts.length === 0) return;
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
  if (closed) ctx.closePath();
}

export function sampleSpine(pts, u) {
  const segs = [];
  let total = 0;
  for (let i = 0; i < pts.length - 1; i++) {
    const len = Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]);
    segs.push(len);
    total += len;
  }
  let target = clamp(u, 0, 1) * total;
  for (let i = 0; i < segs.length; i++) {
    if (target <= segs[i] || i === segs.length - 1) {
      const f = segs[i] > 1e-4 ? target / segs[i] : 0;
      const x = lerp(pts[i][0], pts[i + 1][0], f);
      const y = lerp(pts[i][1], pts[i + 1][1], f);
      const angle = Math.atan2(pts[i + 1][1] - pts[i][1], pts[i + 1][0] - pts[i][0]);
      return { x, y, angle };
    }
    target -= segs[i];
  }
  return { x: pts[0][0], y: pts[0][1], angle: 0 };
}

// ---------------------------------------------------------------------------
// Tiled Photographic Rock Mass, Water, Silt-Out & Volumetric Flashlight
// ---------------------------------------------------------------------------
export function fillRockTexture(ctx, W, H, texImg, opts = {}) {
  const { scale = 0.72, offsetX = 0, offsetY = 0, darken = 0.0, tint = null } = opts;
  ctx.save();
  if (texImg) {
    const pat = ctx.createPattern(texImg, 'repeat');
    if (pat && typeof pat.setTransform === 'function') {
      const m = new DOMMatrix();
      m.translateSelf(offsetX, offsetY);
      m.scaleSelf(scale, scale);
      pat.setTransform(m);
    }
    ctx.fillStyle = pat || '#1b222c';
  } else {
    ctx.fillStyle = '#1b222c';
  }
  ctx.fillRect(0, 0, W, H);
  if (darken > 0) {
    ctx.fillStyle = `rgba(5, 8, 12, ${darken})`;
    ctx.fillRect(0, 0, W, H);
  }
  if (tint) {
    ctx.fillStyle = tint;
    ctx.fillRect(0, 0, W, H);
  }
  ctx.restore();
}

/**
 * World-Space Locked Multi-Scale Photographic Rock Fill (Zero Texture Swimming)
 *
 * Call INSIDE the world-space camera transform (`translate -> scale(cam.zoom) -> translate(-cam.cx, -cam.cy)`)
 * and rock polygon clip. Every octave keeps a CONSTANT world-space scale & offset (NEVER modulated by
 * `camZoom`), while finer detail octaves crossfade in via `globalAlpha` as zoom increases.
 * Keeps rock cracks 100% locked to cave cutaways across wide 0.5x -> 8x zoom sweeps with zero sliding.
 */
export function fillWorldRockMultiScale(ctx, bounds, texImg, camZoom = 1, opts = {}) {
  const {
    x = 0,
    y = 0,
    w = 1920,
    h = 1080,
  } = bounds || {};
  const {
    macroScale = 0.78,
    midScale = 0.28,
    microScale = 0.11,
    midOffset = [137, 211],
    microOffset = [313, 89],
    midZoomRange = [1.3, 3.2],
    microZoomRange = [2.8, 6.5],
    midMaxAlpha = 0.44,
    microMaxAlpha = 0.36,
    detailComposite = 'source-over',
    fallbackColor = '#1b222c',
    darken = 0.0,
    tint = null,
  } = opts;

  const smooth = (u) => {
    const c = clamp(u, 0, 1);
    return c * c * (3 - 2 * c);
  };

  ctx.save();
  if (!texImg) {
    ctx.fillStyle = fallbackColor;
    ctx.fillRect(x, y, w, h);
  } else {
    const drawOctave = (scale, ox, oy, alpha, composite = 'source-over') => {
      if (alpha <= 0.005) return;
      const pat = ctx.createPattern(texImg, 'repeat');
      if (pat && typeof pat.setTransform === 'function') {
        const m = new DOMMatrix();
        if (ox || oy) m.translateSelf(ox, oy);
        m.scaleSelf(scale, scale);
        pat.setTransform(m);
      }
      ctx.save();
      ctx.globalAlpha *= alpha;
      if (composite !== 'source-over') ctx.globalCompositeOperation = composite;
      ctx.fillStyle = pat || fallbackColor;
      ctx.fillRect(x, y, w, h);
      ctx.restore();
    };

    // Octave 1 (Macro): always locked 100% in world-space
    drawOctave(macroScale, 0, 0, 1.0, 'source-over');

    // Octave 2 (Mid Detail): locked in world-space, crossfades in on medium zoom
    const midSpan = Math.max(0.01, midZoomRange[1] - midZoomRange[0]);
    const midAlpha = smooth((camZoom - midZoomRange[0]) / midSpan) * midMaxAlpha;
    drawOctave(midScale, midOffset[0], midOffset[1], midAlpha, detailComposite);

    // Octave 3 (Micro Grain): locked in world-space, crossfades in on tight close-up zoom
    const microSpan = Math.max(0.01, microZoomRange[1] - microZoomRange[0]);
    const microAlpha = smooth((camZoom - microZoomRange[0]) / microSpan) * microMaxAlpha;
    drawOctave(microScale, microOffset[0], microOffset[1], microAlpha, detailComposite);
  }

  if (darken > 0) {
    ctx.fillStyle = `rgba(5, 8, 12, ${darken})`;
    ctx.fillRect(x, y, w, h);
  }
  if (tint) {
    ctx.fillStyle = tint;
    ctx.fillRect(x, y, w, h);
  }
  ctx.restore();
}

export function drawUnderwaterBody(ctx, W, H, t, opts = {}) {
  const {
    waterlineY = 0,
    topColor = '#1e74ad',
    midColor = '#1c5c8f',
    deepColor = '#133d63',
    rockTex = null,
    rockBleed = 0.14,
  } = opts;

  const grad = ctx.createLinearGradient(0, waterlineY, 0, H);
  grad.addColorStop(0, topColor);
  grad.addColorStop(0.55, midColor);
  grad.addColorStop(1, deepColor);
  ctx.fillStyle = grad;
  ctx.fillRect(0, waterlineY, W, H - waterlineY);

  // Subtle translucent rock depth grain clipped strictly below waterlineY
  if (rockTex && rockBleed > 0) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, waterlineY, W, H - waterlineY);
    ctx.clip();
    ctx.globalAlpha = rockBleed;
    ctx.globalCompositeOperation = 'soft-light';
    fillRockTexture(ctx, W, H, rockTex, { scale: 0.65, offsetX: 80, offsetY: 40 });
    ctx.restore();
  }

  ctx.save();
  ctx.beginPath();
  ctx.rect(0, waterlineY, W, H - waterlineY);
  ctx.clip();
  ctx.globalCompositeOperation = 'screen';
  for (let i = 0; i < 14; i++) {
    const phase = i * 1.37 + t * 0.45;
    const cx = ((i * 271.3 + Math.sin(phase) * 90) % (W + 240)) - 120;
    const cy = waterlineY + ((i * 179.7) % Math.max(120, H - waterlineY));
    const rx = 90 + (i % 4) * 45;
    const ry = 26 + (i % 3) * 18;
    const cg = ctx.createRadialGradient(cx, cy, 4, cx, cy, rx);
    cg.addColorStop(0, 'rgba(110, 200, 245, 0.085)');
    cg.addColorStop(1, 'rgba(110, 200, 245, 0)');
    ctx.fillStyle = cg;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(1, ry / rx);
    ctx.beginPath();
    ctx.arc(0, 0, rx, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  ctx.restore();
}

export function drawSiltPlume(ctx, cx, cy, radiusX, radiusY, t, intensity = 0.85, seed = 77) {
  if (intensity <= 0.01) return;
  ctx.save();
  const clouds = [
    [0, 0, 1.0, 0.72],
    [-radiusX * 0.34, -radiusY * 0.16, 0.76, 0.56],
    [radiusX * 0.32, -radiusY * 0.12, 0.72, 0.52],
    [radiusX * 0.06, radiusY * 0.22, 0.85, 0.62],
  ];
  for (let i = 0; i < clouds.length; i++) {
    const [ox, oy, s, a] = clouds[i];
    const gx = cx + ox + Math.sin(t * 0.42 + i * 1.9) * 12;
    const gy = cy + oy + Math.cos(t * 0.35 + i * 2.4) * 8;
    const rx = radiusX * s;
    const ry = radiusY * s;
    ctx.save();
    ctx.translate(gx, gy);
    ctx.scale(1, ry / rx);
    const g = ctx.createRadialGradient(0, 0, rx * 0.08, 0, 0, rx);
    g.addColorStop(0, `rgba(128, 111, 94, ${a * intensity})`);
    g.addColorStop(0.55, `rgba(98, 86, 76, ${a * 0.65 * intensity})`);
    g.addColorStop(1, 'rgba(72, 66, 62, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, rx, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  const rnd = mulberry(seed);
  for (let i = 0; i < 85; i++) {
    const ang = rnd() * Math.PI * 2;
    const dist = Math.pow(rnd(), 0.62);
    const px = cx + Math.cos(ang) * radiusX * 0.95 * dist + Math.sin(t * 0.7 + i) * 7;
    const py = cy + Math.sin(ang) * radiusY * 0.95 * dist - ((t * (5 + rnd() * 9) + i * 13) % (radiusY * 0.5)) * 0.35;
    const r = 1.2 + rnd() * 2.8;
    ctx.fillStyle =
      rnd() > 0.35
        ? `rgba(176, 154, 128, ${(0.22 + rnd() * 0.32) * intensity})`
        : `rgba(88, 74, 62, ${(0.26 + rnd() * 0.34) * intensity})`;
    ctx.beginPath();
    ctx.arc(px, py, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

export function drawVolumetricFlashlight(ctx, x, y, angle, opts = {}) {
  const {
    beamLen = 340,
    spreadRad = 0.24,
    haloRx = 260,
    haloRy = 180,
    haloOffset = 105,
    intensity = 1.0,
    t = 0,
  } = opts;

  const flicker = 0.96 + 0.04 * Math.sin(t * 17.3) * Math.cos(t * 7.1);
  const k = intensity * flicker;

  ctx.save();
  ctx.globalCompositeOperation = 'screen';

  const hx = x + Math.cos(angle) * haloOffset;
  const hy = y + Math.sin(angle) * haloOffset;
  ctx.save();
  ctx.translate(hx, hy);
  ctx.rotate(angle * 0.25);
  ctx.scale(1, haloRy / haloRx);
  const hg = ctx.createRadialGradient(0, 0, 12, 0, 0, haloRx);
  hg.addColorStop(0, `rgba(128, 226, 244, ${0.52 * k})`);
  hg.addColorStop(0.45, `rgba(68, 184, 210, ${0.28 * k})`);
  hg.addColorStop(0.82, `rgba(32, 128, 154, ${0.09 * k})`);
  hg.addColorStop(1, 'rgba(13, 59, 70, 0)');
  ctx.fillStyle = hg;
  ctx.beginPath();
  ctx.arc(0, 0, haloRx, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  const bg = ctx.createLinearGradient(0, 0, beamLen, 0);
  bg.addColorStop(0, `rgba(242, 253, 255, ${0.95 * k})`);
  bg.addColorStop(0.22, `rgba(182, 240, 250, ${0.62 * k})`);
  bg.addColorStop(0.65, `rgba(110, 212, 232, ${0.24 * k})`);
  bg.addColorStop(1, 'rgba(70, 180, 205, 0)');

  const halfEnd = Math.tan(spreadRad) * beamLen;
  ctx.fillStyle = bg;
  ctx.beginPath();
  ctx.moveTo(0, -4);
  ctx.lineTo(beamLen, -halfEnd);
  ctx.quadraticCurveTo(beamLen * 1.07, 0, beamLen, halfEnd);
  ctx.lineTo(0, 4);
  ctx.closePath();
  ctx.fill();

  const core = ctx.createLinearGradient(0, 0, beamLen * 0.65, 0);
  core.addColorStop(0, `rgba(255, 255, 255, ${0.9 * k})`);
  core.addColorStop(0.5, `rgba(220, 250, 255, ${0.25 * k})`);
  core.addColorStop(1, 'rgba(200, 245, 255, 0)');
  ctx.fillStyle = core;
  ctx.beginPath();
  ctx.moveTo(0, -2.5);
  ctx.lineTo(beamLen * 0.65, -halfEnd * 0.36);
  ctx.lineTo(beamLen * 0.65, halfEnd * 0.36);
  ctx.lineTo(0, 2.5);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  ctx.restore();
}

export function drawBubbleStream(ctx, originX, originY, t, opts = {}) {
  const { count = 16, riseHeight = 170, seed = 31, minY = -9999 } = opts;
  const rnd = mulberry(seed);
  ctx.save();
  for (let i = 0; i < count; i++) {
    const period = 2.4 + rnd() * 1.4;
    const phase = (t / period + rnd()) % 1;
    const y = originY - phase * riseHeight;
    if (y < minY) continue;
    const x = originX + (rnd() - 0.5) * 14 + Math.sin(phase * 9 + i) * 7;
    const r = (1.6 + rnd() * 3.4) * (0.65 + 0.5 * phase);
    const alpha = Math.sin(phase * Math.PI) * 0.72;
    ctx.strokeStyle = `rgba(220, 246, 255, ${alpha})`;
    ctx.fillStyle = `rgba(185, 232, 252, ${alpha * 0.32})`;
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();
}

export function drawWaterSplashRings(ctx, cx, cy, t, spreadW = 110) {
  ctx.save();
  for (let i = 0; i < 4; i++) {
    const phase = (t * 0.9 + i * 0.25) % 1;
    const rx = 20 + phase * spreadW;
    const ry = 4 + phase * 10;
    const a = (1 - phase) * 0.55;
    ctx.strokeStyle = `rgba(220, 246, 255, ${a})`;
    ctx.lineWidth = 2.2 * (1 - phase * 0.5);
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  // White splash droplets flying off frantic waving arms
  const rnd = mulberry(902);
  for (let i = 0; i < 18; i++) {
    const p = (t * 1.8 + rnd()) % 1;
    const vx = (rnd() - 0.5) * spreadW * 1.15;
    const vy = -(22 + rnd() * 44);
    const dx = cx + vx * p;
    const dy = cy + vy * p + 68 * p * p;
    const a = Math.sin(p * Math.PI) * 0.85;
    ctx.fillStyle = `rgba(232, 248, 255, ${a})`;
    ctx.beginPath();
    ctx.arc(dx, dy, 1.8 + rnd() * 2.4, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

/**
 * Convenience helper: draws a kicking multi-frame diver from the Shared Asset Bank
 * with optional selective wetsuit hue recoloring, volumetric flashlight beam & bubbles.
 */
export function drawSharedDiver(ctx, bank, x, y, opts = {}) {
  const {
    height = 90,
    angle = 0,
    flipX = false,
    t = 0,
    fps = 5,
    phaseOffset = 0,
    targetHue = null,
    outlineColor = '',
    outlinePx = 0,
    glowColor = '',
    glowBlur = 0,
    bubbles = true,
    bubbleMinY = -9999,
    flashlight = false,
    flashlightOpts = {},
  } = opts;

  const entry = bank?.characters?.diver_swim;
  const img0 = entry?.images?.[0];
  const aspect = img0 ? img0.width / img0.height : 3.2;
  const w = height * aspect;
  const h = height;
  const dir = flipX ? -1 : 1;
  const bob = Math.sin((t + phaseOffset) * 5.2) * 2.4;
  const pitch = Math.sin((t + phaseOffset) * 5.2 - 0.7) * 0.03;
  const finalAngle = angle + pitch;
  const cosA = Math.cos(finalAngle);
  const sinA = Math.sin(finalAngle);

  if (flashlight) {
    const lx = dir * (w * 0.46);
    const ly = h * 0.07;
    const wx = x + lx * cosA - ly * sinA;
    const wy = y + bob + lx * sinA + ly * cosA;
    drawVolumetricFlashlight(ctx, wx, wy, flipX ? finalAngle + Math.PI : finalAngle, {
      t,
      ...flashlightOpts,
    });
  }

  if (bubbles) {
    const rx = dir * (w * 0.25);
    const ry = -h * 0.04;
    const bx = x + rx * cosA - ry * sinA;
    const by = y + bob + rx * sinA + ry * cosA;
    drawBubbleStream(ctx, bx, by, t, { minY: bubbleMinY, seed: Math.round(x + y * 3) });
  }

  drawAnimatedCharacter(ctx, bank, 'diver_swim', x, y + bob, {
    t,
    fps,
    phaseOffset,
    height,
    angle: finalAngle,
    flipX,
    targetHue,
    outlineColor,
    outlinePx,
    glowColor,
    glowBlur,
  });
}

function drawBoatCrewSilhouette(ctx, x, y, scale = 1.0) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  const persons = [
    { ox: -22, oy: 0, lean: 0.08 },
    { ox: 12, oy: 2, lean: 0.14 },
  ];
  for (const p of persons) {
    ctx.save();
    ctx.translate(p.ox, p.oy);
    ctx.rotate(p.lean);
    ctx.beginPath();
    ctx.moveTo(-16, 0);
    ctx.lineTo(18, 0);
    ctx.quadraticCurveTo(17, -14, 8, -22);
    ctx.quadraticCurveTo(14, -29, 10, -37);
    ctx.quadraticCurveTo(5, -43, -2, -41);
    ctx.quadraticCurveTo(-9, -39, -9, -30);
    ctx.quadraticCurveTo(-16, -21, -16, 0);
    ctx.closePath();
    ctx.lineJoin = 'round';
    ctx.strokeStyle = '#e8eef5';
    ctx.lineWidth = 3.2 / scale;
    ctx.stroke();
    ctx.fillStyle = '#050608';
    ctx.fill();
    ctx.restore();
  }
  ctx.restore();
}

// ---------------------------------------------------------------------------
// Diegetic Typography & Documentary Overlays
// ---------------------------------------------------------------------------
export function drawDepthMarker(ctx, text, x, y, opts = {}) {
  const { size = 38, color = '#eef2f6', align = 'center', alpha = 1, sublabel = '' } = opts;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.font = `800 ${size}px "Be Vietnam Pro", "Segoe UI", sans-serif`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.shadowColor = 'rgba(0, 0, 0, 0.85)';
  ctx.shadowBlur = 10;
  ctx.shadowOffsetY = 2;
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
  if (sublabel) {
    ctx.font = `600 ${Math.round(size * 0.44)}px "Be Vietnam Pro", "Segoe UI", sans-serif`;
    ctx.fillStyle = 'rgba(226, 234, 242, 0.90)';
    ctx.fillText(sublabel, x, y + size * 0.68);
  }
  ctx.restore();
}

export function drawAirPocketLabel(ctx, text, x, y, size = 38) {
  ctx.save();
  ctx.font = `800 ${size}px "Be Vietnam Pro", "Segoe UI", sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#e7eaee';
  ctx.shadowColor = 'rgba(30, 34, 40, 0.35)';
  ctx.shadowBlur = 4;
  ctx.fillText(text, x, y);
  ctx.restore();
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function wrapText(ctx, text, maxW) {
  const words = text.split(/\s+/);
  const lines = [];
  let cur = '';
  for (const w of words) {
    const next = cur ? `${cur} ${w}` : w;
    if (ctx.measureText(next).width <= maxW || !cur) cur = next;
    else {
      lines.push(cur);
      cur = w;
    }
  }
  if (cur) lines.push(cur);
  return lines;
}

export function drawDocOverlay(ctx, W, H, opts = {}) {
  const { badge = '', subtitle = '', isVertical = H > W } = opts;
  ctx.save();
  if (subtitle) {
    const vigH = isVertical ? H * 0.24 : H * 0.18;
    const vg = ctx.createLinearGradient(0, H - vigH, 0, H);
    vg.addColorStop(0, 'rgba(6, 9, 14, 0)');
    vg.addColorStop(1, 'rgba(6, 9, 14, 0.72)');
    ctx.fillStyle = vg;
    ctx.fillRect(0, H - vigH, W, vigH);
  }
  if (badge) {
    const padX = isVertical ? 42 : 48;
    const topY = isVertical ? 54 : 42;
    const fs = isVertical ? 22 : 20;
    ctx.font = `600 ${fs}px "IBM Plex Mono", "Consolas", monospace`;
    const tw = ctx.measureText(badge).width;
    const bx = W - padX - tw - 28;
    ctx.fillStyle = 'rgba(10, 14, 22, 0.76)';
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.34)';
    ctx.lineWidth = 1.5;
    roundRect(ctx, bx, topY, tw + 28, fs + 18, 6);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#e2e8f0';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(badge, bx + 14, topY + (fs + 18) * 0.52);
  }
  if (subtitle) {
    const fs = isVertical ? 36 : 34;
    const maxPillW = W * (isVertical ? 0.86 : 0.72);
    ctx.font = `700 ${fs}px "Be Vietnam Pro", "Segoe UI", sans-serif`;
    const lines = wrapText(ctx, subtitle, maxPillW - 56);
    const lineH = fs * 1.32;
    const pillW = Math.min(maxPillW, Math.max(...lines.map((l) => ctx.measureText(l).width)) + 56);
    const pillH = lines.length * lineH + 26;
    const cx = W * 0.5;
    const cy = isVertical ? H * 0.83 : H * 0.905;
    ctx.fillStyle = 'rgba(8, 12, 18, 0.84)';
    ctx.strokeStyle = 'rgba(226, 232, 240, 0.24)';
    ctx.lineWidth = 1.5;
    roundRect(ctx, cx - pillW * 0.5, cy - pillH * 0.5, pillW, pillH, 12);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#f8fafc';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const startY = cy - ((lines.length - 1) * lineH) * 0.5;
    for (let i = 0; i < lines.length; i++) ctx.fillText(lines[i], cx, startY + i * lineH);
  }
  ctx.restore();
}

// ---------------------------------------------------------------------------
// Documentary Storytelling Helpers: Archival Cast Dossiers, Real-Site Evidence
// Plates & Climax-First Time-Rewind Stamps (v2.1)
// ---------------------------------------------------------------------------
function drawCoverImage(ctx, img, x, y, w, h, opts = {}) {
  const { focusX = 0.5, focusY = 0.5, zoom = 1.0, filter = '' } = opts;
  const iw = img.naturalWidth || img.width;
  const ih = img.naturalHeight || img.height;
  if (!iw || !ih) return { dx: x, dy: y, dw: w, dh: h };

  const safeZoom = Math.max(1.0, zoom);
  const scale = Math.max(w / iw, h / ih) * safeZoom;
  const dw = iw * scale;
  const dh = ih * scale;
  const dx = x + (w - dw) * clamp(focusX, 0, 1);
  const dy = y + (h - dh) * clamp(focusY, 0, 1);

  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();
  if (filter) ctx.filter = filter;
  ctx.drawImage(img, dx, dy, dw, dh);
  ctx.restore();

  return { dx, dy, dw, dh };
}

/**
 * Draw a forensic Cast Dossier Card (real rights-cleared portrait of a rescuer,
 * specialist diver, doctor, or key figure) linked by accent color—and optional
 * leader line—to their color-coded cutaway actor.
 *
 * Safe-zone aware for both 16:9 and 9:16 (clears top-left brand logo & bottom
 * karaoke subtitles). Returns silently if `photoImg` is missing/unloaded so
 * episodes never show ugly empty "no photo" placeholder boxes.
 */
export function drawCastDossierCard(ctx, W, H, photoImg, opts = {}) {
  if (!photoImg || !(photoImg.naturalWidth || photoImg.width)) return;
  const {
    progress = 1,
    side = 'auto',
    accentColor = '#38bdf8',
    tag = 'HỒ SƠ NHÂN VẬT',
    name = '',
    role = '',
    origin = '',
    facts = [],
    credit = '',
    anchorX = null,
    anchorY = null,
    dimBackdrop = 0,
    focusX = 0.5,
    focusY = 0.22,
    zoom = 1.02,
    isVertical = H > W,
  } = opts;

  const resolvedSide =
    side === 'auto'
      ? anchorX !== null && anchorX > W * 0.5
        ? 'left'
        : 'right'
      : side;

  const p = clamp(progress, 0, 1);
  if (p <= 0.005) return;
  const ease = 1 - Math.pow(1 - p, 3);

  ctx.save();
  if (dimBackdrop > 0) {
    ctx.fillStyle = `rgba(5, 8, 13, ${clamp(dimBackdrop, 0, 0.7) * ease})`;
    ctx.fillRect(0, 0, W, H);
  }

  let cx, cy, cw, ch;
  if (!isVertical) {
    cw = Math.round(W * 0.235); // ~450px on 1920
    const pad = 22;
    const photoH = Math.round(cw * 0.82);

    ctx.font = '700 26px "Be Vietnam Pro", "Segoe UI", sans-serif';
    const nameLines = name ? wrapText(ctx, name, cw - pad * 2) : [];
    ctx.font = '600 18px "Be Vietnam Pro", "Segoe UI", sans-serif';
    const roleLines = role ? wrapText(ctx, role, cw - pad * 2) : [];
    ctx.font = '500 16px "IBM Plex Mono", "Consolas", monospace';
    const originLines = origin ? wrapText(ctx, origin, cw - pad * 2) : [];
    ctx.font = '500 17px "Be Vietnam Pro", "Segoe UI", sans-serif';
    const factWrapped = [];
    for (const f of facts.slice(0, 2)) {
      factWrapped.push(wrapText(ctx, `• ${f}`, cw - pad * 2));
    }

    let textH = 0;
    textH += nameLines.length * 31 + (nameLines.length ? 4 : 0);
    textH += roleLines.length * 23 + (roleLines.length ? 6 : 0);
    textH += originLines.length * 21 + (originLines.length ? 8 : 0);
    for (const fl of factWrapped) textH += fl.length * 22 + 4;
    if (credit) textH += 26;

    const maxCardH = Math.round(H * 0.66);
    const maxPhotoH = Math.min(Math.round(cw * 0.72), maxCardH - (44 + 22 + textH + 18));
    const actualPhotoH = Math.max(150, maxPhotoH);
    ch = Math.min(maxCardH, 44 + actualPhotoH + 22 + textH + 18);
    const slideOffset = (1 - ease) * 36 * (resolvedSide === 'left' ? -1 : 1);
    cx = (resolvedSide === 'left' ? Math.round(W * 0.032) : W - Math.round(W * 0.032) - cw) + slideOffset;
    // Clear top-left logo when on left, and keep bottom well above karaoke zone (y <= 82%)
    cy = Math.min(Math.round(H * 0.135), Math.round(H * 0.80) - ch);
    if (cy < 110) cy = 110;

    // Optional color-coded leader line linking card to cutaway actor
    if (anchorX !== null && anchorY !== null) {
      const startX = resolvedSide === 'left' ? cx + cw : cx;
      const startY = cy + Math.min(ch * 0.36, actualPhotoH * 0.55);
      const midX = lerp(startX, anchorX, 0.45);
      ctx.save();
      ctx.globalAlpha = 0.88 * ease;
      ctx.strokeStyle = accentColor;
      ctx.lineWidth = 2.4;
      ctx.setLineDash([7, 6]);
      ctx.beginPath();
      ctx.moveTo(startX, startY);
      ctx.lineTo(midX, startY);
      ctx.lineTo(anchorX, anchorY);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = accentColor;
      ctx.shadowColor = accentColor;
      ctx.shadowBlur = 12;
      ctx.beginPath();
      ctx.arc(anchorX, anchorY, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    ctx.globalAlpha = ease;
    // Card base
    ctx.save();
    ctx.shadowColor = 'rgba(0, 0, 0, 0.72)';
    ctx.shadowBlur = 28;
    ctx.shadowOffsetY = 10;
    ctx.fillStyle = 'rgba(10, 15, 24, 0.93)';
    roundRect(ctx, cx, cy, cw, ch, 12);
    ctx.fill();
    ctx.restore();

    ctx.strokeStyle = 'rgba(148, 163, 184, 0.30)';
    ctx.lineWidth = 1.5;
    roundRect(ctx, cx, cy, cw, ch, 12);
    ctx.stroke();

    // Accent bar on top edge matching actor's cutaway color
    ctx.save();
    roundRect(ctx, cx, cy, cw, ch, 12);
    ctx.clip();
    ctx.fillStyle = accentColor;
    ctx.fillRect(cx, cy, cw, 5);

    // Header tag
    ctx.font = '700 13px "IBM Plex Mono", "Consolas", monospace';
    ctx.fillStyle = accentColor;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(tag.toUpperCase(), cx + pad, cy + 25);

    // Portrait box
    const px = cx + pad;
    const py = cy + 44;
    const pw = cw - pad * 2;
    ctx.save();
    roundRect(ctx, px, py, pw, actualPhotoH, 8);
    ctx.clip();
    drawCoverImage(ctx, photoImg, px, py, pw, actualPhotoH, {
      focusX,
      focusY,
      zoom,
      filter: 'contrast(1.06) saturate(0.88)',
    });
    const imgVig = ctx.createLinearGradient(0, py + actualPhotoH * 0.62, 0, py + actualPhotoH);
    imgVig.addColorStop(0, 'rgba(10, 15, 24, 0)');
    imgVig.addColorStop(1, 'rgba(10, 15, 24, 0.55)');
    ctx.fillStyle = imgVig;
    ctx.fillRect(px, py, pw, actualPhotoH);
    ctx.restore();

    ctx.strokeStyle = 'rgba(226, 232, 240, 0.22)';
    ctx.lineWidth = 1.2;
    roundRect(ctx, px, py, pw, actualPhotoH, 8);
    ctx.stroke();

    // Text body
    let ty = py + actualPhotoH + 22;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    if (nameLines.length) {
      ctx.font = '800 25px "Be Vietnam Pro", "Segoe UI", sans-serif';
      ctx.fillStyle = '#f8fafc';
      for (const l of nameLines) {
        ctx.fillText(l, cx + pad, ty);
        ty += 31;
      }
      ty += 4;
    }
    if (roleLines.length) {
      ctx.font = '600 17px "Be Vietnam Pro", "Segoe UI", sans-serif';
      ctx.fillStyle = accentColor;
      for (const l of roleLines) {
        ctx.fillText(l, cx + pad, ty);
        ty += 23;
      }
      ty += 6;
    }
    if (originLines.length) {
      ctx.font = '500 15px "IBM Plex Mono", "Consolas", monospace';
      ctx.fillStyle = '#cbd5e1';
      for (const l of originLines) {
        ctx.fillText(l, cx + pad, ty);
        ty += 21;
      }
      ty += 8;
    }
    if (factWrapped.length) {
      ctx.font = '500 16px "Be Vietnam Pro", "Segoe UI", sans-serif';
      ctx.fillStyle = '#e2e8f0';
      for (const fl of factWrapped) {
        for (const l of fl) {
          if (ty + 22 > cy + ch - (credit ? 30 : 12)) break;
          ctx.fillText(l, cx + pad, ty);
          ty += 22;
        }
        ty += 4;
      }
    }
    if (credit) {
      ctx.font = '500 12px "IBM Plex Mono", "Consolas", monospace';
      ctx.fillStyle = 'rgba(148, 163, 184, 0.82)';
      ctx.textBaseline = 'bottom';
      ctx.fillText(`ẢNH TƯ LIỆU · ${credit}`, cx + pad, cy + ch - 12);
    }
    ctx.restore();
  } else {
    // 9:16 VERTICAL: sleek horizontal dossier banner in top safe band (11.5% -> 29% Y)
    cw = Math.round(W * 0.90);
    ch = Math.round(H * 0.175); // ~336px on 1920
    cx = Math.round((W - cw) * 0.5);
    cy = Math.round(H * 0.115) - (1 - ease) * 28;
    const pad = 20;
    const pw = Math.round(ch * 0.72);
    const ph = ch - pad * 2 - 14;
    const px = cx + pad;
    const py = cy + pad + 10;

    if (anchorX !== null && anchorY !== null) {
      const startX = clamp(anchorX, cx + 40, cx + cw - 40);
      const startY = cy + ch;
      ctx.save();
      ctx.globalAlpha = 0.88 * ease;
      ctx.strokeStyle = accentColor;
      ctx.lineWidth = 2.6;
      ctx.setLineDash([7, 6]);
      ctx.beginPath();
      ctx.moveTo(startX, startY);
      ctx.lineTo(anchorX, anchorY);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = accentColor;
      ctx.beginPath();
      ctx.arc(anchorX, anchorY, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    ctx.globalAlpha = ease;
    ctx.save();
    ctx.shadowColor = 'rgba(0, 0, 0, 0.74)';
    ctx.shadowBlur = 26;
    ctx.fillStyle = 'rgba(10, 15, 24, 0.93)';
    roundRect(ctx, cx, cy, cw, ch, 14);
    ctx.fill();
    ctx.restore();

    ctx.strokeStyle = 'rgba(148, 163, 184, 0.30)';
    ctx.lineWidth = 1.6;
    roundRect(ctx, cx, cy, cw, ch, 14);
    ctx.stroke();

    ctx.save();
    roundRect(ctx, cx, cy, cw, ch, 14);
    ctx.clip();
    ctx.fillStyle = accentColor;
    ctx.fillRect(cx, cy, cw, 6);

    // Left portrait
    ctx.save();
    roundRect(ctx, px, py, pw, ph, 9);
    ctx.clip();
    drawCoverImage(ctx, photoImg, px, py, pw, ph, {
      focusX,
      focusY,
      zoom,
      filter: 'contrast(1.06) saturate(0.88)',
    });
    ctx.restore();
    ctx.strokeStyle = 'rgba(226, 232, 240, 0.24)';
    ctx.lineWidth = 1.2;
    roundRect(ctx, px, py, pw, ph, 9);
    ctx.stroke();

    // Right text stack
    const tx = px + pw + 22;
    const tw = cx + cw - tx - pad;
    let ty = py + 2;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.font = '700 15px "IBM Plex Mono", "Consolas", monospace';
    ctx.fillStyle = accentColor;
    ctx.fillText(tag.toUpperCase(), tx, ty);
    ty += 24;

    if (name) {
      ctx.font = '800 30px "Be Vietnam Pro", "Segoe UI", sans-serif';
      ctx.fillStyle = '#f8fafc';
      for (const l of wrapText(ctx, name, tw).slice(0, 2)) {
        ctx.fillText(l, tx, ty);
        ty += 35;
      }
    }
    if (role) {
      ctx.font = '600 20px "Be Vietnam Pro", "Segoe UI", sans-serif';
      ctx.fillStyle = accentColor;
      for (const l of wrapText(ctx, role, tw).slice(0, 2)) {
        ctx.fillText(l, tx, ty);
        ty += 26;
      }
    }
    if (origin) {
      ctx.font = '500 17px "IBM Plex Mono", "Consolas", monospace';
      ctx.fillStyle = '#cbd5e1';
      ctx.fillText(wrapText(ctx, origin, tw)[0] || origin, tx, ty + 2);
      ty += 26;
    }
    if (facts.length) {
      ctx.font = '500 18px "Be Vietnam Pro", "Segoe UI", sans-serif';
      ctx.fillStyle = '#e2e8f0';
      for (const f of facts.slice(0, 2)) {
        for (const l of wrapText(ctx, `• ${f}`, tw)) {
          if (ty + 22 > cy + ch - 30) break;
          ctx.fillText(l, tx, ty);
          ty += 24;
        }
      }
    }
    if (credit) {
      ctx.font = '500 14px "IBM Plex Mono", "Consolas", monospace';
      ctx.fillStyle = 'rgba(148, 163, 184, 0.84)';
      ctx.textBaseline = 'bottom';
      ctx.fillText(`ẢNH TƯ LIỆU · ${credit}`, tx, cy + ch - 12);
    }
    ctx.restore();
  }
  ctx.restore();
}

/**
 * Draw a Real-Site / Hazard Evidence Photo Plate over a dimmed cutaway backdrop
 * (e.g., an actual photo of a 38 cm cave squeeze or flooded entrance) with gentle
 * documentary zoom (<= 1.06x), honest `ẢNH THỰC TẾ` source badge, optional
 * measurement/hazard callout ring, and strict logo/subtitle safe-zone clearance.
 */
export function drawRealEvidencePlate(ctx, W, H, photoImg, opts = {}) {
  if (!photoImg || !(photoImg.naturalWidth || photoImg.width)) return;
  const {
    progress = 1,
    zoom = 1.03,
    focusX = 0.5,
    focusY = 0.5,
    tag = 'ẢNH THỰC TẾ',
    credit = '',
    caption = '',
    dimBackdrop = 0.78,
    accentColor = '#ff4d4f',
    callout = null, // { nx, ny, r, label, sublabel } in normalized [0..1] photo coords
    isVertical = H > W,
  } = opts;

  const p = clamp(progress, 0, 1);
  if (p <= 0.005) return;
  const ease = 1 - Math.pow(1 - p, 3);

  ctx.save();
  if (dimBackdrop > 0) {
    ctx.fillStyle = `rgba(5, 8, 13, ${clamp(dimBackdrop, 0, 0.92) * ease})`;
    ctx.fillRect(0, 0, W, H);
  }

  const plateW = Math.round(W * (isVertical ? 0.90 : 0.74));
  const plateH = Math.round(H * (isVertical ? 0.50 : 0.675));
  const px = Math.round((W - plateW) * 0.5);
  const py = Math.round(H * (isVertical ? 0.165 : 0.095)) + Math.round((1 - ease) * 14);
  const footerH = caption ? (isVertical ? 66 : 56) : 0;
  const imgH = plateH - footerH;

  ctx.globalAlpha = ease;

  // Outer drop shadow & plate container
  ctx.save();
  ctx.shadowColor = 'rgba(0, 0, 0, 0.82)';
  ctx.shadowBlur = 34;
  ctx.shadowOffsetY = 12;
  ctx.fillStyle = '#0a0f18';
  roundRect(ctx, px, py, plateW, plateH, 12);
  ctx.fill();
  ctx.restore();

  // Clipped interior
  ctx.save();
  roundRect(ctx, px, py, plateW, plateH, 12);
  ctx.clip();

  const imgBox = drawCoverImage(ctx, photoImg, px, py, plateW, imgH, {
    focusX,
    focusY,
    zoom: clamp(zoom, 1.0, 1.12),
    filter: 'contrast(1.06) saturate(0.92)',
  });

  // Top & bottom subtle gradient bands inside photo for badge legibility
  const topGrad = ctx.createLinearGradient(0, py, 0, py + 76);
  topGrad.addColorStop(0, 'rgba(6, 9, 14, 0.72)');
  topGrad.addColorStop(1, 'rgba(6, 9, 14, 0)');
  ctx.fillStyle = topGrad;
  ctx.fillRect(px, py, plateW, 76);

  // Top-left `ẢNH THỰC TẾ` chip
  const badgeFs = isVertical ? 19 : 17;
  ctx.font = `700 ${badgeFs}px "IBM Plex Mono", "Consolas", monospace`;
  const tagText = tag.toUpperCase();
  const tagW = ctx.measureText(tagText).width + 38;
  const bx = px + 18;
  const by = py + 16;
  const bh = badgeFs + 16;
  ctx.fillStyle = 'rgba(9, 13, 20, 0.86)';
  roundRect(ctx, bx, by, tagW, bh, 6);
  ctx.fill();
  ctx.strokeStyle = 'rgba(226, 232, 240, 0.25)';
  ctx.lineWidth = 1.2;
  ctx.stroke();
  ctx.fillStyle = accentColor;
  ctx.beginPath();
  ctx.arc(bx + 15, by + bh * 0.5, 4.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#f8fafc';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(tagText, bx + 26, by + bh * 0.52);

  // Top-right credit tag
  if (credit) {
    const credFs = isVertical ? 16 : 14;
    ctx.font = `500 ${credFs}px "IBM Plex Mono", "Consolas", monospace`;
    const credText = credit;
    const cw2 = ctx.measureText(credText).width + 22;
    const crx = px + plateW - 18 - cw2;
    ctx.fillStyle = 'rgba(9, 13, 20, 0.78)';
    roundRect(ctx, crx, by, cw2, bh, 6);
    ctx.fill();
    ctx.fillStyle = '#cbd5e1';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(credText, crx + 11, by + bh * 0.52);
  }

  // Optional glowing hazard / dimension callout ring mapped in photo coordinates
  if (callout && typeof callout.nx === 'number' && typeof callout.ny === 'number') {
    const cx = imgBox.dx + callout.nx * imgBox.dw;
    const cy = imgBox.dy + callout.ny * imgBox.dh;
    const r = (callout.r || 0.08) * Math.min(plateW, imgH);

    ctx.save();
    ctx.strokeStyle = accentColor;
    ctx.lineWidth = 3.2;
    ctx.shadowColor = accentColor;
    ctx.shadowBlur = 14;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.stroke();

    if (callout.label) {
      const goRight = cx < px + plateW * 0.55;
      const lx = cx + (goRight ? r + 26 : -(r + 26));
      const ly = clamp(cy - r * 0.35, py + 76, py + imgH - 64);
      ctx.shadowBlur = 0;
      ctx.beginPath();
      ctx.moveTo(cx + (goRight ? r : -r), cy);
      ctx.lineTo(lx, ly);
      ctx.stroke();

      const lfs = isVertical ? 24 : 22;
      ctx.font = `800 ${lfs}px "Be Vietnam Pro", "Segoe UI", sans-serif`;
      const lw = ctx.measureText(callout.label).width;
      const sfs = isVertical ? 16 : 15;
      ctx.font = `600 ${sfs}px "IBM Plex Mono", "Consolas", monospace`;
      const sw = callout.sublabel ? ctx.measureText(callout.sublabel).width : 0;
      const boxW = Math.max(lw, sw) + 26;
      const boxH = callout.sublabel ? lfs + sfs + 24 : lfs + 18;
      const boxX = clamp(goRight ? lx : lx - boxW, px + 16, px + plateW - boxW - 16);
      const boxY = clamp(ly - boxH * 0.5, py + 68, py + imgH - boxH - 16);

      ctx.fillStyle = 'rgba(9, 13, 20, 0.90)';
      roundRect(ctx, boxX, boxY, boxW, boxH, 7);
      ctx.fill();
      ctx.strokeStyle = accentColor;
      ctx.lineWidth = 1.6;
      ctx.stroke();

      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      ctx.font = `800 ${lfs}px "Be Vietnam Pro", "Segoe UI", sans-serif`;
      ctx.fillStyle = '#f8fafc';
      ctx.fillText(callout.label, boxX + 13, boxY + 9);
      if (callout.sublabel) {
        ctx.font = `600 ${sfs}px "IBM Plex Mono", "Consolas", monospace`;
        ctx.fillStyle = '#e2e8f0';
        ctx.fillText(callout.sublabel, boxX + 13, boxY + 13 + lfs);
      }
    }
    ctx.restore();
  }

  // Optional caption footer integrated cleanly inside the plate
  if (caption) {
    ctx.fillStyle = 'rgba(11, 16, 26, 0.96)';
    ctx.fillRect(px, py + imgH, plateW, footerH);
    ctx.fillStyle = accentColor;
    ctx.fillRect(px, py + imgH, 5, footerH);
    ctx.font = `600 ${isVertical ? 22 : 20}px "Be Vietnam Pro", "Segoe UI", sans-serif`;
    ctx.fillStyle = '#e2e8f0';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    const line = wrapText(ctx, caption, plateW - 44)[0] || caption;
    ctx.fillText(line, px + 22, py + imgH + footerH * 0.52);
  }
  ctx.restore();

  // Crisp 1.5px forensic frame outline
  ctx.strokeStyle = 'rgba(203, 213, 225, 0.36)';
  ctx.lineWidth = 1.6;
  roundRect(ctx, px, py, plateW, plateH, 12);
  ctx.stroke();
  ctx.restore();
}

/**
 * Draw the Climax Cold-Open -> Rewind transition stamp (`◄◄ 9 NGÀY TRƯỚC`),
 * paired with a subtle archival scanline sweep and brief white flash spike.
 */
export function drawTimeRewindStamp(ctx, W, H, opts = {}) {
  const {
    progress = 0.5,
    label = '◄◄ 9 NGÀY TRƯỚC',
    sublabel = '',
    accentColor = '#ffb020',
    scanlines = true,
    t = 0,
    isVertical = H > W,
  } = opts;

  const p = clamp(progress, 0, 1);
  if (p <= 0.005 || p >= 0.995) return;

  // Smooth envelope: quick snap in, solid hold, clean exit
  const fadeIn = clamp(p / 0.14, 0, 1);
  const fadeOut = clamp((1 - p) / 0.18, 0, 1);
  const env = Math.min(fadeIn, fadeOut);
  const flash = p < 0.14 ? Math.sin((p / 0.14) * Math.PI) * 0.24 : 0;

  ctx.save();
  ctx.fillStyle = `rgba(6, 10, 16, ${0.58 * env})`;
  ctx.fillRect(0, 0, W, H);

  if (scanlines) {
    ctx.fillStyle = `rgba(226, 232, 240, ${0.06 * env})`;
    const step = 6;
    const drift = Math.floor((t * 140) % step);
    for (let y = drift; y < H; y += step) {
      ctx.fillRect(0, y, W, 2);
    }
  }

  if (flash > 0.005) {
    ctx.fillStyle = `rgba(248, 250, 252, ${flash})`;
    ctx.fillRect(0, 0, W, H);
  }

  const cy = Math.round(H * (isVertical ? 0.42 : 0.46));
  const fs = isVertical ? 54 : 62;
  const sfs = isVertical ? 22 : 24;
  ctx.font = `800 ${fs}px "Be Vietnam Pro", "Segoe UI", sans-serif`;
  const mainW = ctx.measureText(label).width;
  ctx.font = `600 ${sfs}px "IBM Plex Mono", "Consolas", monospace`;
  const subW = sublabel ? ctx.measureText(sublabel).width : 0;

  const boxW = Math.min(W * 0.88, Math.max(mainW, subW) + 84);
  const boxH = sublabel ? fs + sfs + 66 : fs + 48;
  const bx = Math.round((W - boxW) * 0.5);
  const by = Math.round(cy - boxH * 0.5);

  ctx.globalAlpha = env;
  ctx.fillStyle = 'rgba(9, 14, 22, 0.90)';
  roundRect(ctx, bx, by, boxW, boxH, 12);
  ctx.fill();
  ctx.strokeStyle = accentColor;
  ctx.lineWidth = 2.2;
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `800 ${fs}px "Be Vietnam Pro", "Segoe UI", sans-serif`;
  ctx.fillStyle = '#f8fafc';
  ctx.fillText(label, W * 0.5, sublabel ? by + 34 + fs * 0.45 : cy);

  if (sublabel) {
    ctx.font = `600 ${sfs}px "IBM Plex Mono", "Consolas", monospace`;
    ctx.fillStyle = accentColor;
    ctx.fillText(sublabel, W * 0.5, by + boxH - 28);
  }
  ctx.restore();
}

// ---------------------------------------------------------------------------
// Georeferenced Satellite + 3D Shaded-Relief Location Dive (v2.2)
// Cherry-picked from `satellite-briefing` (nested plates, reticle, range line,
// log zoom) & `map-explainer` (3D low-sun baked relief, glowing cased routes)
// ---------------------------------------------------------------------------
const EARTH_CIRC_KM = 40075.016686;

export function lonlatToMercNorm(lon, lat) {
  const latC = clamp(lat, -85.05112878, 85.05112878);
  const mx = (lon + 180) / 360;
  const rad = (latC * Math.PI) / 180;
  const my = (1 - Math.asinh(Math.tan(rad)) / Math.PI) / 2;
  return [mx, my];
}

export function geoDistanceKm(lon1, lat1, lon2, lat2) {
  const R = 6371.0088;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat * 0.5) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon * 0.5) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(a)));
}

function loadImgAsync(url) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = (err) => reject(new Error(`Failed to load map plate: ${url} (${err?.message || 'error'})`));
    img.src = url;
  });
}

function buildFeatheredPlate(img, featherFrac = 0.085) {
  const iw = img.naturalWidth || img.width;
  const ih = img.naturalHeight || img.height;
  const c = document.createElement('canvas');
  c.width = iw;
  c.height = ih;
  const g = c.getContext('2d');
  g.drawImage(img, 0, 0);

  // Softly feather all 4 edges via destination-in masks so nested plates blend with zero seam
  const fx = Math.max(12, Math.round(iw * featherFrac));
  const fy = Math.max(12, Math.round(ih * featherFrac));
  g.globalCompositeOperation = 'destination-in';

  // Horizontal edge mask
  const gx = g.createLinearGradient(0, 0, iw, 0);
  gx.addColorStop(0, 'rgba(0,0,0,0)');
  gx.addColorStop(fx / iw, 'rgba(0,0,0,1)');
  gx.addColorStop(1 - fx / iw, 'rgba(0,0,0,1)');
  gx.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = gx;
  g.fillRect(0, 0, iw, ih);

  // Vertical edge mask
  const gy = g.createLinearGradient(0, 0, 0, ih);
  gy.addColorStop(0, 'rgba(0,0,0,0)');
  gy.addColorStop(fy / ih, 'rgba(0,0,0,1)');
  gy.addColorStop(1 - fy / ih, 'rgba(0,0,0,1)');
  gy.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = gy;
  g.fillRect(0, 0, iw, ih);

  g.globalCompositeOperation = 'source-over';
  return c;
}

/**
 * Load a pre-baked 3-tier satellite + 3D relief map pack created by
 * `demo/tools/fetch_location_map.py` (reads `map_meta.json` + `plate_*.jpg`).
 */
export async function loadLocationMapPack(metaUrl) {
  const resp = await fetch(metaUrl);
  if (!resp.ok) throw new Error(`Failed to fetch map_meta.json (${resp.status}): ${metaUrl}`);
  const meta = await resp.json();
  const baseUrl = metaUrl.replace(/[^/\\]+$/, '');
  const plates = await Promise.all(
    (meta.plates || []).map(async (p, idx) => {
      const img = await loadImgAsync(`${baseUrl}${p.file}`);
      return { ...p, img, idx, feathered: null };
    })
  );
  // Sort coarsest -> finest so finer nested plates layer over coarser ones
  plates.sort((a, b) => b.width_km - a.width_km);
  return { meta, plates };
}

/**
 * Project real Earth coordinates (lon, lat) into screen pixels (x, y) for a
 * satellite map camera `{ lon, lat, viewKm, bearingDeg }`.
 */
export function projectGeoToScreen(lon, lat, cam, W, H) {
  const [cmx, cmy] = lonlatToMercNorm(cam.lon, cam.lat);
  const [mx, my] = lonlatToMercNorm(lon, lat);
  const cosLat = Math.max(0.08, Math.cos((cam.lat * Math.PI) / 180));
  const dMercPerPx = cam.viewKm / (EARTH_CIRC_KM * cosLat) / Math.max(1, W);
  let dx = (mx - cmx) / dMercPerPx;
  let dy = (my - cmy) / dMercPerPx;
  const bearing = ((cam.bearingDeg || 0) * Math.PI) / 180;
  if (Math.abs(bearing) > 1e-5) {
    const c = Math.cos(-bearing);
    const s = Math.sin(-bearing);
    const rx = dx * c - dy * s;
    const ry = dx * s + dy * c;
    dx = rx;
    dy = ry;
  }
  return { x: W * 0.5 + dx, y: H * 0.5 + dy, dMercPerPx };
}

function formatCoord(lon, lat) {
  const ns = lat >= 0 ? 'N' : 'S';
  const ew = lon >= 0 ? 'E' : 'W';
  return `${Math.abs(lat).toFixed(4)}° ${ns} · ${Math.abs(lon).toFixed(4)}° ${ew}`;
}

function formatDistKm(km) {
  if (km < 1.0) return `${Math.round(km * 1000)} m`;
  if (km < 10.0) return `${km.toFixed(1)} km`;
  return `${Math.round(km).toLocaleString('en-US')} km`;
}

function pickScaleBarKm(kmPerPx, targetPx = 150) {
  const rawKm = kmPerPx * targetPx;
  if (rawKm <= 0) return 1;
  const exp = Math.floor(Math.log10(rawKm));
  const pow = Math.pow(10, exp);
  const candidates = [1, 2, 5, 10].map((m) => m * pow);
  let best = candidates[0];
  let bestErr = Infinity;
  for (const c of candidates) {
    const err = Math.abs(c / kmPerPx - targetPx);
    if (err < bestErr) {
      bestErr = err;
      best = c;
    }
  }
  return best;
}

function drawOutlinedText(ctx, text, x, y, fill = '#f8fafc', halo = 'rgba(5, 9, 15, 0.86)', lineW = 4.5) {
  ctx.lineJoin = 'round';
  ctx.strokeStyle = halo;
  ctx.lineWidth = lineW;
  ctx.strokeText(text, x, y);
  ctx.fillStyle = fill;
  ctx.fillText(text, x, y);
}

/**
 * Render a Google-Earth-style georeferenced satellite + 3D shaded-relief location dive
 * inside Canvas 2D with continuous log zoom, feathered multi-plate blending, glowing
 * animated routes, altitude-gated ground labels, lock-on target reticle, range ruler,
 * live real-world scale bar, and optional transition reveal into the geological cutaway.
 */
export function drawSatelliteLocationDive(ctx, W, H, mapPack, opts = {}) {
  if (!mapPack || !mapPack.plates || !mapPack.plates.length) return null;
  const meta = mapPack.meta || {};
  const plates = mapPack.plates;
  const isVertical = H > W;

  const {
    t = 0,
    progress = null,
    startKm = plates[0].width_km * (isVertical ? 0.56 : 0.86),
    endKm = plates[plates.length - 1].width_km * (isVertical ? 0.52 : 0.72),
    startLon = null,
    startLat = null,
    cam: camOverride = null,
    bearingDeg = 0,
    routes = [],
    labels = [],
    rangeLine = null,
    target: targetOpt = undefined,
    showTelemetry = true,
    vignette = 0.46,
    cutawayDive = 0,
  } = opts;

  const tgtLon = meta.target?.lon ?? 0;
  const tgtLat = meta.target?.lat ?? 0;

  let cam;
  if (camOverride) {
    cam = {
      lon: camOverride.lon ?? tgtLon,
      lat: camOverride.lat ?? tgtLat,
      viewKm: Math.max(0.5, camOverride.viewKm ?? endKm),
      bearingDeg: camOverride.bearingDeg ?? bearingDeg,
    };
  } else {
    const p = clamp(progress ?? 0.5, 0, 1);
    // Smooth S-curve in log space so dive accelerates through mid-altitudes and brakes gently on lock
    const ease = p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2;
    const baseKm = startKm * Math.pow(Math.max(0.2, endKm) / Math.max(0.5, startKm), ease);
    const divePush = 1 - clamp(cutawayDive, 0, 1) * 0.24;
    cam = {
      lon: startLon !== null ? lerp(startLon, tgtLon, ease) : tgtLon,
      lat: startLat !== null ? lerp(startLat, tgtLat, ease) : tgtLat,
      viewKm: Math.max(0.5, baseKm * divePush),
      bearingDeg: bearingDeg * (1 - ease * 0.75),
    };
  }

  const diveAlpha = 1 - Math.pow(clamp(cutawayDive, 0, 1), 1.6);
  if (diveAlpha <= 0.005) return { cam, project: (lo, la) => projectGeoToScreen(lo, la, cam, W, H) };

  const [cmx, cmy] = lonlatToMercNorm(cam.lon, cam.lat);
  const cosLat = Math.max(0.08, Math.cos((cam.lat * Math.PI) / 180));
  const dMercPerPx = cam.viewKm / (EARTH_CIRC_KM * cosLat) / Math.max(1, W);
  const kmPerPx = cam.viewKm / Math.max(1, W);

  ctx.save();
  ctx.globalAlpha = diveAlpha;

  // Deep ocean / space base behind outermost plate
  ctx.fillStyle = '#07111c';
  ctx.fillRect(0, 0, W, H);

  // 1) Draw nested georeferenced satellite + 3D relief plates (coarsest -> finest)
  ctx.save();
  ctx.translate(W * 0.5, H * 0.5);
  if (Math.abs(cam.bearingDeg || 0) > 1e-4) {
    ctx.rotate((-(cam.bearingDeg || 0) * Math.PI) / 180);
  }
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';

  for (let i = 0; i < plates.length; i++) {
    const pl = plates[i];
    const [mx0, my0, mx1, my1] = pl.merc_norm;
    const x = (mx0 - cmx) / dMercPerPx;
    const y = (my0 - cmy) / dMercPerPx;
    const pw = (mx1 - mx0) / dMercPerPx;
    const ph = (my1 - my0) / dMercPerPx;

    // Skip inner plates while they are still tiny on screen, then crossfade cleanly in
    let plateAlpha = 1;
    if (i > 0) {
      const screenFrac = pw / W;
      if (screenFrac < 0.22) continue;
      plateAlpha = clamp((screenFrac - 0.22) / 0.34, 0, 1);
      if (!pl.feathered) pl.feathered = buildFeatheredPlate(pl.img, 0.085);
    }

    ctx.save();
    ctx.globalAlpha = diveAlpha * plateAlpha;
    ctx.drawImage(i === 0 ? pl.img : pl.feathered, x, y, pw, ph);
    ctx.restore();
  }
  ctx.restore();

  // Subtle dark documentary edge vignette
  if (vignette > 0) {
    const vg = ctx.createRadialGradient(
      W * 0.5,
      H * 0.46,
      Math.min(W, H) * 0.24,
      W * 0.5,
      H * 0.5,
      Math.hypot(W, H) * 0.62
    );
    vg.addColorStop(0, 'rgba(5, 9, 15, 0)');
    vg.addColorStop(1, `rgba(4, 7, 12, ${clamp(vignette, 0, 0.85)})`);
    ctx.fillStyle = vg;
    ctx.fillRect(0, 0, W, H);
  }

  const project = (lo, la) => projectGeoToScreen(lo, la, cam, W, H);

  // 2) Glowing cased routes along true Earth waypoints (cherry-picked from `map-explainer`)
  for (const rt of routes) {
    const rawPts = rt.points || [];
    if (rawPts.length < 2) continue;
    const rp = clamp(rt.progress ?? 1, 0, 1);
    if (rp <= 0.002) continue;

    const screenPts = rawPts.map(([lo, la]) => project(lo, la));
    const segLens = [];
    let totalLen = 0;
    for (let i = 1; i < screenPts.length; i++) {
      const d = Math.hypot(screenPts[i].x - screenPts[i - 1].x, screenPts[i].y - screenPts[i - 1].y);
      segLens.push(d);
      totalLen += d;
    }
    if (totalLen < 2) continue;

    const targetLen = totalLen * rp;
    const drawn = [screenPts[0]];
    let acc = 0;
    let head = screenPts[0];
    for (let i = 0; i < segLens.length; i++) {
      if (acc + segLens[i] >= targetLen) {
        const f = segLens[i] > 1e-4 ? (targetLen - acc) / segLens[i] : 1;
        head = {
          x: lerp(screenPts[i].x, screenPts[i + 1].x, f),
          y: lerp(screenPts[i].y, screenPts[i + 1].y, f),
        };
        drawn.push(head);
        break;
      }
      acc += segLens[i];
      drawn.push(screenPts[i + 1]);
      head = screenPts[i + 1];
    }

    const rCol = rt.color || '#ffb020';
    const rW = rt.width || (isVertical ? 4.2 : 3.6);
    const traceRoute = () => {
      ctx.beginPath();
      ctx.moveTo(drawn[0].x, drawn[0].y);
      for (let i = 1; i < drawn.length; i++) ctx.lineTo(drawn[i].x, drawn[i].y);
    };

    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    if (rt.dashed) ctx.setLineDash([10, 8]);

    // Dark cartographic casing so route reads cleanly over bright snow/sand
    traceRoute();
    ctx.strokeStyle = 'rgba(5, 9, 15, 0.80)';
    ctx.lineWidth = rW + 4.4;
    ctx.stroke();

    // Soft outer glow
    traceRoute();
    ctx.strokeStyle = rCol;
    ctx.shadowColor = rCol;
    ctx.shadowBlur = 14;
    ctx.lineWidth = rW;
    ctx.stroke();

    // Crisp bright inner filament
    ctx.shadowBlur = 0;
    traceRoute();
    ctx.strokeStyle = 'rgba(255, 248, 228, 0.72)';
    ctx.lineWidth = Math.max(1.2, rW * 0.36);
    ctx.stroke();
    ctx.setLineDash([]);

    // Travelling head / origin marker
    ctx.fillStyle = rCol;
    ctx.beginPath();
    ctx.arc(drawn[0].x, drawn[0].y, rW * 1.15, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#07111c';
    ctx.lineWidth = 2;
    ctx.stroke();

    if (rt.pulse !== false) {
      const headR = rW * (rp < 0.995 ? 1.85 : 1.35 + 0.25 * Math.sin(t * 5.0));
      ctx.save();
      ctx.fillStyle = '#fff9eb';
      ctx.shadowColor = rCol;
      ctx.shadowBlur = 18;
      ctx.beginPath();
      ctx.arc(head.x, head.y, headR, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    if (rt.label && rp > 0.45) {
      const midIdx = Math.max(1, Math.floor(drawn.length * 0.5));
      const pPrev = drawn[midIdx - 1];
      const pCur = drawn[midIdx];
      const segDx = pCur.x - pPrev.x;
      const segDy = pCur.y - pPrev.y;
      const segLen = Math.hypot(segDx, segDy) || 1;
      // Offset perpendicular to segment (prefer right/up so label never straddles the route line)
      let ox = -segDy / segLen;
      let oy = segDx / segLen;
      if (ox < -0.15) {
        ox = -ox;
        oy = -oy;
      }
      const lx = (pPrev.x + pCur.x) * 0.5 + ox * 18;
      const ly = (pPrev.y + pCur.y) * 0.5 + oy * 18;
      ctx.font = `700 ${isVertical ? 20 : 18}px "Be Vietnam Pro", "Segoe UI", sans-serif`;
      ctx.textAlign = Math.abs(ox) > 0.45 ? (ox >= 0 ? 'left' : 'right') : 'center';
      ctx.textBaseline = 'middle';
      drawOutlinedText(ctx, rt.label, lx, ly, rCol, 'rgba(5, 9, 15, 0.92)', 5.2);
    }
    ctx.restore();
  }

  // 3) Optional range measurement line (cherry-picked from `satellite-briefing`)
  if (rangeLine && rangeLine.from && rangeLine.to) {
    const rlp = clamp(rangeLine.progress ?? 1, 0, 1);
    if (rlp > 0.01) {
      const pA = project(rangeLine.from[0], rangeLine.from[1]);
      const pBFull = project(rangeLine.to[0], rangeLine.to[1]);
      const pB = { x: lerp(pA.x, pBFull.x, rlp), y: lerp(pA.y, pBFull.y, rlp) };
      const ang = Math.atan2(pBFull.y - pA.y, pBFull.x - pA.x);
      const nx = -Math.sin(ang);
      const ny = Math.cos(ang);
      const tick = 9;
      const lineCol = rangeLine.color || '#f8fafc';
      const accCol = rangeLine.accentColor || '#ffb020';

      ctx.save();
      ctx.lineCap = 'round';
      // Halo
      ctx.strokeStyle = 'rgba(5, 9, 15, 0.85)';
      ctx.lineWidth = 5.4;
      ctx.beginPath();
      ctx.moveTo(pA.x, pA.y);
      ctx.lineTo(pB.x, pB.y);
      ctx.stroke();

      // Main hairline
      ctx.strokeStyle = lineCol;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(pA.x, pA.y);
      ctx.lineTo(pB.x, pB.y);
      ctx.stroke();

      // End ticks
      for (const pt of rlp > 0.96 ? [pA, pB] : [pA]) {
        ctx.strokeStyle = 'rgba(5, 9, 15, 0.85)';
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.moveTo(pt.x - nx * tick, pt.y - ny * tick);
        ctx.lineTo(pt.x + nx * tick, pt.y + ny * tick);
        ctx.stroke();
        ctx.strokeStyle = lineCol;
        ctx.lineWidth = 2.2;
        ctx.stroke();
      }

      // Live rolling distance readout placed along the visible on-screen portion of [pA, pB]
      const fullKm = geoDistanceKm(rangeLine.from[0], rangeLine.from[1], rangeLine.to[0], rangeLine.to[1]);
      const distStr = rangeLine.label || formatDistKm(fullKm * rlp);
      const safeBot = H * (isVertical ? 0.70 : 0.78);
      // Clip segment parameter u in [0, 1] against viewport box so badge never floats off-screen
      let u0 = 0;
      let u1 = 1;
      const dxR = pB.x - pA.x;
      const dyR = pB.y - pA.y;
      const clipEdge = (p, q) => {
        if (Math.abs(p) < 1e-6) return q >= 0;
        const r = q / p;
        if (p < 0) { if (r > u1) return false; if (r > u0) u0 = r; }
        else { if (r < u0) return false; if (r < u1) u1 = r; }
        return true;
      };
      const visible =
        clipEdge(-dxR, pA.x - 80) &&
        clipEdge(dxR, W - 80 - pA.x) &&
        clipEdge(-dyR, pA.y - 90) &&
        clipEdge(dyR, safeBot - pA.y);
      const uMid = visible ? (u0 + u1) * 0.5 : 0.5;
      const offSign = nx >= 0 ? -1 : 1; // offset opposite route side cleanly
      const mx = clamp(lerp(pA.x, pB.x, uMid) + nx * offSign * 42, 95, W - 95);
      const my = clamp(lerp(pA.y, pB.y, uMid) + ny * offSign * 42, 90, safeBot);
      const fs = isVertical ? 22 : 20;
      ctx.font = `700 ${fs}px "IBM Plex Mono", "Consolas", monospace`;
      const tw = ctx.measureText(distStr).width;
      const bw = tw + 22;
      const bh = fs + 14;
      ctx.fillStyle = 'rgba(8, 13, 21, 0.88)';
      roundRect(ctx, mx - bw * 0.5, my - bh * 0.5, bw, bh, 6);
      ctx.fill();
      ctx.strokeStyle = accCol;
      ctx.lineWidth = 1.6;
      ctx.stroke();
      ctx.fillStyle = accCol;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(distStr, mx, my + 1);
      ctx.restore();
    }
  }

  // 4) Altitude-gated, ground-anchored place labels
  const safeTopLeftX = isVertical ? W * 0.34 : W * 0.20;
  const safeTopLeftY = isVertical ? H * 0.11 : H * 0.14;
  const safeBottomY = H * (isVertical ? 0.72 : 0.81);

  for (const lb of labels) {
    const minKm = lb.minKm ?? 0;
    const maxKm = lb.maxKm ?? 99999;
    if (cam.viewKm < minKm * 0.65 || cam.viewKm > maxKm * 1.45) continue;
    let vis = 1;
    if (minKm > 0 && cam.viewKm < minKm) vis = Math.min(vis, clamp((cam.viewKm - minKm * 0.65) / (minKm * 0.35), 0, 1));
    if (maxKm < 99999 && cam.viewKm > maxKm) vis = Math.min(vis, clamp((maxKm * 1.45 - cam.viewKm) / (maxKm * 0.45), 0, 1));
    if (vis <= 0.02) continue;

    const pt = project(lb.lon, lb.lat);
    if (pt.x < 48 || pt.x > W - 48 || pt.y < 48 || pt.y > safeBottomY) continue;
    if (pt.x < safeTopLeftX && pt.y < safeTopLeftY) continue;

    ctx.save();
    ctx.globalAlpha = diveAlpha * vis;
    const col = lb.color || '#f1f5f9';
    const isMajor = lb.major === true;
    const fs = isMajor ? (isVertical ? 26 : 24) : isVertical ? 21 : 19;

    if (lb.dot !== false) {
      ctx.fillStyle = 'rgba(5, 9, 15, 0.85)';
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, isMajor ? 6.5 : 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, isMajor ? 4 : 3, 0, Math.PI * 2);
      ctx.fill();
    }

    const alignRight = (lb.align || 'right') === 'right';
    const dx = lb.dx ?? (alignRight ? 14 : -14);
    const dy = lb.dy ?? -4;
    ctx.font = `${isMajor ? 800 : 700} ${fs}px "Be Vietnam Pro", "Segoe UI", sans-serif`;
    ctx.textAlign = alignRight ? 'left' : 'right';
    ctx.textBaseline = 'middle';
    drawOutlinedText(ctx, lb.text, pt.x + dx, pt.y + dy, col, 'rgba(4, 8, 14, 0.90)', 5);

    if (lb.subtext) {
      ctx.font = `600 ${isVertical ? 16 : 14}px "IBM Plex Mono", "Consolas", monospace`;
      drawOutlinedText(ctx, lb.subtext, pt.x + dx, pt.y + dy + fs * 0.92, '#cbd5e1', 'rgba(4, 8, 14, 0.90)', 4);
    }
    ctx.restore();
  }

  // 5) Target Lock-On Reticle & Pulsing Beacon (cherry-picked from `satellite-briefing`)
  const targetCfg =
    targetOpt === false
      ? null
      : {
          lon: targetOpt?.lon ?? tgtLon,
          lat: targetOpt?.lat ?? tgtLat,
          label: targetOpt?.label ?? meta.name ?? '',
          sublabel:
            targetOpt?.sublabel ??
            (typeof meta.target?.elevation_m === 'number' && meta.target.elevation_m > 5
              ? `ĐỘ CAO ${Math.round(meta.target.elevation_m).toLocaleString('en-US')} m`
              : ''),
          accentColor: targetOpt?.accentColor ?? '#ff4d4f',
          lockProgress: targetOpt?.lockProgress ?? 1,
        };

  if (targetCfg) {
    const lp = clamp(targetCfg.lockProgress, 0, 1);
    if (lp > 0.01) {
      const tp = project(targetCfg.lon, targetCfg.lat);
      const easeOutBack = 1 + 2.1 * Math.pow(lp - 1, 3) + 1.1 * Math.pow(lp - 1, 2);
      const baseHalf = (isVertical ? 36 : 34) + clamp(cutawayDive, 0, 1) * 140;
      const half = lerp(baseHalf * 2.1, baseHalf, clamp(easeOutBack, 0, 1.12));
      const arm = Math.max(10, Math.min(20, half * 0.36));
      const acc = targetCfg.accentColor;

      ctx.save();
      ctx.globalAlpha = diveAlpha * clamp(lp * 1.4, 0, 1);

      // Pulsing radar ring
      const pulsePhase = (t * 0.65) % 1;
      const pulseR = 10 + pulsePhase * (baseHalf * 1.45);
      ctx.strokeStyle = acc;
      ctx.globalAlpha = diveAlpha * (1 - pulsePhase) * 0.62;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(tp.x, tp.y, pulseR, 0, Math.PI * 2);
      ctx.stroke();

      // 4 crisp lock-on corner brackets with dark halo
      ctx.globalAlpha = diveAlpha * clamp(lp * 1.4, 0, 1);
      const drawBrackets = (col, lw) => {
        ctx.strokeStyle = col;
        ctx.lineWidth = lw;
        ctx.lineCap = 'square';
        const corners = [
          [-1, -1],
          [1, -1],
          [1, 1],
          [-1, 1],
        ];
        for (const [sx, sy] of corners) {
          const cx = tp.x + sx * half;
          const cy = tp.y + sy * half;
          ctx.beginPath();
          ctx.moveTo(cx - sx * arm, cy);
          ctx.lineTo(cx, cy);
          ctx.lineTo(cx, cy - sy * arm);
          ctx.stroke();
        }
      };
      drawBrackets('rgba(5, 9, 15, 0.85)', 5.6);
      drawBrackets('#f8fafc', 2.4);

      // Center pin
      ctx.fillStyle = acc;
      ctx.shadowColor = acc;
      ctx.shadowBlur = 14;
      ctx.beginPath();
      ctx.arc(tp.x, tp.y, 5.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.8;
      ctx.stroke();

      // Leader-linked target callout box
      if (targetCfg.label && lp > 0.35 && cutawayDive < 0.5) {
        const goRight = tp.x < W * 0.62;
        const lx = tp.x + (goRight ? half + 26 : -(half + 26));
        const ly = clamp(tp.y - half * 0.65, 110, safeBottomY - 68);
        const titleFs = isVertical ? 25 : 23;
        const subFs = isVertical ? 16 : 15;
        ctx.font = `800 ${titleFs}px "Be Vietnam Pro", "Segoe UI", sans-serif`;
        const lw = ctx.measureText(targetCfg.label).width;
        ctx.font = `600 ${subFs}px "IBM Plex Mono", "Consolas", monospace`;
        const sw = targetCfg.sublabel ? ctx.measureText(targetCfg.sublabel).width : 0;
        const boxW = Math.max(lw, sw) + 32;
        const boxH = targetCfg.sublabel ? titleFs + subFs + 28 : titleFs + 22;
        const bx = clamp(goRight ? lx : lx - boxW, 28, W - boxW - 28);
        const by = clamp(ly - boxH * 0.5, 98, safeBottomY - boxH - 12);

        // Leader hairline
        ctx.strokeStyle = 'rgba(5, 9, 15, 0.80)';
        ctx.lineWidth = 4.2;
        ctx.beginPath();
        ctx.moveTo(tp.x + (goRight ? half : -half), tp.y);
        ctx.lineTo(goRight ? bx : bx + boxW, by + boxH * 0.5);
        ctx.stroke();
        ctx.strokeStyle = acc;
        ctx.lineWidth = 2.0;
        ctx.stroke();

        // Dark slate tag box
        ctx.fillStyle = 'rgba(8, 13, 21, 0.90)';
        roundRect(ctx, bx, by, boxW, boxH, 8);
        ctx.fill();
        ctx.strokeStyle = 'rgba(226, 232, 240, 0.28)';
        ctx.lineWidth = 1.4;
        ctx.stroke();

        // Accent left bar
        ctx.save();
        roundRect(ctx, bx, by, boxW, boxH, 8);
        ctx.clip();
        ctx.fillStyle = acc;
        ctx.fillRect(bx, by, 5, boxH);
        ctx.restore();

        ctx.textAlign = 'left';
        ctx.textBaseline = 'top';
        ctx.font = `800 ${titleFs}px "Be Vietnam Pro", "Segoe UI", sans-serif`;
        ctx.fillStyle = '#f8fafc';
        ctx.fillText(targetCfg.label, bx + 16, by + 10);
        if (targetCfg.sublabel) {
          ctx.font = `600 ${subFs}px "IBM Plex Mono", "Consolas", monospace`;
          ctx.fillStyle = '#ffb020';
          ctx.fillText(targetCfg.sublabel, bx + 16, by + 15 + titleFs);
        }
      }
      ctx.restore();
    }
  }

  // 6) Screen-space Documentary Telemetry HUD (top-right coords/alt + bottom-right scale bar & credit)
  // Strictly clears top-left brand logo and bottom karaoke subtitle pill on both 16:9 and 9:16
  if (showTelemetry && cutawayDive < 0.75) {
    const hudAlpha = diveAlpha * (1 - clamp(cutawayDive / 0.75, 0, 1));
    ctx.save();
    ctx.globalAlpha = hudAlpha;

    // Top-right telemetry block
    const padX = isVertical ? 32 : 42;
    const topY = isVertical ? 48 : 34;
    const coordStr = formatCoord(cam.lon, cam.lat);
    const eyeAltKm = cam.viewKm * 0.92;
    const altStr = `ĐỘ CAO QUAN SÁT  ${formatDistKm(eyeAltKm)}`;
    const fs1 = isVertical ? 18 : 16;
    const fs2 = isVertical ? 16 : 15;
    ctx.font = `700 ${fs1}px "IBM Plex Mono", "Consolas", monospace`;
    const w1 = ctx.measureText(coordStr).width;
    ctx.font = `600 ${fs2}px "IBM Plex Mono", "Consolas", monospace`;
    const w2 = ctx.measureText(altStr).width;
    const hw = Math.max(w1, w2) + 32;
    const hh = fs1 + fs2 + 28;
    const hx = W - padX - hw;

    ctx.fillStyle = 'rgba(8, 13, 21, 0.80)';
    roundRect(ctx, hx, topY, hw, hh, 8);
    ctx.fill();
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.30)';
    ctx.lineWidth = 1.4;
    ctx.stroke();

    ctx.textAlign = 'right';
    ctx.textBaseline = 'top';
    ctx.font = `700 ${fs1}px "IBM Plex Mono", "Consolas", monospace`;
    ctx.fillStyle = '#f8fafc';
    ctx.fillText(coordStr, hx + hw - 16, topY + 10);
    ctx.font = `600 ${fs2}px "IBM Plex Mono", "Consolas", monospace`;
    ctx.fillStyle = '#38bdf8';
    ctx.fillText(altStr, hx + hw - 16, topY + 15 + fs1);

    // Bottom-right dynamic real-world scale bar + licence attribution (above karaoke band)
    const barKm = pickScaleBarKm(kmPerPx, isVertical ? 140 : 155);
    const barPx = clamp(barKm / kmPerPx, 64, 240);
    const barLabel = formatDistKm(barKm);
    const creditStr = meta.credit_short || 'Sentinel-2 Cloudless 2016 (EOX, CC BY 4.0) · AWS Terrain Tiles';

    const scaleBaseY = Math.round(H * (isVertical ? 0.725 : 0.795));
    const rightEdge = W - padX;

    // Scale bar pill
    const sFs = isVertical ? 17 : 15;
    ctx.font = `700 ${sFs}px "IBM Plex Mono", "Consolas", monospace`;
    const pillW = Math.max(barPx + 28, ctx.measureText(barLabel).width + 28);
    const pillH = 42;
    const sx = rightEdge - pillW;
    const sy = scaleBaseY - pillH;
    ctx.fillStyle = 'rgba(8, 13, 21, 0.78)';
    roundRect(ctx, sx, sy, pillW, pillH, 6);
    ctx.fill();
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.25)';
    ctx.lineWidth = 1.2;
    ctx.stroke();

    const bx1 = rightEdge - 14;
    const bx0 = bx1 - barPx;
    const byLine = sy + pillH - 11;
    ctx.strokeStyle = '#f8fafc';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(bx0, byLine - 6);
    ctx.lineTo(bx0, byLine);
    ctx.lineTo(bx1, byLine);
    ctx.lineTo(bx1, byLine - 6);
    ctx.stroke();

    ctx.fillStyle = '#f8fafc';
    ctx.textAlign = 'right';
    ctx.textBaseline = 'top';
    ctx.fillText(barLabel, bx1, sy + 6);

    // Subtle licence credit right under scale bar (still above karaoke zone)
    ctx.font = `500 ${isVertical ? 14 : 13}px "IBM Plex Mono", "Consolas", monospace`;
    ctx.textAlign = 'right';
    ctx.textBaseline = 'top';
    drawOutlinedText(ctx, creditStr, rightEdge, scaleBaseY + 6, 'rgba(226, 232, 240, 0.84)', 'rgba(4, 7, 12, 0.88)', 3.2);
    ctx.restore();
  }

  ctx.restore();
  return { cam, project };
}

// ===========================================================================
// SCENE 1: Flooded Cave Sump (3 Recolored Kicking Divers from ONE Shared Asset
//          + Dropped Low-Air Oxygen Tank Alert + Air Pockets + Silt-Out)
// ===========================================================================
export function renderFloodedCaveScene(ctx, W, H, t, bank, opts = {}) {
  const isVertical = H > W;
  const showOverlay = opts.overlay !== false;
  const rockTex = bank.textures.darkSlate;

  if (!isVertical) {
    const waterlineY = H * 0.285;
    ctx.fillStyle = '#b4b7bc';
    ctx.fillRect(0, 0, W, waterlineY);
    drawUnderwaterBody(ctx, W, H, t, {
      waterlineY,
      topColor: '#1f74ae',
      midColor: '#215889',
      deepColor: '#14385c',
      rockTex,
      rockBleed: 0.16,
    });
    ctx.fillStyle = 'rgba(180, 226, 252, 0.32)';
    ctx.fillRect(0, waterlineY, W, 3);

    const passagePoly = craggifyPolygon(
      [
        [W * 0.03, H * 0.14],
        [W * 0.24, H * 0.09],
        [W * 0.38, H * 0.16],
        [W * 0.44, H * 0.30],
        [W * 0.56, H * 0.26],
        [W * 0.67, H * 0.11],
        [W * 0.87, H * 0.08],
        [W * 0.96, H * 0.20],
        [W * 0.93, H * 0.36],
        [W * 0.72, H * 0.40],
        [W * 0.53, H * 0.39],
        [W * 0.45, H * 0.44],
        [W * 0.57, H * 0.57],
        [W * 0.67, H * 0.60],
        [W * 0.77, H * 0.51],
        [W * 0.85, H * 0.54],
        [W * 0.83, H * 0.65],
        [W * 0.72, H * 0.71],
        [W * 0.76, H * 0.84],
        [W * 0.84, H * 0.96],
        [W * 0.66, H * 0.98],
        [W * 0.55, H * 0.83],
        [W * 0.45, H * 0.76],
        [W * 0.39, H * 0.61],
        [W * 0.27, H * 0.53],
        [W * 0.21, H * 0.42],
        [W * 0.06, H * 0.40],
      ],
      { segmentLen: 22, roughness: 11, seed: 204 }
    );

    const rockIsland = craggifyPolygon(
      [
        [W * 0.145, H * 0.245],
        [W * 0.205, H * 0.215],
        [W * 0.265, H * 0.245],
        [W * 0.292, H * 0.315],
        [W * 0.255, H * 0.382],
        [W * 0.185, H * 0.402],
        [W * 0.128, H * 0.362],
        [W * 0.122, H * 0.295],
      ],
      { segmentLen: 15, roughness: 9, seed: 309 }
    );

    ctx.save();
    tracePath(ctx, passagePoly, true);
    ctx.clip();

    drawSiltPlume(ctx, W * 0.63, H * 0.76, W * 0.23, H * 0.20, t, 0.82, 451);

    // Dropped spare oxygen tank on 45m floor with pulsing crimson low-air outline
    const pulse = 0.65 + 0.35 * Math.sin(t * 6.0);
    drawSharedProp(ctx, bank, 'oxygen_tank', W * 0.645, H * 0.815, {
      height: 58,
      angle: 1.15,
      targetHue: WETSUIT_HUES.orange,
      outlineColor: '#ff4d4f',
      outlinePx: 4,
      glowColor: '#ff4d4f',
      glowBlur: 12 * pulse,
    });

    // Diver 1 (Original YELLOW wetsuit) descending past 30m with flashlight
    const spine1 = [
      [W * 0.35, H * 0.41],
      [W * 0.43, H * 0.53],
      [W * 0.52, H * 0.65],
      [W * 0.62, H * 0.74],
    ];
    const p1 = sampleSpine(spine1, 0.50 + 0.06 * Math.sin(t * 0.45));
    drawSharedDiver(ctx, bank, p1.x, p1.y, {
      height: 82,
      angle: p1.angle,
      t,
      fps: 5,
      targetHue: WETSUIT_HUES.yellow,
      bubbleMinY: waterlineY + 8,
      flashlight: true,
      flashlightOpts: { beamLen: 360, spreadRad: 0.23, haloRx: 210, haloRy: 145, haloOffset: 95, intensity: 0.85 },
    });

    // Diver 2 (Dynamically RECOLORED COBALT BLUE from the SAME shared asset!) in 45m alcove
    drawSharedDiver(ctx, bank, W * 0.745 + Math.sin(t * 0.7) * 14, H * 0.605, {
      height: 76,
      angle: -0.42,
      t,
      fps: 5,
      phaseOffset: 0.42,
      targetHue: WETSUIT_HUES.blue,
      bubbleMinY: waterlineY + 8,
      flashlight: false,
    });

    // Diver 3 (Dynamically RECOLORED RESCUE ORANGE from the SAME shared asset!) patrolling near right Air Pocket
    drawSharedDiver(ctx, bank, W * 0.695 + Math.cos(t * 0.5) * 18, H * 0.34, {
      height: 66,
      angle: 0.04,
      flipX: true,
      t,
      fps: 4.5,
      phaseOffset: 0.85,
      targetHue: WETSUIT_HUES.orange,
      bubbleMinY: waterlineY + 6,
      flashlight: false,
    });

    drawAirPocketLabel(ctx, 'TÚI KHÍ', W * 0.27, H * 0.175, 36);
    drawAirPocketLabel(ctx, 'TÚI KHÍ', W * 0.80, H * 0.185, 36);
    ctx.restore();

    // Dark slate rock mask
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, W, H);
    ctx.moveTo(passagePoly[0][0], passagePoly[0][1]);
    for (let i = 1; i < passagePoly.length; i++) ctx.lineTo(passagePoly[i][0], passagePoly[i][1]);
    ctx.closePath();
    ctx.clip('evenodd');
    fillRockTexture(ctx, W, H, rockTex, { scale: 0.78, darken: 0.16, tint: 'rgba(10, 18, 30, 0.14)' });
    ctx.restore();

    ctx.save();
    tracePath(ctx, rockIsland, true);
    ctx.clip();
    fillRockTexture(ctx, W, H, rockTex, { scale: 0.68, offsetX: 140, darken: 0.14 });
    ctx.restore();

    ctx.save();
    tracePath(ctx, passagePoly, true);
    ctx.shadowColor = 'rgba(0, 0, 0, 0.78)';
    ctx.shadowBlur = 10;
    ctx.strokeStyle = '#070a0f';
    ctx.lineWidth = 3.2;
    ctx.stroke();
    tracePath(ctx, rockIsland, true);
    ctx.strokeStyle = '#070a0f';
    ctx.lineWidth = 2.6;
    ctx.stroke();
    ctx.restore();

    drawDepthMarker(ctx, '30m', W * 0.295, H * 0.565, { size: 42 });
    drawDepthMarker(ctx, '45m', W * 0.82, H * 0.775, { size: 42 });

    if (showOverlay) {
      drawDocOverlay(ctx, W, H, {
        badge: 'MẶT CẮT MÔ PHỎNG · ĐỘ SÂU 45M',
        subtitle: 'Ở độ sâu 45m, bùn đáy bị khuấy mù làm tầm nhìn giảm về gần bằng không.',
      });
    }
  } else {
    // 9:16 VERTICAL PLUNGE FLOODED CAVE
    const waterlineY = H * 0.175;
    ctx.fillStyle = '#b4b7bc';
    ctx.fillRect(0, 0, W, waterlineY);
    drawUnderwaterBody(ctx, W, H, t, {
      waterlineY,
      topColor: '#1f74ae',
      midColor: '#205585',
      deepColor: '#113252',
      rockTex,
      rockBleed: 0.15,
    });
    ctx.fillStyle = 'rgba(180, 226, 252, 0.34)';
    ctx.fillRect(0, waterlineY, W, 3);

    const passagePoly = craggifyPolygon(
      [
        [W * 0.14, H * 0.08],
        [W * 0.55, H * 0.06],
        [W * 0.86, H * 0.10],
        [W * 0.90, H * 0.22],
        [W * 0.70, H * 0.27],
        [W * 0.58, H * 0.34],
        [W * 0.68, H * 0.44],
        [W * 0.62, H * 0.54],
        [W * 0.78, H * 0.52],
        [W * 0.91, H * 0.56],
        [W * 0.88, H * 0.66],
        [W * 0.68, H * 0.69],
        [W * 0.74, H * 0.78],
        [W * 0.52, H * 0.81],
        [W * 0.33, H * 0.73],
        [W * 0.38, H * 0.61],
        [W * 0.45, H * 0.50],
        [W * 0.36, H * 0.38],
        [W * 0.39, H * 0.27],
        [W * 0.14, H * 0.24],
      ],
      { segmentLen: 22, roughness: 11, seed: 512 }
    );

    const rockIsland = craggifyPolygon(
      [
        [W * 0.19, H * 0.148],
        [W * 0.26, H * 0.132],
        [W * 0.34, H * 0.146],
        [W * 0.375, H * 0.182],
        [W * 0.33, H * 0.215],
        [W * 0.24, H * 0.222],
        [W * 0.175, H * 0.194],
      ],
      { segmentLen: 14, roughness: 8, seed: 618 }
    );

    ctx.save();
    tracePath(ctx, passagePoly, true);
    ctx.clip();

    drawSiltPlume(ctx, W * 0.56, H * 0.68, W * 0.34, H * 0.14, t, 0.84, 709);

    drawSharedProp(ctx, bank, 'oxygen_tank', W * 0.46, H * 0.73, {
      height: 62,
      angle: 0.95,
      targetHue: WETSUIT_HUES.orange,
      outlineColor: '#ff4d4f',
      outlinePx: 4,
      glowColor: '#ff4d4f',
      glowBlur: 12,
    });

    const vSpine = [
      [W * 0.48, H * 0.27],
      [W * 0.53, H * 0.39],
      [W * 0.54, H * 0.51],
      [W * 0.52, H * 0.61],
    ];
    const vp1 = sampleSpine(vSpine, 0.53 + 0.06 * Math.sin(t * 0.5));
    drawSharedDiver(ctx, bank, vp1.x, vp1.y, {
      height: 88,
      angle: vp1.angle,
      t,
      fps: 5,
      targetHue: WETSUIT_HUES.yellow,
      bubbleMinY: waterlineY + 10,
      flashlight: true,
      flashlightOpts: { beamLen: 380, spreadRad: 0.25, haloRx: 215, haloRy: 165, haloOffset: 98, intensity: 0.88 },
    });

    // Recolored COBALT BLUE diver in right alcove
    drawSharedDiver(ctx, bank, W * 0.76 + Math.sin(t * 0.7) * 10, H * 0.60, {
      height: 76,
      angle: -0.22,
      t,
      fps: 5,
      phaseOffset: 0.5,
      targetHue: WETSUIT_HUES.blue,
      bubbleMinY: waterlineY + 10,
    });

    // Recolored RESCUE ORANGE support diver near upper waterline
    drawSharedDiver(ctx, bank, W * 0.66, H * 0.22, {
      height: 66,
      angle: 0.12,
      flipX: true,
      t,
      fps: 4.5,
      phaseOffset: 0.9,
      targetHue: WETSUIT_HUES.orange,
      bubbleMinY: waterlineY + 6,
    });

    drawAirPocketLabel(ctx, 'TÚI KHÍ', W * 0.62, H * 0.125, 40);
    ctx.restore();

    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, W, H);
    ctx.moveTo(passagePoly[0][0], passagePoly[0][1]);
    for (let i = 1; i < passagePoly.length; i++) ctx.lineTo(passagePoly[i][0], passagePoly[i][1]);
    ctx.closePath();
    ctx.clip('evenodd');
    fillRockTexture(ctx, W, H, rockTex, { scale: 0.75, darken: 0.18, tint: 'rgba(10, 18, 30, 0.15)' });
    ctx.restore();

    ctx.save();
    tracePath(ctx, rockIsland, true);
    ctx.clip();
    fillRockTexture(ctx, W, H, rockTex, { scale: 0.65, offsetX: 90, darken: 0.14 });
    ctx.restore();

    ctx.save();
    tracePath(ctx, passagePoly, true);
    ctx.shadowColor = 'rgba(0,0,0,0.82)';
    ctx.shadowBlur = 12;
    ctx.strokeStyle = '#070a0f';
    ctx.lineWidth = 3.4;
    ctx.stroke();
    tracePath(ctx, rockIsland, true);
    ctx.strokeStyle = '#070a0f';
    ctx.lineWidth = 2.6;
    ctx.stroke();
    ctx.restore();

    drawDepthMarker(ctx, '18m', W * 0.24, H * 0.34, { size: 42 });
    drawDepthMarker(ctx, '30m', W * 0.24, H * 0.50, { size: 44 });
    drawDepthMarker(ctx, '45m', W * 0.24, H * 0.69, { size: 46 });

    if (showOverlay) {
      drawDocOverlay(ctx, W, H, {
        badge: 'MẶT CẮT MÔ PHỎNG · 45M',
        subtitle: 'Ở độ sâu 45m, bùn đáy bốc mù xóa sạch lối quay về túi khí.',
        isVertical: true,
      });
    }
  }
}

// ===========================================================================
// SCENE 2: Dry Limestone Crevice Rescue (Real Extracted Silhouette Masks
//          + Polarity Fill/Outline/Reflective Stripes + Shared Rescue Props)
// ===========================================================================
export function renderCreviceRescueScene(ctx, W, H, t, bank, opts = {}) {
  const isVertical = H > W;
  const showOverlay = opts.overlay !== false;
  const rockTex = bank.textures.warmLimestone;

  fillRockTexture(ctx, W, H, rockTex, { scale: isVertical ? 0.85 : 0.92, darken: 0.08 });

  const rawPts = isVertical
    ? [
        [-20, H * 0.18],
        [W * 0.36, H * 0.165],
        [W * 0.56, H * 0.22],
        [W * 0.64, H * 0.34],
        [W * 0.69, H * 0.48],
        [W * 0.80, H * 0.62],
        [W * 0.94, H * 0.76],
        [W * 0.85, H * 0.78],
        [W * 0.70, H * 0.64],
        [W * 0.59, H * 0.50],
        [W * 0.52, H * 0.39],
        [W * 0.38, H * 0.34],
        [-20, H * 0.34],
      ]
    : [
        [-20, H * 0.19],
        [W * 0.30, H * 0.155],
        [W * 0.45, H * 0.22],
        [W * 0.53, H * 0.35],
        [W * 0.63, H * 0.53],
        [W * 0.76, H * 0.72],
        [W * 0.94, H * 0.95],
        [W * 0.85, H * 1.02],
        [W * 0.67, H * 0.77],
        [W * 0.54, H * 0.58],
        [W * 0.41, H * 0.45],
        [W * 0.23, H * 0.44],
        [-20, H * 0.46],
      ];

  const crevicePoly = craggifyPolygon(rawPts, { segmentLen: 24, roughness: 7.5, seed: 808 });

  ctx.save();
  tracePath(ctx, crevicePoly, true);
  ctx.fillStyle = '#62666c';
  ctx.fill();
  ctx.save();
  ctx.clip();
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.22)';
  ctx.lineWidth = 14;
  ctx.stroke();
  ctx.restore();
  ctx.strokeStyle = '#09090b';
  ctx.lineWidth = 3.0;
  ctx.lineJoin = 'round';
  ctx.stroke();
  ctx.restore();

  if (!isVertical) {
    const ledgeY = H * 0.438;
    // Shared rescue stretcher & caving helmet staged behind the rescue team
    drawSharedProp(ctx, bank, 'stretcher', W * 0.095, ledgeY - 12, { height: 32, outlineColor: '#ffffff', outlinePx: 2 });
    drawSharedProp(ctx, bank, 'flashlight', W * 0.165, ledgeY - 8, { height: 18, angle: 0.1 });

    // Real extracted firefighter silhouettes: black fill + crisp white outline + reflective bands
    drawAnimatedCharacter(ctx, bank, 'rescuer_stand', W * 0.22, ledgeY, {
      height: 215,
      fillColor: '#000000',
      outlineColor: '#ffffff',
      outlinePx: 5,
      reflectiveStripes: true,
    });
    drawAnimatedCharacter(ctx, bank, 'rescuer_stand', W * 0.285, ledgeY + 2, {
      height: 208,
      fillColor: '#000000',
      outlineColor: '#ffffff',
      outlinePx: 5,
      reflectiveStripes: true,
    });
    drawAnimatedCharacter(ctx, bank, 'rescuer_kneel', W * 0.38, ledgeY + 8, {
      height: 175,
      fillColor: '#000000',
      outlineColor: '#ffffff',
      outlinePx: 5,
      reflectiveStripes: true,
    });

    // Inverted polarity trapped victim mask: solid white + crisp black outline
    drawAnimatedCharacter(ctx, bank, 'victim_trapped', W * 0.64, H * 0.645, {
      t,
      height: 66,
      angle: 0.90,
      fillColor: '#ffffff',
      outlineColor: '#000000',
      outlinePx: 5,
      bobAmp: 1.0,
      bobFreq: 2.6,
    });

    drawDepthMarker(ctx, 'KHE HẸP 40cm', W * 0.80, H * 0.46, {
      size: 36,
      sublabel: 'Dốc 50° · Kẹt chúc đầu',
    });
  } else {
    const ledgeY = H * 0.336;
    drawSharedProp(ctx, bank, 'stretcher', W * 0.08, ledgeY - 10, { height: 28, outlineColor: '#ffffff', outlinePx: 2 });

    drawAnimatedCharacter(ctx, bank, 'rescuer_stand', W * 0.18, ledgeY, {
      height: 210,
      fillColor: '#000000',
      outlineColor: '#ffffff',
      outlinePx: 5,
      reflectiveStripes: true,
    });
    drawAnimatedCharacter(ctx, bank, 'rescuer_stand', W * 0.29, ledgeY + 2, {
      height: 204,
      fillColor: '#000000',
      outlineColor: '#ffffff',
      outlinePx: 5,
      reflectiveStripes: true,
    });
    drawAnimatedCharacter(ctx, bank, 'rescuer_kneel', W * 0.43, ledgeY + 6, {
      height: 170,
      fillColor: '#000000',
      outlineColor: '#ffffff',
      outlinePx: 5,
      reflectiveStripes: true,
    });

    drawAnimatedCharacter(ctx, bank, 'victim_trapped', W * 0.69, H * 0.565, {
      t,
      height: 62,
      angle: 0.98,
      fillColor: '#ffffff',
      outlineColor: '#000000',
      outlinePx: 5,
      bobAmp: 1.0,
      bobFreq: 2.6,
    });

    drawDepthMarker(ctx, 'KHE HẸP 40cm', W * 0.29, H * 0.56, {
      size: 40,
      sublabel: 'Kẹt cứng chúc đầu xuống',
    });
  }

  if (showOverlay) {
    drawDocOverlay(ctx, W, H, {
      badge: 'MẶT CẮT ĐỊA CHẤT · ĐÁ VÔI KHÔ',
      subtitle: 'Khe đá siết còn 40cm — đội cứu hộ đứng ngay phía trên nhưng không thể kéo lên.',
      isVertical,
    });
  }
}

// ===========================================================================
// SCENE 3: Surface Expedition & Plunging White-Lined Shaft
//          (Multi-Frame `human_walk` + `human_crawl` with Neon Outlines
//           + Shared Recolored Props: backpack, trekking_pole, wheelbarrow, shovel)
// ===========================================================================
export function renderShaftNeonScene(ctx, W, H, t, bank, opts = {}) {
  const isVertical = H > W;
  const showOverlay = opts.overlay !== false;
  const rockTex = bank.textures.darkSlate;

  ctx.fillStyle = '#a3c9f5';
  ctx.fillRect(0, 0, W, H);

  const groundYLeft = isVertical ? H * 0.30 : H * 0.44;
  const groundYMid = isVertical ? H * 0.28 : H * 0.41;
  const groundYRight = isVertical ? H * 0.22 : H * 0.26;
  const shaftMouthL = isVertical ? W * 0.45 : W * 0.48;
  const shaftMouthR = isVertical ? W * 0.57 : W * 0.56;

  const groundPts = [
    [-10, groundYLeft],
    [W * 0.35, groundYMid],
    [shaftMouthL, groundYMid - 8],
    [W + 10, groundYRight],
    [W + 10, H + 10],
    [-10, H + 10],
  ];

  ctx.save();
  tracePath(ctx, groundPts, true);
  ctx.clip();
  fillRockTexture(ctx, W, H, rockTex, { scale: 0.72, darken: 0.74 });
  ctx.restore();

  const shaftWallL = craggifyPolygon(
    isVertical
      ? [
          [shaftMouthL, groundYMid - 10],
          [W * 0.49, H * 0.42],
          [W * 0.55, H * 0.55],
          [W * 0.60, H * 0.69],
          [W * 0.66, H * 0.85],
        ]
      : [
          [shaftMouthL, groundYMid - 10],
          [W * 0.52, H * 0.58],
          [W * 0.59, H * 0.74],
          [W * 0.64, H * 0.92],
          [W * 0.68, H * 1.03],
        ],
    { segmentLen: 22, roughness: 9, seed: 910, closed: false }
  );

  const shaftWallR = craggifyPolygon(
    isVertical
      ? [
          [shaftMouthR, groundYMid - 18],
          [W * 0.62, H * 0.41],
          [W * 0.73, H * 0.52],
          [W * 0.79, H * 0.66],
          [W * 0.84, H * 0.85],
        ]
      : [
          [shaftMouthR, groundYMid - 20],
          [W * 0.61, H * 0.56],
          [W * 0.70, H * 0.66],
          [W * 0.77, H * 0.84],
          [W * 0.82, H * 1.03],
        ],
    { segmentLen: 22, roughness: 10, seed: 911, closed: false }
  );

  const shaftPoly = [...shaftWallL, ...[...shaftWallR].reverse()];
  ctx.save();
  tracePath(ctx, shaftPoly, true);
  ctx.clip();
  fillRockTexture(ctx, W, H, rockTex, { scale: 0.55, offsetX: 60, darken: 0.36, tint: 'rgba(28, 36, 48, 0.45)' });
  ctx.restore();

  ctx.save();
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 2.6;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  tracePath(ctx, shaftWallL, false);
  ctx.stroke();
  tracePath(ctx, shaftWallR, false);
  ctx.stroke();
  ctx.restore();

  const hPerson = isVertical ? 128 : 158;
  const gY = (fx) => {
    if (fx < 0.35) return lerp(groundYLeft, groundYMid, fx / 0.35);
    return lerp(groundYMid, groundYMid - 8, (fx - 0.35) / 0.14);
  };

  // Surface team using ONE shared `human_walk` 3-frame mask recolored into 4 distinct neon roles + modular shared tools!
  // 1. Yellow hiker with orange backpack & trekking pole
  const x1 = W * (isVertical ? 0.08 : 0.09);
  drawSharedProp(ctx, bank, 'backpack', x1 - hPerson * 0.14, gY(0.08) - hPerson * 0.58, {
    height: hPerson * 0.34,
    outlineColor: '#fff275',
    outlinePx: 2,
  });
  drawAnimatedCharacter(ctx, bank, 'human_walk', x1, gY(0.08), {
    t,
    fps: 4.5,
    phaseOffset: 0.0,
    height: hPerson,
    fillColor: '#ffffff',
    outlineColor: '#fff275',
    outlinePx: 5,
    glowColor: '#fff275',
    glowBlur: 14,
  });
  drawSharedProp(ctx, bank, 'trekking_pole', x1 + hPerson * 0.24, gY(0.08), {
    height: hPerson * 0.62,
    angle: 0.14,
  });

  // 2. Pink worker pushing shared red wheelbarrow
  const x2 = W * (isVertical ? 0.18 : 0.19);
  drawAnimatedCharacter(ctx, bank, 'human_walk', x2, gY(0.18), {
    t,
    fps: 4.5,
    phaseOffset: 0.35,
    height: hPerson,
    fillColor: '#ffffff',
    outlineColor: '#ff7ae5',
    outlinePx: 5,
    glowColor: '#ff7ae5',
    glowBlur: 14,
  });
  drawSharedProp(ctx, bank, 'wheelbarrow', x2 + hPerson * 0.38, gY(0.19), {
    height: hPerson * 0.40,
  });

  // 3. Violet excavator holding shared shovel
  const x3 = W * (isVertical ? 0.32 : 0.32);
  drawSharedProp(ctx, bank, 'shovel', x3 + hPerson * 0.12, gY(0.32), {
    height: hPerson * 0.72,
    angle: -0.28,
  });
  drawAnimatedCharacter(ctx, bank, 'human_walk', x3, gY(0.32), {
    t,
    fps: 4,
    phaseOffset: 0.7,
    height: hPerson,
    fillColor: '#ffffff',
    outlineColor: '#d980ff',
    outlinePx: 5,
    glowColor: '#d980ff',
    glowBlur: 14,
  });

  // 4. Lime spotter with recolored green backpack at shaft rim
  const x4 = W * (isVertical ? 0.42 : 0.42);
  drawSharedProp(ctx, bank, 'backpack', x4 - hPerson * 0.14, gY(0.42) - hPerson * 0.58, {
    height: hPerson * 0.34,
    targetHue: 145,
    outlineColor: '#8cff7a',
    outlinePx: 2,
  });
  drawAnimatedCharacter(ctx, bank, 'human_walk', x4, gY(0.42), {
    t,
    fps: 3,
    phaseOffset: 0.2,
    height: hPerson,
    fillColor: '#ffffff',
    outlineColor: '#8cff7a',
    outlinePx: 5,
    glowColor: '#8cff7a',
    glowBlur: 14,
  });

  // Two multi-frame `human_crawl` explorers descending head-first single-file down the shaft!
  const cH = isVertical ? 58 : 74;
  const c1 = isVertical ? [W * 0.57, H * 0.45] : [W * 0.58, H * 0.61];
  const c2 = isVertical ? [W * 0.66, H * 0.61] : [W * 0.66, H * 0.78];
  drawAnimatedCharacter(ctx, bank, 'human_crawl', c1[0], c1[1], {
    t,
    fps: 4,
    phaseOffset: 0.0,
    height: cH,
    angle: 0.96,
    anchor: 'center',
    fillColor: '#ffffff',
    outlineColor: '#4dc3ff',
    outlinePx: 6,
    glowColor: '#4dc3ff',
    glowBlur: 16,
  });
  drawAnimatedCharacter(ctx, bank, 'human_crawl', c2[0], c2[1], {
    t,
    fps: 4,
    phaseOffset: 0.55,
    height: cH,
    angle: 0.98,
    anchor: 'center',
    fillColor: '#ffffff',
    outlineColor: '#ff8c42',
    outlinePx: 6,
    glowColor: '#ff8c42',
    glowBlur: 16,
  });

  drawDepthMarker(ctx, '-15m', isVertical ? W * 0.30 : W * 0.43, isVertical ? H * 0.54 : H * 0.72, {
    size: 36,
    sublabel: 'Ống đứng hẹp',
  });

  if (showOverlay) {
    drawDocOverlay(ctx, W, H, {
      badge: 'THƯ VIỆN NHÂN VẬT & ĐẠO CỤ · MÃ MÀU NEON',
      subtitle: 'Một bộ dáng đi bộ và bò hang — đổi màu viền, gắn thêm ba lô, gậy và xe rùa.',
      isVertical,
    });
  }
}

// ===========================================================================
// SCENE 4: Night River Rescue — Frantic Drowning Victim (`human_drown` 3-frame
//          waving/flailing cycle!) + Rescue Boat + Recolored Diver Spotlight
// ===========================================================================
export function renderRiverSpotlightScene(ctx, W, H, t, bank, opts = {}) {
  const isVertical = H > W;
  const showOverlay = opts.overlay !== false;
  const rockTex = bank.textures.darkSlate;
  const waterlineY = isVertical ? H * 0.28 : H * 0.34;

  ctx.fillStyle = '#1e242e';
  ctx.fillRect(0, 0, W, waterlineY);

  const bankPoly = craggifyPolygon(
    [
      [-10, waterlineY * 0.28],
      [W * 0.25, waterlineY * 0.55],
      [W * 0.52, waterlineY * 0.14],
      [W * 0.82, waterlineY * 0.22],
      [W + 10, waterlineY * 0.16],
      [W + 10, waterlineY + 10],
      [-10, waterlineY + 10],
    ],
    { segmentLen: 30, roughness: 8, seed: 404 }
  );
  ctx.save();
  tracePath(ctx, bankPoly, true);
  ctx.clip();
  fillRockTexture(ctx, W, H, rockTex, { scale: 0.8, darken: 0.55 });
  ctx.restore();

  const wg = ctx.createLinearGradient(0, waterlineY, 0, H);
  wg.addColorStop(0, '#0d3e4a');
  wg.addColorStop(0.55, '#0a2f39');
  wg.addColorStop(1, '#061f27');
  ctx.fillStyle = wg;
  ctx.fillRect(0, waterlineY, W, H - waterlineY);

  const cliffPoly = craggifyPolygon(
    [
      [W + 10, waterlineY - 6],
      [W * 0.89, waterlineY + 10],
      [W * 0.78, H * 0.62],
      [W * 0.72, H * 0.80],
      [W * 0.83, H * 0.95],
      [W + 10, H + 10],
    ],
    { segmentLen: 26, roughness: 12, seed: 405 }
  );

  // Frantic drowning victim (`human_drown` 3-frame arm-flailing/waving cycle!) near surface right of boat!
  const drownX = isVertical ? W * 0.64 : W * 0.56;
  const drownY = waterlineY + (isVertical ? 52 : 42);
  drawAnimatedCharacter(ctx, bank, 'human_drown', drownX, drownY, {
    t,
    fps: 4.5,
    height: isVertical ? 175 : 165,
    fillColor: '#ffffff',
    outlineColor: '#ff5a5f',
    outlinePx: 5,
    glowColor: '#ff5a5f',
    glowBlur: 18,
    bobAmp: 6,
    bobFreq: 5.5,
  });
  drawWaterSplashRings(ctx, drownX, waterlineY + 4, t, isVertical ? 95 : 115);

  // Rescue diver below aiming 2-layer volumetric cyan-white spotlight onto giant catfish
  const diverX = isVertical ? W * 0.30 : W * 0.35;
  const diverY = isVertical ? H * 0.53 : H * 0.59;
  const fishX = isVertical ? W * 0.65 : W * 0.60;
  const fishY = isVertical ? H * 0.63 : H * 0.68;
  const beamAngle = Math.atan2(fishY - diverY, fishX - diverX);

  drawSharedDiver(ctx, bank, diverX, diverY, {
    height: isVertical ? 94 : 102,
    angle: beamAngle * 0.65,
    t,
    fps: 5,
    targetHue: WETSUIT_HUES.blue, // Cobalt-blue rescue diver recolored from same shared yellow diver!
    bubbleMinY: waterlineY + 6,
    flashlight: true,
    flashlightOpts: {
      beamLen: isVertical ? 410 : 450,
      spreadRad: 0.22,
      haloRx: isVertical ? 380 : 460,
      haloRy: isVertical ? 290 : 285,
      haloOffset: 130,
      intensity: 1.15,
    },
  });

  drawSharedProp(ctx, bank, 'catfish_giant', fishX, fishY + Math.sin(t * 2.1) * 5, {
    height: isVertical ? 115 : 124,
    angle: Math.sin(t * 1.6) * 0.05,
  });

  ctx.save();
  tracePath(ctx, cliffPoly, true);
  ctx.clip();
  fillRockTexture(ctx, W, H, rockTex, { scale: 0.75, darken: 0.62 });
  ctx.restore();

  // Surface rescue zodiac + black white-outlined crew
  const boatX = isVertical ? W * 0.28 : W * 0.26;
  const boatBob = Math.sin(t * 1.9) * 2.5;
  drawBoatCrewSilhouette(ctx, boatX - 10, waterlineY - 22 + boatBob, isVertical ? 1.25 : 1.35);
  drawSharedProp(ctx, bank, 'boat_red', boatX, waterlineY - 12 + boatBob, {
    height: isVertical ? 66 : 70,
    angle: Math.sin(t * 1.4) * 0.015,
  });

  ctx.fillStyle = 'rgba(13, 62, 74, 0.52)';
  ctx.fillRect(boatX - 150, waterlineY, 300, 6);

  if (showOverlay) {
    drawDocOverlay(ctx, W, H, {
      badge: 'CỨU HỘ ĐUỐI NƯỚC · CHUYỂN ĐỘNG TỐI GIẢN',
      subtitle: 'Nạn nhân vơ tay cầu cứu trên mặt nước khi thợ lặn rọi đèn tìm kiếm bên dưới.',
      isVertical,
    });
  }
}

// ===========================================================================
// SCENE 5: Shared Asset Bank, Recolor & Minimal-Motion Showcase Sheet (`kit`)
// ===========================================================================
export function renderAssetKitBoard(ctx, W, H, t, bank) {
  ctx.fillStyle = '#0d131d';
  ctx.fillRect(0, 0, W, H);

  // Header
  ctx.fillStyle = '#f8fafc';
  ctx.font = '800 34px "Be Vietnam Pro", "Segoe UI", sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('DISASTER CUTAWAY — SHARED ASSET BANK · RECOLOR & MINIMAL MOTION KIT', 48, 52);

  ctx.fillStyle = '#94a3b8';
  ctx.font = '500 18px "IBM Plex Mono", "Consolas", monospace';
  ctx.fillText('1 shared asset -> unlimited actors via dynamic HSL wetsuit/prop recolor, neon outlines, polarity masks & 3-frame motion cycles', 48, 88);

  const cards = [
    { x: 44, y: 120, w: 904, h: 218, title: '1. DIVER SWIM (3-FRAME KICK CYCLE) + DYNAMIC WETSUIT RECOLOR (1 ASSET -> 4 DIVERS)' },
    { x: 972, y: 120, w: 904, h: 218, title: '2. DROWNING / DISTRESS (3-FRAME FLAILING & WAVING) + RESCUE POLARITY SILHOUETTES' },
    { x: 44, y: 362, w: 904, h: 256, title: '3. WALKING CYCLE (3 FRAMES · NEON OUTLINES) + CAVE CRAWLING CYCLE (3 FRAMES)' },
    { x: 972, y: 362, w: 904, h: 256, title: '4. SHARED MODULAR TOOLS & PROPS (SELECTIVE HUE RECOLOR + ALERT/OWNER OUTLINES)' },
    { x: 44, y: 642, w: 1832, h: 400, title: '5. LIVE COMPOSITE PROOF — REUSABLE PROPS & MULTI-COLORED ACTORS ON ONE SHARED ENGINE' },
  ];

  for (const c of cards) {
    ctx.fillStyle = '#151e2c';
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.24)';
    ctx.lineWidth = 2;
    roundRect(ctx, c.x, c.y, c.w, c.h, 14);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#38bdf8';
    ctx.font = '700 16px "IBM Plex Mono", "Consolas", monospace';
    ctx.textAlign = 'left';
    ctx.fillText(c.title, c.x + 22, c.y + 28);
  }

  // --- Card 1: 3 frames of diver_swim + 4 color variants ---
  const c1 = cards[0];
  const diverDemos = [
    { label: 'F1 · Yellow (Base)', hue: WETSUIT_HUES.yellow, tFrame: 0.0, x: c1.x + 135 },
    { label: 'F2 · Cobalt Blue', hue: WETSUIT_HUES.blue, tFrame: 0.25, x: c1.x + 355 },
    { label: 'F3 · Rescue Orange', hue: WETSUIT_HUES.orange, tFrame: 0.50, x: c1.x + 575 },
    { label: 'F1 · Emerald + Rim', hue: WETSUIT_HUES.green, tFrame: 0.0, x: c1.x + 785, outline: '#38bdf8' },
  ];
  for (const d of diverDemos) {
    drawAnimatedCharacter(ctx, bank, 'diver_swim', d.x, c1.y + 116, {
      t: d.tFrame,
      fps: 4,
      height: 76,
      targetHue: d.hue,
      outlineColor: d.outline || '',
      outlinePx: d.outline ? 4 : 0,
    });
    ctx.fillStyle = '#cbd5e1';
    ctx.font = '600 15px "Be Vietnam Pro", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(d.label, d.x, c1.y + 188);
  }

  // --- Card 2: 3 frames of human_drown + rescuers + trapped victim ---
  const c2 = cards[1];
  const drownDemos = [
    { label: 'Drown F1', actor: 'human_drown', tf: 0.0, x: c2.x + 95, y: c2.y + 118, h: 112, fill: '#ffffff', out: '#ff5a5f', glow: '#ff5a5f' },
    { label: 'Drown F2', actor: 'human_drown', tf: 0.25, x: c2.x + 245, y: c2.y + 118, h: 112, fill: '#ffffff', out: '#ff8c42', glow: '#ff8c42' },
    { label: 'Drown F3', actor: 'human_drown', tf: 0.50, x: c2.x + 395, y: c2.y + 118, h: 112, fill: '#ffffff', out: '#4dc3ff', glow: '#4dc3ff' },
    { label: 'Rescuer', actor: 'rescuer_stand', tf: 0, x: c2.x + 535, y: c2.y + 168, h: 118, fill: '#000000', out: '#ffffff', stripes: true, anchor: 'feet' },
    { label: 'Kneel', actor: 'rescuer_kneel', tf: 0, x: c2.x + 655, y: c2.y + 168, h: 98, fill: '#000000', out: '#ffffff', stripes: true, anchor: 'feet' },
    { label: 'Trapped', actor: 'victim_trapped', tf: 0, x: c2.x + 805, y: c2.y + 122, h: 42, fill: '#ffffff', out: '#000000' },
  ];
  for (const d of drownDemos) {
    drawAnimatedCharacter(ctx, bank, d.actor, d.x, d.y, {
      t: d.tf,
      fps: 4,
      height: d.h,
      anchor: d.anchor || 'center',
      fillColor: d.fill,
      outlineColor: d.out,
      outlinePx: 5,
      glowColor: d.glow || '',
      glowBlur: d.glow ? 12 : 0,
      reflectiveStripes: !!d.stripes,
    });
    ctx.fillStyle = '#cbd5e1';
    ctx.font = '600 15px "Be Vietnam Pro", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(d.label, d.x, c2.y + 194);
  }

  // --- Card 3: 3-frame Walk + 3-frame Crawl ---
  const c3 = cards[2];
  const walkColors = ['#fff275', '#ff7ae5', '#8cff7a'];
  for (let i = 0; i < 3; i++) {
    const wx = c3.x + 92 + i * 130;
    drawAnimatedCharacter(ctx, bank, 'human_walk', wx, c3.y + 204, {
      t: i * 0.25,
      fps: 4,
      height: 132,
      anchor: 'feet',
      fillColor: '#ffffff',
      outlineColor: walkColors[i],
      outlinePx: 5,
      glowColor: walkColors[i],
      glowBlur: 12,
    });
    ctx.fillStyle = '#cbd5e1';
    ctx.font = '600 15px "Be Vietnam Pro", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`Walk F${i + 1}`, wx, c3.y + 232);
  }
  const crawlColors = ['#4dc3ff', '#ff8c42', '#d980ff'];
  for (let i = 0; i < 3; i++) {
    const cx = c3.x + 515 + i * 145;
    drawAnimatedCharacter(ctx, bank, 'human_crawl', cx, c3.y + 150, {
      t: i * 0.25,
      fps: 4,
      height: 66,
      anchor: 'center',
      fillColor: '#ffffff',
      outlineColor: crawlColors[i],
      outlinePx: 5,
      glowColor: crawlColors[i],
      glowBlur: 12,
    });
    ctx.fillStyle = '#cbd5e1';
    ctx.font = '600 15px "Be Vietnam Pro", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`Crawl F${i + 1}`, cx, c3.y + 232);
  }

  // --- Card 4: Shared Modular Props + Recolored Variants ---
  const c4 = cards[3];
  const propDemos = [
    { id: 'oxygen_tank', label: 'Tank (Yellow)', x: c4.x + 68, y: c4.y + 132, h: 112 },
    { id: 'oxygen_tank', label: 'Tank (Alert)', x: c4.x + 162, y: c4.y + 132, h: 112, hue: 205, out: '#ff4d4f', glow: '#ff4d4f' },
    { id: 'trekking_pole', label: 'Pole', x: c4.x + 250, y: c4.y + 188, h: 118, anchor: 'feet' },
    { id: 'backpack', label: 'Pack (Org)', x: c4.x + 338, y: c4.y + 134, h: 102 },
    { id: 'backpack', label: 'Pack (Blu)', x: c4.x + 434, y: c4.y + 134, h: 102, hue: 212 },
    { id: 'flashlight', label: 'Torch', x: c4.x + 538, y: c4.y + 134, h: 40, out: '#38bdf8' },
    { id: 'caving_helmet', label: 'Helmet', x: c4.x + 644, y: c4.y + 134, h: 72, hue: 14 },
    { id: 'shovel', label: 'Shovel', x: c4.x + 732, y: c4.y + 188, h: 116, anchor: 'feet' },
    { id: 'wheelbarrow', label: 'Barrow (Blu)', x: c4.x + 826, y: c4.y + 182, h: 68, anchor: 'feet', hue: 210 },
  ];
  for (const p of propDemos) {
    drawSharedProp(ctx, bank, p.id, p.x, p.y, {
      height: p.h,
      anchor: p.anchor || 'center',
      targetHue: p.hue ?? null,
      outlineColor: p.out || '',
      outlinePx: p.out ? 4 : 0,
      glowColor: p.glow || '',
      glowBlur: p.glow ? 12 : 0,
    });
    ctx.fillStyle = '#cbd5e1';
    ctx.font = '600 13px "Be Vietnam Pro", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(p.label, p.x, c4.y + 232);
  }

  // --- Card 5: Live Side-by-Side Comparison Strip showing boat recolor, stretcher, catfish & multi-color diver squad ---
  const c5 = cards[4];
  // Left half: Flooded squad (4 recolored divers swimming in formation with different kick phases)
  ctx.save();
  roundRect(ctx, c5.x + 22, c5.y + 48, 860, 326, 10);
  ctx.clip();
  drawUnderwaterBody(ctx, c5.x + 882, c5.y + 374, t, {
    waterlineY: c5.y + 48,
    topColor: '#134e70',
    midColor: '#0e364f',
    deepColor: '#092233',
    rockTex: bank.textures.darkSlate,
    rockBleed: 0.12,
  });
  const squad = [
    { x: c5.x + 220, y: c5.y + 145, hue: WETSUIT_HUES.yellow, ph: 0.0, flash: true },
    { x: c5.x + 485, y: c5.y + 165, hue: WETSUIT_HUES.blue, ph: 0.25, flash: false },
    { x: c5.x + 260, y: c5.y + 280, hue: WETSUIT_HUES.orange, ph: 0.50, flash: false },
    { x: c5.x + 560, y: c5.y + 290, hue: WETSUIT_HUES.red, ph: 0.75, flash: true },
  ];
  for (const s of squad) {
    drawSharedDiver(ctx, bank, s.x, s.y, {
      height: 76,
      t,
      fps: 5,
      phaseOffset: s.ph,
      targetHue: s.hue,
      bubbleMinY: c5.y + 54,
      flashlight: s.flash,
      flashlightOpts: { beamLen: 220, spreadRad: 0.22, haloRx: 140, haloRy: 95, haloOffset: 65, intensity: 0.72 },
    });
  }
  ctx.restore();

  // Right half: Surface & river rescue equipment recolor proof (boat red vs boat yellow, stretcher, helmet, drowning)
  ctx.save();
  roundRect(ctx, c5.x + 912, c5.y + 48, 896, 326, 10);
  ctx.clip();
  ctx.fillStyle = '#1b2636';
  ctx.fillRect(c5.x + 912, c5.y + 48, 896, 128);
  ctx.fillStyle = '#0c3844';
  ctx.fillRect(c5.x + 912, c5.y + 176, 896, 200);

  // Two boats from ONE `boat_red` asset: Original Red + Recolored Rescue Yellow!
  drawSharedProp(ctx, bank, 'boat_red', c5.x + 1090, c5.y + 166, { height: 64 });
  drawSharedProp(ctx, bank, 'boat_red', c5.x + 1410, c5.y + 166, { height: 64, targetHue: 48, outlineColor: '#fff275', outlinePx: 3 });

  // Drowning victim waving frantically in water between boats & stretcher
  drawAnimatedCharacter(ctx, bank, 'human_drown', c5.x + 1675, c5.y + 225, {
    t,
    fps: 4.5,
    height: 145,
    fillColor: '#ffffff',
    outlineColor: '#ff5a5f',
    outlinePx: 5,
    glowColor: '#ff5a5f',
    glowBlur: 16,
  });
  drawWaterSplashRings(ctx, c5.x + 1675, c5.y + 180, t, 85);

  // Stretcher & Catfish below
  drawSharedProp(ctx, bank, 'stretcher', c5.x + 1110, c5.y + 295, { height: 52, outlineColor: '#ffffff', outlinePx: 3 });
  drawSharedProp(ctx, bank, 'catfish_giant', c5.x + 1430, c5.y + 295, { height: 94 });
  ctx.restore();
}

export function renderCutawayShowcase(ctx, W, H, t, bank, opts = {}) {
  const scene = opts.scene || 'flooded';
  if (scene === 'crevice') return renderCreviceRescueScene(ctx, W, H, t, bank, opts);
  if (scene === 'shaft') return renderShaftNeonScene(ctx, W, H, t, bank, opts);
  if (scene === 'river') return renderRiverSpotlightScene(ctx, W, H, t, bank, opts);
  if (scene === 'kit') return renderAssetKitBoard(ctx, W, H, t, bank);
  return renderFloodedCaveScene(ctx, W, H, t, bank, opts);
}

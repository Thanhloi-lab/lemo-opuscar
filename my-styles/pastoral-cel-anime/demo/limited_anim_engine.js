// Reusable 5-Layer Multiplane Limited Animation Primitives
// Triple cadence: 24 fps world/camera/wind/motes, 12 fps cels/accents/grain (`twos`),
// 8 fps eye blinks & audio-driven 3-state lip-sync (`threes`).

const TAU = Math.PI * 2;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, u) => a + (b - a) * u;
const eio = (u) => (u < 0.5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2);

export const twos = (t) => Math.floor(t * 12) / 12;
export const threes = (t) => Math.floor(t * 8) / 8;

function hash01(n) {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453123;
  return x - Math.floor(x);
}

/**
 * Deterministic 8 fps 3-state mouth lookup from lipsync.json (0=closed, 1=half, 2=wide).
 */
export function getMouthState(lipsync, speaker, t) {
  if (!lipsync || !lipsync.speakers || !speaker) return 0;
  const arr = lipsync.speakers[speaker];
  if (!arr || !arr.length) return 0;
  const idx = clamp(Math.floor(t * (lipsync.fps || 8)), 0, arr.length - 1);
  return arr[idx] || 0;
}

/**
 * Deterministic blink scheduler: blinks every 3.2-4.5s for 0.125s (3 frames at 24fps).
 */
export function isBlinking(t, seed = 1) {
  if (t < 0.2) return false;
  const slot = Math.floor(t / 3.85);
  const offset = 0.6 + hash01(slot * 17 + seed * 31) * 2.55;
  const blinkStart = slot * 3.85 + offset;
  return t >= blinkStart && t < blinkStart + 0.125;
}

/**
 * Smooth keyframed camera transform with automatic viewport boundary clamp.
 */
export function computeCameraTransform(keyframes, t, W = 1080, H = 1920, margin = 4) {
  if (!keyframes || !keyframes.length) {
    return { zoom: 1, panX: 0, panY: 0 };
  }
  let k0 = keyframes[0];
  let k1 = keyframes[keyframes.length - 1];
  for (let i = 0; i < keyframes.length - 1; i++) {
    if (t >= keyframes[i].t && t <= keyframes[i + 1].t) {
      k0 = keyframes[i];
      k1 = keyframes[i + 1];
      break;
    }
  }
  if (t <= k0.t) k1 = k0;
  if (t >= keyframes[keyframes.length - 1].t) k0 = k1 = keyframes[keyframes.length - 1];

  const span = Math.max(0.0001, k1.t - k0.t);
  const u = k1 === k0 ? 0 : eio(clamp((t - k0.t) / span, 0, 1));
  const zoom = lerp(k0.zoom, k1.zoom, u);
  let panX = lerp(k0.panX || 0, k1.panX || 0, u);
  let panY = lerp(k0.panY || 0, k1.panY || 0, u);

  // Guard against edge reveal at low zoom
  const maxPanX = Math.max(0, (W * (zoom - 1)) / 2 - margin);
  const maxPanY = Math.max(0, (H * (zoom - 1)) / 2 - margin);
  panX = clamp(panX, -maxPanX, maxPanX);
  panY = clamp(panY, -maxPanY, maxPanY);

  return { zoom, panX, panY };
}

/**
 * Apply camera transform scaled by layer parallax factor (use 1.0 across interior room + chars + table occluders).
 */
export function applyCameraCtx(ctx, W, H, cam, parallax = 1.0) {
  const p = clamp(parallax, 0.15, 1.3);
  const z = 1 + (cam.zoom - 1) * p;
  const px = cam.panX * parallax;
  const py = cam.panY * parallax;
  ctx.translate(W / 2 + px, H / 2 + py);
  ctx.scale(z, z);
  ctx.translate(-W / 2, -H / 2);
}

/**
 * Draw a full-frame or oversized plate layer with camera zoom & parallax.
 */
export function drawMultiplaneLayer(ctx, img, W, H, cam, parallax = 1.0, extraX = 0, extraY = 0, alpha = 1.0) {
  if (!img || !img.naturalWidth) return;
  ctx.save();
  ctx.globalAlpha = alpha;
  applyCameraCtx(ctx, W, H, cam, parallax);
  ctx.drawImage(img, extraX, extraY, W, H);
  ctx.restore();
}

/**
 * Draw an isolated cel character with waist/seat pivot breathing, gentle nods,
 * 8 fps audio-driven 3-state lip-sync, and independent blinking.
 */
export function drawLimitedCharacter(ctx, cfg, lipsync, t, cam, W = 1080, H = 1920) {
  const {
    baseImg,
    blinkImg,
    halfImg,
    openImg,
    speaker,
    rect, // [x, y, w, h] in target canvas coords
    headCropMeta, // { char_size: [cw, ch], crop_box: [bx0, by0, bx1, by1] }
    seed = 1,
    parallax = 1.0,
    breathAmp = 0.0065,
    pivotRatioY = 0.72,
    nods = [], // [{ t0, dur, deg }]
    leanDeg = 0,
  } = cfg;

  if (!baseImg || !baseImg.naturalWidth || !rect) return;

  const [rx, ry, rw, rh] = rect;
  const mouthState = getMouthState(lipsync, speaker, t);
  const blinking = isBlinking(t, seed);

  // Subtle breathing anchored at seated hip/seat pivot so upper torso rises gently while seat stays planted
  const breathY = 1 + breathAmp * Math.sin(t * 2.2 + seed * 1.7);
  const breathX = 1 - breathAmp * 0.35 * Math.sin(t * 2.2 + seed * 1.7);

  // Subtle speaking emphasis / nod
  let rotDeg = leanDeg;
  if (mouthState > 0) {
    rotDeg += Math.sin(twos(t) * 6.5 + seed) * 0.55;
  }
  for (const nd of nods) {
    if (t >= nd.t0 && t <= nd.t0 + nd.dur) {
      const nu = (t - nd.t0) / nd.dur;
      rotDeg += Math.sin(nu * Math.PI) * (nd.deg || 2.0);
    }
  }

  const pivotX = rx + rw * 0.5;
  const pivotY = ry + rh * pivotRatioY;

  ctx.save();
  applyCameraCtx(ctx, W, H, cam, parallax);
  ctx.translate(pivotX, pivotY);
  ctx.rotate((rotDeg * Math.PI) / 180);
  ctx.scale(breathX, breathY);
  ctx.translate(-pivotX, -pivotY);

  ctx.drawImage(baseImg, rx, ry, rw, rh);

  // Map headCropMeta from baseImg native pixel space onto [rx, ry, rw, rh]
  if (headCropMeta && headCropMeta.char_size && headCropMeta.crop_box) {
    const [cw, ch] = headCropMeta.char_size;
    const [bx0, by0, bx1, by1] = headCropMeta.crop_box;
    const sx = rx + (bx0 / cw) * rw;
    const sy = ry + (by0 / ch) * rh;
    const sw = ((bx1 - bx0) / cw) * rw;
    const sh = ((by1 - by0) / ch) * rh;

    if (mouthState === 2 && openImg && openImg.naturalWidth) {
      ctx.drawImage(openImg, sx, sy, sw, sh);
    } else if (mouthState === 1 && halfImg && halfImg.naturalWidth) {
      ctx.drawImage(halfImg, sx, sy, sw, sh);
    }
    if (blinking && blinkImg && blinkImg.naturalWidth) {
      ctx.drawImage(blinkImg, sx, sy, sw, sh);
    }
  }

  ctx.restore();
}

let glintCanvas = null;
/**
 * Draw an animated prop with dynamic contact shadow and clipped specular glint sweep (unified 1.0x interior parallax default).
 */
export function drawAnimatedProp(ctx, img, cfg, cam, W = 1080, H = 1920) {
  if (!img || !img.naturalWidth) return;
  const {
    x,
    y,
    w,
    h,
    parallax = 1.0,
    liftY = 0,
    rotDeg = 0,
    scale = 1.0,
    glintProgress = -1, // 0..1 sweeps warm specular highlight across prop
    shadowAlpha = 0.36,
  } = cfg;

  ctx.save();
  applyCameraCtx(ctx, W, H, cam, parallax);

  // Contact shadow anchored at surface y + h
  const shScale = clamp(1 - liftY * 0.008, 0.72, 1.05) * scale;
  const shA = clamp(shadowAlpha * (1 - liftY * 0.015), 0.1, 0.5);
  const shCx = x + w * 0.5;
  const shCy = y + h * 0.90;
  const grad = ctx.createRadialGradient(shCx, shCy, w * 0.08, shCx, shCy, w * 0.56 * shScale);
  grad.addColorStop(0, `rgba(61, 43, 31, ${shA.toFixed(3)})`);
  grad.addColorStop(0.65, `rgba(61, 43, 31, ${(shA * 0.38).toFixed(3)})`);
  grad.addColorStop(1, 'rgba(61, 43, 31, 0)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.ellipse(shCx, shCy, w * 0.56 * shScale, h * 0.16 * shScale, 0, 0, TAU);
  ctx.fill();

  const cx = x + w * 0.5;
  const cy = y + h * 0.5 - liftY;
  ctx.translate(cx, cy);
  ctx.rotate((rotDeg * Math.PI) / 180);
  ctx.scale(scale, scale);
  ctx.drawImage(img, -w * 0.5, -h * 0.5, w, h);

  // Clipped specular glint sweep via isolated scratch canvas
  if (glintProgress > 0 && glintProgress < 1) {
    const pw = Math.max(64, Math.round(w));
    const ph = Math.max(64, Math.round(h));
    if (!glintCanvas) glintCanvas = document.createElement('canvas');
    if (glintCanvas.width !== pw || glintCanvas.height !== ph) {
      glintCanvas.width = pw;
      glintCanvas.height = ph;
    }
    const gctx = glintCanvas.getContext('2d');
    gctx.clearRect(0, 0, pw, ph);
    gctx.globalCompositeOperation = 'source-over';
    gctx.drawImage(img, 0, 0, pw, ph);
    gctx.globalCompositeOperation = 'source-atop';
    const gx = lerp(-pw * 0.4, pw * 1.4, glintProgress);
    const gg = gctx.createLinearGradient(gx - pw * 0.25, 0, gx + pw * 0.25, ph);
    gg.addColorStop(0, 'rgba(255, 250, 224, 0)');
    gg.addColorStop(0.5, 'rgba(255, 252, 232, 0.55)');
    gg.addColorStop(1, 'rgba(255, 250, 224, 0)');
    gctx.fillStyle = gg;
    gctx.fillRect(0, 0, pw, ph);
    ctx.drawImage(glintCanvas, -w * 0.5, -h * 0.5, w, h);
  }

  ctx.restore();
}

/**
 * Layer 1 (24 fps): Sculpted three-value gouache cumulus cloud (#FFFDF5 / #F2E7D3 / #92B4D6).
 */
export function drawGouacheCloud(ctx, cx, cy, scale) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);
  const puffs = [
    [-210, 44, 68], [-135, 28, 92], [-45, 18, 112], [55, 14, 118], [148, 28, 88], [218, 48, 64],
    [-162, -14, 78], [-78, -38, 102], [20, -52, 114], [108, -26, 92], [182, 8, 66],
    [-98, -68, 64], [-15, -84, 82], [70, -64, 72],
  ];
  ctx.fillStyle = '#92B4D6';
  ctx.beginPath();
  for (const [px, py, r] of puffs) {
    ctx.moveTo(px + r, py + 12);
    ctx.arc(px, py + 12, r, 0, TAU);
  }
  ctx.fill();

  ctx.fillStyle = '#F2E7D3';
  ctx.beginPath();
  for (const [px, py, r] of puffs) {
    ctx.moveTo(px + r * 0.96, py + 2);
    ctx.arc(px, py + 2, r * 0.96, 0, TAU);
  }
  ctx.fill();

  ctx.fillStyle = '#FFFDF5';
  ctx.beginPath();
  for (const [px, py, r] of puffs.slice(4)) {
    ctx.moveTo(px + r * 0.85, py - 8);
    ctx.arc(px, py - 8, r * 0.85, 0, TAU);
  }
  ctx.fill();
  ctx.restore();
}

let grainTile = null;
function getGrainTile() {
  if (grainTile) return grainTile;
  const sz = 256;
  const c = document.createElement('canvas');
  c.width = sz;
  c.height = sz;
  const gctx = c.getContext('2d');
  const img = gctx.createImageData(sz, sz);
  let a = 9071;
  const rand = () => {
    a = (a + 0x6D2B79F5) | 0;
    let m = Math.imul(a ^ (a >>> 15), 1 | a);
    m = (m + Math.imul(m ^ (m >>> 7), 61 | m)) ^ m;
    return ((m ^ (m >>> 14)) >>> 0) / 4294967296;
  };
  for (let i = 0; i < img.data.length; i += 4) {
    const g = 236 + Math.floor((rand() - 0.5) * 32);
    img.data[i] = clamp(g + 4, 0, 255);
    img.data[i + 1] = clamp(g + 1, 0, 255);
    img.data[i + 2] = clamp(g - 6, 0, 255);
    img.data[i + 3] = 255;
  }
  gctx.putImageData(img, 0, 0);
  grainTile = c;
  return grainTile;
}

/**
 * Layer 5: Subtle cold-press paper tooth / film grain stepped at 12 fps (`twos(t)`).
 */
export function drawPaperGrain12fps(ctx, W, H, t, alpha = 0.08) {
  const tile = getGrainTile();
  const st = twos(t);
  const ox = Math.floor(hash01(Math.round(st * 12) * 13) * 128);
  const oy = Math.floor(hash01(Math.round(st * 12) * 29) * 128);
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.globalCompositeOperation = 'multiply';
  const pat = ctx.createPattern(tile, 'repeat');
  if (pat) {
    ctx.translate(ox, oy);
    ctx.fillStyle = pat;
    ctx.fillRect(-ox, -oy, W, H);
  }
  ctx.restore();
}

/**
 * Layer 5: Warm diagonal light shafts blended via `screen` (`24 fps`).
 */
export function drawSunShaftsScreen(ctx, W, H, t, alpha = 0.14) {
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  const drift = Math.sin(t * 0.42) * 18;
  const shafts = [
    { x0: W * 0.60 + drift, w0: 175, w1: 320, a: alpha },
    { x0: W * 0.86 + drift * 0.6, w0: 125, w1: 245, a: alpha * 0.72 },
  ];
  for (const s of shafts) {
    const grad = ctx.createLinearGradient(s.x0, 0, s.x0 - 420, H * 0.82);
    grad.addColorStop(0, `rgba(255, 248, 224, ${s.a.toFixed(3)})`);
    grad.addColorStop(0.65, `rgba(255, 242, 200, ${(s.a * 0.42).toFixed(3)})`);
    grad.addColorStop(1, 'rgba(255, 242, 200, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(s.x0, 0);
    ctx.lineTo(s.x0 + s.w0, 0);
    ctx.lineTo(s.x0 - 440 + s.w1, H * 0.86);
    ctx.lineTo(s.x0 - 440, H * 0.86);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

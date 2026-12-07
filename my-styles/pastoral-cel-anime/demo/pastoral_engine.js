// Pastoral Cel Anime Engine (Pure-Code + Optional Hybrid ✦ Multiplane Compositor)
// Deterministic function of time `t`:
// - 24 fps world layer (camera pan, gouache clouds, grass wind waves, sunbeams, pollen motes)
// - 12 fps cel layer (`twos(t)` for warm-ink two-tone foreground cel object, ribbon & micro highlights)
// - Optional `?mode=base` renders the same composition in 80s Cel Anime night/CRT grammar for A/B review.

const TAU = Math.PI * 2;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, u) => a + (b - a) * u;
const twos = (t) => Math.floor(t * 12) / 12;

function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

let cachedPaper = null;
function getPaperPattern(ctx) {
  if (cachedPaper) return cachedPaper;
  const sz = 256;
  const off = document.createElement('canvas');
  off.width = sz;
  off.height = sz;
  const octx = off.getContext('2d');
  const img = octx.createImageData(sz, sz);
  const rng = mulberry32(9070);
  for (let i = 0; i < img.data.length; i += 4) {
    const grain = 232 + Math.floor((rng() - 0.5) * 34);
    img.data[i] = clamp(grain + 4, 0, 255);
    img.data[i + 1] = clamp(grain + 1, 0, 255);
    img.data[i + 2] = clamp(grain - 6, 0, 255);
    img.data[i + 3] = 255;
  }
  octx.putImageData(img, 0, 0);

  // Fine cotton-paper curved fibres
  octx.strokeStyle = 'rgba(130, 108, 82, 0.08)';
  octx.lineWidth = 0.8;
  for (let i = 0; i < 140; i++) {
    const x = rng() * sz;
    const y = rng() * sz;
    const ang = rng() * TAU;
    const len = 5 + rng() * 11;
    octx.beginPath();
    octx.moveTo(x, y);
    octx.quadraticCurveTo(
      x + Math.cos(ang + 0.4) * len * 0.5,
      y + Math.sin(ang + 0.4) * len * 0.5,
      x + Math.cos(ang) * len,
      y + Math.sin(ang) * len
    );
    octx.stroke();
  }
  cachedPaper = ctx.createPattern(off, 'repeat');
  return cachedPaper;
}

function loadImg(url) {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = url;
  });
}

export async function loadOptionalPlates(enableHybrid) {
  if (!enableHybrid) return null;
  const [sky, mid, hero] = await Promise.all([
    loadImg('./assets/bg_sky.png'),
    loadImg('./assets/bg_mid.png'),
    loadImg('./assets/hero_prop.png'),
  ]);
  if (!sky && !mid && !hero) return null;
  return { sky, mid, hero };
}

function drawGouacheCloud(ctx, cx, cy, scale, isBase) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);

  const puffs = [
    [-230, 48, 72], [-150, 32, 98], [-55, 22, 118], [55, 16, 126], [158, 30, 96], [235, 52, 68],
    [-178, -14, 82], [-88, -42, 108], [18, -58, 124], [116, -28, 98], [194, 8, 70],
    [-115, -72, 68], [-22, -92, 86], [76, -68, 76], [148, -32, 54],
    [-12, -108, 56], [42, -96, 52],
  ];

  // Soft outer horizon glow under cumulus base
  if (!isBase) {
    ctx.fillStyle = 'rgba(202, 226, 245, 0.35)';
    ctx.beginPath();
    ctx.ellipse(0, 72, 275, 42, 0, 0, TAU);
    ctx.fill();
  }

  // Lower shadow mass (periwinkle-lavender in pastoral, deep violet in 80s base)
  ctx.fillStyle = isBase ? '#39285E' : '#85A5CC';
  ctx.beginPath();
  for (const [px, py, r] of puffs) {
    ctx.moveTo(px + r, py + 14);
    ctx.arc(px, py + 14, r, 0, TAU);
  }
  ctx.rect(-245, 18, 495, 76);
  ctx.fill();

  // Midtone cloud volume
  ctx.fillStyle = isBase ? '#5E4287' : '#EFE2CC';
  ctx.beginPath();
  for (const [px, py, r] of puffs) {
    ctx.moveTo(px + r * 0.96, py + 2);
    ctx.arc(px, py + 2, r * 0.96, 0, TAU);
  }
  ctx.fill();

  // Sunlit / rim-lit top puffs
  ctx.fillStyle = isBase ? '#9E6BC2' : '#FFFDF5';
  ctx.beginPath();
  for (const [px, py, r] of puffs.slice(4)) {
    ctx.moveTo(px + r * 0.84, py - 10);
    ctx.arc(px, py - 10, r * 0.84, 0, TAU);
  }
  ctx.fill();

  // Soft sunlit rim crescents on upper puff crowns
  ctx.strokeStyle = isBase ? 'rgba(255, 165, 232, 0.55)' : 'rgba(255, 255, 248, 0.95)';
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  for (const [px, py, r] of puffs.slice(9)) {
    ctx.beginPath();
    ctx.arc(px, py - 10, r * 0.78, -Math.PI * 0.85, -Math.PI * 0.18);
    ctx.stroke();
  }

  ctx.restore();
}

function drawSky(ctx, W, H, t, isBase) {
  const skyGrad = ctx.createLinearGradient(0, 0, 0, H * 0.62);
  if (isBase) {
    skyGrad.addColorStop(0, '#0C0E24');
    skyGrad.addColorStop(0.42, '#221847');
    skyGrad.addColorStop(0.76, '#5B2B6E');
    skyGrad.addColorStop(1, '#FF6FA8');
  } else {
    // Keep top-left azure luminous & calm for crisp dark-ink logo contrast
    skyGrad.addColorStop(0, '#5FA4D9');
    skyGrad.addColorStop(0.32, '#86C1EA');
    skyGrad.addColorStop(0.68, '#CBE7F7');
    skyGrad.addColorStop(1, '#FFF7E4');
  }
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, W, H * 0.65);

  if (!isBase) {
    // Soft sun halo in upper-right sky
    const sunGrad = ctx.createRadialGradient(W * 0.82, H * 0.14, 15, W * 0.82, H * 0.14, 420);
    sunGrad.addColorStop(0, 'rgba(255, 252, 232, 0.72)');
    sunGrad.addColorStop(0.45, 'rgba(255, 244, 210, 0.28)');
    sunGrad.addColorStop(1, 'rgba(255, 244, 210, 0)');
    ctx.fillStyle = sunGrad;
    ctx.fillRect(0, 0, W, H * 0.55);
  }

  // Towering cumulus cloud banks drifting smoothly at 24 fps
  const drift1 = (t * 9) % (W + 760);
  drawGouacheCloud(ctx, 740 - drift1 * 0.25, 495, 1.1, isBase);
  drawGouacheCloud(ctx, 210 + drift1 * 0.12, 575, 0.8, isBase);
  drawGouacheCloud(ctx, 910 - drift1 * 0.18, 635, 0.72, isBase);

  // Horizon atmospheric haze
  const hazeGrad = ctx.createLinearGradient(0, H * 0.42, 0, H * 0.64);
  if (isBase) {
    hazeGrad.addColorStop(0, 'rgba(255, 111, 168, 0)');
    hazeGrad.addColorStop(1, 'rgba(255, 130, 180, 0.35)');
  } else {
    hazeGrad.addColorStop(0, 'rgba(255, 248, 231, 0)');
    hazeGrad.addColorStop(1, 'rgba(255, 247, 224, 0.75)');
  }
  ctx.fillStyle = hazeGrad;
  ctx.fillRect(0, H * 0.42, W, H * 0.22);
}

function drawHillsAndMeadow(ctx, W, H, t, isBase, camX) {
  // Distant hazy ridge
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(0, H * 0.72);
  ctx.bezierCurveTo(220, 740, 440, 700, 660, 755);
  ctx.bezierCurveTo(840, 800, 960, 735, W, 765);
  ctx.lineTo(W, H);
  ctx.lineTo(0, H);
  ctx.closePath();
  ctx.fillStyle = isBase ? '#19234A' : '#79A5B2';
  ctx.fill();
  ctx.restore();

  // Mid-distance emerald ridge with sunlit crest
  ctx.save();
  const ridgeShift = camX * 0.35;
  ctx.beginPath();
  ctx.moveTo(-40, 860);
  ctx.bezierCurveTo(280 + ridgeShift, 780, 560 + ridgeShift, 875, 860 + ridgeShift, 815);
  ctx.bezierCurveTo(980 + ridgeShift, 795, 1060, 835, W + 40, 840);
  ctx.lineTo(W + 40, H);
  ctx.lineTo(-40, H);
  ctx.closePath();
  const midHillGrad = ctx.createLinearGradient(0, 790, 0, 1260);
  if (isBase) {
    midHillGrad.addColorStop(0, '#1D3354');
    midHillGrad.addColorStop(1, '#111936');
  } else {
    midHillGrad.addColorStop(0, '#62985A');
    midHillGrad.addColorStop(1, '#36653B');
  }
  ctx.fillStyle = midHillGrad;
  ctx.fill();

  // Soft cloud shadow gliding over mid hill
  if (!isBase) {
    const shX = ((t * 36) % 1400) - 200;
    ctx.fillStyle = 'rgba(42, 74, 72, 0.20)';
    ctx.beginPath();
    ctx.ellipse(shX, 910, 260, 48, -0.06, 0, TAU);
    ctx.fill();
  }
  ctx.restore();

  // Rolling sunlit foreground meadow slope
  ctx.save();
  const fgShift = camX * 0.7;
  ctx.beginPath();
  ctx.moveTo(-40, 980);
  ctx.bezierCurveTo(240 + fgShift, 920, 540 + fgShift, 945, 790 + fgShift, 995);
  ctx.bezierCurveTo(930 + fgShift, 1020, 1020, 970, W + 40, 985);
  ctx.lineTo(W + 40, H);
  ctx.lineTo(-40, H);
  ctx.closePath();
  const fgGrad = ctx.createLinearGradient(0, 930, 0, 1340);
  if (isBase) {
    fgGrad.addColorStop(0, '#224766');
    fgGrad.addColorStop(1, '#0F1B35');
  } else {
    fgGrad.addColorStop(0, '#85BC54');
    fgGrad.addColorStop(0.55, '#599242');
    fgGrad.addColorStop(1, '#315C2B');
  }
  ctx.fillStyle = fgGrad;
  ctx.fill();

  // Crisp sunlit rim along upper hill crest
  ctx.strokeStyle = isBase ? 'rgba(90, 232, 255, 0.45)' : 'rgba(222, 240, 152, 0.72)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(-40, 980);
  ctx.bezierCurveTo(240 + fgShift, 920, 540 + fgShift, 945, 790 + fgShift, 995);
  ctx.bezierCurveTo(930 + fgShift, 1020, 1020, 970, W + 40, 985);
  ctx.stroke();

  // Animated wind-swept grass blades & wildflowers (24 fps travelling wave)
  const rng = mulberry32(4102);
  for (let i = 0; i < 210; i++) {
    const gx = -10 + rng() * (W + 20);
    const depth = rng();
    const gy = lerp(970, 1215, depth);
    const len = lerp(18, 46, depth) * (0.8 + rng() * 0.45);
    const wave = Math.sin(gx * 0.015 - t * 2.4 + depth * 2.0) * 0.55 + Math.sin(gx * 0.045 - t * 4.1) * 0.25;
    const sway = (8 + wave * 12) * (0.5 + depth * 0.6);

    ctx.strokeStyle = isBase
      ? (depth > 0.5 ? '#265E7D' : '#183C5C')
      : (depth > 0.6 ? '#95C95D' : depth > 0.3 ? '#69A449' : '#3C6D33');
    ctx.lineWidth = lerp(2.0, 3.8, depth);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(gx, gy);
    ctx.quadraticCurveTo(gx + sway * 0.45, gy - len * 0.55, gx + sway, gy - len);
    ctx.stroke();

    // Occasional little meadow flowers
    if (i % 13 === 0) {
      ctx.fillStyle = isBase ? '#FF66C4' : (i % 26 === 0 ? '#FFF7D6' : '#F4CC56');
      ctx.beginPath();
      ctx.arc(gx + sway, gy - len, 4.5 + depth * 3, 0, TAU);
      ctx.fill();
    }
  }
  ctx.restore();
}

function drawWoodenPorch(ctx, W, H, t, isBase) {
  const deckY = 1205;
  ctx.save();

  // Warm cedar timber body
  const woodGrad = ctx.createLinearGradient(0, deckY, 0, H);
  if (isBase) {
    woodGrad.addColorStop(0, '#2B2246');
    woodGrad.addColorStop(1, '#141129');
  } else {
    woodGrad.addColorStop(0, '#D49A66');
    woodGrad.addColorStop(0.55, '#BA7D4B');
    woodGrad.addColorStop(1, '#925B33');
  }
  ctx.fillStyle = woodGrad;
  ctx.fillRect(0, deckY, W, H - deckY);

  // Top edge rim sunlight on the porch lip
  ctx.fillStyle = isBase ? '#70E6FF' : '#F7DFB9';
  ctx.fillRect(0, deckY, W, 10);

  // Ink border along deck lip (warm espresso brown, never pure black)
  const ink = isBase ? '#100C24' : '#3D2B1F';
  ctx.strokeStyle = ink;
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.moveTo(0, deckY);
  ctx.lineTo(W, deckY);
  ctx.stroke();

  // Perspective wooden plank seams
  ctx.strokeStyle = isBase ? 'rgba(12, 8, 30, 0.7)' : 'rgba(61, 43, 31, 0.58)';
  ctx.lineWidth = 3;
  const plankRows = [1265, 1345, 1445, 1570, 1720];
  for (const py of plankRows) {
    ctx.beginPath();
    ctx.moveTo(0, py);
    ctx.lineTo(W, py);
    ctx.stroke();
    // Sunlit top bevel below plank gap
    ctx.strokeStyle = isBase ? 'rgba(255, 120, 210, 0.16)' : 'rgba(255, 240, 206, 0.42)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, py + 3);
    ctx.lineTo(W, py + 3);
    ctx.stroke();
    ctx.strokeStyle = isBase ? 'rgba(12, 8, 30, 0.7)' : 'rgba(61, 43, 31, 0.58)';
    ctx.lineWidth = 3;
  }

  // Diagonal plank join marks
  const joins = [
    [220, 1205, 190, 1265], [760, 1205, 785, 1265],
    [470, 1265, 455, 1345], [890, 1265, 925, 1345],
    [160, 1345, 115, 1445], [640, 1345, 660, 1445],
  ];
  for (const [x1, y1, x2, y2] of joins) {
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
  }

  // Soft warm wood-grain lines
  ctx.strokeStyle = isBase ? 'rgba(255,255,255,0.05)' : 'rgba(92, 54, 28, 0.16)';
  ctx.lineWidth = 2;
  const rng = mulberry32(7731);
  for (let i = 0; i < 24; i++) {
    const gx = rng() * W;
    const gy = deckY + 25 + rng() * 520;
    const gw = 90 + rng() * 210;
    ctx.beginPath();
    ctx.moveTo(gx, gy);
    ctx.bezierCurveTo(gx + gw * 0.35, gy - 3, gx + gw * 0.65, gy + 3, gx + gw, gy);
    ctx.stroke();
  }

  // Dappled golden-hour sunlight & leaf shadow pools over the veranda (24 fps sway)
  if (!isBase) {
    const dShift = Math.sin(t * 1.1) * 14;
    ctx.fillStyle = 'rgba(255, 245, 204, 0.24)';
    ctx.beginPath();
    ctx.ellipse(390 + dShift, 1315, 165, 58, -0.18, 0, TAU);
    ctx.ellipse(670 - dShift * 0.6, 1280, 125, 44, -0.15, 0, TAU);
    ctx.ellipse(520 + dShift * 0.5, 1435, 190, 62, -0.12, 0, TAU);
    ctx.fill();

    // Cool dappled shade on lower-right corner
    ctx.fillStyle = 'rgba(54, 48, 72, 0.18)';
    ctx.beginPath();
    ctx.ellipse(910 + dShift * 0.4, 1370, 260, 95, -0.22, 0, TAU);
    ctx.fill();
  }

  ctx.restore();
}

function drawHeroCelShoe(ctx, cx, cy, t, isBase) {
  // Foreground cel animation stepped on twos (12 fps) while scene wind runs at 24 fps
  const t12 = twos(t);
  const ink = isBase ? '#191336' : '#3D2B1F';
  const breeze = Math.sin(t12 * 3.2);

  ctx.save();
  ctx.translate(cx, cy);

  // Soft cast shadow on warm cedar porch
  ctx.fillStyle = isBase ? 'rgba(10, 6, 30, 0.55)' : 'rgba(66, 48, 52, 0.30)';
  ctx.beginPath();
  ctx.ellipse(-6, 136, 252, 34, -0.02, 0, TAU);
  ctx.fill();

  // Gentle wind-borne sunlit leaves fluttering behind the heel (12 fps)
  const leaves = [
    [-255, 45 + breeze * 8, -0.4 + breeze * 0.18, 1.0],
    [-315, 12 - breeze * 10, 0.2 - breeze * 0.2, 0.78],
  ];
  for (const [lx, ly, rot, sc] of leaves) {
    ctx.save();
    ctx.translate(lx, ly);
    ctx.rotate(rot);
    ctx.scale(sc, sc);
    ctx.beginPath();
    ctx.moveTo(-18, 0);
    ctx.quadraticCurveTo(0, -14, 18, 0);
    ctx.quadraticCurveTo(0, 14, -18, 0);
    ctx.fillStyle = isBase ? '#54E2FF' : '#85B852';
    ctx.fill();
    ctx.strokeStyle = ink;
    ctx.lineWidth = 2.5;
    ctx.stroke();
    ctx.restore();
  }

  // Sleek modern runner silhouette (low heel pull-tab -> dipped ankle collar -> high tongue -> sculpted toe spring)
  function traceUpperPath() {
    ctx.beginPath();
    ctx.moveTo(-208, 62);
    ctx.bezierCurveTo(-214, 18, -206, -42, -172, -72); // heel counter + slight pull tab
    ctx.bezierCurveTo(-156, -80, -144, -64, -124, -44); // collar rear lip
    ctx.bezierCurveTo(-96, -18, -58, -16, -24, -44);   // clean U-shaped ankle opening
    ctx.bezierCurveTo(6, -70, 32, -88, 56, -76);        // forward tongue slope
    ctx.bezierCurveTo(86, -60, 118, -18, 162, 6);       // vamp & midfoot slope
    ctx.bezierCurveTo(214, 24, 242, 42, 242, 66);       // toe cap drop
    ctx.bezierCurveTo(240, 82, 218, 86, 178, 86);
    ctx.lineTo(-194, 84);
    ctx.closePath();
  }

  // 1. Upper base sunlit warm cream-canvas fill
  traceUpperPath();
  ctx.fillStyle = isBase ? '#3B3C73' : '#F6EFE2';
  ctx.fill();

  // 2. Hard-edged cel shadow & athletic panels clipped inside upper
  ctx.save();
  traceUpperPath();
  ctx.clip();

  // Lower cast form shadow along mudguard
  ctx.fillStyle = isBase ? '#22224A' : '#D5C8B8';
  ctx.beginPath();
  ctx.moveTo(-220, 48);
  ctx.bezierCurveTo(-80, 34, 48, 42, 172, 54);
  ctx.bezierCurveTo(216, 58, 248, 54, 258, 46);
  ctx.lineTo(258, 105);
  ctx.lineTo(-220, 105);
  ctx.closePath();
  ctx.fill();

  // Pine-sage heel & quarter overlay
  ctx.fillStyle = isBase ? '#4B749F' : '#3C5E4D';
  ctx.beginPath();
  ctx.moveTo(-218, 90);
  ctx.lineTo(-212, -58);
  ctx.bezierCurveTo(-152, -46, -118, 8, -104, 90);
  ctx.closePath();
  ctx.fill();

  // Sweeping dynamic Terracotta Coral swoop
  ctx.fillStyle = isBase ? '#FF5CA8' : '#E45735';
  ctx.beginPath();
  ctx.moveTo(-124, 18);
  ctx.bezierCurveTo(-36, 44, 58, 22, 152, -16);
  ctx.bezierCurveTo(68, 46, -24, 72, -134, 42);
  ctx.closePath();
  ctx.fill();

  // Breathable forefoot knit mesh detail (subtle warm strokes)
  ctx.strokeStyle = isBase ? 'rgba(130, 235, 255, 0.22)' : 'rgba(61, 43, 31, 0.16)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 4; i++) {
    ctx.beginPath();
    ctx.moveTo(85 + i * 24, 16 + i * 7);
    ctx.lineTo(106 + i * 24, 44 + i * 5);
    ctx.stroke();
  }

  // Crisp sunlit rim highlight along tongue, collar & toe crest
  ctx.strokeStyle = isBase ? '#73F2FF' : '#FFFDF4';
  ctx.lineWidth = 4.5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-170, -70);
  ctx.bezierCurveTo(-150, -76, -134, -56, -116, -38);
  ctx.moveTo(46, -74);
  ctx.bezierCurveTo(78, -62, 114, -18, 160, 8);
  ctx.bezierCurveTo(208, 24, 232, 42, 236, 62);
  ctx.stroke();
  ctx.restore();

  // Warm espresso outline
  traceUpperPath();
  ctx.strokeStyle = ink;
  ctx.lineWidth = 4;
  ctx.lineJoin = 'round';
  ctx.stroke();

  // 3. Sculpted cushioned midsole (rockered forefoot + undulating ReactX side grooves)
  function traceMidsolePath() {
    ctx.beginPath();
    ctx.moveTo(-206, 78);
    ctx.lineTo(186, 80);
    ctx.bezierCurveTo(234, 78, 252, 86, 248, 102);
    ctx.bezierCurveTo(234, 122, 178, 132, 116, 132);
    ctx.lineTo(-176, 132);
    ctx.bezierCurveTo(-208, 130, -216, 104, -206, 78);
    ctx.closePath();
  }

  traceMidsolePath();
  ctx.fillStyle = isBase ? '#CBD7F0' : '#FAF5EA';
  ctx.fill();

  ctx.save();
  traceMidsolePath();
  ctx.clip();
  ctx.fillStyle = isBase ? '#7988B8' : '#DDD2C2';
  ctx.beginPath();
  ctx.moveTo(-215, 108);
  ctx.bezierCurveTo(-80, 112, 90, 108, 252, 100);
  ctx.lineTo(252, 145);
  ctx.lineTo(-215, 145);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = isBase ? '#3C4773' : '#9B8976';
  ctx.lineWidth = 2.6;
  for (const gx of [-118, -46, 28, 106]) {
    ctx.beginPath();
    ctx.ellipse(gx, 107, 25, 8.5, -0.04, 0, Math.PI);
    ctx.stroke();
  }
  ctx.restore();

  // Outsole rubber strip
  ctx.fillStyle = isBase ? '#2DE2E6' : '#3C5E4D';
  ctx.beginPath();
  ctx.roundRect(-186, 125, 366, 11, 5);
  ctx.fill();

  traceMidsolePath();
  ctx.strokeStyle = ink;
  ctx.lineWidth = 4;
  ctx.stroke();

  // 4. Laces stepping lightly on twos (12 fps)
  for (let i = 0; i < 4; i++) {
    const lx = 52 + i * 24;
    const ly = -50 + i * 15;
    ctx.strokeStyle = ink;
    ctx.lineWidth = 7;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(lx, ly);
    ctx.quadraticCurveTo(lx + 10, ly + 8 + breeze * 1.4, lx + 20, ly + 13);
    ctx.stroke();

    ctx.strokeStyle = isBase ? '#F5F7FF' : '#FFFDF6';
    ctx.lineWidth = 4;
    ctx.stroke();
  }

  ctx.restore();
}

function drawLeafCluster(ctx, cx, cy, baseR, seed, tier, isBase, sway) {
  const rng = mulberry32(seed);
  const darkCol = isBase ? '#141D3D' : '#264B29';
  const midCol = isBase ? '#1F3060' : '#457839';
  const litCol = isBase ? '#2F4D8A' : '#85BA50';
  const rimCol = isBase ? 'rgba(110, 232, 255, 0.32)' : 'rgba(218, 238, 134, 0.68)';

  // Organic scalloped foliage silhouette built from many small angled leaf tufts
  for (let i = 0; i < 22; i++) {
    const ang = rng() * TAU;
    const dist = rng() * baseR * 0.85;
    const lx = cx + Math.cos(ang) * dist + sway * 0.4;
    const ly = cy + Math.sin(ang) * dist * 0.72 + sway * 0.25;
    const lw = baseR * (0.28 + rng() * 0.22);
    const lh = lw * (0.55 + rng() * 0.25);
    const rot = -0.5 + rng() * 1.2 + sway * 0.01;

    ctx.save();
    ctx.translate(lx, ly);
    ctx.rotate(rot);
    ctx.beginPath();
    ctx.moveTo(-lw, 0);
    ctx.quadraticCurveTo(0, -lh, lw, 0);
    ctx.quadraticCurveTo(0, lh, -lw, 0);

    if (tier === 0 || i < 8) ctx.fillStyle = darkCol;
    else if (i < 16) ctx.fillStyle = midCol;
    else ctx.fillStyle = litCol;
    ctx.fill();

    if (i >= 18) {
      ctx.fillStyle = rimCol;
      ctx.beginPath();
      ctx.ellipse(-lw * 0.15, -lh * 0.18, lw * 0.45, lh * 0.35, 0, 0, TAU);
      ctx.fill();
    }
    ctx.restore();
  }
}

function drawCanopyAndSunlight(ctx, W, H, t, isBase) {
  // Overhead botanical tree bough framed strictly in upper-right corner (never covering top-left logo!)
  ctx.save();
  const sway = Math.sin(t * 1.45) * 7;

  // Main timber bough + two small twigs
  ctx.strokeStyle = isBase ? '#181433' : '#4E3728';
  ctx.lineCap = 'round';
  ctx.lineWidth = 18;
  ctx.beginPath();
  ctx.moveTo(W + 30, 82);
  ctx.quadraticCurveTo(W - 145, 138 + sway * 0.2, W - 310, 178 + sway * 0.45);
  ctx.stroke();

  ctx.lineWidth = 9;
  ctx.beginPath();
  ctx.moveTo(W - 135, 130 + sway * 0.2);
  ctx.quadraticCurveTo(W - 195, 200 + sway * 0.4, W - 245, 232 + sway * 0.5);
  ctx.stroke();

  drawLeafCluster(ctx, W - 55, 65, 92, 9101, 0, isBase, sway * 0.5);
  drawLeafCluster(ctx, W - 165, 115, 76, 9102, 1, isBase, sway * 0.7);
  drawLeafCluster(ctx, W - 275, 170, 62, 9103, 2, isBase, sway * 0.9);
  drawLeafCluster(ctx, W - 82, 195, 68, 9104, 1, isBase, sway * 0.75);
  drawLeafCluster(ctx, W - 210, 225, 48, 9105, 2, isBase, sway * 1.0);
  ctx.restore();

  if (!isBase) {
    // Diagonal golden morning sunbeams
    ctx.save();
    const beamGrad = ctx.createLinearGradient(W * 0.85, 0, W * 0.2, H * 0.78);
    beamGrad.addColorStop(0, 'rgba(255, 249, 218, 0.24)');
    beamGrad.addColorStop(0.55, 'rgba(255, 246, 206, 0.10)');
    beamGrad.addColorStop(1, 'rgba(255, 246, 206, 0)');
    ctx.fillStyle = beamGrad;

    ctx.beginPath();
    ctx.moveTo(W * 0.66, 0);
    ctx.lineTo(W * 0.94, 0);
    ctx.lineTo(W * 0.52, H * 0.82);
    ctx.lineTo(W * 0.12, H * 0.82);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  // Drifting golden dust motes / dandelion seeds (24 fps)
  const rng = mulberry32(2026);
  ctx.save();
  for (let i = 0; i < 28; i++) {
    const sx = (rng() * W + t * (16 + rng() * 22)) % (W + 40) - 20;
    const sy = ((rng() * (H * 0.78)) - t * (8 + rng() * 14) + Math.sin(t * 2 + i) * 18 + H) % (H * 0.78);
    const r = 2 + rng() * 3.8;
    ctx.fillStyle = isBase
      ? 'rgba(130, 235, 255, 0.45)'
      : 'rgba(255, 251, 224, 0.68)';
    ctx.beginPath();
    ctx.arc(sx, sy, r, 0, TAU);
    ctx.fill();
  }
  ctx.restore();
}

function drawEditorialHeader(ctx, W, t, isBase, opts = {}) {
  // Positioned safely at y = 175..286 (below 84px top-left logo band, cleanly above cumulus clouds)
  const fade = clamp(t / 0.8, 0, 1);
  ctx.save();
  ctx.globalAlpha = fade;

  if (isBase) {
    ctx.fillStyle = 'rgba(18, 12, 42, 0.78)';
    ctx.strokeStyle = '#FF5CA8';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(72, 175, 680, 106, 14);
    ctx.fill();
    ctx.stroke();

    ctx.font = "italic 800 40px 'Be Vietnam Pro', sans-serif";
    ctx.fillStyle = '#FFE875';
    ctx.fillText('CITY LIGHTS · BASE 80S CEL', 102, 228);
    ctx.font = "600 22px 'Be Vietnam Pro', sans-serif";
    ctx.fillStyle = '#7AF3FF';
    ctx.fillText('Night neon, CRT scanlines, magenta-cyan rim', 102, 262);
  } else {
    const title = opts.title || 'Morning on Wind Hill';
    const subtitle = opts.subtitle || 'PASTORAL CEL ANIME  ·  12FPS CEL × 24FPS WORLD';

    ctx.fillStyle = 'rgba(255, 252, 242, 0.90)';
    ctx.strokeStyle = 'rgba(61, 43, 31, 0.42)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(72, 175, 650, 110, 16);
    ctx.fill();
    ctx.stroke();

    ctx.font = "italic 700 40px 'Lora', 'Be Vietnam Pro', 'Segoe UI', serif";
    ctx.fillStyle = '#3D2B1F';
    ctx.fillText(title, 104, 230);

    ctx.font = "600 21px 'Be Vietnam Pro', 'Segoe UI', sans-serif";
    ctx.fillStyle = '#B84A2D';
    ctx.fillText(subtitle, 104, 267);
  }

  ctx.restore();
}

function applyPostFinish(ctx, W, H, isBase) {
  if (isBase) {
    // 80s CRT fine horizontal scanlines + dark corners
    ctx.save();
    ctx.fillStyle = 'rgba(8, 6, 24, 0.22)';
    for (let y = 0; y < H; y += 4) {
      ctx.fillRect(0, y, W, 1.5);
    }
    const vig = ctx.createRadialGradient(W * 0.5, H * 0.48, W * 0.28, W * 0.5, H * 0.5, H * 0.68);
    vig.addColorStop(0, 'rgba(0,0,0,0)');
    vig.addColorStop(1, 'rgba(6, 4, 22, 0.58)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, W, H);
    ctx.restore();
  } else {
    // Soft warm cold-press cotton paper tooth (multiplied gently)
    const pat = getPaperPattern(ctx);
    if (pat) {
      ctx.save();
      ctx.globalCompositeOperation = 'multiply';
      ctx.globalAlpha = 0.26;
      ctx.fillStyle = pat;
      ctx.fillRect(0, 0, W, H);
      ctx.restore();
    }
  }
}

export function renderPastoralScene(ctx, W, H, t, opts = {}) {
  const mode = opts.mode || 'pastoral';
  const isBase = mode === 'base';
  const plates = opts.plates || null;

  ctx.clearRect(0, 0, W, H);

  // Smooth horizontal drift on 24 fps
  const camX = Math.sin(t * 0.35) * 18;

  // Layer 1: Sky & cumulus gouache (or Hybrid bg_sky.png)
  if (!isBase && plates && plates.sky) {
    ctx.drawImage(plates.sky, 0, 0, W, H);
  } else {
    drawSky(ctx, W, H, t, isBase);
  }

  // Layer 2: Distant hills + swaying meadow (or Hybrid bg_mid.png)
  if (!isBase && plates && plates.mid) {
    ctx.drawImage(plates.mid, camX * 0.4, 0, W, H);
  } else {
    drawHillsAndMeadow(ctx, W, H, t, isBase, camX);
  }

  // Layer 3: Sunlit cedar porch + 12fps warm-ink cel hero shoe (or Hybrid hero_prop.png)
  drawWoodenPorch(ctx, W, H, t, isBase);
  if (!isBase && plates && plates.hero) {
    const t12 = twos(t);
    const dy = Math.sin(t12 * 2) * 1.5;
    const hw = 480;
    const hh = (plates.hero.height / plates.hero.width) * hw;
    ctx.drawImage(plates.hero, W * 0.5 - hw * 0.5, 1185 - hh * 0.72 + dy, hw, hh);
  } else {
    drawHeroCelShoe(ctx, W * 0.5 + 15, 1138, t, isBase);
  }

  // Layer 4: Framing tree canopy, golden sunbeams, drifting dandelion motes
  drawCanopyAndSunlight(ctx, W, H, t, isBase);

  // Editorial title tag (placed cleanly below top-left logo band)
  drawEditorialHeader(ctx, W, t, isBase, opts);

  // Style surface finish (warm paper grain vs 80s CRT scanlines)
  applyPostFinish(ctx, W, H, isBase);
}

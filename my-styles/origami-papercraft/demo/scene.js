// Origami Papercraft Diorama — "Lantern Harbor at Dawn"
// Original coastal origami pop-up diorama built on the xikhar/papercraft kit + Lemo-Opuscar bridge.
//
// PAPER SPEC:
//   SUBJECT    A coastal origami harbor at dawn: a hexagonal folded terracotta lighthouse and open timber pier
//              rising beside a cove of curved headland dunes, slate-roofed boathouses, slotted pines, and sailboats.
//   STOCK      Warm coastal cream cardstock (#efe8d8) with quiet cotton fibre, kraft reverse on single cards.
//   PALETTE    Sand ground #e4d8c2 / #d4c1a0, harbor slate-teal #6b96a2 / #49717d, terracotta coral #c45840,
//              slate roof #4e6980, pine sage #4c684f / #648260, headland ochre #cfa370, walnut ink #3a271a,
//              amber shadow leak #8e5536, lantern glow #ffcf76.
//   LIGHT      Dawn key [-0.82, 0.92, 0.56] #ffe0b8 (3.05), soft cool-warm fill #dce2ef (0.85), leak #8e5536.
//   LENS       26 deg FOV, 44-48 deg pitch, focusBand 0.30, maxBlur 18 px @ 1080p, blurred reeds & rocks bottom edge.
//   FORMAT     1920x1080 (16:9 master) & 1080x1920 (9:16 vertical reel), 24 fps, 12.0 s deterministic film.

import { createHarness } from 'papercraft/lib/harness.js';
import { boxFold, prismFold, platform, fanCard, layeredCard } from 'papercraft/lib/paperkit-3d.js';
import { glideSchedule, polarCameraPos, checkContinuity } from 'papercraft/lib/paper-motion.js';
import { createLife } from 'papercraft/lib/paper-life.js';
import { renderScoreOffline } from 'papercraft/lib/paper-music.js';
import { attachOpuscarBridge } from 'papercraft/lib/opuscar-bridge.js';

const PAL = {
  stock: '#efe8d8',
  sandLight: '#e6dbc5',
  sandMid: '#d7c6a8',
  sandDark: '#c2ad8a',
  waterShallow: '#6e9aa6',
  waterDeep: '#49727e',
  foamRim: '#eee4cf',
  terracotta: '#c45840',
  terracottaDark: '#9d402c',
  creamWall: '#ede1cb',
  creamTrim: '#f5ecda',
  slateRoof: '#506b82',
  slateDark: '#394f63',
  ochreCliff: '#cfa26d',
  ochreLight: '#e1be90',
  pineDark: '#3d5841',
  pineMid: '#547353',
  pineLight: '#6e8c67',
  moss: '#7c966b',
  timber: '#8c6142',
  timberLight: '#ad7f5b',
  ink: '#3a271a',
  glow: '#ffcf76',
  sailCream: '#f3ebd8',
  sailCoral: '#d16b52',
};

const H = createHarness({
  bounds: { x0: -68, x1: 68, z0: -66, z1: 42 },
  ground: PAL.sandLight,
  stock: PAL.stock,
  view: { yaw: 0, pitch: 46, dist: 62, fov: 26, target: [-1, 1.5, -8] },
  subject: [-1, 2.2, -9],
  focus: [-1, 2.2, -9],
  autoOpen: false,
  roam: true,
  crossTurn: 40,
  light: {
    keyDir: [-0.88, 0.62, 0.42],
    key: '#ffe0b8',
    keyIntensity: 3.35,
    fill: '#dde2ef',
    fillIntensity: 0.82,
    fillDir: [0.48, 0.52, 1.0],
    sky: '#fff1db',
    ground: '#b89e7c',
    skyIntensity: 0.40,
    shadowExtent: 36,
    leak: '#7c4528',
    softness: 0.25,
    maxPenumbra: 1.45,
  },
  lens: {
    focusBand: 0.30,
    ramp: 0.32,
    maxBlur: 18,
    exposure: 0.84,
    contrast: 1.20,
    saturation: 0.98,
    greenDesat: 0.22,
    tint: [1.03, 0.99, 0.97],
    ao: 1.55,
    aoRadius: 1.8,
    aoTint: '#4b2814',
    haze: '#dec89e',
    hazeStart: 36,
    hazeEnd: 98,
    hazeAmount: 0.26,
    vignette: 0.05,
  },
});

const { P2, THREE } = H;
const rnd = P2.rng(4021);

// ---------------------------------------------------------------------------
// 1. Continuous printed cardstock ground (harbor cove + curved quay lane)
// ---------------------------------------------------------------------------
const harborBayPoly = [
  [-5.5, -2.5], [-1.5, -5.0], [4.5, -6.2], [11.5, -7.2], [19.5, -8.8], [30.0, -10.8], [46.0, -13.5], [84.0, -18.0],
  [84.0, 56.0], [28.0, 56.0], [15.0, 38.0], [7.5, 24.0], [2.5, 13.5], [-1.5, 5.5], [-4.5, 0.5],
];
const harborDeepPoly = [
  [1.0, 0.5], [6.5, -2.5], [14.0, -3.5], [24.0, -5.0], [38.0, -7.2], [78.0, -12.0],
  [78.0, 50.0], [26.0, 50.0], [16.0, 34.0], [9.5, 20.0], [4.5, 9.5], [1.8, 3.8],
];

const laneCurve = P2.pathLine([
  [-34, -26], [-20, -21], [-12, -13], [-5, -7], [-1.5, -3],
], { step: 0.55 });

H.printGround(({ g, W, H: GH, ppu, X, Z, washes, torn, bandOf, line, drifts, water }) => {
  washes([PAL.sandMid, PAL.sandDark, '#e9dfc9'], {
    scales: [[55, 160, 420, 0.26], [180, 50, 140, 0.18], [520, 12, 32, 0.11]],
  });

  // Layered sand terrace patches on the headland
  torn([[-55, -52], [-18, -50], [-8, -32], [-22, -16], [-52, -18]], PAL.sandMid, 'rgba(255,248,232,0.68)');
  torn([[-46, -14], [-14, -14], [-8, 4], [-16, 22], [-48, 24]], '#dfd2ba', 'rgba(255,248,232,0.65)');

  // Harbor cove water with torn pale sandy fringe, deep inner wash, ripples & foam edge
  water(harborBayPoly, {
    colors: [PAL.waterShallow, PAL.waterDeep],
    rim: PAL.foamRim,
    deepPts: harborDeepPoly,
    edge: 'torn',
    marks: 'ripples',
    markColor: 'rgba(248, 242, 226, 0.78)',
    flow: -0.22,
    foam: 'rgba(252, 246, 234, 0.58)',
    density: 1.25,
  });

  // Curved cobblestone quay path bending twice across the headland to the pier
  const lanePoly = bandOf(laneCurve.pts, (u) => 1.65 - 0.25 * Math.sin(u * Math.PI));
  torn(lanePoly, '#cfc1a6', 'rgba(255,247,230,0.75)');
  line(laneCurve.pts, 0.36, 'rgba(116, 88, 62, 0.38)');
  // Printed stepping stones along the quay lane
  for (let i = 0; i < laneCurve.pts.length; i += 2) {
    const [lx, lz] = laneCurve.pts[i];
    g.fillStyle = i % 4 === 0 ? 'rgba(138, 108, 78, 0.36)' : 'rgba(246, 238, 220, 0.42)';
    g.beginPath();
    g.ellipse(X(lx + (rnd() - 0.5) * 0.8), Z(lz + (rnd() - 0.5) * 0.6), 0.34 * ppu, 0.22 * ppu, rnd() * 2, 0, Math.PI * 2);
    g.fill();
  }

  // Sparse coastal pebbles & tufts printed into the ground
  drifts((px, pz) => {
    g.fillStyle = rnd() < 0.45 ? 'rgba(116,88,60,0.28)' : 'rgba(248,240,224,0.42)';
    g.beginPath();
    g.arc(px, pz, (1.4 + rnd() * 2.4) * (ppu / 28), 0, Math.PI * 2);
    g.fill();
  }, { n: 5200, inside: 0.52, outside: 0.08, threshold: 0.6 });
});

// ---------------------------------------------------------------------------
// 2. Painters (every print is a layered paper collage with lip + shadow)
// ---------------------------------------------------------------------------
function makeLighthouseWallPaint(seedOffset = 0) {
  return (P) => {
    const r = P2.rng(100 + seedOffset);
    P.gradient(PAL.creamWall, PAL.sandMid, 0.12);
    // Terracotta masonry stripes as cut paper bands
    P.layer((g) => {
      g.fillRect(P.box.x0 - 0.1, 1.35, P.box.w + 0.2, 1.15);
      g.fillRect(P.box.x0 - 0.1, 3.85, P.box.w + 0.2, 1.05);
    }, PAL.terracotta, { rim: 0.5, depth: 0.9 });

    // Stone base plinth
    P.layer((g) => {
      g.fillRect(P.box.x0 - 0.1, 0, P.box.w + 0.2, 0.85);
    }, '#a7967f', { rim: 0.4, depth: 0.8 });

    // Subtle stone texture marks
    P.marks('brick', { color: PAL.ink, alpha: 0.14, size: 0.14, density: 0.9, region: { ...P.box, y1: 1.2 } });

    // Lantern room gallery band + warm arched window on alternate walls
    P.layer((g) => {
      g.fillRect(P.box.x0 - 0.1, 5.25, P.box.w + 0.2, 0.95);
    }, PAL.slateRoof, { rim: 0.5, depth: 0.9 });

    if (seedOffset % 2 === 0) {
      const wx = (P.box.x0 + P.box.x1) / 2;
      const wy = 2.85;
      P.layer((g) => {
        g.beginPath();
        g.roundRect(wx - 0.28, wy - 0.42, 0.56, 0.84, 0.26);
        g.fill();
      }, PAL.ink, { shadow: 0.7, lip: 0.6, depth: 0.6 });
      P.draw((g) => {
        g.fillStyle = PAL.glow;
        g.beginPath();
        g.roundRect(wx - 0.20, wy - 0.34, 0.40, 0.68, 0.20);
        g.fill();
      });
      P.glow((gc) => {
        gc.beginPath();
        gc.roundRect(wx - 0.20, wy - 0.34, 0.40, 0.68, 0.20);
        gc.fill();
      });
    }

    // Bright upper lantern glazing
    const lx = (P.box.x0 + P.box.x1) / 2;
    P.draw((g) => {
      g.fillStyle = PAL.glow;
      g.fillRect(lx - 0.38, 5.42, 0.76, 0.62);
      g.strokeStyle = PAL.ink;
      g.lineWidth = 0.05;
      g.strokeRect(lx - 0.38, 5.42, 0.76, 0.62);
    });
    P.glow((gc) => {
      gc.fillRect(lx - 0.38, 5.42, 0.76, 0.62);
    });

    if (r() > 0.3) P.marks('dot', { color: PAL.sandDark, alpha: 0.12, size: 0.05 });
    P.rim({ skip: (x0, y0, x1, y1) => Math.abs(y0) < 1e-4 && Math.abs(y1) < 1e-4 });
  };
}

function makeLighthouseRoofPaint() {
  return (P) => {
    P.gradient(PAL.terracotta, PAL.terracottaDark, 0.2);
    P.marks('scale', { color: PAL.terracottaDark, alpha: 0.35, size: 0.14, light: 'rgba(255,232,200,0.45)' });
    P.rim({ skip: (x0, y0, x1, y1) => Math.abs(y0) < 1e-4 && Math.abs(y1) < 1e-4 });
  };
}

function makeCottageWallPaint(accentColor, withDoor = true) {
  return (P) => {
    P.gradient(PAL.creamWall, '#dfd1b6', 0.1);
    P.layer((g) => {
      g.fillRect(P.box.x0 - 0.1, 0, P.box.w + 0.2, 0.55);
    }, '#9f8f79', { rim: 0.3, depth: 0.7 });
    // Timber framing beam
    P.layer((g) => {
      g.fillRect(P.box.x0 - 0.1, P.box.y1 - 0.35, P.box.w + 0.2, 0.25);
    }, PAL.timber, { depth: 0.6 });

    if (withDoor) {
      const cx = (P.box.x0 + P.box.x1) / 2;
      P.layer((g) => {
        g.beginPath();
        g.roundRect(cx - 0.45, 0, 0.9, 1.48, [0.4, 0.4, 0, 0]);
        g.fill();
      }, accentColor, { rim: 0.4, depth: 0.8 });
      // Side windows
      for (const sx of [cx - 1.05, cx + 1.05]) {
        if (sx - 0.3 < P.box.x0 || sx + 0.3 > P.box.x1) continue;
        P.layer((g) => g.fillRect(sx - 0.28, 0.95, 0.56, 0.65), PAL.timber, { depth: 0.6 });
        P.draw((g) => {
          g.fillStyle = PAL.glow;
          g.fillRect(sx - 0.2, 1.03, 0.4, 0.49);
        });
        P.glow((gc) => gc.fillRect(sx - 0.2, 1.03, 0.4, 0.49));
      }
    } else {
      const cx = (P.box.x0 + P.box.x1) / 2;
      P.layer((g) => g.fillRect(cx - 0.34, 0.95, 0.68, 0.7), PAL.timber, { depth: 0.6 });
      P.draw((g) => {
        g.fillStyle = PAL.glow;
        g.fillRect(cx - 0.25, 1.04, 0.5, 0.52);
      });
      P.glow((gc) => gc.fillRect(cx - 0.25, 1.04, 0.5, 0.52));
    }
    P.rim({ skip: (x0, y0, x1, y1) => (Math.abs(y0) < 1e-4 && Math.abs(y1) < 1e-4) || Math.abs(x0 - x1) < 1e-4 });
  };
}

function makeRoofPaint(mainCol, trimCol) {
  return (P) => {
    P.gradient(mainCol, P2.shade(mainCol, -0.18), 0.1);
    P.marks('scallop', { color: P2.shade(mainCol, -0.35), alpha: 0.45, size: 0.11, light: 'rgba(255,244,224,0.4)' });
    P.layer((g) => {
      g.fillRect(P.box.x0 - 0.1, P.box.y0, P.box.w + 0.2, 0.28);
    }, trimCol, { depth: 0.6 });
    P.rim();
  };
}

function makePinePaint(baseCol, lightCol, darkCol) {
  return (P) => {
    P.gradient(darkCol, baseCol, 0);
    // Layered scalloped boughs + warm trunk
    const w = P.box.w;
    const h = P.box.h;
    P.layer((g) => {
      g.fillRect(-w * 0.09, 0, w * 0.18, h * 0.36);
    }, PAL.timber, { depth: 0.75 });
    for (let t = 0; t < 3; t++) {
      const y0 = h * (0.22 + t * 0.21);
      const y1 = y0 + h * 0.35;
      const hw = w * (0.44 - t * 0.085);
      const tierCol = t === 2 ? lightCol : t === 1 ? baseCol : darkCol;
      P.layer((g) => {
        g.beginPath();
        g.moveTo(-hw, y0);
        g.quadraticCurveTo(0, y0 - h * 0.05, hw, y0);
        g.quadraticCurveTo(hw * 0.42, (y0 + y1) * 0.5, 0, y1);
        g.quadraticCurveTo(-hw * 0.42, (y0 + y1) * 0.5, -hw, y0);
        g.closePath();
        g.fill();
      }, tierCol, { rim: 0.65, depth: 0.9 });
    }
    P.marks('leaf', { color: PAL.creamTrim, alpha: 0.34, size: 0.09, density: 1.15 });
    P.marks('dot', { color: PAL.ink, alpha: 0.18, size: 0.05, density: 0.8 });
    P.rim({ skip: (x0, y0, x1, y1) => Math.abs(y0) < 1e-4 && Math.abs(y1) < 1e-4 });
  };
}

function makeBushPaint(baseCol, accentCol) {
  return (P) => {
    P.gradient(baseCol, P2.shade(baseCol, 0.14), 0.15);
    P.marks('leaf', { color: P2.shade(baseCol, 0.25), alpha: 0.5, size: 0.12 });
    P.layer((g) => {
      const n = 7;
      for (let i = 0; i < n; i++) {
        const bx = P.box.x0 + P.box.w * (0.18 + 0.64 * ((i * 0.37) % 1));
        const by = P.box.y0 + P.box.h * (0.28 + 0.48 * ((i * 0.61) % 1));
        g.moveTo(bx + 0.11, by);
        g.arc(bx, by, 0.11, 0, Math.PI * 2);
      }
    }, accentCol, { depth: 0.65 });
    P.rim({ skip: (x0, y0, x1, y1) => Math.abs(y0) < 1e-4 && Math.abs(y1) < 1e-4 });
  };
}

function makeRockPaint(colA, colB) {
  return (P) => {
    P.gradient(colA, colB, 0.3);
    P.layer((g) => {
      g.beginPath();
      g.moveTo(P.box.x0 + P.box.w * 0.15, 0);
      g.lineTo(P.box.x0 + P.box.w * 0.52, P.box.h * 0.86);
      g.lineTo(P.box.x1 - P.box.w * 0.12, 0);
      g.closePath();
      g.fill();
    }, P2.shade(colA, -0.14), { rim: 0.4, depth: 0.75 });
    P.marks('hatch', { color: PAL.ink, alpha: 0.16, size: 0.15, angle: 0.35 });
    P.rim({ skip: (x0, y0, x1, y1) => Math.abs(y0) < 1e-4 && Math.abs(y1) < 1e-4 });
  };
}

function makeSailboatPaint(hullCol, sailCol) {
  return (P) => {
    // Origami folded hull + twin triangular paper sails
    P.fill('rgba(0,0,0,0)');
    P.layer((g) => {
      g.beginPath();
      g.moveTo(-1.45, 0.68);
      g.lineTo(1.45, 0.68);
      g.lineTo(0.95, 0);
      g.lineTo(-0.95, 0);
      g.closePath();
      g.fill();
    }, hullCol, { rim: 0.5, depth: 0.8 });
    P.layer((g) => {
      g.fillRect(-0.06, 0.65, 0.12, 2.35);
    }, PAL.timber, { depth: 0.5 });
    P.layer((g) => {
      g.beginPath();
      g.moveTo(0.08, 0.82);
      g.lineTo(1.22, 0.82);
      g.lineTo(0.08, 2.85);
      g.closePath();
      g.fill();
    }, sailCol, { rim: 0.5, depth: 0.8 });
    P.layer((g) => {
      g.beginPath();
      g.moveTo(-0.08, 0.92);
      g.lineTo(-0.92, 0.92);
      g.lineTo(-0.08, 2.48);
      g.closePath();
      g.fill();
    }, PAL.sailCream, { rim: 0.45, depth: 0.7 });
    P.rim({ skip: (x0, y0, x1, y1) => Math.abs(y0) < 1e-4 && Math.abs(y1) < 1e-4 });
  };
}

// ---------------------------------------------------------------------------
// 3. Build the origami & pop-up world (back-to-front + focal landmark)
// ---------------------------------------------------------------------------
const riseHeadland = [];
const riseTown = [];
const riseHero = [];
const riseHarbor = [];

// A. Nested curved headland cliffs (H.stack, 4 stepped value sails)
const cliffLayers = [
  { pts: P2.shape.hill(P2.rng(11), { w: 28, h: 7.2, bumps: 3 }), d: 0, paint: makeRockPaint('#c49664', '#ad7d4c') },
  { pts: P2.shape.hill(P2.rng(12), { w: 23, h: 5.4, bumps: 3 }), d: 2.2, dx: 2.0, paint: makeRockPaint(PAL.ochreCliff, '#b88a57') },
  { pts: P2.shape.hill(P2.rng(13), { w: 18, h: 3.8, bumps: 2 }), d: 4.3, dx: -1.5, paint: makeRockPaint(PAL.ochreLight, PAL.ochreCliff) },
];
riseHeadland.push(...H.stack(-22, -26, cliffLayers, { yaw: 0.25 }));

const farDuneLayers = [
  { pts: P2.shape.hill(P2.rng(21), { w: 32, h: 6.4, bumps: 4 }), d: 0, paint: makeRockPaint('#b89a78', '#9c7e5d') },
  { pts: P2.shape.hill(P2.rng(22), { w: 26, h: 4.6, bumps: 3 }), d: 2.4, dx: -2.0, paint: makeRockPaint('#cbb08f', '#b39573') },
];
riseHeadland.push(...H.stack(22, -28, farDuneLayers, { yaw: -0.22 }));

// B. Hero Hexagonal Origami Lighthouse (prismFold) at [-2.5, -11.5]
const lighthouseNode = prismFold(P2.shape.ngon(6, 1.85), {
  h: 6.2,
  roof: 'pyramid',
  roofH: 2.1,
  paper: H.paper,
  center: true,
  print: H.cardOpts(-2.5, -11.5, 1, null, 1.15),
  paints: {
    wall: [0, 1, 2, 3, 4, 5].map((i) => makeLighthouseWallPaint(i)),
    roof: makeLighthouseRoofPaint(),
  },
});
H.glowing(lighthouseNode);
H.lamp(-2.5, 6.2, -11.5, 1.4, 14);
const hLighthouse = H.popup(null, null, {
  x: -2.5,
  z: -11.5,
  node: lighthouseNode,
  height: 8.3,
  level: true,
  solid: 2.1,
});
riseHero.push(hLighthouse);

// C. Two Folded Coastal Boathouses / Cottages (boxFold)
const cottage1 = boxFold({
  w: 4.6, d: 3.4, wallH: 2.6, roofH: 1.75, overhang: 0.25,
  paper: H.paper,
  print: H.cardOpts(-12.5, -10.5),
  paints: {
    front: makeCottageWallPaint(PAL.terracotta, true),
    gable: makeCottageWallPaint(PAL.slateRoof, false),
    roof: makeRoofPaint(PAL.slateRoof, PAL.creamTrim),
  },
});
H.glowing(cottage1);
H.lamp(-12.5, 1.8, -9.2, 0.9, 10);
riseTown.push(H.popup(null, null, {
  x: -12.5, z: -10.5, yaw: 0.28, node: cottage1, height: 4.35, level: true, solid: 2.3,
}));

const cottage2 = boxFold({
  w: 3.8, d: 2.8, wallH: 2.3, roofH: 1.5, overhang: 0.22,
  paper: H.paper,
  print: H.cardOpts(-17.8, -16.2),
  paints: {
    front: makeCottageWallPaint(PAL.slateRoof, true),
    gable: makeCottageWallPaint(PAL.terracotta, false),
    roof: makeRoofPaint(PAL.terracotta, PAL.creamTrim),
  },
});
H.glowing(cottage2);
riseTown.push(H.popup(null, null, {
  x: -17.8, z: -16.2, yaw: 0.42, node: cottage2, height: 3.8, level: true, solid: 2.0,
}));

// D. Built Open Wooden Pier (platform) extending out into the harbor water
const pierOpenHoles = {
  face: [
    [[-2.55, 0], [-1.35, 0], [-1.35, 1.05], [-2.55, 1.05]],
    [[-0.75, 0], [0.75, 0], [0.75, 1.05], [-0.75, 1.05]],
    [[1.35, 0], [2.55, 0], [2.55, 1.05], [1.35, 1.05]],
  ],
  support: [
    [[-2.2, -1.35], [-1.1, -1.35], [-1.1, -0.3], [-2.2, -0.3]],
    [[-0.65, -1.35], [0.65, -1.35], [0.65, -0.3], [-0.65, -0.3]],
    [[1.1, -1.35], [2.2, -1.35], [2.2, -0.3], [1.1, -0.3]],
  ],
};
const pierNode = platform({
  w: 6.4, d: 3.4, h: 1.35,
  paper: H.paper,
  print: H.cardOpts(3.2, -3.6),
  holes: pierOpenHoles,
  paints: {
    face: (P) => {
      P.gradient(PAL.timber, '#6b472e', 0);
      P.marks('hatch', { color: PAL.ink, alpha: 0.2, size: 0.14 });
      P.rim({ skip: (x0, y0, x1, y1) => Math.abs(y0) < 1e-4 && Math.abs(y1) < 1e-4 });
    },
    deck: (P) => {
      P.gradient(PAL.timberLight, PAL.timber, 0.1);
      P.marks('stripe', { color: PAL.ink, alpha: 0.24, size: 0.22, density: 1.2 });
      P.rim();
    },
    support: (P) => {
      P.gradient('#785237', '#5a3c27', 0);
      P.rim();
    },
  },
});
const hPier = H.popup(null, null, {
  x: 3.2, z: -3.6, yaw: 0.14, node: pierNode, height: 1.35, level: true,
});
riseTown.push(hPier);

// Props standing ON the pier deck (lantern post + cargo crates)
const postPts = P2.shape.rect(0.45, 2.2);
riseHarbor.push(H.popup(postPts, (P) => {
  P.fill(PAL.timber);
  P.layer((g) => g.fillRect(-0.22, 1.55, 0.44, 0.52), PAL.glow, { rim: 0.4, depth: 0.5 });
  P.glow((gc) => gc.fillRect(-0.18, 1.60, 0.36, 0.42));
  P.rim();
}, { parent: pierNode.userData.deck, x: 2.35, z: -0.55, yaw: -0.14, order: 18 }));

const cratePts = P2.shape.roundedRect(1.1, 0.95, 0.1);
riseHarbor.push(H.popup(cratePts, (P) => {
  P.gradient('#c68c53', '#a66e3b', 0.1);
  P.layer((g) => g.fillRect(-0.42, 0.15, 0.84, 0.65), '#d9a46c', { depth: 0.5 });
  P.marks('hatch', { color: PAL.ink, alpha: 0.2, size: 0.12 });
  P.rim();
}, { parent: pierNode.userData.deck, x: -2.0, z: -1.4, yaw: 0.1, order: 18 }));

// E. Origami Sailboats floating in the harbor cove (layeredCard on hinge)
const boatCoords = [
  { x: 11.5, z: -0.5, yaw: -0.35, hull: PAL.terracotta, sail: PAL.sailCoral, s: 1.1 },
  { x: 18.2, z: -5.8, yaw: 0.25, hull: PAL.slateRoof, sail: PAL.sailCream, s: 0.92 },
  { x: 9.2, z: 7.5, yaw: -0.18, hull: PAL.timber, sail: PAL.sailCream, s: 1.05 },
];
const boatOutline = [[-1.45, 0], [1.45, 0], [1.3, 0.8], [0.1, 2.9], [-0.15, 2.9], [-1.05, 0.9]];
for (const b of boatCoords) {
  riseHarbor.push(H.popup(boatOutline, makeSailboatPaint(b.hull, b.sail), {
    x: b.x, z: b.z, yaw: b.yaw, scale: b.s, sway: 0.55,
  }));
}

// F. Slotted Full-Cross Coastal Pines (4 seeded variants with chunky scalloped outlines)
const pineVariants = [0, 1, 2, 3].map((idx) => {
  const r = P2.rng(700 + idx * 17);
  const w = 2.8 + r() * 0.7;
  const h = 4.6 + r() * 1.2;
  const pts = P2.shape.radial(r, {
    cx: 0, cy: h * 0.62, rx: w * 0.45, ry: h * 0.36, lobes: 6 + (idx % 2), depth: 0.13, spiky: false,
    stalk: { w: w * 0.2, base: 0 },
  });
  const cols = [
    [PAL.pineMid, PAL.pineLight, PAL.pineDark],
    ['#48664c', '#638562', '#334d39'],
    ['#597754', '#75966a', '#3e593e'],
    ['#445f4a', '#5b7a5e', '#2f4635'],
  ][idx];
  const mat = H.printed(pts, makePinePaint(cols[0], cols[1], cols[2]), { res: 0.9, cross: true });
  return { pts, mat };
});

const pineSpots = [
  [-24, -14, 1.05], [-29, -8, 0.95], [-19, -22, 1.15], [-9, -21, 1.0],
  [-4, -24, 1.12], [6, -22, 1.05], [14, -20, 0.95], [22, -19, 1.1],
  [-32, 2, 1.1], [-24, 4, 0.92], [-17, 1, 0.88], [-12, 8, 1.02],
  [-26, 13, 1.22], [-18, 16, 1.18], [-8, -16, 0.85], [1, -18, 0.92],
  [28, -16, 1.05], [-36, -18, 1.15], [18, -25, 1.2], [-14, -28, 1.15],
  [9.5, -14.5, 0.98], [15.5, -15.5, 1.08], [21.0, -13.5, 0.92], [-16.0, -5.5, 0.82],
];
pineSpots.forEach(([x, z, sc], i) => {
  const v = pineVariants[i % pineVariants.length];
  riseHeadland.push(H.popup(v.pts, null, {
    x, z, cross: 'full', scale: sc, sway: 0.42, materials: v.mat,
  }));
});

// G. Third Coastal Watch-Shed + Harbor Market Stall, Bushes, Rocks & Foreground Reeds
const harborShed = boxFold({
  w: 3.4, d: 2.6, wallH: 2.1, roofH: 1.4, overhang: 0.22,
  paper: H.paper,
  print: H.cardOpts(10.5, -12.0),
  paints: {
    front: makeCottageWallPaint(PAL.terracotta, true),
    gable: makeCottageWallPaint(PAL.slateRoof, false),
    roof: makeRoofPaint('#b66a42', PAL.creamTrim),
  },
});
H.glowing(harborShed);
H.lamp(10.5, 1.6, -10.8, 0.85, 9);
riseTown.push(H.popup(null, null, {
  x: 10.5, z: -12.0, yaw: -0.32, node: harborShed, height: 3.5, level: true, solid: 1.8,
}));

// Rocky reef islet in lower-right harbor with beacon post
riseTown.push(...H.stack(19.5, 4.2, [
  { pts: P2.shape.mound(P2.rng(601), { w: 6.4, h: 2.6, lobes: 6 }), d: 0, paint: makeRockPaint('#9e907e', '#7e7160') },
  { pts: P2.shape.mound(P2.rng(602), { w: 4.6, h: 1.7, lobes: 5 }), d: 1.1, dx: -0.5, paint: makeRockPaint('#b8a892', '#958774') },
], { yaw: -0.2 }));

const bushVariants = [0, 1, 2].map((i) => {
  const r = P2.rng(810 + i * 23);
  const pts = P2.shape.mound(r, { w: 2.7 + i * 0.35, h: 1.3 + i * 0.18, lobes: 6 + i });
  const paint = makeBushPaint(i === 1 ? PAL.moss : PAL.pineMid, i === 0 ? PAL.terracotta : PAL.glow);
  return { pts, paint };
});

const bushSpots = [
  [-15, -7], [-8, -6.5], [-5.5, -13.5], [1.2, -13], [-20, -10],
  [-21, 6], [-14, 11], [-9, 13], [-2, 11], [4, -14], [12, -14],
  [-6.2, -9.8], [2.2, -9.8], [6.4, -10.2], [14.6, -10.5], [-10.2, -2.6],
  [-18.5, -12.5], [-13.5, -15.5], [-3.2, -5.5], [7.2, -8.5], [18.5, 5.4],
];
bushSpots.forEach(([x, z], i) => {
  const b = bushVariants[i % bushVariants.length];
  const card = fanCard(b.pts, { ...H.cardOpts(x, z), paint: b.paint });
  riseTown.push(H.popup(b.pts, null, { x, z, node: card, height: 1.4, sway: 0.35 }));
});

// Harbor props & shore tufts (crates, bollards, coastal flowers, cairns) packing the sharp band
const barrelPts = P2.shape.roundedRect(1.15, 1.05, 0.14);
const barrelMat = H.printed(barrelPts, (P) => {
  P.gradient('#b87946', '#8b5730', 0.15);
  P.layer((g) => g.fillRect(-0.58, 0.22, 1.16, 0.16), PAL.slateDark, { depth: 0.5 });
  P.layer((g) => g.fillRect(-0.58, 0.68, 1.16, 0.16), PAL.slateDark, { depth: 0.5 });
  P.marks('hatch', { color: PAL.ink, alpha: 0.22, size: 0.11 });
  P.rim({ skip: (x0, y0, x1, y1) => Math.abs(y0) < 1e-4 && Math.abs(y1) < 1e-4 });
});
[[-0.2, -4.4, 0.95], [1.1, -5.2, 0.85], [-8.8, -8.8, 1.0], [7.8, -10.8, 0.95], [-15.2, -10.2, 0.9]].forEach(([x, z, sc]) => {
  riseHarbor.push(H.popup(barrelPts, null, { x, z, scale: sc, materials: barrelMat }));
});

const fencePts = P2.shape.rect(3.4, 1.05);
const fenceMat = H.printed(fencePts, (P) => {
  P.fill('rgba(0,0,0,0)');
  P.layer((g) => {
    for (const px of [-1.45, -0.5, 0.5, 1.45]) g.fillRect(px - 0.12, 0, 0.24, 1.02);
    g.fillRect(-1.65, 0.34, 3.3, 0.16);
    g.fillRect(-1.65, 0.72, 3.3, 0.16);
  }, PAL.timberLight, { rim: 0.4, depth: 0.6 });
  P.rim();
});
[[-7.8, -4.6, 0.35], [-17.5, -2.5, -0.18], [5.8, -7.8, -0.15]].forEach(([x, z, yaw]) => {
  riseTown.push(H.popup(fencePts, null, { x, z, yaw, materials: fenceMat }));
});

const flowerPts = P2.shape.mound(P2.rng(844), { w: 1.75, h: 0.95, lobes: 5, depth: 0.22 });
const flowerMat = H.printed(flowerPts, makeBushPaint('#5b7c54', PAL.terracotta));
[[-4.4, -10.8], [0.2, -11.2], [-10.6, -12.6], [-14.2, -7.6], [8.8, -13.0], [-4.8, -1.6], [2.2, -1.2], [-12.0, 2.2]].forEach(([x, z], idx) => {
  riseHarbor.push(H.popup(flowerPts, null, { x, z, scale: 0.9 + (idx % 3) * 0.12, sway: 0.45, materials: flowerMat }));
});

// Rock outcrops (half-cross T folds) along shore and headland
const rockPts = P2.shape.mound(P2.rng(911), { w: 3.1, h: 1.75, lobes: 5, depth: 0.22 });
const rockMat = H.printed(rockPts, makeRockPaint('#9b8f7e', '#7c7162'), { res: 0.9, cross: true });
[[-6.5, -2.5, 0.95], [7.8, -11.5, 1.1], [15.5, -13.2, 0.85], [-21.5, -2.0, 1.15], [16.8, 3.8, 1.05], [-3.8, 3.5, 0.85]].forEach(([x, z, sc]) => {
  riseTown.push(H.popup(rockPts, null, { x, z, cross: 'half', scale: sc, materials: rockMat }));
});

// Foreground big blurred reeds & coastal boulders along the bottom edge (z = 11..16)
const fgReedPts = P2.shape.waves(P2.rng(955), { w: 5.2, h: 2.9, crests: 7 });
const fgReedMat = H.printed(fgReedPts, makeBushPaint(PAL.pineDark, '#d9ba7b'), { res: 0.75 });
[[-15, 11.8, 1.35], [-7.5, 12.6, 1.4], [0.5, 12.2, 1.3], [9.5, 12.8, 1.45], [17.5, 11.6, 1.35]].forEach(([x, z, sc]) => {
  riseHarbor.push(H.popup(fgReedPts, null, { x, z, scale: sc, sway: 0.75, materials: fgReedMat }));
});

// ---------------------------------------------------------------------------
// 4. Living Paper World (gulls/origami flyers, lantern smoke, sea motes, clouds)
// ---------------------------------------------------------------------------
const life = createLife({
  scene: H.scene,
  camera: H.camera,
  heroHeight: 3.6,
  seed: 314,
  wind: [0.92, 0.38],
  box: { w: 22, d: 18, h: 5.5 },
});
life.flyers({
  count: 7,
  colors: ['#f8f2e4', '#ece0c8'],
  size: 0.24,
  roam: 2.6,
  height: [1.6, 2.9],
  flap: 6.5,
  anchors: [[-2, -10], [8, -5], [14, -2]],
});
life.puffs({
  sources: [[-12.0, 4.3, -10.5], [-17.4, 3.8, -16.2]],
  count: 10,
  colors: ['#f2eadc', '#e4dac8'],
  size: [0.16, 0.28],
  rise: 0.42,
});
life.motes({
  count: 22,
  colors: ['#fff4d8', '#e9dec4'],
  size: [0.035, 0.055],
  speed: [0.18, 0.42],
  height: [0.35, 2.4],
  rise: 0.08,
});
life.cloudShadows({
  count: 3,
  size: [11, 18],
  alpha: 0.11,
  speed: 0.45,
  color: '#2c3d4f',
});

H.onRestart(() => life.reset(new THREE.Vector3(-1, 0, -9)));
H.onStep((t, dt) => {
  life.update(dt, H.target);
  // Subtle dawn warmth shift once harbor unfolds
  const dawnK = THREE.MathUtils.clamp((t - 3.0) / 6.0, 0, 1);
  H.mixMood('day', {
    key: '#ffd19c',
    ki: 3.25,
    dir: [-0.84, 0.72, 0.54],
    fill: '#d5dce8',
    fi: 0.82,
    leak: '#945232',
    glow: 0.65 + 0.35 * Math.sin(t * 1.4),
    lamp: 0.85,
  }, dawnK);
});

// ---------------------------------------------------------------------------
// 5. Origami Pop-Up Choreography & Smooth Macro Camera Path (12.0 s)
// ---------------------------------------------------------------------------
H.cue(0.25, () => riseHeadland.forEach((h, i) => H.fold(h, true, i * 0.035)));
H.cue(0.75, () => riseTown.forEach((h, i) => H.fold(h, true, i * 0.07)));
H.cue(1.45, () => riseHero.forEach((h) => H.fold(h, true, 0)));
H.cue(2.15, () => riseHarbor.forEach((h, i) => H.fold(h, true, i * 0.06)));
H.cue(10.65, () => H.setOpen(false));

const glide = glideSchedule({
  duration: 12.0,
  fps: 24,
  holdStart: 0.5,
  easeIn: 2.2,
  easeOut: 2.0,
  holdEnd: 0.6,
});

const camEval = (t, isPortrait = false) => {
  const u = glide(t);
  const tgt = [isPortrait ? -3.0 + 0.8 * u : -1.2 + 1.2 * u, 2.0 + 0.35 * Math.sin(u * Math.PI), -9.0 + 0.5 * u];
  const azim = -0.16 + 0.36 * u;
  const pitchDeg = 46.5 - 2.2 * Math.sin(u * Math.PI);
  const dist = (isPortrait ? 57 : 59) - 5.5 * Math.sin(u * Math.PI);
  return {
    tgt,
    yaw: azim,
    dist,
    pitchDeg,
    pos: polarCameraPos({ target: tgt, azim, pitchDeg, dist, time: t, drift: 0.14 }),
  };
};

const check = checkContinuity((t) => camEval(t, false), { duration: 12.0, fps: 24 });
if (!check.ok) {
  console.warn('origami-papercraft demo camera continuity warning:', check.issues);
}

H.setCameraController((t, _dt, ctx) => {
  const isPortrait = ctx.frame.aspect < 1;
  const c = camEval(t, isPortrait);
  ctx.target.set(c.tgt[0], c.tgt[1], c.tgt[2]);
  ctx.camera.position.set(c.pos[0], c.pos[1], c.pos[2]);
  ctx.camera.lookAt(ctx.target);
  ctx.setFocus(-2.2, 2.4, -10.5);
  ctx.fitShadow(ctx.lights, ctx.target);
});

// Gentle felt-piano score
const SCORE = {
  bpm: 76,
  seed: 42,
  gain: 0.55,
  bars: [
    { beats: 4, chord: [60, 64, 67, 71], bass: [[0, 48], [2, 55]], melody: [[0.5, 72], [2, 74], [3, 76]] },
    { beats: 4, chord: [57, 60, 64, 69], bass: [[0, 45], [2, 52]], melody: [[0.5, 79], [2, 76], [3, 74]] },
    { beats: 4, chord: [53, 57, 60, 65], bass: [[0, 41], [2, 48]], melody: [[0.5, 72], [1.5, 74], [2.5, 76]] },
    { beats: 4, chord: [55, 59, 62, 67], bass: [[0, 43], [2, 50]], melody: [[0.5, 74], [2, 71], [3, 67]] },
  ],
  bells: [{ t: 2.2, midi: 84, vel: 0.09 }, { t: 6.0, midi: 88, vel: 0.08 }],
};
H.setMusicRenderer((sec, sr, from) => renderScoreOffline(SCORE, sec, { sampleRate: sr, from }));

H.start();
await attachOpuscarBridge({
  duration: 12.0,
  fps: 24,
  events: [
    { t: 0.25, label: 'headland_rise' },
    { t: 0.75, label: 'town_and_pier_rise' },
    { t: 1.45, label: 'lighthouse_rise' },
    { t: 2.15, label: 'harbor_boats_rise' },
    { t: 6.0, label: 'dawn_harbor_settled' },
    { t: 10.65, label: 'fold_down_finale' },
  ],
});

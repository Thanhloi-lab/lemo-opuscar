// Deterministic brand logo + contrast-aware 3-state karaoke overlay for Lemo-Opuscar films.
// Staged into <film_dir>/.runtime/overlay.js by studio/prepare_film.py so serve.mjs serves it from /@film/.

async function fetchJSON(url, required = false) {
  try {
    const res = await fetch(url);
    if (!res.ok) {
      if (required) throw new Error(`HTTP ${res.status} loading ${url}`);
      return null;
    }
    return await res.json();
  } catch (err) {
    if (required) throw err;
    return null;
  }
}

function loadImage(url) {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = url;
  });
}

function activeCueAt(cues, t) {
  if (!Array.isArray(cues)) return null;
  for (let i = 0; i < cues.length; i++) {
    const c = cues[i];
    if (t >= c.t0 && t <= c.t1) return c;
  }
  return null;
}

function wordState(word, t) {
  if (t < word.t0) return 'upcoming';
  if (t <= word.t1) return 'active';
  return 'spoken';
}

function roundRectPath(ctx, x, y, w, h, r) {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

async function ensureStudioFonts(autoLoad = true) {
  if (autoLoad && typeof document !== 'undefined' && document.head) {
    const href = '/core/fonts/studio.css';
    if (!document.querySelector(`link[href="${href}"]`)) {
      await new Promise((resolve) => {
        const link = document.createElement('link');
        link.rel = 'stylesheet';
        link.href = href;
        link.onload = () => resolve();
        link.onerror = () => resolve();
        document.head.appendChild(link);
      });
    }
  }
  if (typeof document !== 'undefined' && document.fonts) {
    await document.fonts.ready;
    const pending = [];
    for (const face of document.fonts) {
      if (face.status !== 'loaded') pending.push(face.load().catch(() => {}));
    }
    if (pending.length) await Promise.all(pending);
    await document.fonts.ready;
  }
}

export async function initOverlay(options = {}) {
  await ensureStudioFonts(options.autoLoadStudioFonts !== false);
  const manifest = await fetchJSON(options.manifestUrl || './.runtime/runtime_manifest.json', true);
  const video = (await fetchJSON(options.videoUrl || './video.json', false)) || {};
  const cues = (await fetchJSON(options.cuesUrl || './karaoke_cues.json', false)) || [];

  const logoCfg = manifest.logo || {};
  const subCfg = manifest.subtitle || {};
  const colors = subCfg.colors || {};
  const logoImg = logoCfg.enabled && logoCfg.url ? await loadImage(logoCfg.url) : null;

  const baseH = ((video.format && video.format.size) ? Number(String(video.format.size).split('x')[1]) : 1080) || 1080;

  let domLayer = null;
  let domPill = null;
  let domLogo = null;
  let lastCueId = null;

  function mountDOM(root = document.body) {
    if (domLayer) return domLayer;

    const layer = document.createElement('div');
    layer.id = 'tv-overlay-layer';
    Object.assign(layer.style, {
      position: 'fixed',
      inset: '0',
      pointerEvents: 'none',
      zIndex: '9999',
      fontFamily: options.fontFamily || "'Be Vietnam Pro', 'Inter', 'Segoe UI', sans-serif",
    });

    if (logoCfg.enabled && logoImg) {
      const img = document.createElement('img');
      img.src = logoCfg.url;
      img.alt = 'Channel Logo';
      const scale = window.innerHeight / baseH;
      const hPx = Math.round((logoCfg.height_px || 54) * scale);
      const mx = Math.round((logoCfg.margin_x || 40) * scale);
      const my = Math.round((logoCfg.margin_y || 34) * scale);
      const pos = logoCfg.position || 'top-left';
      Object.assign(img.style, {
        position: 'absolute',
        height: `${hPx}px`,
        width: 'auto',
        opacity: String(logoCfg.opacity ?? 0.92),
        display: 'block',
      });
      if (pos.includes('bottom')) img.style.bottom = `${my}px`;
      else img.style.top = `${my}px`;
      if (pos.includes('right')) img.style.right = `${mx}px`;
      else img.style.left = `${mx}px`;
      layer.appendChild(img);
      domLogo = img;
    }

    const pillWrap = document.createElement('div');
    const isPortrait = window.innerHeight > window.innerWidth;
    Object.assign(pillWrap.style, {
      position: 'absolute',
      left: '50%',
      bottom: isPortrait ? '13%' : '5.5%',
      transform: 'translateX(-50%)',
      maxWidth: isPortrait ? '88%' : '78%',
      display: 'none',
      justifyContent: 'center',
    });

    const pill = document.createElement('div');
    const scale = window.innerHeight / baseH;
    Object.assign(pill.style, {
      background: colors.bg || 'rgba(10, 15, 28, 0.84)',
      border: `1.5px solid ${colors.border || 'rgba(148, 163, 184, 0.28)'}`,
      borderRadius: `${Math.round(16 * scale)}px`,
      padding: `${Math.round(12 * scale)}px ${Math.round(24 * scale)}px`,
      boxShadow: '0 10px 30px rgba(0, 0, 0, 0.35)',
      backdropFilter: 'blur(8px)',
      textAlign: 'center',
      lineHeight: '1.35',
      fontSize: `${Math.round((isPortrait ? 40 : 34) * scale)}px`,
      fontWeight: '700',
      letterSpacing: '0.01em',
    });

    pillWrap.appendChild(pill);
    layer.appendChild(pillWrap);
    root.appendChild(layer);
    domLayer = layer;
    domPill = { wrap: pillWrap, box: pill };
    return layer;
  }

  function updateDOM(t) {
    if (!domPill) return;
    const cue = activeCueAt(cues, t);
    if (!cue) {
      domPill.wrap.style.display = 'none';
      lastCueId = null;
      return;
    }
    domPill.wrap.style.display = 'flex';
    if (lastCueId !== cue.id) {
      domPill.box.innerHTML = '';
      for (let i = 0; i < cue.words.length; i++) {
        const span = document.createElement('span');
        span.textContent = cue.words[i].w;
        span.style.display = 'inline-block';
        span.style.marginRight = i < cue.words.length - 1 ? '0.28em' : '0';
        domPill.box.appendChild(span);
      }
      lastCueId = cue.id;
    }
    const spans = domPill.box.children;
    for (let i = 0; i < cue.words.length; i++) {
      const st = wordState(cue.words[i], t);
      const sp = spans[i];
      if (!sp) continue;
      if (st === 'active') {
        sp.style.color = colors.active || '#FF9900';
        sp.style.transform = 'scale(1.06)';
        sp.style.textShadow = '0 2px 10px rgba(0, 0, 0, 0.45)';
      } else if (st === 'spoken') {
        sp.style.color = colors.spoken || '#FFFFFF';
        sp.style.transform = 'scale(1)';
        sp.style.textShadow = 'none';
      } else {
        sp.style.color = colors.upcoming || '#CBD5E1';
        sp.style.transform = 'scale(1)';
        sp.style.textShadow = 'none';
      }
    }
  }

  function drawCanvas(ctx, t, W = ctx.canvas.width, H = ctx.canvas.height) {
    ctx.save();
    const scale = H / baseH;

    // 1. Brand logo (default top-left)
    if (logoCfg.enabled && logoImg && logoImg.naturalWidth > 0) {
      const lh = (logoCfg.height_px || 54) * scale;
      const lw = lh * (logoImg.naturalWidth / logoImg.naturalHeight);
      const mx = (logoCfg.margin_x || 40) * scale;
      const my = (logoCfg.margin_y || 34) * scale;
      const pos = logoCfg.position || 'top-left';
      const lx = pos.includes('right') ? W - mx - lw : mx;
      const ly = pos.includes('bottom') ? H - my - lh : my;
      ctx.globalAlpha = logoCfg.opacity ?? 0.92;
      ctx.drawImage(logoImg, lx, ly, lw, lh);
      ctx.globalAlpha = 1;
    }

    // 2. Contrast-aware 3-state karaoke subtitles
    const cue = activeCueAt(cues, t);
    if (cue && Array.isArray(cue.words) && cue.words.length > 0) {
      const isPortrait = H > W;
      const fontPx = Math.round((isPortrait ? 40 : 34) * scale);
      const lineH = fontPx * 1.35;
      const padX = 24 * scale;
      const padY = 12 * scale;
      const maxTextW = W * (isPortrait ? 0.84 : 0.74);
      const fontFamily = options.fontFamily || "'Be Vietnam Pro', 'Inter', 'Segoe UI', sans-serif";
      ctx.font = `700 ${fontPx}px ${fontFamily}`;
      const spaceW = ctx.measureText(' ').width * 1.05;

      // Wrap words into <= 2 lines
      const lines = [[]];
      let lineW = 0;
      for (const word of cue.words) {
        const ww = ctx.measureText(word.w).width;
        if (lines[lines.length - 1].length > 0 && lineW + spaceW + ww > maxTextW) {
          lines.push([]);
          lineW = 0;
        }
        lines[lines.length - 1].push({ word, width: ww });
        lineW += (lines[lines.length - 1].length > 1 ? spaceW : 0) + ww;
      }

      const lineWidths = lines.map((ln) =>
        ln.reduce((acc, item, idx) => acc + item.width + (idx > 0 ? spaceW : 0), 0)
      );
      const boxW = Math.max(...lineWidths) + padX * 2;
      const boxH = lines.length * lineH + padY * 2;
      const bx = (W - boxW) / 2;
      const bottomOffset = H * (isPortrait ? 0.13 : 0.055);
      const by = H - bottomOffset - boxH;

      roundRectPath(ctx, bx, by, boxW, boxH, 16 * scale);
      ctx.fillStyle = colors.bg || 'rgba(10, 15, 28, 0.84)';
      ctx.fill();
      ctx.lineWidth = Math.max(1, 1.5 * scale);
      ctx.strokeStyle = colors.border || 'rgba(148, 163, 184, 0.28)';
      ctx.stroke();

      ctx.textBaseline = 'middle';
      ctx.textAlign = 'left';

      for (let li = 0; li < lines.length; li++) {
        const ln = lines[li];
        let cx = (W - lineWidths[li]) / 2;
        const cy = by + padY + lineH * (li + 0.5);
        for (const item of ln) {
          const st = wordState(item.word, t);
          ctx.save();
          ctx.translate(cx + item.width / 2, cy);
          if (st === 'active') {
            ctx.scale(1.06, 1.06);
            ctx.fillStyle = colors.active || '#FF9900';
          } else if (st === 'spoken') {
            ctx.fillStyle = colors.spoken || '#FFFFFF';
          } else {
            ctx.fillStyle = colors.upcoming || '#CBD5E1';
          }
          ctx.fillText(item.word.w, -item.width / 2, 0);
          ctx.restore();
          cx += item.width + spaceW;
        }
      }
    }

    ctx.restore();
  }

  return {
    ready: true,
    manifest,
    video,
    cues,
    logoImg,
    mountDOM,
    updateDOM,
    drawCanvas,
  };
}

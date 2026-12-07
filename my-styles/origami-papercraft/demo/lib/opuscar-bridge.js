// Lemo-Opuscar deterministic render & Studio overlay bridge for xikhar/papercraft 3D scenes.
// Adapts window.__papercraft (restart / step / renderAudio) to Lemo-Opuscar's window.READY, window.DUR,
// window.FPS, window.EVENTS, and seekable window.render(t) contract used by core/render/{still,video,events}.mjs.

/**
 * Attach the Lemo-Opuscar deterministic render bridge to an already-started papercraft 3D harness.
 * Call immediately after `H.start()` in `scene.js`.
 */
export async function attachOpuscarBridge({
  duration = 12,
  fps = 24,
  events = [],
  overlay = false,
  overlayOptions = {},
  onBeforeRender = null,
  onAfterRender = null,
  stepFps = 60,
} = {}) {
  const pc = window.__papercraft;
  if (!pc) {
    throw new Error('opuscar-bridge: window.__papercraft is missing — call H.start() before attachOpuscarBridge().');
  }

  const q = new URLSearchParams(location.search);
  const live = q.has('live');
  const wantOverlay = overlay || q.has('overlay');

  window.DUR = duration;
  window.FPS = fps;
  window.EVENTS = events;

  let overlayApi = null;
  if (wantOverlay) {
    const mod = await import(new URL('./.runtime/overlay.js', location.href).href);
    overlayApi = await mod.initOverlay(overlayOptions);
    overlayApi.mountDOM(document.body);
  }

  let curT = 0;
  let initialized = false;

  if (!live) {
    pc.restart();
    pc.step(0, stepFps);
    initialized = true;
    curT = pc.time || 0;
  }

  window.render = (t) => {
    const targetT = Math.max(0, Number(t) || 0);
    if (!initialized || targetT < curT - 1e-5) {
      pc.restart();
      curT = 0;
      initialized = true;
    }

    if (typeof onBeforeRender === 'function') {
      onBeforeRender(targetT, pc);
    }

    const dt = targetT - curT;
    if (dt > 1e-6) {
      pc.step(dt, stepFps);
      curT = pc.time;
    } else if (targetT === 0) {
      pc.step(0, stepFps);
      curT = pc.time;
    }

    if (overlayApi) {
      overlayApi.updateDOM(targetT);
    }
    if (typeof onAfterRender === 'function') {
      onAfterRender(targetT, pc);
    }
    return curT;
  };

  if (document.fonts?.ready) {
    try {
      await document.fonts.ready;
    } catch {
      // Ignore font readiness rejections; fallback fonts remain active.
    }
  }

  window.READY = true;
  return { pc, overlay: overlayApi };
}

/**
 * Render offline procedural paper foley + optional felt-piano score to base64 16-bit WAV strings.
 * Can be called from Playwright or browser console when building Studio `mix.py` / `mux.sh` audio stems.
 */
export async function exportAudioB64(durationSec, opts = {}) {
  const pc = window.__papercraft;
  if (!pc || typeof pc.renderAudio !== 'function') {
    throw new Error('opuscar-bridge: __papercraft.renderAudio is unavailable.');
  }
  pc.restart();
  pc.step(durationSec, opts.stepFps || 60);
  return await pc.renderAudio(durationSec, opts);
}

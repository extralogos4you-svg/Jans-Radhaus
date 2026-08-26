/**
 * Frame-Stage: Scroll-Cinema-Engine.
 *
 * Regel Nr. 1: niemals video.currentTime scrubben. Clips werden einmal
 * unsichtbar abgespielt, jeder Frame per requestVideoFrameCallback nach
 * WebP-Blob -> Image gecapturt, in IndexedDB gecacht und danach nur noch
 * auf ein Vollbild-Canvas gemalt. Kein Decoding waehrend des Scrollens.
 *
 * Sind keine Clips hinterlegt, scrubbt die Engine stattdessen eine
 * Kamerafahrt ueber die echten Studioaufnahmen in assets/ (renderShots) -
 * gleiche Scroll-Mechanik, nur mit Stills statt Footage.
 */
import { RADHAUS_ASSETS } from './radhaus-assets.js';

(function () {
  'use strict';

  const ASSETS = RADHAUS_ASSETS;
  const canvas = document.getElementById('stage');
  const ctx = canvas.getContext('2d', { alpha: false });
  const isMobile = window.matchMedia('(max-width: 900px)').matches;

  let frames = [];        // gecapturte Frames (Image), sonst leer
  let progress = 0;       // 0..1 ueber die gesamte Timeline
  let rendered = -1;
  let dpr = Math.min(window.devicePixelRatio || 1, 2);

  /* ---------------------------------------------------------- Canvas */

  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.floor(window.innerWidth * dpr);
    canvas.height = Math.floor(window.innerHeight * dpr);
    canvas.style.width = window.innerWidth + 'px';
    canvas.style.height = window.innerHeight + 'px';
    rendered = -1;
    paint();
  }

  /* ------------------------------------------------- IndexedDB Cache */

  function idb(mode, fn) {
    return new Promise((resolve) => {
      const open = indexedDB.open('radhaus-frames', 1);
      open.onupgradeneeded = () => open.result.createObjectStore('clips');
      open.onerror = () => resolve(null);
      open.onsuccess = () => {
        const db = open.result;
        const store = db.transaction('clips', mode).objectStore('clips');
        fn(store, resolve);
      };
    });
  }

  const cacheGet = (key) =>
    idb('readonly', (store, resolve) => {
      const req = store.get(key);
      req.onsuccess = () => resolve(req.result || null);
      req.onerror = () => resolve(null);
    });

  const cachePut = (key, value) =>
    idb('readwrite', (store, resolve) => {
      store.put(value, key);
      resolve(true);
    });

  /* ---------------------------------------------------- Frame-Capture */

  function captureClip(src) {
    return new Promise((resolve) => {
      const video = document.createElement('video');
      video.src = src;
      video.muted = true;
      video.playsInline = true;
      video.crossOrigin = 'anonymous';

      const grabber = document.createElement('canvas');
      const gctx = grabber.getContext('2d');
      const out = [];

      const step = () => {
        if (!grabber.width && video.videoWidth) {
          // Capture-Canvas MUSS aus videoWidth kommen, sonst 300x150 -> unscharf
          grabber.width = video.videoWidth;
          grabber.height = video.videoHeight;
        }
        gctx.drawImage(video, 0, 0, grabber.width, grabber.height);
        grabber.toBlob((blob) => out.push(blob), 'image/webp', 0.86);
        if (!video.ended) video.requestVideoFrameCallback(step);
      };

      video.onended = () => resolve(out);
      video.onerror = () => resolve([]);
      video.oncanplay = () => {
        if ('requestVideoFrameCallback' in video) video.requestVideoFrameCallback(step);
        video.play().catch(() => resolve([]));
      };
    });
  }

  function toImage(blob) {
    return new Promise((resolve) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.src = URL.createObjectURL(blob);
    });
  }

  async function loadTimeline() {
    const segments = ASSETS.timeline.filter((s) => s.url || s.reverse);
    const loaded = [];
    for (const seg of segments) {
      const src = (!isMobile && seg.url4K) || seg.url;
      if (seg.reverse && !src) {
        // Rueckwaerts-Segment ohne eigene Quelle: letzten Clip spiegeln
        const prev = loaded[loaded.length - 1];
        if (prev) loaded.push(prev.slice().reverse());
        continue;
      }
      if (!src) continue;
      let blobs = await cacheGet(ASSETS.cacheKey + ':' + src);
      if (!blobs) {
        blobs = await captureClip(src);
        if (blobs.length) await cachePut(ASSETS.cacheKey + ':' + src, blobs);
      }
      const imgs = await Promise.all(blobs.map(toImage));
      loaded.push(seg.reverse ? imgs.reverse() : imgs);
    }
    frames = loaded.flat();
    rendered = -1;
    paint();
  }

  /* -------------------------------- Foto-Fallback (echte Aufnahmen) */

  const clamp01 = (t) => Math.max(0, Math.min(1, t));
  const easeInOut = (t) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);

  // Keyframes der Kamerafahrt ueber echte Studioaufnahmen.
  // in/out = Sichtbarkeitsfenster im Scrollverlauf, zoom/pan = Kamerabewegung.
  const SHOTS = [
    { src: '/assets/hero-00.jpg', in: 0.00, out: 0.30, zoom: [1.16, 1.02], pan: [0.02, -0.01] },
    { src: '/assets/hero-01.jpg', in: 0.27, out: 0.58, zoom: [1.04, 1.14], pan: [-0.02, 0.03] },
    { src: '/assets/hero-02.jpg', in: 0.55, out: 0.80, zoom: [1.06, 1.18], pan: [0.03, -0.03] },
    { src: '/assets/hero-03.jpg', in: 0.77, out: 1.00, zoom: [1.02, 1.22], pan: [0.0, 0.04] },
  ];
  const FADE = 0.03; // kurze Blende, damit nie zwei Aufnahmen lange uebereinander liegen

  const shots = SHOTS.map((s) => {
    const img = new Image();
    img.decoding = 'async';
    img.src = s.src;
    img.onload = () => { rendered = -1; paint(); };
    return Object.assign({ img }, s);
  });

  // Querformat: formatfuellend. Hochformat: das Rad wird komplett gezeigt und
  // in die obere Bildhaelfte gesetzt, damit die Copy darunter Platz hat.
  function drawCover(g, img, w, h, zoom, panX, panY, alpha) {
    const portrait = h > w;
    const base = portrait
      ? Math.min(w / img.width, (h * 0.62) / img.height) * zoom
      : Math.max(w / img.width, h / img.height) * zoom;
    const dw = img.width * base;
    const dh = img.height * base;
    const cy = portrait ? h * 0.34 : h / 2;

    g.globalAlpha = alpha;
    g.drawImage(img, (w - dw) / 2 + panX * w, cy - dh / 2 + panY * h, dw, dh);
    g.globalAlpha = 1;
  }

  function renderShots(g, w, h, p) {
    g.fillStyle = '#050506';
    g.fillRect(0, 0, w, h);

    for (const shot of shots) {
      if (!shot.img.complete || !shot.img.naturalWidth) continue;
      const span = shot.out - shot.in;
      const local = (p - shot.in) / span;
      if (p < shot.in || p > shot.out) continue;

      // Nur an den Fenstergrenzen kurz ueberblenden
      const first = shot === shots[0];
      const last = shot === shots[shots.length - 1];
      let alpha = 1;
      if (!first) alpha = Math.min(alpha, clamp01((p - shot.in) / FADE));
      if (!last) alpha = Math.min(alpha, clamp01((shot.out - p) / FADE));
      if (p < shot.in || p > shot.out) alpha = 0;
      if (alpha <= 0.001) continue;

      const t = easeInOut(clamp01(local));
      const zoom = shot.zoom[0] + (shot.zoom[1] - shot.zoom[0]) * t;
      drawCover(g, shot.img, w, h, zoom, shot.pan[0] * t, shot.pan[1] * t, alpha);
    }

    // Kanten abdunkeln, das Rad hell lassen
    const cy = h > w ? h * 0.34 : h / 2;
    const vig = g.createRadialGradient(w / 2, cy, Math.min(w, h) * 0.22, w / 2, cy, Math.max(w, h) * 0.72);
    vig.addColorStop(0, 'rgba(0,0,0,0)');
    vig.addColorStop(1, 'rgba(0,0,0,0.82)');
    g.fillStyle = vig;
    g.fillRect(0, 0, w, h);
  }


  /* ------------------------------------------------------------ Paint */

  function paint() {
    const w = canvas.width;
    const h = canvas.height;
    if (frames.length) {
      const i = Math.min(frames.length - 1, Math.round(progress * (frames.length - 1)));
      if (i === rendered) return;
      rendered = i;
      const img = frames[i];
      const s = Math.max(w / img.width, h / img.height);
      const dw = img.width * s;
      const dh = img.height * s;
      ctx.drawImage(img, (w - dw) / 2, (h - dh) / 2, dw, dh);
      return;
    }
    renderShots(ctx, w, h, progress);
  }

  /* ----------------------------------------------------------- Scroll */

  const track = document.getElementById('scroll-track');
  let target = 0;
  let current = 0;

  function onScroll() {
    const rect = track.getBoundingClientRect();
    const total = track.offsetHeight - window.innerHeight;
    target = clamp01(total > 0 ? -rect.top / total : 0);
    document.body.classList.toggle('past-hero', target > 0.02);
  }

  function loop() {
    current += (target - current) * 0.12;
    if (Math.abs(target - current) < 0.0002) current = target;
    if (current !== progress) {
      progress = current;
      paint();
    }
    requestAnimationFrame(loop);
  }

  window.addEventListener('resize', resize);
  window.addEventListener('scroll', onScroll, { passive: true });
  resize();
  onScroll();
  loop();
  loadTimeline();
})();

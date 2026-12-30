(() => {
  'use strict';

  const root = document.documentElement;
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  if (reduceMotion.matches) {
    root.classList.add('reduced');
    return;
  }

  const canvas = document.getElementById('film');
  const scrolly = document.getElementById('scrolly');
  const loader = document.getElementById('loader');
  const loaderFill = document.getElementById('loader-fill');
  const loaderPct = document.getElementById('loader-pct');
  const timecode = document.getElementById('timecode');
  const railFill = document.getElementById('rail-fill');
  const hint = document.getElementById('hint');
  const chapterEls = Array.from(document.querySelectorAll('.chapter'));
  const railLinks = Array.from(document.querySelectorAll('[data-jump]'));
  if (!canvas || !scrolly) return;

  const ctx = canvas.getContext('2d', { alpha: false });
  const FPS = 24;
  const N = 721;
  const LAST = N - 1;
  const DURATION = 30.04;
  const RAMP = 0.03;

  const SEGMENTS = [
    [0.00, 0.14, 0.00, 1.60],
    [0.14, 0.22, 1.60, 1.60],
    [0.22, 0.36, 1.60, 4.60],
    [0.36, 0.46, 4.60, 4.60],
    [0.46, 0.56, 4.60, 10.00],
    [0.56, 0.68, 10.00, 14.80],
    [0.68, 0.78, 14.80, 14.80],
    [0.78, 0.92, 14.80, 29.96],
    [0.92, 1.00, 29.96, 29.96],
  ];
  const HOLDS = [[0.14, 0.22], [0.36, 0.46], [0.68, 0.78], [0.92, 1.00]];

  const small = () => window.innerWidth < 760 ||
    (navigator.connection && navigator.connection.saveData);
  let tier = small() ? 'frames-mobile' : 'frames';
  let frameW = small() ? 1280 : 1600;
  let frameH = small() ? 720 : 900;
  const frames = Array.from({ length: N }, () => new Image());

  const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);

  function timeAt(p) {
    for (const [a, b, t0, t1] of SEGMENTS) {
      if (p <= b || b === 1) {
        if (t0 === t1) return t0;
        const u = clamp((p - a) / (b - a), 0, 1);
        const e = u * u * (3 - 2 * u);
        return t0 + (t1 - t0) * e;
      }
    }
    return SEGMENTS[SEGMENTS.length - 1][3];
  }

  function scrollSpan() {
    return Math.max(1, scrolly.offsetHeight - window.innerHeight);
  }

  let target = 0;
  let current = 0;
  let drawnKey = '';
  let ready = false;

  const isReady = (img) => !!(img && img.complete && img.naturalWidth);

  function readScroll() {
    target = clamp(window.scrollY / scrollSpan(), 0, 1);
  }

  function resize() {
    const portrait = window.innerWidth < window.innerHeight;
    const k = portrait
      ? Math.min(window.devicePixelRatio || 1, frameW / window.innerWidth)
      : Math.min(window.devicePixelRatio || 1, frameW / window.innerWidth, frameH / window.innerHeight);
    canvas.width = Math.max(1, Math.round(window.innerWidth * k));
    canvas.height = Math.max(1, Math.round(window.innerHeight * k));
    drawnKey = '';
  }

  function paint(img, alpha) {
    const cw = canvas.width;
    const ch = canvas.height;
    const portrait = cw < ch;
    const scale = portrait
      ? cw / img.naturalWidth
      : Math.max(cw / img.naturalWidth, ch / img.naturalHeight);
    const dw = img.naturalWidth * scale;
    const dh = img.naturalHeight * scale;
    ctx.globalAlpha = alpha;
    ctx.drawImage(img, (cw - dw) / 2, (ch - dh) / 2, dw, dh);
    ctx.globalAlpha = 1;
  }

  function draw(t) {
    const pos = clamp(t * FPS, 0, LAST);
    const i0 = Math.floor(pos);
    const i1 = Math.min(i0 + 1, LAST);
    const mix = pos - i0;
    const blend = mix > 0.001 && i1 !== i0;
    const baseReady = isReady(frames[i0]);
    const nextReady = blend && isReady(frames[i1]);
    const key = `${i0}:${blend ? Math.round(mix * 1000) : 0}:${baseReady ? 1 : 0}:${nextReady ? 1 : 0}`;
    if (key === drawnKey) return;

    let base = baseReady ? frames[i0] : null;
    if (!base) {
      for (let d = 1; d < N; d++) {
        const lo = i0 - d;
        if (lo >= 0 && isReady(frames[lo])) { base = frames[lo]; break; }
        const hi = i0 + d;
        if (hi < N && isReady(frames[hi])) { base = frames[hi]; break; }
      }
    }
    if (!base) return;

    ctx.fillStyle = '#050506';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    paint(base, 1);
    if (baseReady && nextReady) paint(frames[i1], mix);
    drawnKey = key;
    if (!ready) root.classList.add('playing');
  }

  function updateOverlay(p, t) {
    timecode.textContent = `${t.toFixed(2).padStart(5, '0')} / ${DURATION.toFixed(2)} s`;
    railFill.style.height = `${(p * 100).toFixed(2)}%`;
    hint.style.opacity = clamp(1 - p / 0.03, 0, 1).toFixed(3);

    let active = -1;
    let best = 0;
    const mobile = window.innerWidth <= 900;

    chapterEls.forEach((el, i) => {
      const [h0, h1] = HOLDS[i];
      let o = 0;
      if (p >= h0 - RAMP && p < h0) o = (p - (h0 - RAMP)) / RAMP;
      else if (p >= h0 && p <= h1) o = 1;
      else if (p > h1 && i < HOLDS.length - 1 && p < h1 + RAMP) o = 1 - (p - h1) / RAMP;
      o = clamp(o, 0, 1);
      if (o > best) { best = o; active = i; }

      el.style.opacity = o.toFixed(3);
      const dy = (1 - o) * 16;
      el.style.transform = mobile
        ? `translateY(${dy.toFixed(1)}px)`
        : `translateY(calc(-50% + ${dy.toFixed(1)}px))`;
      el.style.pointerEvents = o > 0.5 ? 'auto' : 'none';
    });

    railLinks.forEach((a, i) => a.classList.toggle('active', i === active));
  }

  let lastFrameTime = 0;

  function tick(now) {
    const dt = lastFrameTime ? Math.min((now - lastFrameTime) / 1000, 0.1) : 1 / 60;
    lastFrameTime = now;
    if (!document.hidden) {
      current += (target - current) * (1 - Math.pow(0.84, dt * 60));
      if (Math.abs(target - current) < 0.00005) current = target;
      const t = timeAt(current);
      draw(t);
      updateOverlay(current, t);
    }
    requestAnimationFrame(tick);
  }

  let loading = false;
  async function preload() {
    if (loading) return;
    loading = true;
    const dir = tier;
    let next = 0;
    let done = 0;
    const srcFor = (i) => `${dir}/frame_${String(i).padStart(3, '0')}.webp`;

    async function worker() {
      while (next < N) {
        const i = next++;
        const img = frames[i];
        const src = srcFor(i);
        try {
          img.src = src;
          if (img.decode) await img.decode();
          else await new Promise((resolve, reject) => {
            img.onload = resolve;
            img.onerror = reject;
          });
        } catch (_) {
          await new Promise((resolve) => {
            img.onerror = resolve;
            img.onload = resolve;
            img.src = src;
          });
        }
        done++;
        if (done % 6 === 0 || done === N) {
          const pct = Math.round((done / N) * 100);
          loaderFill.style.width = `${pct}%`;
          loaderPct.textContent = `${pct}%`;
        }
        if (done === N) {
          ready = true;
          loader.classList.add('done');
        }
      }
    }
    await Promise.all(Array.from({ length: 10 }, worker));
    loading = false;
    if (tier !== dir) preload();
  }

  railLinks.forEach((a) => {
    a.addEventListener('click', (e) => {
      e.preventDefault();
      const i = Number(a.dataset.jump);
      const center = (HOLDS[i][0] + HOLDS[i][1]) / 2;
      window.scrollTo({ top: center * scrollSpan(), behavior: 'smooth' });
    });
  });

  const replay = document.getElementById('replay');
  if (replay) {
    replay.addEventListener('click', () => window.scrollTo({ top: 0, behavior: 'smooth' }));
  }

  window.addEventListener('scroll', readScroll, { passive: true });
  window.addEventListener('resize', () => {
    const nextTier = small() ? 'frames-mobile' : 'frames';
    if (nextTier !== tier) {
      tier = nextTier;
      frameW = small() ? 1280 : 1600;
      frameH = small() ? 720 : 900;
      preload();
    }
    resize();
    readScroll();
  });

  const poster = document.getElementById('poster');
  if (poster) poster.addEventListener('load', () => { drawnKey = ''; });

  resize();
  readScroll();
  updateOverlay(current, timeAt(current));
  requestAnimationFrame(tick);
  preload();
})();

import {
  ROLE_SLIDES,
  TECH_STACK_NODES,
  SECTION_THEMES,
  PROJECTS,
  MEDIA_SHOWCASE,
  CONTACT_COOLDOWN_MS,
  CONTACT_TIMEOUT_MS,
  CONTACT_WORKER_ENDPOINT,
  MAX_CONTACT_MESSAGE_LENGTH,
  filterProjects,
  getProjectById,
  computeActiveSectionId,
  getInquiryPlaceholder,
  buildInquiryPayload,
  validateContactField,
  validateInquiryFields,
  resolveInquiryFromSearch,
  submitInquiryRequest,
  moveBoardMatrix,
  isBoardGameOver,
} from './portfolio-logic.js';
import { initMascot } from './mascot.js';

const FORM_ENDPOINT = CONTACT_WORKER_ENDPOINT;

document.addEventListener('DOMContentLoaded', () => {
  const body = document.body;
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;

  // Keep the photo's facial shading in the density of a monochrome particle portrait.
  const portraitCanvas = document.getElementById('point-portrait');
  if (portraitCanvas) {
    const portrait = portraitCanvas.parentElement;
    const hero = portrait.closest('.point-hero');
    const heading = hero.querySelector('.point-hero-heading');
    const lettering = document.createElement('canvas');
    lettering.width = 340;
    lettering.height = 44;
    const letteringContext = lettering.getContext('2d');
    if (letteringContext) {
      letteringContext.font = '38px Consolas, monospace';
      letteringContext.textBaseline = 'middle';
      letteringContext.textAlign = 'center';
      letteringContext.fillStyle = '#c3c7d2';
      letteringContext.fillText(heading.textContent, 170, 24, 338);
      heading.replaceChildren(lettering);
    }
    const image = new Image();
    image.onload = () => {
      const gridSize = 132;
      const spacing = 6;
      const canvasSize = gridSize * spacing;
      const focalLength = canvasSize * 1.35;
      const overscan = canvasSize / 4;
      const sample = document.createElement('canvas');
      sample.width = gridSize;
      sample.height = gridSize;
      const source = sample.getContext('2d', { willReadFrequently: true });
      const ctx = portraitCanvas.getContext('2d');
      if (!source || !ctx) return;
      source.drawImage(image, 0, 0, gridSize, gridSize);
      const pixels = source.getImageData(0, 0, gridSize, gridSize).data;
      const points = [];
      const clamp01 = (value) => Math.max(0, Math.min(1, value));
      const addPoint = (x, y, z, size, opacity, tint, normalX, normalZ) => {
        const scatterAngle = Math.atan2(y, x) + (Math.random() - .5) * 1.45;
        const scatterDistance = canvasSize * (.14 + Math.random() * .48);
        points.push({
          x, y, z, size, opacity, tint, normalX, normalZ,
          thickness: 2 + Math.random() * 6,
          phase: Math.random() * Math.PI * 2,
          scatterX: Math.cos(scatterAngle) * scatterDistance,
          scatterY: Math.sin(scatterAngle) * scatterDistance - canvasSize * .07,
          scatterZ: (Math.random() - .5) * canvasSize * .56,
        });
      };

      // The reference is front-facing, so model the rear skull and nape as a rounded shell.
      for (let row = .13; row < .86; row += .008) {
        const height = (row - .455) / .325;
        const skull = Math.sqrt(Math.max(0, 1 - height ** 2));
        const width = Math.max(.252 * skull, row > .61 ? .105 : 0);
        const depth = Math.max(.29 * skull, row > .61 ? .082 : 0);
        const samples = Math.ceil(width * 250);
        for (let i = 0; i < samples; i++) {
          const angle = ((i + Math.random()) / samples - .5) * Math.PI;
          const side = Math.sin(angle);
          const back = Math.cos(angle);
          const isHair = row < .58 + back * .076;
          const shade = isHair ? .59 : .46;
          addPoint(side * width * canvasSize, (row - .54) * canvasSize,
            (-.112 - back * depth) * canvasSize,
            3.2 + Math.random() * 2.1, shade + Math.random() * .29,
            row + side * .2 < .47 ? 0 : 1, side, -back);
        }
      }

      // Continue the shoulders around the nape so the jacket also has volume in profile.
      for (let row = .77; row < 1; row += .009) {
        const width = Math.min(.47, .11 + (row - .77) * 1.94);
        const samples = Math.ceil(width * 160);
        for (let i = 0; i < samples; i++) {
          const angle = ((i + Math.random()) / samples - .5) * Math.PI;
          const side = Math.sin(angle);
          const back = Math.cos(angle);
          addPoint(side * width * canvasSize, (row - .54) * canvasSize,
            (-.085 - back * (.075 + (row - .77) * .36)) * canvasSize,
            3.5 + Math.random() * 1.7, (.49 + Math.random() * .25) * clamp01((1 - row) / .085),
            2, side, -back);
        }
      }

      for (let y = 0; y < gridSize; y++) {
        for (let x = 0; x < gridSize; x++) {
          const i = (y * gridSize + x) * 4;
          const red = pixels[i];
          const green = pixels[i + 1];
          const blue = pixels[i + 2];
          if (Math.min(red, green, blue) > 229) continue;
          const light = (0.2126 * red + 0.7152 * green + 0.0722 * blue) / 255;
          const u = (x + .5 + (Math.random() - .5) * .9) / gridSize - .5;
          const v = (y + .5 + (Math.random() - .5) * .9) / gridSize - .54;
          const row = v + .54;
          // The jaw narrows toward the chin, while the jacket extends to the sides.
          const jawWidth = Math.max(.11, .255 - Math.max(0, row - .63) * .64);
          const isHead = row < .815 && (row < .64 || Math.abs(u) < jawWidth);
          const hair = clamp01((.43 - row) / .09);
          const shade = Math.pow(light, .82);
          const opacity = isHead
            ? Math.min(1, .16 + .95 * shade + .24 * hair)
            : (.22 + shade * .48) * clamp01((1 - row) / .105);
          // Approximate the head and nose depth using the framing of the source portrait.
          const headDepth = .25 * Math.sqrt(Math.max(0, 1 - (u / .27) ** 2 - (v / .39) ** 2));
          const noseDepth = .066 * Math.exp(-((u / .043) ** 2) - (((v - .056) / .076) ** 2));
          const jacketDepth = .115 * Math.sqrt(Math.max(0, 1 - (u / .48) ** 2));
          const depth = (isHead ? headDepth + noseDepth - .125 : jacketDepth - .085) * canvasSize;
          const restScale = 1 - depth / focalLength;
          const surfaceX = Math.max(-.97, Math.min(.97, u / (isHead ? jawWidth : .48)));
          const tint = isHead ? Number(u + v * .4 > 0) : shade > .47 ? 3 : 2;
          addPoint(u * canvasSize * restScale, v * canvasSize * restScale, depth,
            (2.65 + shade * 2.25 + hair * Number(isHead) * .85 + Math.random() * .9) * restScale,
            opacity, tint, surfaceX, Math.sqrt(1 - surfaceX ** 2));
        }
      }

      // Cache the gradient once per palette entry so each particle takes one draw call.
      const makeGlow = ([core, halo]) => {
        const sprite = document.createElement('canvas');
        sprite.width = sprite.height = 32;
        const brush = sprite.getContext('2d');
        const gradient = brush.createRadialGradient(16, 16, 0, 16, 16, 16);
        gradient.addColorStop(0, core);
        gradient.addColorStop(.29, core);
        gradient.addColorStop(.44, `${halo}50`);
        gradient.addColorStop(.7, `${halo}10`);
        gradient.addColorStop(1, `${halo}00`);
        brush.fillStyle = gradient;
        brush.fillRect(0, 0, 32, 32);
        return sprite;
      };
      const darkGlows = [
        ['#ffffff', '#e6e3ef'], ['#f3f1f8', '#dad8e7'],
        ['#888998', '#c1bfce'], ['#d8d6df', '#eeedf2'],
      ].map(makeGlow);
      const lightGlows = [
        ['#233d69', '#498ef5'], ['#332b62', '#9165df'],
        ['#56779d', '#6599e6'], ['#3d577e', '#7c8fe8'],
      ].map(makeGlow);
      portraitCanvas.width = canvasSize + overscan * 2;
      portraitCanvas.height = portraitCanvas.width;
      portraitCanvas.parentElement.classList.add('has-points');
      let frame = 0;
      let visible = true;
      let lastDraw = -Infinity;
      let yaw = 0;
      let pitch = 0;
      let targetYaw = 0;
      let targetPitch = 0;
      let ripple = 0;
      let targetRipple = 0;
      let pointerX = 0;
      let pointerY = 0;
      let dragStart = null;
      let breakup = 0;
      const setView = (event) => {
        const bounds = portrait.getBoundingClientRect();
        const x = (event.clientX - bounds.left) / bounds.width - .5;
        const y = (event.clientY - bounds.top) / bounds.height - .54;
        if (dragStart && event.pointerId !== dragStart.id) return;
        targetYaw = dragStart
          ? dragStart.yaw + (event.clientX - dragStart.x) / bounds.width * Math.PI * 2
          : Math.max(-.22, Math.min(.22, x * .65));
        targetPitch = Math.max(-.26, Math.min(.26, y * 1.25));
        pointerX = x * canvasSize;
        pointerY = y * canvasSize;
        targetRipple = Math.abs(x) <= .5 && Math.abs(y) <= .55 ? 1 : 0;
      };
      const resetView = () => {
        if (dragStart) return;
        targetYaw = 0;
        targetPitch = 0;
        targetRipple = 0;
      };
      if (!reducedMotion) {
        hero.addEventListener('pointermove', (event) => {
          if (event.pointerType === 'mouse' || portrait.hasPointerCapture(event.pointerId)) setView(event);
        });
        hero.addEventListener('pointerleave', resetView);
        portrait.addEventListener('pointerdown', (event) => {
          if (event.button !== 0 || dragStart) return;
          dragStart = { id: event.pointerId, x: event.clientX, yaw: targetYaw };
          portrait.setPointerCapture(event.pointerId);
          setView(event);
        });
        portrait.addEventListener('lostpointercapture', (event) => {
          if (dragStart?.id !== event.pointerId) return;
          const normalized = Math.atan2(Math.sin(targetYaw), Math.cos(targetYaw));
          yaw += normalized - targetYaw;
          targetYaw = normalized;
          targetRipple = 0;
          dragStart = null;
        });
      }
      const draw = (time = 0) => {
        if (!reducedMotion && visible) frame = requestAnimationFrame(draw);
        if (time - lastDraw < 1000 / 30) return;
        lastDraw = time;
        yaw += (targetYaw - yaw) * .14;
        pitch += (targetPitch - pitch) * .14;
        ripple += (targetRipple - ripple) * .14;
        const scrollProgress = reducedMotion ? 0 : Math.max(0, Math.min(1,
          (window.scrollY - 20) / Math.min(hero.offsetHeight * .58, 430)));
        const targetBreakup = scrollProgress ** 2 * (3 - 2 * scrollProgress);
        breakup += (targetBreakup - breakup) * .18;
        const glows = body.classList.contains('light-mode') ? lightGlows : darkGlows;
        const cosYaw = Math.cos(yaw);
        const sinYaw = Math.sin(yaw);
        const cosPitch = Math.cos(pitch);
        const sinPitch = Math.sin(pitch);
        ctx.clearRect(0, 0, portraitCanvas.width, portraitCanvas.height);
        for (const p of points) {
          const facing = p.normalZ * cosYaw - p.normalX * sinYaw;
          const surfaceVisibility = clamp01((facing + .14) / .44);
          const alpha = p.opacity * Math.max(surfaceVisibility, breakup) * (1 - breakup * .94);
          if (alpha < .015) continue;
          // Each point moves through depth as the pointer passes across the surface.
          const distance = Math.hypot(p.x - pointerX, p.y - pointerY);
          const influence = Math.max(0, 1 - distance / (canvasSize * .22));
          const drift = reducedMotion ? 0 : Math.sin(time * .0024 + p.phase) * p.thickness;
          const lift = influence * influence * ripple * (18 + drift * 3);
          const particleDepth = p.z + drift + lift + p.scatterZ * breakup;
          const x = p.x * cosYaw + particleDepth * sinYaw;
          const depth = particleDepth * cosYaw - p.x * sinYaw;
          const y = p.y * cosPitch - depth * sinPitch;
          const z = depth * cosPitch + p.y * sinPitch;
          const perspective = focalLength / (focalLength - z);
          const radius = p.size * perspective * 1.02;
          const screenX = overscan + canvasSize * .5 + x * perspective + p.scatterX * breakup;
          const screenY = overscan + canvasSize * .54 + y * perspective + p.scatterY * breakup;
          ctx.globalAlpha = alpha;
          ctx.drawImage(glows[p.tint], screenX - radius, screenY - radius, radius * 2, radius * 2);
        }
        ctx.globalAlpha = 1;
      };
      if (!reducedMotion && 'IntersectionObserver' in window) {
        const observer = new IntersectionObserver(([entry]) => {
          visible = entry.isIntersecting;
          cancelAnimationFrame(frame);
          if (visible) frame = requestAnimationFrame(draw);
        });
        observer.observe(hero);
      }
      draw();
      if (reducedMotion) {
        new MutationObserver(() => draw(performance.now())).observe(body, {
          attributes: true,
          attributeFilter: ['class'],
        });
      }
    };
    image.src = './profile.jpg';
  }

  // Helper: Clean failsafe handler when images finish loading or fail
  const wireMediaFrame = (container) => {
    if (!container) return;
    const img = container.querySelector('img');
    if (!img) return;
    container.classList.remove('is-loading');
    const syncState = () => {
      container.classList.remove('is-loading');
      if (img.complete && img.naturalWidth === 0 && img.getAttribute('src')) {
        container.classList.add('is-broken');
      } else {
        container.classList.remove('is-broken');
      }
    };
    if (img.complete) {
      syncState();
      return;
    }
    img.addEventListener('load', syncState, { once: true });
    img.addEventListener('error', syncState, { once: true });
  };

  for (const frame of document.querySelectorAll('.media-frame')) {
    wireMediaFrame(frame);
  }

  // =======================================================================
  // 0. CALM SELECTIVE 3D CURSOR-REACTIVE TILT (~75% OF PRIMARY CONTROLS)
  // =======================================================================
  const bind3DTilt = (el) => {
    if (!el || el.dataset.tiltWired === 'true') return;
    el.dataset.tiltWired = 'true';
    if (!finePointer || reducedMotion) return;

    const isCompact =
      el.classList.contains('btn-3d') ||
      el.classList.contains('contact-squircle-badge');
    const maxDeg = isCompact ? 3.5 : 1.7;

    el.addEventListener(
      'mousemove',
      (e) => {
        if (window.innerWidth < 1024) return;
        const rect = el.getBoundingClientRect();
        if (!rect.width || !rect.height) return;
        const px = Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width));
        const py = Math.min(1, Math.max(0, (e.clientY - rect.top) / rect.height));
        const rx = ((0.5 - py) * 2 * maxDeg).toFixed(2);
        const ry = ((px - 0.5) * 2 * maxDeg).toFixed(2);
        el.style.setProperty('--rx', `${rx}deg`);
        el.style.setProperty('--ry', `${ry}deg`);
        el.style.setProperty('--gx', `${(px * 100).toFixed(1)}%`);
        el.style.setProperty('--gy', `${(py * 100).toFixed(1)}%`);
        el.style.setProperty('--glare', '1');
      },
      { passive: true }
    );

    el.addEventListener('mouseleave', () => {
      el.style.setProperty('--rx', '0deg');
      el.style.setProperty('--ry', '0deg');
      el.style.setProperty('--glare', '0');
    });
  };

  for (const tiltEl of document.querySelectorAll('[data-tilt]')) {
    bind3DTilt(tiltEl);
  }

  // =======================================================================
  // 1. BLINKING ROLE SLIDESHOW TEXT (TYPEWRITER CYCLE)
  // =======================================================================
  const slideshowEl = document.getElementById('role-slideshow-text');
  if (slideshowEl && ROLE_SLIDES.length > 0) {
    if (reducedMotion) {
      slideshowEl.textContent = ROLE_SLIDES[0];
    } else {
      let slideIdx = 0;
      let charIdx = ROLE_SLIDES[0].length;
      let deleting = false;
      let pauseTicks = 24;

      setInterval(() => {
        if (document.hidden) return;
        const word = ROLE_SLIDES[slideIdx];
        if (pauseTicks > 0) {
          pauseTicks--;
          return;
        }
        if (!deleting) {
          charIdx++;
          slideshowEl.textContent = word.slice(0, charIdx);
          if (charIdx >= word.length) {
            deleting = true;
            pauseTicks = 28;
          }
        } else {
          charIdx--;
          if (charIdx <= 0) {
            deleting = false;
            slideIdx = (slideIdx + 1) % ROLE_SLIDES.length;
            charIdx = 1;
            slideshowEl.textContent = ROLE_SLIDES[slideIdx].slice(0, 1);
            pauseTicks = 1;
          } else {
            slideshowEl.textContent = word.slice(0, charIdx);
          }
        }
      }, 65);
    }
  }

  // =======================================================================
  // 2. PULL-CHAIN THEME TOGGLE (OBSIDIAN NIGHT <-> LIGHT MODE)
  // =======================================================================
  const themeToggle = document.getElementById('theme-toggle');
  if (localStorage.getItem('theme') === 'light') {
    body.classList.add('light-mode');
    if (themeToggle) themeToggle.setAttribute('aria-pressed', 'true');
  }

  if (themeToggle) {
    themeToggle.addEventListener('click', (e) => {
      e.preventDefault();
      body.classList.toggle('light-mode');
      const isLight = body.classList.contains('light-mode');
      localStorage.setItem('theme', isLight ? 'light' : 'dark');
      themeToggle.setAttribute('aria-pressed', String(isLight));
    });
  }

  // =======================================================================
  // 3. DUAL-MODE STARFIELD: STAR WARS WARP + VLADGPT SKY (PAUSED UNDER REDUCED MOTION)
  // =======================================================================
  const canvas = document.getElementById('starfield');
  const progressBar = document.getElementById('scroll-progress-bar');
  let activeBgTheme = SECTION_THEMES.about;
  let triggerHyperspeed = () => {};

  const updateScrollProgress = () => {
    if (!progressBar) return;
    const maxScroll = document.documentElement.scrollHeight - window.innerHeight;
    const ratio = maxScroll > 0 ? Math.min(1, Math.max(0, window.scrollY / maxScroll)) : 0;
    progressBar.style.transform = `scaleX(${ratio})`;
  };

  if (canvas) {
    const ctx = canvas.getContext('2d');
    let width = 0;
    let height = 0;
    let cx = 0;
    let cy = 0;
    let warpStars = [];
    let ambientStars = [];
    let constellationNodes = [];
    let polyhedra = [];
    let lastFrameTime = 0;
    let rafId = null;
    let currentSpeed = activeBgTheme.speed;
    let warpOpacity = body.classList.contains('about-page') ? 0.25 : 1;
    let hyperspeedBoost = reducedMotion ? 0 : 12;
    let pixelRatio = 1;

    const createWarpStar = () => ({
      x: (Math.random() - 0.5) * width * 1.75,
      y: (Math.random() - 0.5) * height * 1.75,
      z: Math.random() * 980 + 80,
      pz: 990,
      seed: Math.random(),
    });

    const createAmbientStar = () => ({
      x: Math.random() * width,
      y: Math.random() * height,
      r: 0.55 + Math.random() * 1.55,
      vx: (Math.random() - 0.5) * 0.08,
      vy: 0.08 + Math.random() * 0.2,
      twinkle: Math.random() * Math.PI * 2,
      navyTint: Math.random() > 0.68,
      layer: 0.45 + Math.random() * 0.55,
    });

    const createConstellationNode = () => {
      const leftCluster = Math.random() > 0.5;
      return {
        x: leftCluster ? Math.random() * width * 0.28 : width * (0.72 + Math.random() * 0.28),
        y: Math.random() * height,
        vx: (Math.random() - 0.5) * 0.12,
        vy: (Math.random() - 0.5) * 0.1,
        r: 1.1 + Math.random() * 1.7,
        phase: Math.random() * Math.PI * 2,
      };
    };

    const createPolyhedron = () => {
      const leftCluster = Math.random() > 0.5;
      return {
        x: leftCluster ? width * (0.03 + Math.random() * 0.2) : width * (0.77 + Math.random() * 0.2),
        y: Math.random() * height,
        radius: 13 + Math.random() * 34,
        sides: 3 + Math.floor(Math.random() * 4),
        rotation: Math.random() * Math.PI * 2,
        rotationSpeed: (Math.random() - 0.5) * 0.003,
        vy: 0.035 + Math.random() * 0.08,
        cyan: Math.random() > 0.42,
        wireOnly: Math.random() > 0.58,
      };
    };

    const initCanvas = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      cx = width * 0.54;
      cy = height * 0.44;
      pixelRatio = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(width * pixelRatio);
      canvas.height = Math.round(height * pixelRatio);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
      const densityScale = Math.min(1.35, Math.max(0.75, (width * height) / 1100000));
      warpStars = Array.from({ length: Math.round(92 * densityScale) }, createWarpStar);
      ambientStars = Array.from({ length: Math.round(148 * densityScale) }, createAmbientStar);
      constellationNodes = Array.from({ length: Math.round(26 * densityScale) }, createConstellationNode);
      polyhedra = Array.from({ length: Math.round(11 * densityScale) }, createPolyhedron);
    };

    triggerHyperspeed = (strength = 10) => {
      if (!reducedMotion) hyperspeedBoost = Math.max(hyperspeedBoost, strength);
    };

    const drawDigitalWorld = (timestamp, isLight) => {
      const connectionRange = Math.min(150, width * 0.14);
      const lineAlpha = isLight ? 0.09 : 0.17;

      for (const node of constellationNodes) {
        if (!reducedMotion) {
          node.x += node.vx;
          node.y += node.vy;
          node.phase += 0.012;
          if (node.x < -12) node.x = width + 12;
          if (node.x > width + 12) node.x = -12;
          if (node.y < -12) node.y = height + 12;
          if (node.y > height + 12) node.y = -12;
        }
      }

      for (let i = 0; i < constellationNodes.length; i += 1) {
        const a = constellationNodes[i];
        for (let j = i + 1; j < constellationNodes.length; j += 1) {
          const b = constellationNodes[j];
          const dx = a.x - b.x;
          const dy = a.y - b.y;
          const distance = Math.hypot(dx, dy);
          if (distance > connectionRange) continue;
          const alpha = (1 - distance / connectionRange) * lineAlpha;
          ctx.strokeStyle = isLight
            ? `rgba(28, 53, 94, ${alpha})`
            : `rgba(91, 205, 255, ${alpha})`;
          ctx.lineWidth = 0.7;
          ctx.beginPath();
          ctx.moveTo(a.x, a.y);
          ctx.lineTo(b.x, b.y);
          ctx.stroke();
        }
      }

      for (const node of constellationNodes) {
        const pulse = 0.72 + Math.sin(node.phase) * 0.28;
        ctx.fillStyle = isLight
          ? `rgba(28, 53, 94, ${0.24 * pulse})`
          : `rgba(104, 213, 255, ${0.52 * pulse})`;
        ctx.beginPath();
        ctx.arc(node.x, node.y, node.r, 0, Math.PI * 2);
        ctx.fill();
      }

      for (const shape of polyhedra) {
        if (!reducedMotion) {
          shape.rotation += shape.rotationSpeed;
          shape.y -= shape.vy;
          if (shape.y < -shape.radius * 2) {
            shape.y = height + shape.radius * 2;
          }
        }

        const breathe = 1 + Math.sin(timestamp * 0.00055 + shape.x) * 0.045;
        const radius = shape.radius * breathe;
        const vertices = Array.from({ length: shape.sides }, (_, index) => {
          const angle = shape.rotation + (index / shape.sides) * Math.PI * 2;
          return {
            x: shape.x + Math.cos(angle) * radius,
            y: shape.y + Math.sin(angle) * radius,
          };
        });

        if (!shape.wireOnly) {
          for (let index = 0; index < vertices.length; index += 1) {
            const current = vertices[index];
            const next = vertices[(index + 1) % vertices.length];
            ctx.fillStyle = shape.cyan
              ? isLight
                ? `rgba(40, 128, 180, ${0.025 + index * 0.006})`
                : `rgba(29, 196, 255, ${0.055 + index * 0.012})`
              : isLight
                ? `rgba(91, 71, 170, ${0.022 + index * 0.006})`
                : `rgba(132, 105, 255, ${0.05 + index * 0.012})`;
            ctx.beginPath();
            ctx.moveTo(shape.x, shape.y);
            ctx.lineTo(current.x, current.y);
            ctx.lineTo(next.x, next.y);
            ctx.closePath();
            ctx.fill();
          }
        }

        ctx.strokeStyle = shape.cyan
          ? isLight
            ? 'rgba(40, 108, 150, 0.15)'
            : 'rgba(98, 210, 255, 0.3)'
          : isLight
            ? 'rgba(91, 71, 170, 0.13)'
            : 'rgba(151, 126, 255, 0.26)';
        ctx.lineWidth = 0.8;
        ctx.beginPath();
        vertices.forEach((vertex, index) => {
          if (index === 0) ctx.moveTo(vertex.x, vertex.y);
          else ctx.lineTo(vertex.x, vertex.y);
        });
        ctx.closePath();
        ctx.stroke();

        for (let index = 0; index < vertices.length; index += 2) {
          ctx.beginPath();
          ctx.moveTo(shape.x, shape.y);
          ctx.lineTo(vertices[index].x, vertices[index].y);
          ctx.stroke();
        }
      }
    };

    const drawFrame = (timestamp = 0) => {
      if (document.hidden) {
        rafId = null;
        return;
      }

      if (reducedMotion || timestamp - lastFrameTime >= 32) {
        lastFrameTime = timestamp;
        ctx.clearRect(0, 0, width, height);
        const isLight = body.classList.contains('light-mode');
        const focal = 460;
        const scrollDriftY = window.scrollY * 0.045;
        const targetWarp = activeBgTheme.mode === 'hyperspace' ? 0.38 : 0.04;

        currentSpeed += (activeBgTheme.speed - currentSpeed) * 0.08;
        warpOpacity += (targetWarp - warpOpacity) * 0.07;
        hyperspeedBoost *= 0.93;
        if (hyperspeedBoost < 0.04) hyperspeedBoost = 0;

        const dotWeight = Math.max(0.24, activeBgTheme.starMix - warpOpacity * 0.28);
        if (dotWeight > 0.05) {
          for (const d of ambientStars) {
            if (!reducedMotion) {
              d.x += d.vx * d.layer;
              d.y -= d.vy * d.layer;
              d.twinkle += 0.018 + d.layer * 0.018;
              if (d.y < -4) {
                d.y = height + 4;
                d.x = Math.random() * width;
              }
              if (d.x < -4) d.x = width + 4;
              if (d.x > width + 4) d.x = -4;
            }
            const alpha = (0.2 + 0.46 * (0.5 + 0.5 * Math.sin(d.twinkle))) * dotWeight * d.layer;
            if (d.navyTint) {
              ctx.fillStyle = isLight
                ? `rgba(28, 53, 94, ${alpha * 0.66})`
                : `rgba(116, 159, 224, ${alpha * 0.8})`;
            } else {
              ctx.fillStyle = isLight
                ? `rgba(10, 12, 16, ${alpha * 0.28})`
                : `rgba(244, 246, 250, ${alpha})`;
            }
            ctx.beginPath();
            ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2);
            ctx.fill();

            if (d.r > 1.45 && alpha > 0.22) {
              ctx.fillStyle = isLight
                ? `rgba(37, 67, 119, ${alpha * 0.08})`
                : `rgba(147, 187, 246, ${alpha * 0.12})`;
              ctx.beginPath();
              ctx.arc(d.x, d.y, d.r * 3.1, 0, Math.PI * 2);
              ctx.fill();
            }
          }
        }

        drawDigitalWorld(timestamp, isLight);

        const visibleWarp = Math.max(warpOpacity, Math.min(1, hyperspeedBoost / 8));
        if (visibleWarp > 0.025) {
          for (const s of warpStars) {
            if (!reducedMotion) {
              const frameSpeed = currentSpeed + hyperspeedBoost;
              s.pz = s.z + 5 + frameSpeed * 1.55;
              s.z -= frameSpeed;
              if (s.z < 30) {
                Object.assign(s, createWarpStar());
                s.z = 980;
                s.pz = 986;
              }
            } else {
              s.pz = s.z + 4;
            }

            const sx = (s.x / s.z) * focal + cx;
            const sy = (s.y / s.z) * focal + cy - (scrollDriftY % 120);
            const px = (s.x / s.pz) * focal + cx;
            const py = (s.y / s.pz) * focal + cy - (scrollDriftY % 120);

            if (sx < -40 || sx > width + 40 || sy < -40 || sy > height + 40) continue;

            const depthRatio = Math.max(0.08, 1 - s.z / 1000);
            const alpha = (isLight ? 0.3 : 0.72) * depthRatio * visibleWarp;

            ctx.strokeStyle =
              s.seed > 0.72
                ? isLight
                  ? `rgba(28, 53, 94, ${alpha})`
                  : `rgba(116, 159, 224, ${alpha * 0.9})`
                : isLight
                  ? `rgba(10, 12, 16, ${alpha * 0.45})`
                  : `rgba(244, 246, 250, ${alpha * 0.85})`;

            ctx.lineWidth = Math.max(0.65, depthRatio * (1.35 + Math.min(1.4, hyperspeedBoost * 0.08)));
            ctx.beginPath();
            ctx.moveTo(px, py);
            ctx.lineTo(sx, sy);
            ctx.stroke();
          }
        }
      }

      if (!reducedMotion) {
        rafId = requestAnimationFrame(drawFrame);
      }
    };

    document.addEventListener('visibilitychange', () => {
      if (!document.hidden && !reducedMotion && rafId === null) {
        rafId = requestAnimationFrame(drawFrame);
      }
    });

    window.addEventListener('resize', () => {
      initCanvas();
      if (reducedMotion) drawFrame();
    });

    initCanvas();
    drawFrame();
  }

  // =======================================================================
  // 4. SAFE PROGRESSIVE SCROLL REVEALS (VISIBLE BY DEFAULT)
  // =======================================================================
  const revealTargets = Array.from(document.querySelectorAll('.reveal-block'));
  for (const el of revealTargets) {
    el.classList.add('is-revealed');
  }

  // Experience timeline entries: visible by default & without JS; progressive once-on-scroll slide/fade
  const timelineItems = Array.from(document.querySelectorAll('.exp-timeline-item'));
  if (timelineItems.length > 0 && !reducedMotion && 'IntersectionObserver' in window) {
    const timelineObserver = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          entry.target.classList.remove('is-tl-pending');
          timelineObserver.unobserve(entry.target);
        }
      },
      { threshold: 0.15, rootMargin: '0px 0px -30px 0px' }
    );

    for (const item of timelineItems) {
      const rect = item.getBoundingClientRect();
      if (rect.top > window.innerHeight * 0.94) {
        item.classList.add('is-tl-pending');
        timelineObserver.observe(item);
      }
    }
  }

  // =======================================================================
  // 5. ABOUT PAGE STATS COUNTER ANIMATION ON VIEW
  // =======================================================================
  const statCounters = Array.from(document.querySelectorAll('.about-stat-num[data-count-to]'));
  if (statCounters.length > 0) {
    const renderFinalStat = (el) => {
      const target = Number(el.getAttribute('data-count-to') || '0');
      const prefix = el.getAttribute('data-prefix') || '';
      const suffix = el.getAttribute('data-suffix') || '';
      el.textContent = `${prefix}${target}${suffix}`;
    };

    if (reducedMotion || !('IntersectionObserver' in window)) {
      for (const el of statCounters) renderFinalStat(el);
    } else {
      const statsObserver = new IntersectionObserver(
        (entries) => {
          for (const entry of entries) {
            if (!entry.isIntersecting) continue;
            const el = entry.target;
            statsObserver.unobserve(el);
            const target = Number(el.getAttribute('data-count-to') || '0');
            const startFrom = Number(el.getAttribute('data-count-from') || '0');
            const prefix = el.getAttribute('data-prefix') || '';
            const suffix = el.getAttribute('data-suffix') || '';
            const startTime = performance.now();
            const duration = 680;

            const step = (now) => {
              const t = Math.min(1, (now - startTime) / duration);
              const eased = 1 - Math.pow(1 - t, 3);
              const current = Math.round(startFrom + (target - startFrom) * eased);
              el.textContent = `${prefix}${current}${suffix}`;
              if (t < 1) {
                requestAnimationFrame(step);
              } else {
                renderFinalStat(el);
              }
            };
            requestAnimationFrame(step);
          }
        },
        { threshold: 0.25 }
      );
      for (const el of statCounters) statsObserver.observe(el);
    }
  }

  // =======================================================================
  // 6. LIGHTWEIGHT SINGLE-SHAPE PRECISION CURSOR (NO DOUBLE CIRCLES)
  // =======================================================================
  const llmCursor = document.getElementById('llm-cursor');
  const llmCursorLabel = document.getElementById('llm-cursor-label');

  if (llmCursor && finePointer && !reducedMotion) {
    body.classList.add('has-llm-cursor');
    let targetX = -100;
    let targetY = -100;
    let curX = -100;
    let curY = -100;
    let cursorTicking = false;

    const tickCursor = () => {
      curX += (targetX - curX) * 0.56;
      curY += (targetY - curY) * 0.56;
      llmCursor.style.transform = `translate3d(${curX}px, ${curY}px, 0)`;

      if (Math.abs(targetX - curX) > 0.3 || Math.abs(targetY - curY) > 0.3) {
        requestAnimationFrame(tickCursor);
      } else {
        cursorTicking = false;
      }
    };

    document.addEventListener(
      'mousemove',
      (e) => {
        if (window.innerWidth < 1024) {
          llmCursor.classList.remove('is-visible');
          return;
        }
        if (e.clientX === 0 && e.clientY === 0) return;

        targetX = e.clientX;
        targetY = e.clientY;
        llmCursor.classList.add('is-visible');
        llmCursor.classList.toggle('flip-left', e.clientX > window.innerWidth - 110);
        if (!cursorTicking) {
          cursorTicking = true;
          requestAnimationFrame(tickCursor);
        }

        const interactive = e.target.closest('a, button, select, [role="button"], input, textarea');
        if (interactive) {
          llmCursor.classList.add('is-active');
          const tag = interactive.getAttribute('data-cursor');
          if (tag && llmCursorLabel) {
            llmCursorLabel.textContent = tag;
            llmCursor.classList.add('has-label');
          } else {
            llmCursor.classList.remove('has-label');
          }
        } else {
          llmCursor.classList.remove('is-active', 'has-label');
        }
      },
      { passive: true }
    );

    document.addEventListener('mousedown', () => llmCursor.classList.add('is-pressed'));
    document.addEventListener('mouseup', () => llmCursor.classList.remove('is-pressed'));
    document.addEventListener('mouseleave', () => {
      llmCursor.classList.remove('is-visible');
      targetX = -100;
      targetY = -100;
    });
  }

  // =======================================================================
  // 7. NAVBAR BRAND TRIGGER, SIDEBAR DRAWER, THREAD SYNC & STICKY HIRE PILL
  // =======================================================================
  const sidebarEl = document.getElementById('llm-sidebar');
  const brandNavTrigger = document.getElementById('brand-nav-trigger');
  const sidebarCloseBtn = document.getElementById('sidebar-close-btn');
  const sidebarBackdrop = document.getElementById('sidebar-backdrop');
  const threadLinks = Array.from(document.querySelectorAll('.thread-item'));
  const scrollSections = Array.from(document.querySelectorAll('[data-scroll-section]'));

  const FOCUSABLE_SELECTOR =
    'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

  const getFocusableElements = (container) => {
    if (!container) return [];
    return Array.from(container.querySelectorAll(FOCUSABLE_SELECTOR)).filter(
      (el) => !el.hidden && el.offsetParent !== null
    );
  };

  const trapTabFocus = (container, event) => {
    if (event.key !== 'Tab' || !container) return;
    const focusables = getFocusableElements(container);
    if (focusables.length === 0) {
      event.preventDefault();
      return;
    }
    const first = focusables[0];
    const last = focusables[focusables.length - 1];
    if (event.shiftKey) {
      if (document.activeElement === first || !container.contains(document.activeElement)) {
        event.preventDefault();
        last.focus();
      }
    } else if (document.activeElement === last || !container.contains(document.activeElement)) {
      event.preventDefault();
      first.focus();
    }
  };

  let sidebarOpener = null;

  const setSidebarOpen = (open, { restoreFocus = false } = {}) => {
    const wasOpen = body.classList.contains('sidebar-open');
    body.classList.toggle('sidebar-open', open);
    if (sidebarEl) {
      sidebarEl.setAttribute('aria-hidden', String(!open));
      if ('inert' in sidebarEl) sidebarEl.inert = !open;
    }
    if (brandNavTrigger) brandNavTrigger.setAttribute('aria-expanded', String(open));
    if (sidebarBackdrop) sidebarBackdrop.hidden = !open;

    if (open && !wasOpen) {
      sidebarOpener = document.activeElement instanceof HTMLElement ? document.activeElement : brandNavTrigger;
      requestAnimationFrame(() => {
        const focusables = getFocusableElements(sidebarEl);
        (sidebarCloseBtn || focusables[0])?.focus();
      });
    } else if (!open && wasOpen && restoreFocus) {
      (sidebarOpener || brandNavTrigger)?.focus();
      sidebarOpener = null;
    }
  };

  setSidebarOpen(false);

  if (brandNavTrigger) {
    brandNavTrigger.addEventListener('click', () => {
      const next = !body.classList.contains('sidebar-open');
      if (next) {
        window.scrollTo({ top: 0, behavior: reducedMotion ? 'auto' : 'smooth' });
      }
      setSidebarOpen(next, { restoreFocus: !next });
    });
  }

  if (sidebarCloseBtn) {
    sidebarCloseBtn.addEventListener('click', () => setSidebarOpen(false, { restoreFocus: true }));
  }
  if (sidebarBackdrop) {
    sidebarBackdrop.addEventListener('click', () => setSidebarOpen(false, { restoreFocus: true }));
  }

  if (sidebarEl) {
    for (const socialLink of sidebarEl.querySelectorAll('a:not(.thread-item)')) {
      socialLink.addEventListener('click', () => setSidebarOpen(false));
    }
  }

  window.addEventListener('resize', updateScrollProgress);

  const applySectionBackgroundMode = (sectionId) => {
    const theme = SECTION_THEMES[sectionId] || SECTION_THEMES.about;
    const previousMode = activeBgTheme.mode;
    activeBgTheme = theme;
    body.setAttribute('data-active-section', sectionId);
    if (theme.mode !== previousMode) triggerHyperspeed(9);
  };

  const setActiveThread = (sectionId) => {
    if (scrollSections.length === 0) return;
    for (const link of threadLinks) {
      const targetSec = link.getAttribute('data-section');
      if (!targetSec) continue;
      const match = targetSec === sectionId;
      link.classList.toggle('active', match);
      if (match) link.setAttribute('aria-current', 'location');
      else link.removeAttribute('aria-current');
    }
    applySectionBackgroundMode(sectionId);
  };

  for (const link of threadLinks) {
    link.addEventListener('click', (e) => {
      const href = link.getAttribute('href') || '';
      if (!href.startsWith('#')) {
        setSidebarOpen(false);
        return;
      }
      const id = href.slice(1);
      const target = id ? document.getElementById(id) : null;
      if (target) {
        e.preventDefault();
        target.scrollIntoView({ behavior: reducedMotion ? 'auto' : 'smooth', block: 'start' });
        setActiveThread(id);
        setSidebarOpen(false);
      } else {
        setSidebarOpen(false);
      }
    });
  }

  const updateScrollSpy = () => {
    if (scrollSections.length > 0) {
      const rects = scrollSections.map((el) => ({
        id: el.id,
        top: el.getBoundingClientRect().top + window.scrollY,
      }));
      const activeId = computeActiveSectionId(rects, window.scrollY, 200);
      if (activeId) setActiveThread(activeId);
    }
    updateScrollProgress();
  };

  let scrollTicking = false;
  window.addEventListener(
    'scroll',
    () => {
      if (!scrollTicking) {
        requestAnimationFrame(() => {
          updateScrollSpy();
          scrollTicking = false;
        });
        scrollTicking = true;
      }
    },
    { passive: true }
  );
  updateScrollSpy();

  // =======================================================================
  // 8. INTERACTIVE TECH STACK LOGO SLIDESHOW & ON-CLICK DETAIL PANEL
  // =======================================================================
  const marqueeViewport = document.getElementById('stack-marquee');
  const marqueeDrag = document.getElementById('stack-marquee-drag');
  const marqueeTrack = document.getElementById('stack-marquee-track');
  const detailPanel = document.getElementById('stack-detail-panel');
  const detailIcon = document.getElementById('stack-detail-icon');
  const detailName = document.getElementById('stack-detail-name');
  const detailDesc = document.getElementById('stack-detail-desc');
  const detailProjectsRow = document.getElementById('stack-detail-projects-row');
  const detailPills = document.getElementById('stack-detail-pills');
  const detailCloseBtn = document.getElementById('stack-detail-close');

  let activeTechId = null;
  let lastStackTrigger = null;
  let jumpHighlightTimer = null;
  let ensureAllProjectsVisible = null;

  const renderTechGlyph = (container, node) => {
    container.innerHTML = '';
    container.style.color = node.color || 'var(--text-main)';
    if (node.svg) {
      container.innerHTML = node.svg;
    } else if (node.icon) {
      const i = document.createElement('i');
      i.className = node.icon;
      i.setAttribute('aria-hidden', 'true');
      container.appendChild(i);
    }
  };

  const scrollToProjectCard = (projectId) => {
    let targetCard = document.getElementById(`project-${projectId}`);
    if (!targetCard && typeof ensureAllProjectsVisible === 'function') {
      ensureAllProjectsVisible();
      targetCard = document.getElementById(`project-${projectId}`);
    }
    if (!targetCard) return;

    targetCard.scrollIntoView({
      behavior: reducedMotion ? 'auto' : 'smooth',
      block: 'center',
    });

    for (const prev of document.querySelectorAll('.vault-card.is-jump-highlight')) {
      prev.classList.remove('is-jump-highlight');
    }
    targetCard.classList.add('is-jump-highlight');
    if (jumpHighlightTimer) clearTimeout(jumpHighlightTimer);
    jumpHighlightTimer = setTimeout(() => {
      targetCard.classList.remove('is-jump-highlight');
    }, 1600);
  };

  const syncActiveLogos = () => {
    if (!marqueeTrack) return;
    for (const btn of marqueeTrack.querySelectorAll('.stack-logo-btn')) {
      const isMatch = Boolean(activeTechId) && btn.dataset.techId === activeTechId;
      btn.classList.toggle('is-active', isMatch);
      btn.setAttribute('aria-pressed', String(isMatch));
      btn.setAttribute('aria-expanded', String(isMatch));
    }
  };

  const closeStackPanel = ({ restoreFocus = false } = {}) => {
    if (!activeTechId && (!detailPanel || detailPanel.hidden)) return;
    activeTechId = null;
    if (detailPanel) detailPanel.hidden = true;
    if (marqueeViewport) marqueeViewport.classList.remove('is-paused');
    syncActiveLogos();
    if (restoreFocus && lastStackTrigger && typeof lastStackTrigger.focus === 'function') {
      lastStackTrigger.focus();
    }
    lastStackTrigger = null;
  };

  const openStackPanel = (node, triggerEl = null) => {
    if (!detailPanel || !node) return;
    if (activeTechId === node.id) {
      closeStackPanel();
      return;
    }

    activeTechId = node.id;
    lastStackTrigger = triggerEl;
    if (marqueeViewport) marqueeViewport.classList.add('is-paused');

    if (detailIcon) renderTechGlyph(detailIcon, node);
    if (detailName) detailName.textContent = node.name;
    if (detailDesc) detailDesc.textContent = node.details || '';

    if (detailProjectsRow && detailPills) {
      detailPills.innerHTML = '';
      const projects = Array.isArray(node.projects) ? node.projects : [];
      if (projects.length > 0) {
        for (const proj of projects) {
          const pill = document.createElement('button');
          pill.type = 'button';
          pill.className = 'stack-project-pill';
          pill.setAttribute('data-cursor', 'Jump');
          pill.textContent = proj.title;
          pill.addEventListener('click', () => scrollToProjectCard(proj.id));
          detailPills.appendChild(pill);
        }
        detailProjectsRow.hidden = false;
      } else {
        detailProjectsRow.hidden = true;
      }
    }

    detailPanel.hidden = false;
    syncActiveLogos();
  };

  if (marqueeViewport && marqueeDrag && marqueeTrack && Array.isArray(TECH_STACK_NODES)) {
    let suppressNextClick = false;
    let dragX = 0;

    const buildLogoSet = (isClone) => {
      const setEl = document.createElement('div');
      setEl.className = 'stack-marquee-set';
      if (isClone) {
        setEl.dataset.clone = 'true';
        setEl.setAttribute('aria-hidden', 'true');
      }

      for (const node of TECH_STACK_NODES) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'stack-logo-btn';
        btn.dataset.techId = node.id;
        btn.setAttribute('aria-label', node.name);
        btn.setAttribute('aria-pressed', 'false');
        btn.setAttribute('aria-expanded', 'false');
        btn.setAttribute('aria-controls', 'stack-detail-panel');
        btn.setAttribute('data-cursor', node.name);
        if (isClone) btn.tabIndex = -1;

        const glyph = document.createElement('span');
        glyph.className = 'stack-logo-glyph';
        glyph.setAttribute('aria-hidden', 'true');
        renderTechGlyph(glyph, node);

        const label = document.createElement('span');
        label.className = 'stack-logo-label';
        label.textContent = node.name;

        btn.append(glyph, label);
        btn.addEventListener('click', (e) => {
          if (suppressNextClick) {
            e.preventDefault();
            suppressNextClick = false;
            return;
          }
          openStackPanel(node, btn);
        });

        setEl.appendChild(btn);
      }
      return setEl;
    };

    // 3 sets: [clone-left][primary][clone-right] for seamless loop & bidirectional swipe
    marqueeTrack.innerHTML = '';
    marqueeTrack.append(buildLogoSet(true), buildLogoSet(false), buildLogoSet(true));

    if (detailCloseBtn) {
      detailCloseBtn.addEventListener('click', () => closeStackPanel({ restoreFocus: true }));
    }

    // Swipe / drag support on mobile and desktop (disabled under reduced motion where native scroll applies)
    if (!reducedMotion) {
      let pointerActive = false;
      let dragging = false;
      let startX = 0;
      let startY = 0;
      let startDragX = 0;
      let activePointerId = null;

      const wrapDragOffset = (val) => {
        const setWidth = marqueeTrack.scrollWidth / 3;
        if (!setWidth) return val;
        const half = setWidth / 2;
        let wrapped = val;
        while (wrapped > half) wrapped -= setWidth;
        while (wrapped < -half) wrapped += setWidth;
        return wrapped;
      };

      marqueeViewport.addEventListener('pointerdown', (e) => {
        if (e.button !== 0 && e.pointerType === 'mouse') return;
        pointerActive = true;
        dragging = false;
        activePointerId = e.pointerId;
        startX = e.clientX;
        startY = e.clientY;
        startDragX = dragX;
      });

      marqueeViewport.addEventListener('pointermove', (e) => {
        if (!pointerActive || e.pointerId !== activePointerId) return;
        const dx = e.clientX - startX;
        const dy = e.clientY - startY;

        if (!dragging) {
          if (Math.abs(dx) < 6) return;
          if (Math.abs(dy) > Math.abs(dx)) {
            pointerActive = false;
            return;
          }
          dragging = true;
          marqueeViewport.classList.add('is-dragging');
          try {
            marqueeViewport.setPointerCapture(e.pointerId);
          } catch {
            // ignore capture error
          }
        }

        dragX = wrapDragOffset(startDragX + dx);
        marqueeDrag.style.setProperty('--drag-x', `${dragX.toFixed(1)}px`);
      });

      const endDrag = (e) => {
        if (!pointerActive || (activePointerId !== null && e.pointerId !== activePointerId)) return;
        if (dragging) {
          suppressNextClick = true;
          setTimeout(() => {
            suppressNextClick = false;
          }, 80);
          marqueeViewport.classList.remove('is-dragging');
          try {
            marqueeViewport.releasePointerCapture(e.pointerId);
          } catch {
            // ignore
          }
        }
        pointerActive = false;
        dragging = false;
        activePointerId = null;
      };

      marqueeViewport.addEventListener('pointerup', endDrag);
      marqueeViewport.addEventListener('pointercancel', endDrag);
    }
  }

  // =======================================================================
  // 9. PROJECT VAULT FILTERING & CASE-STUDY DETAIL MODAL
  // =======================================================================
  const vaultGrid = document.getElementById('vault-grid');
  const filterButtons = Array.from(document.querySelectorAll('.filter-tab[data-filter]'));
  const projectModal = document.getElementById('project-modal');
  const closeProjectModalBtn = document.getElementById('close-project-modal');
  const modalPreviewWrap = document.getElementById('modal-project-preview-wrap');
  const modalPreviewImg = document.getElementById('modal-project-preview');
  const modalMeta = document.getElementById('modal-project-meta');
  const modalTitle = document.getElementById('modal-project-title');
  const modalSubtitle = document.getElementById('modal-project-subtitle');
  const modalSummary = document.getElementById('modal-project-summary');
  const modalCaseProblem = document.getElementById('modal-case-problem');
  const modalCaseRole = document.getElementById('modal-case-role');
  const modalCaseApproach = document.getElementById('modal-case-approach');
  const modalCaseResult = document.getElementById('modal-case-result');
  const modalHighlights = document.getElementById('modal-project-highlights');
  const modalStack = document.getElementById('modal-project-stack');
  const modalLinks = document.getElementById('modal-project-links');
  let lastFocusedTrigger = null;

  const openProjectModal = (projectId, triggerEl = null) => {
    const project = getProjectById(PROJECTS, projectId);
    if (!project || !projectModal) return;
    lastFocusedTrigger = triggerEl || document.activeElement;

    if (modalPreviewWrap && modalPreviewImg) {
      if (project.previewImg) {
        modalPreviewImg.src = project.previewWebp || project.previewImg;
        modalPreviewImg.alt = `${project.title} — ${project.subtitle} screenshot`;
        modalPreviewWrap.hidden = false;
        wireMediaFrame(modalPreviewWrap);
      } else {
        modalPreviewImg.removeAttribute('src');
        modalPreviewWrap.hidden = true;
      }
    }

    modalMeta.textContent = `${project.categoryLabel} · ${project.year} · ${project.status}`;
    modalTitle.textContent = project.title;
    modalSubtitle.textContent = project.subtitle;
    modalSummary.textContent = project.summary;

    const cs = project.caseStudy || {};
    if (modalCaseProblem) modalCaseProblem.textContent = cs.problem || project.summary;
    if (modalCaseRole) modalCaseRole.textContent = cs.role || project.role || '[ADD ROLE]';
    if (modalCaseApproach) modalCaseApproach.textContent = cs.approach || project.highlights[0] || '';
    if (modalCaseResult) modalCaseResult.textContent = cs.result || '[ADD METRIC]';

    modalHighlights.innerHTML = '';
    for (const bullet of project.highlights) {
      const li = document.createElement('li');
      li.textContent = bullet;
      modalHighlights.appendChild(li);
    }

    modalStack.textContent = `Tech Stack: ${project.stack.join(' · ')}`;

    modalLinks.innerHTML = '';
    if (project.liveUrl) {
      const liveA = document.createElement('a');
      liveA.href = project.liveUrl;
      liveA.target = '_blank';
      liveA.rel = 'noopener noreferrer';
      liveA.className = 'btn-3d btn-3d-primary btn-sm-pill';
      liveA.textContent = project.liveLabel || 'Visit Live Site';
      modalLinks.appendChild(liveA);
    }
    if (project.repoUrl) {
      const repoA = document.createElement('a');
      repoA.href = project.repoUrl;
      repoA.target = '_blank';
      repoA.rel = 'noopener noreferrer';
      repoA.className = 'btn-3d btn-3d-navy btn-sm-pill';
      repoA.textContent = 'View on GitHub';
      modalLinks.appendChild(repoA);
    }

    projectModal.hidden = false;
    closeProjectModalBtn?.focus();
  };

  const closeProjectModal = () => {
    if (projectModal && !projectModal.hidden) {
      projectModal.hidden = true;
      if (lastFocusedTrigger && typeof lastFocusedTrigger.focus === 'function') {
        lastFocusedTrigger.focus();
      }
    }
  };

  if (closeProjectModalBtn) closeProjectModalBtn.addEventListener('click', closeProjectModal);
  if (projectModal) {
    projectModal.addEventListener('click', (e) => {
      if (e.target === projectModal) closeProjectModal();
    });
  }

  const renderVault = (category = 'all') => {
    if (!vaultGrid) return;
    const list = filterProjects(PROJECTS, category);
    const featuredItems = list.filter((p) => Boolean(p.featured));
    const regularItems = list.filter((p) => !p.featured);
    const ordered = [...featuredItems, ...regularItems];
    const hasOddTrailingRegular = regularItems.length % 2 === 1;

    vaultGrid.innerHTML = '';

    ordered.forEach((item, idx) => {
      const card = document.createElement('article');
      card.id = `project-${item.id}`;
      card.dataset.projectCardId = item.id;
      const isHighlighted = Boolean(item.featured);
      const isOddSpan =
        !isHighlighted &&
        hasOddTrailingRegular &&
        item === regularItems[regularItems.length - 1];
      card.className = `vault-card${isHighlighted ? ' vault-card-featured card-3d' : ''}${isOddSpan ? ' vault-card-span' : ''} reveal-block is-revealed`;
      if (isHighlighted) {
        card.setAttribute('data-tilt', '');
        bind3DTilt(card);
      }

      if (item.previewImg) {
        const previewBox = document.createElement('button');
        previewBox.type = 'button';
        previewBox.className = 'vault-preview-box media-frame';
        previewBox.setAttribute('data-cursor', 'Case Study');
        previewBox.setAttribute('aria-label', `Inspect ${item.title} case study`);

        const picture = document.createElement('picture');
        if (item.previewWebp) {
          const source = document.createElement('source');
          source.srcset = item.previewWebp;
          source.type = 'image/webp';
          picture.appendChild(source);
        }

        const img = document.createElement('img');
        img.src = item.previewImg;
        img.alt = item.previewAlt || `${item.title} — ${item.subtitle} interface preview`;
        img.width = item.previewWidth || 1280;
        img.height = item.previewHeight || 720;
        img.decoding = 'async';
        img.referrerPolicy = 'no-referrer';

        picture.appendChild(img);
        previewBox.appendChild(picture);

        previewBox.addEventListener('click', () => openProjectModal(item.id, previewBox));
        card.appendChild(previewBox);
        wireMediaFrame(previewBox);
      }

      const bodyWrap = document.createElement('div');
      bodyWrap.className = 'vault-card-body';

      const meta = document.createElement('div');
      meta.className = 'vault-card-meta tabular-nums';
      meta.textContent = isHighlighted
        ? `${item.featuredBadge} · ${item.categoryLabel} · ${item.year}`
        : `${item.categoryLabel} · ${item.year} · ${item.status}`;

      const title = document.createElement('h3');
      title.textContent = item.title;

      const summary = document.createElement('p');
      summary.textContent = item.summary;

      const stack = document.createElement('p');
      stack.className = 'vault-card-stack';
      stack.textContent = item.stack.join(' · ');

      const actions = document.createElement('div');
      actions.className = 'vault-card-actions';

      const detailBtn = document.createElement('button');
      detailBtn.type = 'button';
      detailBtn.className = 'vault-open-btn';
      detailBtn.setAttribute('data-cursor', 'Case Study');
      detailBtn.textContent = 'Inspect details →';
      detailBtn.addEventListener('click', () => openProjectModal(item.id, detailBtn));
      actions.appendChild(detailBtn);

      const extHref = item.liveUrl || item.repoUrl;
      if (extHref) {
        const extLink = document.createElement('a');
        extLink.href = extHref;
        extLink.target = '_blank';
        extLink.rel = 'noopener noreferrer';
        extLink.className = 'vault-ext-link';
        extLink.setAttribute('data-cursor', 'Open');
        extLink.textContent = item.liveUrl ? 'Live Site ↗' : 'GitHub ↗';
        actions.appendChild(extLink);
      }

      bodyWrap.append(meta, title, summary, stack, actions);
      card.appendChild(bodyWrap);
      vaultGrid.appendChild(card);
    });
  };

  if (filterButtons.length > 0 && vaultGrid) {
    const activateFilterTab = (btn, shouldFocus = false) => {
      const cat = btn.getAttribute('data-filter') || 'all';
      for (const b of filterButtons) {
        const active = b === btn;
        b.classList.toggle('active', active);
        b.setAttribute('aria-selected', String(active));
        b.setAttribute('tabindex', active ? '0' : '-1');
      }
      vaultGrid.setAttribute('aria-labelledby', btn.id || '');
      renderVault(cat);
      if (shouldFocus) btn.focus();
    };

    ensureAllProjectsVisible = () => {
      const allBtn = filterButtons.find((b) => b.getAttribute('data-filter') === 'all');
      if (allBtn) activateFilterTab(allBtn, false);
    };

    filterButtons.forEach((btn, idx) => {
      btn.setAttribute('tabindex', btn.classList.contains('active') ? '0' : '-1');
      btn.addEventListener('click', () => activateFilterTab(btn, false));
      btn.addEventListener('keydown', (e) => {
        let targetIdx = null;
        if (e.key === 'ArrowRight') targetIdx = (idx + 1) % filterButtons.length;
        else if (e.key === 'ArrowLeft') targetIdx = (idx - 1 + filterButtons.length) % filterButtons.length;
        else if (e.key === 'Home') targetIdx = 0;
        else if (e.key === 'End') targetIdx = filterButtons.length - 1;
        if (targetIdx !== null) {
          e.preventDefault();
          activateFilterTab(filterButtons[targetIdx], true);
        }
      });
    });

    renderVault('all');
  }

  for (const trigger of document.querySelectorAll('[data-project-id]')) {
    trigger.addEventListener('click', () => {
      const id = trigger.getAttribute('data-project-id');
      if (id) openProjectModal(id, trigger);
    });
  }

  // =======================================================================
  // 10. EMBEDDED VIDEO REELS & YOUTUBE FACADE THEATER MODAL
  // =======================================================================
  const reelsStrip = document.getElementById('reels-strip');
  const reelsPrevBtn = document.getElementById('reels-prev');
  const reelsNextBtn = document.getElementById('reels-next');
  const videoModal = document.getElementById('video-modal');
  const closeVideoModalBtn = document.getElementById('close-video-modal');
  const videoModalPlatform = document.getElementById('video-modal-platform');
  const videoModalTitle = document.getElementById('video-modal-title');
  const videoPlayerStage = document.getElementById('video-player-stage');

  const closeVideoModal = () => {
    if (videoModal) videoModal.hidden = true;
    if (videoPlayerStage) {
      videoPlayerStage.innerHTML = '';
      videoPlayerStage.classList.remove('is-vertical');
    }
    if (lastFocusedTrigger && typeof lastFocusedTrigger.focus === 'function') {
      lastFocusedTrigger.focus();
      lastFocusedTrigger = null;
    }
  };

  const openVideoModal = (item, triggerEl = null) => {
    if (!videoModal || !videoPlayerStage || !item) return;
    lastFocusedTrigger = triggerEl || document.activeElement;
    if (videoModalPlatform) videoModalPlatform.textContent = item.platform;
    if (videoModalTitle) videoModalTitle.textContent = item.title;

    videoPlayerStage.innerHTML = '';
    videoPlayerStage.classList.toggle('is-vertical', item.aspect === 'vertical');

    const spinner = document.createElement('span');
    spinner.className = 'video-stage-spinner';
    spinner.textContent = 'Loading player…';
    videoPlayerStage.appendChild(spinner);

    if (item.kind === 'mp4') {
      const video = document.createElement('video');
      video.src = item.src;
      video.poster = item.poster;
      video.controls = true;
      video.autoplay = true;
      video.playsInline = true;
      video.addEventListener('loadeddata', () => spinner.remove(), { once: true });
      videoPlayerStage.appendChild(video);
    } else {
      const iframe = document.createElement('iframe');
      iframe.src = item.embedUrl;
      iframe.title = item.title;
      iframe.loading = 'lazy';
      iframe.allow =
        'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share';
      iframe.allowFullscreen = true;
      iframe.referrerPolicy = 'strict-origin-when-cross-origin';
      iframe.addEventListener('load', () => spinner.remove(), { once: true });
      videoPlayerStage.appendChild(iframe);
    }

    videoModal.hidden = false;
    closeVideoModalBtn?.focus();
  };

  if (reelsStrip) {
    for (const item of MEDIA_SHOWCASE) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'reel-item';
      btn.setAttribute('data-cursor', 'Play');
      btn.setAttribute('data-media-id', item.id);
      btn.setAttribute('aria-label', `Play ${item.title}`);

      const thumb = document.createElement('div');
      thumb.className = 'reel-thumb media-frame';

      const img = document.createElement('img');
      img.src = item.poster;
      img.alt = `${item.title} video edit thumbnail`;
      img.width = item.width || 720;
      img.height = item.height || 900;
      img.loading = 'lazy';
      img.decoding = 'async';
      img.referrerPolicy = 'no-referrer';

      const scrim = document.createElement('div');
      scrim.className = 'reel-scrim';

      const playBadge = document.createElement('span');
      playBadge.className = 'reel-play-badge';
      playBadge.innerHTML = '<i class="fa-solid fa-play" aria-hidden="true"></i>';

      scrim.appendChild(playBadge);
      thumb.append(img, scrim);
      wireMediaFrame(thumb);

      const meta = document.createElement('div');
      meta.className = 'reel-meta';

      const titleEl = document.createElement('span');
      titleEl.className = 'reel-title';
      titleEl.textContent = item.title;

      const platformEl = document.createElement('span');
      platformEl.className = 'reel-platform';
      platformEl.textContent = item.platform;

      meta.append(titleEl, platformEl);
      btn.append(thumb, meta);
      btn.addEventListener('click', () => openVideoModal(item, btn));
      reelsStrip.appendChild(btn);
    }

    const syncReelsArrows = () => {
      const maxScroll = Math.max(0, reelsStrip.scrollWidth - reelsStrip.clientWidth);
      if (reelsPrevBtn) reelsPrevBtn.disabled = reelsStrip.scrollLeft <= 2;
      if (reelsNextBtn) reelsNextBtn.disabled = reelsStrip.scrollLeft >= maxScroll - 2;
    };

    const scrollReelsBy = (dir) => {
      const firstItem = reelsStrip.querySelector('.reel-item');
      const step = firstItem ? firstItem.getBoundingClientRect().width + 22 : 322;
      reelsStrip.scrollBy({
        left: dir * step,
        behavior: reducedMotion ? 'auto' : 'smooth',
      });
    };

    if (reelsPrevBtn) reelsPrevBtn.addEventListener('click', () => scrollReelsBy(-1));
    if (reelsNextBtn) reelsNextBtn.addEventListener('click', () => scrollReelsBy(1));
    reelsStrip.addEventListener('scroll', syncReelsArrows, { passive: true });
    window.addEventListener('resize', syncReelsArrows);
    requestAnimationFrame(syncReelsArrows);
  }

  if (closeVideoModalBtn) closeVideoModalBtn.addEventListener('click', closeVideoModal);
  if (videoModal) {
    videoModal.addEventListener('click', (e) => {
      if (e.target === videoModal) closeVideoModal();
    });
  }

  // =======================================================================
  // 11. CERTIFICATE LIGHTBOX MODAL (SHARED BY INDEX.HTML & ABOUT.HTML)
  // =======================================================================
  const certModal = document.getElementById('cert-modal');
  const certModalImg = document.getElementById('cert-modal-img');
  const certModalFrame = certModalImg?.closest('.media-frame');
  const certModalMeta = document.getElementById('cert-modal-meta');
  const certModalTitle = document.getElementById('cert-modal-title');
  const certModalDesc = document.getElementById('cert-modal-desc');
  const certModalActions = document.getElementById('cert-modal-actions');
  const closeCertModalBtn = document.getElementById('close-cert-modal');

  const closeCertModal = () => {
    if (certModal && !certModal.hidden) {
      certModal.hidden = true;
      if (certModalImg) certModalImg.removeAttribute('src');
      if (certModalActions) {
        certModalActions.innerHTML = '';
        certModalActions.hidden = true;
      }
      if (lastFocusedTrigger && typeof lastFocusedTrigger.focus === 'function') {
        lastFocusedTrigger.focus();
        lastFocusedTrigger = null;
      }
    }
  };

  for (const thumb of document.querySelectorAll('[data-cert-title]')) {
    thumb.addEventListener('click', () => {
      const src = thumb.getAttribute('data-cert-src') || '';
      const title = thumb.getAttribute('data-cert-title') || 'Certificate';
      const meta = thumb.getAttribute('data-cert-meta') || '';
      const desc = thumb.getAttribute('data-cert-desc') || '';
      const verifyUrl = thumb.getAttribute('data-cert-verify');
      const verifyLabel = thumb.getAttribute('data-cert-verify-label') || 'Verify Credential ↗';

      if (!certModal || !certModalTitle) return;
      lastFocusedTrigger = thumb;

      if (certModalFrame && certModalImg) {
        if (src) {
          certModalImg.src = src;
          certModalImg.alt = `${title} credential image`;
          certModalFrame.hidden = false;
          wireMediaFrame(certModalFrame);
        } else {
          certModalImg.removeAttribute('src');
          certModalFrame.hidden = true;
        }
      }

      if (certModalMeta) certModalMeta.textContent = meta;
      certModalTitle.textContent = title;
      if (certModalDesc) certModalDesc.textContent = desc;

      if (certModalActions) {
        certModalActions.innerHTML = '';
        if (verifyUrl) {
          const verifyA = document.createElement('a');
          verifyA.href = verifyUrl;
          verifyA.target = '_blank';
          verifyA.rel = 'noopener noreferrer';
          verifyA.className = 'btn-3d btn-3d-primary btn-sm-pill';
          verifyA.textContent = verifyLabel;
          certModalActions.appendChild(verifyA);
          certModalActions.hidden = false;
        } else {
          certModalActions.hidden = true;
        }
      }

      certModal.hidden = false;
      closeCertModalBtn?.focus();
    });
  }

  if (closeCertModalBtn) closeCertModalBtn.addEventListener('click', closeCertModal);
  if (certModal) {
    certModal.addEventListener('click', (e) => {
      if (e.target === certModal) closeCertModal();
    });
  }

  // =======================================================================
  // 12. CONTACT COMPOSER: PRESELECTION, VALIDATION, WORKER FETCH & FALLBACK
  // =======================================================================
  const copyTextSafely = async (text) => {
    if (navigator.clipboard && window.isSecureContext) {
      try {
        await navigator.clipboard.writeText(text);
        return true;
      } catch {
        // fall through
      }
    }
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    let ok = false;
    try {
      ok = document.execCommand('copy');
    } catch {
      ok = false;
    }
    document.body.removeChild(ta);
    return ok;
  };

  const contactForm = document.getElementById('contact-form');
  const contactFormFields = document.getElementById('contact-form-fields');
  const contactSuccessPanel = document.getElementById('contact-success-panel');
  const contactSuccessHeading = document.getElementById('contact-success-heading');
  const contactSendAnotherBtn = document.getElementById('contact-send-another');
  const topicRadios = Array.from(document.querySelectorAll('#contact-topic-group input[name="topic"]'));
  const contactNameInput = document.getElementById('contact-name');
  const contactEmailInput = document.getElementById('contact-email');
  const contactCompanyInput = document.getElementById('contact-company');
  const contactMessageInput = document.getElementById('contact-message');
  const contactWebsiteInput = document.getElementById('contact-website');
  const contactMessageCounter = document.getElementById('contact-message-counter');
  const contactStatus = document.getElementById('contact-status');
  const copyInquiryBtn = document.getElementById('copy-inquiry-btn');
  const submitInquiryBtn = document.getElementById('contact-submit-btn');
  const submitLabelEl = submitInquiryBtn?.querySelector('.form-submit-label');

  const fieldMap = {
    name: {
      input: contactNameInput,
      errorEl: document.getElementById('contact-name-error'),
    },
    email: {
      input: contactEmailInput,
      errorEl: document.getElementById('contact-email-error'),
    },
    message: {
      input: contactMessageInput,
      errorEl: document.getElementById('contact-message-error'),
    },
  };

  let isSubmittingContact = false;
  let cooldownUntil = 0;
  let cooldownTimerId = null;

  // Inline contact copy buttons (email & phone) with 1.5s "Copied" feedback
  for (const copyBtn of document.querySelectorAll('.contact-copy-chip[data-copy-value]')) {
    let resetTimer = null;
    copyBtn.addEventListener('click', async () => {
      const value = copyBtn.getAttribute('data-copy-value') || '';
      if (!value) return;
      const ok = await copyTextSafely(value);
      const labelSpan = copyBtn.querySelector('span');
      const iconEl = copyBtn.querySelector('i');
      if (!ok) return;
      if (resetTimer) clearTimeout(resetTimer);
      copyBtn.classList.add('is-copied');
      if (labelSpan) labelSpan.textContent = 'Copied';
      if (iconEl) iconEl.className = 'fa-solid fa-check';
      resetTimer = setTimeout(() => {
        copyBtn.classList.remove('is-copied');
        if (labelSpan) labelSpan.textContent = 'Copy';
        if (iconEl) iconEl.className = 'fa-regular fa-copy';
      }, 1500);
    });
  }

  const getSelectedInquiryType = () => {
    const checked = topicRadios.find((r) => r.checked);
    return checked?.value || 'Dec 2026 OJT / Internship';
  };

  const syncMessagePlaceholder = () => {
    if (!contactMessageInput) return;
    contactMessageInput.placeholder = getInquiryPlaceholder(getSelectedInquiryType());
  };

  const syncMessageCounter = () => {
    if (!contactMessageInput || !contactMessageCounter) return;
    const len = contactMessageInput.value.length;
    contactMessageCounter.textContent = `${len} / ${MAX_CONTACT_MESSAGE_LENGTH}`;
    contactMessageCounter.classList.toggle('is-near-limit', len >= 900 && len < MAX_CONTACT_MESSAGE_LENGTH);
    contactMessageCounter.classList.toggle('is-at-limit', len >= MAX_CONTACT_MESSAGE_LENGTH);
  };

  const preselectInquiry = (value) => {
    if (topicRadios.length === 0 || !value) return;
    const options = topicRadios.map((r) => r.value);
    const needle = value.trim().toLowerCase();
    const match =
      options.find((v) => v.toLowerCase() === needle) ||
      options.find((v) => v.toLowerCase().includes(needle));
    if (match) {
      for (const radio of topicRadios) {
        radio.checked = radio.value === match;
      }
      syncMessagePlaceholder();
    }
  };

  if (topicRadios.length > 0) {
    const options = topicRadios.map((r) => r.value);
    const resolved = resolveInquiryFromSearch(window.location.search, options);
    if (resolved) preselectInquiry(resolved);
    syncMessagePlaceholder();

    topicRadios.forEach((radio, idx) => {
      radio.addEventListener('change', syncMessagePlaceholder);
      radio.addEventListener('keydown', (e) => {
        let nextIdx = null;
        if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
          nextIdx = (idx + 1) % topicRadios.length;
        } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
          nextIdx = (idx - 1 + topicRadios.length) % topicRadios.length;
        }
        if (nextIdx !== null) {
          e.preventDefault();
          topicRadios[nextIdx].checked = true;
          topicRadios[nextIdx].focus();
          syncMessagePlaceholder();
        }
      });
    });
  }

  for (const ctaTrigger of document.querySelectorAll('[data-inquiry]')) {
    ctaTrigger.addEventListener('click', () => {
      const val = ctaTrigger.getAttribute('data-inquiry');
      if (val) preselectInquiry(val);
    });
  }

  const setFieldError = (fieldKey, message) => {
    const entry = fieldMap[fieldKey];
    if (!entry || !entry.input) return;
    const hasError = Boolean(message);
    entry.input.setAttribute('aria-invalid', hasError ? 'true' : 'false');
    if (entry.errorEl) entry.errorEl.textContent = message || '';
  };

  const clearAllFieldErrors = () => {
    setFieldError('name', '');
    setFieldError('email', '');
    setFieldError('message', '');
  };

  for (const [key, entry] of Object.entries(fieldMap)) {
    if (!entry.input) continue;
    entry.input.addEventListener('blur', () => {
      const err = validateContactField(key, entry.input.value);
      setFieldError(key, err);
    });
    entry.input.addEventListener('input', () => {
      if (key === 'message') syncMessageCounter();
      if (entry.input.getAttribute('aria-invalid') === 'true') {
        const err = validateContactField(key, entry.input.value);
        setFieldError(key, err);
      }
    });
  }

  syncMessageCounter();

  const readContactFields = () => ({
    type: getSelectedInquiryType(),
    topic: getSelectedInquiryType(),
    name: contactNameInput?.value || '',
    email: contactEmailInput?.value || '',
    company: contactCompanyInput?.value || '',
    message: contactMessageInput?.value || '',
    website: contactWebsiteInput?.value || '',
  });

  const setContactStatus = (msg, state = '') => {
    if (!contactStatus) return;
    contactStatus.textContent = msg;
    contactStatus.classList.remove('is-error', 'is-success');
    if (state === 'error') contactStatus.classList.add('is-error');
    if (state === 'success') contactStatus.classList.add('is-success');
  };

  const triggerMailtoLink = (mailtoUrl) => {
    const link = document.createElement('a');
    link.href = mailtoUrl;
    link.style.display = 'none';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const syncCooldownButton = () => {
    if (!submitInquiryBtn || !submitLabelEl) return;
    if (isSubmittingContact) return;
    const remainingMs = cooldownUntil - Date.now();
    if (remainingMs > 0) {
      const secs = Math.ceil(remainingMs / 1000);
      submitInquiryBtn.disabled = true;
      submitLabelEl.textContent = `Wait ${secs}s`;
    } else {
      submitInquiryBtn.disabled = false;
      submitLabelEl.textContent = 'Send Message';
      if (cooldownTimerId !== null) {
        clearInterval(cooldownTimerId);
        cooldownTimerId = null;
      }
    }
  };

  const startContactCooldown = () => {
    cooldownUntil = Date.now() + CONTACT_COOLDOWN_MS;
    if (cooldownTimerId !== null) clearInterval(cooldownTimerId);
    cooldownTimerId = setInterval(syncCooldownButton, 500);
    syncCooldownButton();
  };

  const showContactSuccess = () => {
    clearAllFieldErrors();
    setContactStatus('');
    if (contactFormFields) contactFormFields.hidden = true;
    if (contactSuccessPanel) {
      contactSuccessPanel.hidden = false;
      contactSuccessHeading?.focus();
    }
  };

  const restoreContactForm = () => {
    if (contactForm) contactForm.reset();
    clearAllFieldErrors();
    syncMessagePlaceholder();
    syncMessageCounter();
    setContactStatus('');
    if (contactSuccessPanel) contactSuccessPanel.hidden = true;
    if (contactFormFields) contactFormFields.hidden = false;
    syncCooldownButton();
    contactNameInput?.focus();
  };

  if (contactSendAnotherBtn) {
    contactSendAnotherBtn.addEventListener('click', restoreContactForm);
  }

  if (contactForm) {
    contactForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (isSubmittingContact) return;

      const remainingMs = cooldownUntil - Date.now();
      if (remainingMs > 0) {
        const secs = Math.ceil(remainingMs / 1000);
        setContactStatus(`Please wait ${secs}s before sending another message.`, 'error');
        return;
      }

      const raw = readContactFields();
      const validation = validateInquiryFields(raw);

      if (validation.isSpam) {
        contactForm.reset();
        syncMessagePlaceholder();
        syncMessageCounter();
        showContactSuccess();
        return;
      }

      setFieldError('name', validation.errors.name);
      setFieldError('email', validation.errors.email);
      setFieldError('message', validation.errors.message);

      if (!validation.ok) {
        setContactStatus(validation.error, 'error');
        const firstEl = validation.firstInvalidField ? fieldMap[validation.firstInvalidField]?.input : null;
        firstEl?.focus();
        return;
      }

      isSubmittingContact = true;
      if (submitInquiryBtn) {
        submitInquiryBtn.disabled = true;
        submitInquiryBtn.classList.add('is-sending');
        submitInquiryBtn.setAttribute('aria-busy', 'true');
      }
      if (submitLabelEl) submitLabelEl.textContent = 'Sending...';
      setContactStatus('Sending your message...');

      try {
        const result = await submitInquiryRequest(
          { ...validation.cleaned, website: raw.website },
          { endpoint: FORM_ENDPOINT, timeoutMs: CONTACT_TIMEOUT_MS }
        );

        if (result.status === 'honeypot' || result.status === 'sent') {
          startContactCooldown();
          showContactSuccess();
          return;
        }
        if (result.status === 'invalid') {
          setContactStatus(result.error || 'Please complete your name, email, and message.', 'error');
          return;
        }

        // Unconfigured placeholder, timeout, or network error -> mailto fallback & keep user text
        triggerMailtoLink(result.mailtoUrl);
        if (result.reason === 'activation') {
          setContactStatus('Direct delivery is awaiting mailbox activation. Your message has not been confirmed as sent. Please send the prefilled email to mereziko@gmail.com, or use Copy Note.', 'error');
        } else if (result.reason === 'unconfigured') {
          setContactStatus(
            'Direct form delivery is not connected yet — opened a prefilled email to mereziko@gmail.com instead (or click Copy Note).',
            'error'
          );
        } else if (result.reason === 'timeout') {
          setContactStatus(
            'Request timed out after 10 seconds — opened a prefilled email to mereziko@gmail.com instead. Your message is still here if you want to copy it.',
            'error'
          );
        } else {
          setContactStatus(
            'Could not reach the form server — opened a prefilled email to mereziko@gmail.com instead. Your message is still here if you want to copy it.',
            'error'
          );
        }
      } finally {
        isSubmittingContact = false;
        if (submitInquiryBtn) {
          submitInquiryBtn.classList.remove('is-sending');
          submitInquiryBtn.removeAttribute('aria-busy');
        }
        syncCooldownButton();
      }
    });
  }

  if (copyInquiryBtn) {
    copyInquiryBtn.addEventListener('click', async () => {
      const fields = readContactFields();
      if (!fields.name.trim() || !fields.message.trim()) {
        setContactStatus('Enter your name and message first to copy the note.', 'error');
        return;
      }
      const { subject, bodyText } = buildInquiryPayload(fields);
      const ok = await copyTextSafely(`To: mereziko@gmail.com\nSubject: ${subject}\n\n${bodyText}`);
      if (ok) {
        copyInquiryBtn.classList.add('is-feedback-pop');
        setContactStatus('Formatted inquiry copied to clipboard for easy pasting.', 'success');
        setTimeout(() => copyInquiryBtn.classList.remove('is-feedback-pop'), 1800);
      } else {
        setContactStatus('Please email mereziko@gmail.com directly.', 'error');
      }
    });
  }

  // =======================================================================
  // 13. 2048 MINI-GAME MODAL (QUIET ACCESS VIA FOOTER / SIDEBAR)
  // =======================================================================
  const gameModal = document.getElementById('game-modal');
  const openGameBtns = Array.from(document.querySelectorAll('#open-game-btn, .open-game-trigger'));
  const closeGameBtn = document.getElementById('close-game');
  const resetGameBtn = document.getElementById('reset-game');
  const gridEl = document.getElementById('game-grid');
  const scoreEl = document.getElementById('game-score');
  const gameOverBanner = document.getElementById('game-over-banner');
  const finalScoreEl = document.getElementById('game-final-score');

  let board = [];
  let score = 0;
  const reachedMilestones = new Set();
  let winEventDispatched = false;
  let gameOverDispatched = false;

  const emitGame2048Event = (type, value) => {
    window.dispatchEvent(new CustomEvent('game2048', { detail: { type, value } }));
  };

  const emitGame2048Visibility = (open) => {
    window.dispatchEvent(new CustomEvent('game2048:visibility', { detail: { open: Boolean(open) } }));
  };

  const spawnTile = () => {
    const empty = [];
    for (let r = 0; r < 4; r++) {
      for (let c = 0; c < 4; c++) {
        if (board[r][c] === 0) empty.push({ r, c });
      }
    }
    if (empty.length > 0) {
      const rand = empty[Math.floor(Math.random() * empty.length)];
      board[rand.r][rand.c] = Math.random() < 0.9 ? 2 : 4;
    }
  };

  const renderBoard = () => {
    if (!gridEl || !scoreEl) return;
    gridEl.innerHTML = '';
    scoreEl.textContent = String(score);
    for (let r = 0; r < 4; r++) {
      for (let c = 0; c < 4; c++) {
        const val = board[r][c];
        const cell = document.createElement('div');
        cell.className = `game-cell ${val > 0 ? `tile-${val}` : ''}`;
        cell.textContent = val > 0 ? String(val) : '';
        gridEl.appendChild(cell);
      }
    }
  };

  const initGame = () => {
    board = Array.from({ length: 4 }, () => Array(4).fill(0));
    score = 0;
    reachedMilestones.clear();
    winEventDispatched = false;
    gameOverDispatched = false;
    if (gameOverBanner) gameOverBanner.hidden = true;
    spawnTile();
    spawnTile();
    renderBoard();
    if (gameModal && !gameModal.hidden) {
      emitGame2048Event('start', 0);
    }
  };

  const handleMove = (dir) => {
    const res = moveBoardMatrix(board, dir);
    if (!res.changed) return;
    board = res.board;
    score += res.gained;
    spawnTile();
    renderBoard();

    let maxTile = 0;
    for (let r = 0; r < 4; r++) {
      for (let c = 0; c < 4; c++) {
        if (board[r][c] > maxTile) maxTile = board[r][c];
      }
    }
    if (maxTile >= 2048 && !winEventDispatched) {
      winEventDispatched = true;
      emitGame2048Event('win', 2048);
    } else {
      for (const milestone of [1024, 512, 256, 128]) {
        if (maxTile >= milestone && !reachedMilestones.has(milestone)) {
          reachedMilestones.add(milestone);
          emitGame2048Event('milestone', milestone);
          break;
        }
      }
    }

    if (isBoardGameOver(board) && gameOverBanner && finalScoreEl) {
      finalScoreEl.textContent = `Final Score: ${score}`;
      gameOverBanner.hidden = false;
      if (!gameOverDispatched) {
        gameOverDispatched = true;
        emitGame2048Event('gameover', score);
      }
    }
  };

  const openGame2048 = () => {
    if (!gameModal) return false;
    gameModal.hidden = false;
    initGame();
    setSidebarOpen(false);
    emitGame2048Visibility(true);
    closeGameBtn?.focus();
    return true;
  };

  const closeGame2048 = () => {
    if (!gameModal || gameModal.hidden) return;
    gameModal.hidden = true;
    emitGame2048Visibility(false);
  };

  window.openGame2048 = openGame2048;
  window.__vladMascotBridge = {
    openGame2048,
    openProject: (projectId) => {
      if (!projectModal) return false;
      openProjectModal(projectId);
      return true;
    },
    openTech: (techId) => {
      if (!Array.isArray(TECH_STACK_NODES)) return false;
      const node = TECH_STACK_NODES.find(
        (n) => n.id.toLowerCase() === String(techId || '').toLowerCase() ||
               n.name.toLowerCase() === String(techId || '').toLowerCase()
      );
      if (!node) return false;
      const triggerBtn = document.querySelector(`.stack-logo-btn[data-tech-id="${node.id}"]`);
      openStackPanel(node, triggerBtn || null);
      return true;
    },
    preselectInquiry: (inquiryValue) => {
      if (typeof preselectInquiry !== 'function') return false;
      preselectInquiry(inquiryValue);
      return true;
    },
  };

  if (gameModal) {
    for (const triggerBtn of openGameBtns) {
      triggerBtn.addEventListener('click', () => {
        openGame2048();
      });
    }
  }
  if (closeGameBtn && gameModal) {
    closeGameBtn.addEventListener('click', () => {
      closeGame2048();
    });
  }
  if (gameModal) {
    gameModal.addEventListener('click', (e) => {
      if (e.target === gameModal) closeGame2048();
    });
  }
  if (resetGameBtn) resetGameBtn.addEventListener('click', initGame);

  for (const dirBtn of document.querySelectorAll('.dir-btn[data-dir]')) {
    dirBtn.addEventListener('click', () => {
      const dir = dirBtn.getAttribute('data-dir');
      if (dir) handleMove(dir);
    });
  }

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Tab') {
      if (gameModal && !gameModal.hidden) {
        trapTabFocus(gameModal, e);
        return;
      }
      if (certModal && !certModal.hidden) {
        trapTabFocus(certModal, e);
        return;
      }
      if (videoModal && !videoModal.hidden) {
        trapTabFocus(videoModal, e);
        return;
      }
      if (projectModal && !projectModal.hidden) {
        trapTabFocus(projectModal, e);
        return;
      }
      if (body.classList.contains('sidebar-open') && sidebarEl) {
        trapTabFocus(sidebarEl, e);
        return;
      }
    }

    if (e.key === 'Escape') {
      if (body.classList.contains('sidebar-open')) setSidebarOpen(false, { restoreFocus: true });
      closeStackPanel({ restoreFocus: true });
      closeProjectModal();
      closeVideoModal();
      closeCertModal();
      closeGame2048();
      return;
    }

    if (!gameModal || gameModal.hidden) return;
    if (e.key === 'ArrowUp') {
      e.preventDefault();
      handleMove('up');
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      handleMove('down');
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      handleMove('left');
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      handleMove('right');
    }
  });

  if (gameModal && new URLSearchParams(window.location.search).get('play2048') === '1') {
    openGame2048();
  }

  initMascot();
});

import * as THREE from './vendor/three/three.module.js';
import { PLYLoader } from './vendor/three/PLYLoader.js';

export function initPortrait({ reducedMotion }) {
  const canvas = document.getElementById('point-portrait');
  if (!canvas) return;
  const portrait = canvas.parentElement;
  const hero = portrait.closest('.point-hero');
  const techSection = document.getElementById('tech-stack');
  const projectsSection = document.getElementById('projects');
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: false, preserveDrawingBuffer: true });
  } catch (error) {
    console.warn('Portrait WebGL unavailable', error);
    return;
  }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
  renderer.setClearColor(0x000000, 0);
  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, .1, 20);
  camera.position.set(0, 0, 5);
  const overlayCanvas = document.createElement('canvas');
  overlayCanvas.className = 'particle-dispersion-overlay';
  overlayCanvas.setAttribute('aria-hidden', 'true');
  let overlayRenderer;
  if (!reducedMotion) {
    try {
      overlayRenderer = new THREE.WebGLRenderer({ canvas: overlayCanvas, alpha: true, antialias: false });
      overlayRenderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
      overlayRenderer.setClearColor(0x000000, 0);
      document.body.appendChild(overlayCanvas);
    } catch (error) {
      console.warn('Particle overlay unavailable', error);
    }
  }
  const overlayCamera = camera.clone();
  const material = new THREE.PointsMaterial({
    size: 1, sizeAttenuation: false, vertexColors: true,
  });
  let positions;
  let originalPositions;
  let destinations;
  let geometry;
  let fullIndices;
  let mobileIndices;
  let compact;
  let cloud;
  let occlusion;
  let center;
  let needsRender = false;
  let scrollProgress = 0;
  let pointerTarget = 0;
  let pointerStrength = 0;
  const pointer = new THREE.Vector2();

  const render = () => {
    needsRender = false;
    if (positions) {
      pointerStrength += (pointerTarget - pointerStrength) * .18;
      const active = pointerStrength > .001;
      for (let i = 0; i < originalPositions.length; i += 3) {
        const x = originalPositions[i] + (destinations[i] - originalPositions[i]) * scrollProgress;
        const y = originalPositions[i + 1] + (destinations[i + 1] - originalPositions[i + 1]) * scrollProgress;
        const dx = x - pointer.x;
        const dy = y - pointer.y;
        const distance = Math.hypot(dx, dy);
        const influence = active ? Math.max(0, 1 - distance / .19) ** 2 * pointerStrength * (1 - scrollProgress) : 0;
        const displacement = influence * .018 / Math.max(distance, .025);
        positions.array[i] = x + dx * displacement;
        positions.array[i + 1] = y + dy * displacement;
        positions.array[i + 2] = originalPositions[i + 2] + (destinations[i + 2] - originalPositions[i + 2]) * scrollProgress + influence * .025;
      }
      positions.needsUpdate = true;
      if (Math.abs(pointerTarget - pointerStrength) > .001) scheduleRender();
    }
    const lightMode = document.body.classList.contains('light-mode');
    if (occlusion) occlusion.material.color.set(lightMode ? 0xeef2f8 : 0x03040a);
    material.color.set(lightMode ? 0x304466 : 0xffffff);
    if (positions) {
      renderer.render(scene, camera);
      if (overlayRenderer && Number(overlayCanvas.style.opacity) > 0) {
        if (occlusion) occlusion.visible = false;
        overlayRenderer.render(scene, overlayCamera);
        if (occlusion) occlusion.visible = true;
      }
    }
  };
  const scheduleRender = () => {
    if (!needsRender) {
      needsRender = true;
      requestAnimationFrame(render);
    }
  };
  const resize = () => {
    const width = Math.max(1, portrait.clientWidth);
    const height = Math.max(1, portrait.clientHeight);
    renderer.setSize(width, height, false);
    const useCompact = width < 700;
    if (geometry && useCompact !== compact) {
      geometry.setIndex(useCompact ? mobileIndices : fullIndices);
      compact = useCompact;
    }
    const aspect = width / height;
    const viewHeight = Math.max(2.12, 2.08 / aspect);
    const mobileLift = width < 700 ? viewHeight * .34 : 0;
    const verticalOffset = 1.770883 / 2 - viewHeight / 2 + .025 + mobileLift;
    if (cloud && occlusion) {
      cloud.position.y = occlusion.position.y = -center.y + verticalOffset;
    }
    const fadeEnd = Math.min(100, (0.5 + (1.770883 / 2 - verticalOffset) / viewHeight) * 100);
    portrait.style.maskImage = `linear-gradient(to bottom, black ${Math.max(0, fadeEnd - 8)}%, transparent ${fadeEnd}%)`;
    camera.left = -viewHeight * aspect / 2;
    camera.right = viewHeight * aspect / 2;
    camera.top = viewHeight / 2;
    camera.bottom = -viewHeight / 2;
    camera.updateProjectionMatrix();
    if (overlayRenderer) {
      const overlayAspect = window.innerWidth / Math.max(1, window.innerHeight);
      overlayRenderer.setSize(window.innerWidth, window.innerHeight, false);
      overlayCamera.left = -viewHeight * overlayAspect / 2;
      overlayCamera.right = viewHeight * overlayAspect / 2;
      overlayCamera.top = viewHeight / 2;
      overlayCamera.bottom = -viewHeight / 2;
      overlayCamera.updateProjectionMatrix();
    }
    scheduleRender();
  };
  const updateScroll = () => {
    if (!positions) return;
    const distance = Math.max(0, window.scrollY);
    const travel = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    const halfway = Math.max(1, travel * .5);
    const firstStage = Math.min(window.innerHeight, halfway * .8);
    // Make the initial breakup visible in the hero, then continue it gradually
    // through the following sections until halfway down the page.
    const scroll = reducedMotion ? 0 : (distance <= firstStage
      ? .42 * distance / firstStage
      : .42 + .58 * THREE.MathUtils.clamp((distance - firstStage) / Math.max(1, halfway - firstStage), 0, 1));
    scrollProgress = scroll * scroll * (3 - 2 * scroll);
    // The hero stays in the document; only the already-dispersed particles
    // appear in the viewport overlay, never the assembled portrait.
    const sectionEntry = (section) => section ? Math.max(0, distance + section.getBoundingClientRect().top - window.innerHeight) : Infinity;
    const techEntry = sectionEntry(techSection);
    const projectsEntry = sectionEntry(projectsSection);
    const fadeStart = Math.max(0, techEntry - window.innerHeight * .5);
    const towardTech = THREE.MathUtils.smoothstep(distance, fadeStart, Math.max(fadeStart + 1, techEntry));
    const towardProjects = THREE.MathUtils.smoothstep(distance, techEntry, Math.max(techEntry + 1, projectsEntry));
    const sectionFade = (1 - .9 * towardTech) * (1 - towardProjects);
    const overlayOpacity = .22 * THREE.MathUtils.smoothstep(scrollProgress, .2, .4) * sectionFade;
    if (overlayRenderer) overlayCanvas.style.opacity = String(overlayOpacity);
    if (distance > 1) pointerTarget = 0;
    if (occlusion) occlusion.material.opacity = 1 - Math.min(1, scrollProgress * 5);
    scheduleRender();
  };
  new PLYLoader().load('./assets/vlad_point_cloud.ply', (loadedGeometry) => {
    geometry = loadedGeometry;
    geometry.computeBoundingBox();
    center = new THREE.Vector3();
    geometry.boundingBox.getCenter(center);
    positions = geometry.getAttribute('position');
    originalPositions = new Float32Array(positions.array);
    const colors = geometry.getAttribute('color');
    const normals = geometry.getAttribute('normal');
    const lightDirection = new THREE.Vector3(-.3, .45, .84).normalize();
    const whiteColors = new Float32Array(positions.count * 3);
    // Stretch the scan's actual tonal range, rather than washing all of its
    // midtones toward white. Its darker details carry the facial features.
    const luminances = new Float32Array(positions.count);
    for (let i = 0; i < positions.count; i++) {
      luminances[i] = .2126 * colors.getX(i) + .7152 * colors.getY(i) + .0722 * colors.getZ(i);
    }
    const sortedLuminances = Array.from(luminances).sort((a, b) => a - b);
    const dark = sortedLuminances[Math.floor(sortedLuminances.length * .02)];
    const light = sortedLuminances[Math.floor(sortedLuminances.length * .98)];
    const tonalRange = Math.max(.001, light - dark);
    for (let i = 0; i < positions.count; i++) {
      const diffuse = Math.max(0, normals.getX(i) * lightDirection.x + normals.getY(i) * lightDirection.y + normals.getZ(i) * lightDirection.z);
      const luminance = THREE.MathUtils.clamp((luminances[i] - dark) / tonalRange, 0, 1);
      const brightness = (.015 + .985 * Math.pow(luminance, 1.25)) * (.94 + .06 * diffuse);
      whiteColors[i * 3] = whiteColors[i * 3 + 1] = whiteColors[i * 3 + 2] = brightness;
    }
    geometry.setAttribute('color', new THREE.BufferAttribute(whiteColors, 3));
    const desktopSelection = [];
    const mobileSelection = [];
    const surface = new Map();
    const min = geometry.boundingBox.min;
    for (let i = 0; i < positions.count; i++) {
      const column = Math.round((positions.getX(i) - min.x) / .004773);
      const row = Math.round((positions.getY(i) - min.y) / .004773);
      let value = i + 1;
      value = Math.imul(value ^ (value >>> 16), 0x7feb352d);
      value = Math.imul(value ^ (value >>> 15), 0x846ca68b);
      const sample = ((value ^ (value >>> 16)) >>> 0) / 4294967296;
      if (sample < .60) desktopSelection.push(i);
      if (sample < .34) mobileSelection.push(i);
      surface.set(`${column},${row}`, i);
    }
    const triangles = [];
    for (const [key, index] of surface) {
      if (positions.getY(index) <= .35) continue;
      const [column, row] = key.split(',').map(Number);
      const right = surface.get(`${column + 1},${row}`);
      const above = surface.get(`${column},${row + 1}`);
      const diagonal = surface.get(`${column + 1},${row + 1}`);
      if (right !== undefined && above !== undefined) triangles.push(index, right, above);
      if (right !== undefined && above !== undefined && diagonal !== undefined) triangles.push(right, diagonal, above);
    }
    const maskGeometry = new THREE.BufferGeometry();
    maskGeometry.setAttribute('position', new THREE.BufferAttribute(originalPositions.slice(), 3));
    maskGeometry.setIndex(triangles);
    // Resample inside each small surface triangle. The original PLY is laid out
    // on a regular grid, so drawing its vertices directly produces moiré.
    // Interpolation keeps each replacement on the measured surface; triangles
    // crossing a depth discontinuity are deliberately left untouched.
    const sampledPositions = originalPositions.slice();
    const sampledColors = whiteColors.slice();
    const random = (n) => {
      let v = Math.imul(n ^ (n >>> 16), 0x7feb352d);
      v = Math.imul(v ^ (v >>> 15), 0x846ca68b);
      return ((v ^ (v >>> 16)) >>> 0) / 4294967296;
    };
    for (const [key, index] of surface) {
      const [column, row] = key.split(',').map(Number);
      const right = surface.get(`${column + 1},${row}`);
      const above = surface.get(`${column},${row + 1}`);
      if (right === undefined || above === undefined) continue;
      const offset = index * 3, r = right * 3, a = above * 3;
      if (Math.abs(originalPositions[r + 2] - originalPositions[offset + 2]) > .025 ||
          Math.abs(originalPositions[a + 2] - originalPositions[offset + 2]) > .025) continue;
      let u = random(index * 2 + 1), v = random(index * 2 + 2);
      if (u + v > 1) { u = 1 - u; v = 1 - v; }
      for (let axis = 0; axis < 3; axis++) {
        sampledPositions[offset + axis] = originalPositions[offset + axis] * (1 - u - v) + originalPositions[r + axis] * u + originalPositions[a + axis] * v;
        sampledColors[offset + axis] = whiteColors[offset + axis] * (1 - u - v) + whiteColors[r + axis] * u + whiteColors[a + axis] * v;
      }
    }
    originalPositions = sampledPositions;
    positions.array.set(sampledPositions);
    positions.needsUpdate = true;
    geometry.setAttribute('color', new THREE.BufferAttribute(sampledColors, 3));
    occlusion = new THREE.Mesh(maskGeometry, new THREE.MeshBasicMaterial({
      color: 0x03040a, side: THREE.DoubleSide, transparent: true, depthWrite: false,
    }));
    occlusion.position.set(-center.x, -center.y, -center.z - .01);
    occlusion.renderOrder = 0;
    scene.add(occlusion);
    fullIndices = new THREE.BufferAttribute(new Uint32Array(desktopSelection), 1);
    mobileIndices = new THREE.BufferAttribute(new Uint32Array(mobileSelection), 1);
    compact = undefined;
    destinations = new Float32Array(originalPositions.length);
    for (let i = 0; i < positions.count; i++) {
      const angle = i * 2.399963229728653;
      const radius = .35 + ((i * 73) % 997) / 997 * 1.45;
      destinations[i * 3] = originalPositions[i * 3] + Math.cos(angle) * radius;
      destinations[i * 3 + 1] = originalPositions[i * 3 + 1] + Math.sin(angle) * radius;
      destinations[i * 3 + 2] = originalPositions[i * 3 + 2] + (((i * 37) % 101) / 100 - .5) * 1.1;
    }
    cloud = new THREE.Points(geometry, material);
    cloud.frustumCulled = false;
    cloud.position.set(-center.x, -center.y - .13, -center.z);
    cloud.renderOrder = 1;
    scene.add(cloud);
    portrait.classList.add('has-points');
    resize();
    updateScroll();
  }, undefined, (error) => console.error('Could not load portrait point cloud', error));
  window.addEventListener('resize', resize, { passive: true });
  window.addEventListener('scroll', updateScroll, { passive: true });
  if (!reducedMotion) {
    hero.addEventListener('pointermove', (event) => {
      if (event.pointerType !== 'mouse' || !cloud) return;
      const bounds = portrait.getBoundingClientRect();
      const x = (event.clientX - bounds.left) / bounds.width;
      const y = (event.clientY - bounds.top) / bounds.height;
      pointer.set(camera.left + x * (camera.right - camera.left) - cloud.position.x,
        camera.top - y * (camera.top - camera.bottom) - cloud.position.y);
      pointerTarget = 1;
      scheduleRender();
    });
    hero.addEventListener('pointerleave', () => { pointerTarget = 0; scheduleRender(); });
  }
  new MutationObserver(scheduleRender).observe(document.body, { attributes: true, attributeFilter: ['class'] });
  resize();
}

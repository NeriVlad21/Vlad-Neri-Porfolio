import * as THREE from './vendor/three/three.module.js';
import { PLYLoader } from './vendor/three/PLYLoader.js';

export function initPortrait({ reducedMotion }) {
  const canvas = document.getElementById('point-portrait');
  if (!canvas) return;
  const portrait = canvas.parentElement;
  const hero = portrait.closest('.point-hero');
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
  const glowCanvas = document.createElement('canvas');
  glowCanvas.width = glowCanvas.height = 32;
  const glowContext = glowCanvas.getContext('2d');
  const glow = glowContext.createRadialGradient(16, 16, 0, 16, 16, 16);
  glow.addColorStop(0, 'rgba(255,255,255,1)');
  glow.addColorStop(.25, 'rgba(255,255,255,1)');
  glow.addColorStop(.48, 'rgba(255,255,255,.35)');
  glow.addColorStop(1, 'rgba(255,255,255,0)');
  glowContext.fillStyle = glow;
  glowContext.fillRect(0, 0, 32, 32);
  const glowTexture = new THREE.CanvasTexture(glowCanvas);
  const material = new THREE.PointsMaterial({
    size: 2.1, sizeAttenuation: false, vertexColors: true,
    map: glowTexture, transparent: true, alphaTest: .03, depthWrite: false,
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

  const render = () => {
    needsRender = false;
    const lightMode = document.body.classList.contains('light-mode');
    if (occlusion) occlusion.material.color.set(lightMode ? 0xeef2f8 : 0x03040a);
    material.color.set(lightMode ? 0x304466 : 0xffffff);
    if (positions) renderer.render(scene, camera);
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
    const mobileLift = width < 700 ? viewHeight * .18 : 0;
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
    scheduleRender();
  };
  const updateScroll = () => {
    if (!positions) return;
    const rect = hero.getBoundingClientRect();
    const scroll = reducedMotion ? 0 : THREE.MathUtils.clamp(-rect.top / (rect.height * .65), 0, 1);
    const progress = scroll * scroll * (3 - 2 * scroll);
    if (occlusion) occlusion.material.opacity = 1 - Math.min(1, progress * 5);
    for (let i = 0; i < originalPositions.length; i++) {
      positions.array[i] = originalPositions[i] + (destinations[i] - originalPositions[i]) * progress;
    }
    positions.needsUpdate = true;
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
    for (let i = 0; i < positions.count; i++) {
      const diffuse = Math.max(0, normals.getX(i) * lightDirection.x + normals.getY(i) * lightDirection.y + normals.getZ(i) * lightDirection.z);
      const lighting = 1.2 + .3 * diffuse;
      colors.setXYZ(i,
        Math.min(1, colors.getX(i) * lighting),
        Math.min(1, colors.getY(i) * lighting),
        Math.min(1, colors.getZ(i) * lighting));
    }
    colors.needsUpdate = true;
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
      if (sample < .72) desktopSelection.push(i);
      if (sample < .32) mobileSelection.push(i);
      if (positions.getY(i) > .35) surface.set(`${column},${row}`, i);
    }
    const triangles = [];
    for (const [key, index] of surface) {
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
  new MutationObserver(scheduleRender).observe(document.body, { attributes: true, attributeFilter: ['class'] });
  resize();
}

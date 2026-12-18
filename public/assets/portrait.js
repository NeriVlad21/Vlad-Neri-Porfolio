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
  const material = new THREE.PointsMaterial({
    size: 1,
    sizeAttenuation: false,
    vertexColors: true,
  });
  let positions;
  let originalPositions;
  let destinations;
  let geometry;
  let fullIndices;
  let mobileIndices;
  let compact;
  let needsRender = false;

  const render = () => {
    needsRender = false;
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
    const viewHeight = Math.max(2.18, 2.08 / aspect);
    const fadeEnd = Math.min(100, (0.5 + 1.015 / viewHeight) * 100);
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
    for (let i = 0; i < originalPositions.length; i++) {
      positions.array[i] = originalPositions[i] + (destinations[i] - originalPositions[i]) * progress;
    }
    positions.needsUpdate = true;
    scheduleRender();
  };
  new PLYLoader().load('./assets/vlad_point_cloud.ply', (loadedGeometry) => {
    geometry = loadedGeometry;
    geometry.computeBoundingBox();
    const center = new THREE.Vector3();
    geometry.boundingBox.getCenter(center);
    positions = geometry.getAttribute('position');
    originalPositions = new Float32Array(positions.array);
    const indices = [];
    const min = geometry.boundingBox.min;
    for (let i = 0; i < positions.count; i++) {
      const column = Math.round((positions.getX(i) - min.x) / .004773);
      const row = Math.round((positions.getY(i) - min.y) / .004773);
      if (column % 2 === 0 && row % 2 === 0) indices.push(i);
    }
    fullIndices = new THREE.BufferAttribute(Uint32Array.from({ length: positions.count }, (_, i) => i), 1);
    mobileIndices = new THREE.BufferAttribute(new Uint32Array(indices), 1);
    compact = undefined;
    destinations = new Float32Array(originalPositions.length);
    for (let i = 0; i < positions.count; i++) {
      const angle = i * 2.399963229728653;
      const radius = .35 + ((i * 73) % 997) / 997 * 1.45;
      destinations[i * 3] = originalPositions[i * 3] + Math.cos(angle) * radius;
      destinations[i * 3 + 1] = originalPositions[i * 3 + 1] + Math.sin(angle) * radius;
      destinations[i * 3 + 2] = originalPositions[i * 3 + 2] + (((i * 37) % 101) / 100 - .5) * 1.1;
    }
    const cloud = new THREE.Points(geometry, material);
    cloud.frustumCulled = false;
    cloud.position.set(-center.x, -center.y - .13, -center.z);
    scene.add(cloud);
    portrait.classList.add('has-points');
    resize();
    updateScroll();
  }, undefined, (error) => console.error('Could not load portrait point cloud', error));
  window.addEventListener('resize', resize, { passive: true });
  window.addEventListener('scroll', updateScroll, { passive: true });
  resize();
}

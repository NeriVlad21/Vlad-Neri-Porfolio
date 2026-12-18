import * as THREE from './vendor/three/three.module.js';
import { PLYLoader } from './vendor/three/PLYLoader.js';

export function initPortrait({ reducedMotion }) {
  const canvas = document.getElementById('point-portrait');
  if (!canvas) return;
  const portrait = canvas.parentElement;
  const hero = portrait.closest('.point-hero');
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: false, powerPreference: 'high-performance' });
  } catch (error) {
    console.warn('Portrait WebGL unavailable', error);
    return;
  }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
  renderer.setClearColor(0x000000, 0);
  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, .1, 20);
  camera.position.set(0, 0, 5);
  const material = new THREE.ShaderMaterial({
    uniforms: {
      progress: { value: 0 },
      pointSize: { value: 2 },
      lightMode: { value: false },
    },
    vertexShader: `
      attribute vec3 destination;
      uniform float progress;
      uniform float pointSize;
      varying vec3 vColor;
      void main() {
        vec3 surfaceNormal = normalize(normalMatrix * normal);
        vec3 lightDirection = normalize(vec3(-0.42, 0.68, 1.0));
        float diffuse = max(dot(surfaceNormal, lightDirection), 0.0);
        float luminance = dot(color, vec3(0.2126, 0.7152, 0.0722));
        float intensity = (0.30 + 0.70 * luminance) * (0.55 + 0.45 * diffuse);
        float depthLight = smoothstep(-0.35, 0.65, position.z);
        vColor = mix(vec3(0.69, 0.65, 0.83), vec3(1.0, 0.98, 1.0), diffuse * 0.65 + depthLight * 0.2) * intensity;
        vec3 displaced = mix(position, destination, progress);
        vec4 viewPosition = modelViewMatrix * vec4(displaced, 1.0);
        gl_Position = projectionMatrix * viewPosition;
        gl_PointSize = pointSize;
      }
    `,
    fragmentShader: `
      uniform bool lightMode;
      varying vec3 vColor;
      void main() {
        vec2 p = abs(gl_PointCoord - vec2(0.5));
        float edge = 1.0 - smoothstep(0.35, 0.5, max(p.x, p.y));
        vec3 color = lightMode ? vec3(0.12, 0.18, 0.29) * (0.6 + dot(vColor, vec3(0.2))) : vColor;
        gl_FragColor = vec4(color, edge);
      }
    `,
    transparent: true,
    depthWrite: false,
    vertexColors: true,
  });
  let points;
  let visible = true;
  let targetX = 0;
  let targetY = 0;
  let frame = 0;
  let lastFrame = 0;
  const resize = () => {
    const width = Math.max(1, portrait.clientWidth);
    const height = Math.max(1, portrait.clientHeight);
    renderer.setSize(width, height, false);
    const aspect = width / height;
    const viewHeight = Math.max(2.18, 2.08 / aspect);
    camera.left = -viewHeight * aspect / 2;
    camera.right = viewHeight * aspect / 2;
    camera.top = viewHeight / 2;
    camera.bottom = -viewHeight / 2;
    camera.updateProjectionMatrix();
    material.uniforms.pointSize.value = Math.max(1.5, Math.min(2.4, height / 350)) * renderer.getPixelRatio();
  };
  const draw = (time) => {
    frame = requestAnimationFrame(draw);
    if (!visible || time - lastFrame < 1000 / 30) return;
    lastFrame = time;
    const rect = hero.getBoundingClientRect();
    const scroll = reducedMotion ? 0 : THREE.MathUtils.clamp(-rect.top / (rect.height * .65), 0, 1);
    material.uniforms.progress.value = scroll * scroll * (3 - 2 * scroll);
    material.uniforms.lightMode.value = document.body.classList.contains('light-mode');
    if (points) {
      points.rotation.y += (targetX - points.rotation.y) * .08;
      points.rotation.x += (targetY - points.rotation.x) * .08;
    }
    renderer.render(scene, camera);
  };
  new PLYLoader().load('./assets/vlad_point_cloud.ply', (geometry) => {
    geometry.computeBoundingBox();
    const center = new THREE.Vector3();
    geometry.boundingBox.getCenter(center);
    const original = geometry.getAttribute('position');
    const originalPositions = new Float32Array(original.array);
    const destination = new Float32Array(original.count * 3);
    for (let i = 0; i < original.count; i++) {
      const angle = i * 2.399963229728653;
      const radius = .35 + ((i * 73) % 997) / 997 * 1.45;
      destination[i * 3] = originalPositions[i * 3] + Math.cos(angle) * radius;
      destination[i * 3 + 1] = originalPositions[i * 3 + 1] + Math.sin(angle) * radius;
      destination[i * 3 + 2] = originalPositions[i * 3 + 2] + (((i * 37) % 101) / 100 - .5) * 1.1;
    }
    geometry.setAttribute('destination', new THREE.BufferAttribute(destination, 3));
    const cloud = new THREE.Points(geometry, material);
    cloud.frustumCulled = false;
    cloud.position.set(-center.x, -center.y, -center.z);
    points = new THREE.Group();
    points.position.y = -.13;
    points.add(cloud);
    scene.add(points);
    resize();
    portrait.classList.add('has-points');
    frame = requestAnimationFrame(draw);
  }, undefined, (error) => console.error('Could not load portrait point cloud', error));
  if (!reducedMotion) {
    hero.addEventListener('pointermove', (event) => {
      if (event.pointerType !== 'mouse') return;
      const rect = hero.getBoundingClientRect();
      targetX = THREE.MathUtils.clamp((event.clientX - rect.left) / rect.width - .5, -.5, .5) * .25;
      targetY = THREE.MathUtils.clamp((event.clientY - rect.top) / rect.height - .5, -.5, .5) * .12;
    });
    hero.addEventListener('pointerleave', () => { targetX = 0; targetY = 0; });
  }
  window.addEventListener('resize', resize, { passive: true });
  document.addEventListener('visibilitychange', () => { visible = !document.hidden; });
  resize();
}

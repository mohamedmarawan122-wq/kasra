/* KASRA — hero 3D: liquid chrome form, studio environment, scroll + pointer driven */
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

const canvas = document.getElementById('hero-canvas');
const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

if (canvas) {
  try { init(); } catch (err) {
    console.warn('3D unavailable', err);
    canvas.style.display = 'none';
  }
}

function init() {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 100);
  camera.position.set(0, 0, 6.2);

  // studio reflections
  const pmrem = new THREE.PMREMGenerator(renderer);
  const env = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environment = env;

  // form
  const isMobile = window.matchMedia('(max-width: 760px)').matches;
  const SEG = isMobile ? 72 : 116;
  const geo = new THREE.SphereGeometry(1, SEG, SEG);
  const base = geo.attributes.position.array.slice(0);
  const mat = new THREE.MeshPhysicalMaterial({
    color: 0x8c8c96,
    metalness: 1,
    roughness: 0.09,
    envMapIntensity: 2.2,
    clearcoat: 1,
    clearcoatRoughness: 0.08
  });
  const blob = new THREE.Mesh(geo, mat);
  blob.position.set(isMobile ? 0 : 1.58, isMobile ? 1.03 : 0.86, 0);
  blob.scale.setScalar(isMobile ? 0.74 : 0.56);
  scene.add(blob);

  // ring
  const ringMat = new THREE.MeshStandardMaterial({ color: 0xEFE8DE, metalness: 0.95, roughness: 0.34, envMapIntensity: 1.1 });
  const ring = new THREE.Mesh(new THREE.TorusGeometry(1.58, 0.007, 8, 240), ringMat);
  ring.position.copy(blob.position);
  ring.rotation.set(1.15, 0.25, 0.3);
  ring.scale.setScalar(isMobile ? 0.62 : 0.46);
  scene.add(ring);

  // lights
  const key = new THREE.DirectionalLight(0xffffff, 2.1);
  key.position.set(-3, 4, 3);
  scene.add(key);

  const rim = new THREE.DirectionalLight(0xff5a1f, 4.2);
  rim.position.set(3.2, -1.4, -2.4);
  scene.add(rim);

  const fill = new THREE.PointLight(0x9fb4ff, 6, 14, 2);
  fill.position.set(-2.6, -1.8, 3.2);
  scene.add(fill);

  // geometry morph
  const pos = geo.attributes.position;
  let t = 0;
  function morph(time) {
    const arr = pos.array;
    for (let i = 0; i < arr.length; i += 3) {
      const x = base[i], y = base[i + 1], z = base[i + 2];
      const n =
        0.15 * Math.sin(x * 1.9 + time * 0.52) * Math.cos(y * 1.6 - time * 0.4) +
        0.11 * Math.sin(y * 2.7 + time * 0.66) * Math.cos(z * 2.0 + time * 0.31) +
        0.08 * Math.sin(z * 3.1 - time * 0.58) * Math.cos(x * 2.4 + time * 0.27);
      const s = 1 + n;
      arr[i] = x * s; arr[i + 1] = y * s; arr[i + 2] = z * s;
    }
    pos.needsUpdate = true;
    geo.computeVertexNormals();
  }

  // sizing
  function resize() {
    const rect = canvas.getBoundingClientRect();
    const w = Math.max(1, rect.width), h = Math.max(1, rect.height);
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    // keep the form fully in frame on narrow screens
    camera.position.z = camera.aspect < 0.85 ? 8.4 : camera.aspect < 1.3 ? 7.1 : 6.2;
    camera.updateProjectionMatrix();
  }

  // pointer parallax
  const pointer = { x: 0, y: 0, tx: 0, ty: 0 };
  window.addEventListener('pointermove', (e) => {
    pointer.tx = (e.clientX / window.innerWidth - 0.5) * 2;
    pointer.ty = (e.clientY / window.innerHeight - 0.5) * 2;
  }, { passive: true });

  // visibility gating
  let visible = true;
  const io = new IntersectionObserver((entries) => {
    entries.forEach((en) => { visible = en.isIntersecting; });
  }, { threshold: 0 });
  io.observe(canvas);

  let scrollT = 0;
  function onScroll() {
    const max = window.innerHeight * 1.4;
    scrollT = Math.min(1, (window.scrollY || 0) / max);
  }
  window.addEventListener('scroll', onScroll, { passive: true });

  resize();
  window.addEventListener('resize', resize);
  morph(0);
  renderer.render(scene, camera);

  const clock = new THREE.Clock();
  function loop() {
    requestAnimationFrame(loop);
    if (!visible || document.hidden) return;
    const dt = Math.min(clock.getDelta(), 0.05);
    t += dt;

    morph(t);

    pointer.x += (pointer.tx - pointer.x) * 0.045;
    pointer.y += (pointer.ty - pointer.y) * 0.045;

    blob.rotation.y = t * 0.14 + scrollT * 2.2 + pointer.x * 0.35;
    blob.rotation.x = Math.sin(t * 0.22) * 0.12 + scrollT * 0.5 - pointer.y * 0.22;
    blob.position.y = (isMobile ? 1.03 : 0.86) + Math.sin(t * 0.55) * 0.04 - scrollT * 0.3;

    ring.rotation.y = -t * 0.22 - scrollT * 1.4;
    ring.rotation.z = 0.3 + Math.sin(t * 0.3) * 0.1;
    ring.position.y = blob.position.y;

    camera.position.x += (pointer.x * 0.34 - camera.position.x) * 0.05;
    camera.position.y += (-pointer.y * 0.22 - camera.position.y) * 0.05;
    camera.lookAt(0, 0, 0);

    renderer.render(scene, camera);
  }

  if (reduce) {
    renderer.render(scene, camera);
  } else {
    requestAnimationFrame(loop);
  }
}

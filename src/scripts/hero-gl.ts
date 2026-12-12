/**
 * Three.js hero accent: a roshan screen of instanced eight-point-star tiles with a
 * warm lamp moving slowly behind it, so light falls through the gaps.
 * One InstancedMesh (one draw call) plus a glow plane. Capped at 30 fps, paused when
 * off-screen or hidden, and it removes itself if the first frames run slow.
 */
import {
  AmbientLight, Color, DirectionalLight, ExtrudeGeometry, InstancedMesh, Matrix4, Mesh, MeshStandardMaterial,
  PerspectiveCamera, PlaneGeometry, PointLight, Scene, Shape, ShaderMaterial, Vector2, Vector3, WebGLRenderer, Path,
} from "three";

function starTile(size = 1, R = 0.41, depth = 0.14) {
  const h = size / 2;
  const shape = new Shape();
  shape.moveTo(-h, -h); shape.lineTo(h, -h); shape.lineTo(h, h); shape.lineTo(-h, h); shape.closePath();
  const hole = new Path();
  const r = R * Math.cos(Math.PI / 4) / Math.cos(Math.PI / 8);
  for (let i = 0; i < 16; i++) {
    const a = (i * Math.PI) / 8 + Math.PI / 8;
    const rad = i % 2 === 0 ? R : r;
    const x = Math.cos(a) * rad, y = Math.sin(a) * rad;
    i === 0 ? hole.moveTo(x, y) : hole.lineTo(x, y);
  }
  hole.closePath();
  shape.holes.push(hole);
  const geo = new ExtrudeGeometry(shape, { depth, bevelEnabled: true, bevelThickness: 0.025, bevelSize: 0.02, bevelSegments: 1, curveSegments: 1 });
  geo.translate(0, 0, -depth / 2);
  return geo;
}

export function start(host: HTMLElement): () => void {
  const canvas = document.createElement("canvas");
  canvas.setAttribute("aria-hidden", "true");
  let renderer: WebGLRenderer;
  try {
    renderer = new WebGLRenderer({ canvas, antialias: false, alpha: true, powerPreference: "low-power" });
  } catch {
    return () => {};
  }
  if (!renderer.capabilities.isWebGL2) { renderer.dispose(); return () => {}; }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
  host.appendChild(canvas);

  const scene = new Scene();
  const camera = new PerspectiveCamera(32, 1, 0.1, 100);
  camera.position.set(0, 0, 14);

  // Lamp glow behind the screen
  const glowMat = new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { uCenter: { value: new Vector2(0.62, 0.45) }, uDim: { value: 1 }, uAspect: { value: 1.5 } },
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
    fragmentShader: `
      varying vec2 vUv; uniform vec2 uCenter; uniform float uDim; uniform float uAspect;
      void main(){
        vec2 d = vUv - uCenter; d.x *= uAspect;
        float r = length(d);
        float core = smoothstep(0.55, 0.0, r);
        float halo = smoothstep(1.2, 0.1, r) * 0.35;
        vec3 brass = vec3(0.95, 0.80, 0.45);
        vec3 deep = vec3(0.043, 0.239, 0.18);
        vec3 col = mix(deep, brass, core * core * 0.95 + halo * 0.3);
        gl_FragColor = vec4(col, (core * 0.9 + halo) * uDim);
      }`,
  });
  const glow = new Mesh(new PlaneGeometry(40, 24), glowMat);
  glow.position.z = -2.2;
  scene.add(glow);

  // The lattice
  const cols = 26, rows = 15;
  const mat = new MeshStandardMaterial({ color: new Color("#0d4433"), roughness: 0.55, metalness: 0.25 });
  const tiles = new InstancedMesh(starTile(), mat, cols * rows);
  const m = new Matrix4();
  let n = 0;
  for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
    m.makeTranslation(x - (cols - 1) / 2, y - (rows - 1) / 2, 0);
    tiles.setMatrixAt(n++, m);
  }
  tiles.rotation.set(-0.08, 0.14, 0);
  scene.add(tiles);

  scene.add(new AmbientLight("#2f6b55", 0.7));
  const key = new PointLight("#f1cf7a", 26, 18, 1.6);
  key.position.set(3, 1, 3.2);
  scene.add(key);
  const rim = new DirectionalLight("#c9a24b", 0.5);
  rim.position.set(-4, 5, 6);
  scene.add(rim);

  const target = new Vector3(3, 1, 3.2);
  const pointer = new Vector2(0, 0);
  let dim = 1;

  function resize() {
    const w = host.clientWidth, h = host.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.position.z = w / h < 1 ? 19 : 14;
    camera.updateProjectionMatrix();
    glowMat.uniforms.uAspect.value = w / h;
  }
  const ro = new ResizeObserver(resize);
  ro.observe(host);
  resize();

  const onPointer = (e: PointerEvent) => {
    const r = host.getBoundingClientRect();
    pointer.set(((e.clientX - r.left) / r.width) * 2 - 1, -(((e.clientY - r.top) / r.height) * 2 - 1));
  };
  const onTilt = (e: DeviceOrientationEvent) => {
    if (e.gamma == null || e.beta == null) return;
    pointer.set(Math.max(-1, Math.min(1, e.gamma / 30)), Math.max(-1, Math.min(1, (45 - e.beta) / 30)));
  };
  const onScroll = () => {
    const r = host.getBoundingClientRect();
    dim = Math.max(0.25, 1 - Math.max(0, -r.top) / Math.max(1, r.height));
  };
  window.addEventListener("pointermove", onPointer, { passive: true });
  window.addEventListener("deviceorientation", onTilt, { passive: true });
  window.addEventListener("scroll", onScroll, { passive: true });

  let visible = true, raf = 0, last = 0, t0 = performance.now();
  let frames = 0, checkStart = 0, stopped = false;
  const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible) loop(performance.now()); }, { threshold: 0 });
  io.observe(host);
  const onVis = () => { if (!document.hidden) loop(performance.now()); };
  document.addEventListener("visibilitychange", onVis);

  function loop(now: number) {
    cancelAnimationFrame(raf);
    if (stopped || !visible || document.hidden) return;
    raf = requestAnimationFrame(loop);
    if (now - last < 1000 / 30) return; // 30 fps cap
    last = now;
    const t = (now - t0) / 1000;
    // slow lamp drift, nudged by pointer or tilt
    target.set(2.6 + Math.sin(t * 0.21) * 2.2 + pointer.x * 1.4, 0.8 + Math.cos(t * 0.17) * 1.3 + pointer.y * 1.0, 3.2);
    key.position.lerp(target, 0.06);
    glowMat.uniforms.uCenter.value.set(0.5 + key.position.x / 22, 0.5 + key.position.y / 13);
    glowMat.uniforms.uDim.value += (dim - glowMat.uniforms.uDim.value) * 0.1;
    key.intensity = 26 * (0.75 + 0.25 * dim) * (0.94 + Math.sin(t * 2.1) * 0.03 + Math.sin(t * 5.3) * 0.02);
    tiles.rotation.y = 0.14 + pointer.x * 0.05;
    tiles.rotation.x = -0.08 + pointer.y * 0.04;
    renderer.render(scene, camera);

    // Performance guard: if the first ~1.5 s average under 24 fps, give up and keep the SVG
    if (!checkStart) checkStart = now;
    frames++;
    if (checkStart > 0 && now - checkStart > 1500) {
      const fps = (frames * 1000) / (now - checkStart);
      checkStart = -1;
      if (fps < 24) teardown();
      else host.classList.add("gl-ready");
    }
  }
  loop(performance.now());

  function teardown() {
    stopped = true;
    cancelAnimationFrame(raf);
    io.disconnect(); ro.disconnect();
    window.removeEventListener("pointermove", onPointer);
    window.removeEventListener("deviceorientation", onTilt);
    window.removeEventListener("scroll", onScroll);
    document.removeEventListener("visibilitychange", onVis);
    host.classList.remove("gl-ready");
    renderer.dispose();
    tiles.geometry.dispose(); mat.dispose(); glowMat.dispose();
    canvas.remove();
  }
  return teardown;
}

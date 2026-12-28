// 3D 게임이 함께 쓰는 무대: 그리기, 조명, 재질, 움직임
import * as T from './vendor/three.module.js';
export { T };

export const ease = (t) => 1 - (1 - t) ** 3;

/** aim: 화면 크기가 바뀔 때 카메라를 맞추는 함수, tick(dt): 매 장면 불리고 계속 움직여야 하면 true 를 준다 */
export function createStage(canvas, aim, tick = () => false) {
  const renderer = new T.WebGLRenderer({ canvas, alpha: true, antialias: true });
  renderer.shadowMap.enabled = true;
  renderer.toneMapping = T.NeutralToneMapping;
  renderer.toneMappingExposure = 1.15;
  const scene = new T.Scene();
  const camera = new T.PerspectiveCamera(30, 1, 0.1, 60);

  const mat = (color, roughness = 0.35, more = {}) => new T.MeshPhysicalMaterial({ color, roughness, clearcoat: 0.6, clearcoatRoughness: 0.25, ...more });
  const mesh = (geometry, material, parent, x = 0, y = 0, z = 0) => {
    const m = new T.Mesh(geometry, material);
    m.position.set(x, y, z);
    m.castShadow = m.receiveShadow = true;
    parent.add(m);
    return m;
  };
  const ball = (r, material, parent, x, y, z, sx = 1, sy = 1, sz = 1) => {
    const m = mesh(new T.SphereGeometry(r, 32, 24), material, parent, x, y, z);
    m.scale.set(sx, sy, sz);
    return m;
  };

  // 조명: 위에서 비추는 주 조명과, 앱 그림처럼 양옆의 분홍·하늘색 테두리 빛
  scene.add(new T.HemisphereLight('#ffffff', '#5a4a80', 1.5));
  const key = new T.DirectionalLight('#fff4e0', 2.1);
  key.position.set(2.5, 6, 6);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  Object.assign(key.shadow.camera, { left: -3, right: 3, top: 4, bottom: -3, near: 1, far: 16 });
  key.shadow.normalBias = 0.04;
  scene.add(key);
  for (const [color, x] of [['#ff2fd0', -6], ['#27d8ff', 6]]) {
    const rim = new T.DirectionalLight(color, 3);
    rim.position.set(x, 1.5, -3.5);
    scene.add(rim);
  }

  // 움직이는 것이 있을 때만 그린다
  const moves = new Set();
  let frame = 0, last = 0, dead = false;
  const wake = () => { if (!frame && !dead) { last = performance.now(); frame = requestAnimationFrame(loop); } };
  function loop(now) {
    frame = 0;
    const dt = Math.max(0, Math.min(0.05, (now - last) / 1000)); last = now;
    const busy = tick(dt);
    for (const m of [...moves]) {
      m.t = Math.min(1, m.t + dt / m.dur);
      m.step(m.t, dt);
      if (m.t === 1) { moves.delete(m); m.done(true); }
    }
    renderer.render(scene, camera);
    if ((moves.size || busy) && !frame && !dead) frame = requestAnimationFrame(loop);
  }

  const watcher = new ResizeObserver(() => {
    const w = canvas.clientWidth, height = canvas.clientHeight;
    if (!w || !height) return;
    renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
    renderer.setSize(w, height, false);
    camera.aspect = w / height;
    aim();
    camera.updateProjectionMatrix();
    wake();
  });
  watcher.observe(canvas);

  const cancel = () => { for (const m of moves) m.done(false); moves.clear(); };
  return {
    scene, camera, mat, mesh, ball, wake, cancel,
    /** 끝나면 true, 다시 시작하거나 나가서 끊기면 false */
    move: (dur, step) => new Promise((done) => { if (dead) return done(false); moves.add({ t: 0, dur, step, done }); wake(); }),
    floor(y) {
      const f = mesh(new T.CircleGeometry(3, 48), new T.ShadowMaterial({ opacity: 0.3 }), scene, 0, y, 0);
      f.rotation.x = -Math.PI / 2;
      f.castShadow = false;
    },
    clear(group) {
      group.traverse((o) => { o.geometry?.dispose(); o.material?.map?.dispose(); });
      group.clear();
    },
    dispose() {
      dead = true; cancel(); cancelAnimationFrame(frame); watcher.disconnect();
      renderer.dispose(); renderer.forceContextLoss();
    }
  };
}

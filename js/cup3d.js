// 컵 안 쏟기 3D 장면과 물의 움직임. 누구 차례인지는 games/cup.js 가 정한다
import { T, createStage, ease } from './stage3d.js';
import { cupLimit } from './logic.js';

const H = 1.75, LOW = 0.62, TOP = 0.82, BASE = -0.85; // (logic.js 의 cupLimit 과 같은 크기) 컵 높이, 바닥 반지름, 입구 반지름, 바닥 위치
const PULL = 55, DRAG = 3.4; // 물이 수평으로 돌아가려는 힘과, 출렁임이 잦아드는 정도
const wide = (y) => LOW + (TOP - LOW) * y / H;

export function createCup(canvas) {
  let fill = 0.5, run = null, time = 0;
  const lean = [0, 0], slope = [0, 0], speed = [0, 0]; // 컵 기울기, 컵에서 본 물 표면 기울기와 그 빠르기(라디안)
  const stage = createStage(canvas, () => { stage.camera.position.set(0, 2.7, 7.4); stage.camera.lookAt(0, 0, 0); }, tick);
  const { scene, mat, mesh, ball, move, wake } = stage;
  stage.floor(-1.35);

  const cup = new T.Group();
  cup.position.y = BASE;
  scene.add(cup);
  const gold = mat('#ffb52e', 0.28, { metalness: 0.25 }), white = mat('#ffffff', 0.2), black = mat('#2b1420', 0.4), blush = mat('#ff6fa5', 0.4);
  mesh(new T.CylinderGeometry(1.12, 0.95, 0.12, 56), mat('#ff5fa8', 0.25), cup, 0, -0.1, 0);
  mesh(new T.TorusGeometry(1.1, 0.045, 12, 56), gold, cup, 0, -0.04, 0).rotation.x = Math.PI / 2;

  const glass = new T.MeshPhysicalMaterial({ color: '#cfeaff', transparent: true, opacity: 0.24, roughness: 0.05, clearcoat: 1, side: T.DoubleSide, depthWrite: false });
  const wall = mesh(new T.CylinderGeometry(TOP, LOW, H, 56, 1, true), glass, cup, 0, H / 2, 0);
  const rim = mesh(new T.TorusGeometry(TOP, 0.04, 12, 56), new T.MeshPhysicalMaterial({ color: '#eaf6ff', transparent: true, opacity: 0.75, roughness: 0.05 }), cup, 0, H, 0);
  rim.rotation.x = Math.PI / 2;
  const grip = mesh(new T.TorusGeometry(0.42, 0.09, 14, 40, Math.PI * 1.1), glass, cup, 0.72, H * 0.52, 0);
  grip.rotation.z = -Math.PI * 0.55;
  wall.castShadow = rim.castShadow = grip.castShadow = false;
  wall.renderOrder = grip.renderOrder = 2;

  const blue = new T.MeshPhysicalMaterial({ color: '#2ba8ff', roughness: 0.08, clearcoat: 1, transparent: true, opacity: 0.88 });
  const water = mesh(new T.CylinderGeometry(1, 1, 1, 56, 6), blue, cup);
  const spots = water.geometry.attributes.position, home = Float32Array.from(spots.array);

  // 얼굴은 컵 앞면에 붙어 있다
  const eyes = [-1, 1].map((s) => {
    const e = new T.Group();
    e.position.set(s * 0.25, 1.02, wide(1) - 0.02);
    e.rotation.y = s * 0.3;
    ball(0.15, white, e, 0, 0, 0, 1, 1.2, 0.4);
    ball(0.08, black, e, 0, 0, 0.045, 1, 1.2, 0.4);
    ball(0.026, white, e, 0.025, 0.045, 0.08);
    ball(0.1, blush, cup, s * 0.46, 0.76, 0.58, 1, 0.65, 0.35).rotation.y = s * 0.65;
    cup.add(e);
    return e;
  });
  const smile = mesh(new T.TorusGeometry(0.12, 0.028, 12, 32, Math.PI), black, cup, 0, 0.78, wide(0.78) + 0.01);
  smile.rotation.z = Math.PI;
  const gasp = ball(0.1, black, cup, 0, 0.7, wide(0.7), 0.85, 1.15, 0.4);
  const drops = new T.Group();
  scene.add(drops);

  const angle = () => Math.hypot(slope[0], slope[1]);
  /** 물이 넘치는 각도 */
  const margin = () => cupLimit(fill);
  function draw() {
    cup.rotation.set(lean[1], 0, -lean[0]);
    const k = Math.tan(Math.min(1.25, angle())) / (angle() || 1), sx = slope[0] * k, sz = slope[1] * k;
    for (let i = 0; i < spots.count; i++) {
      const x = home[i * 3], v = home[i * 3 + 1] + 0.5, z = home[i * 3 + 2];
      const r = wide(fill * H) * 0.95, top = Math.min(H, Math.max(0.04, fill * H + (x * sx + z * sz) * r));
      const y = 0.02 + v * (top - 0.02), out = wide(y) * 0.95;
      spots.setXYZ(i, x * out, y, z * out);
    }
    spots.needsUpdate = true;
    water.geometry.computeVertexNormals();
    const fear = Math.min(1, angle() / margin());
    smile.visible = fear < 0.5; gasp.visible = !smile.visible;
    eyes.forEach((e) => e.scale.setScalar(1 + fear * 0.3));
  }
  function tick(dt) {
    if (run) {
      time += dt;
      const [x, z] = run.lean(time);
      lean[0] = x; lean[1] = z;
    }
    for (let n = 0; n < 5; n++) for (const i of [0, 1]) {
      speed[i] += (PULL * (goal(i) - slope[i]) - DRAG * speed[i]) * dt / 5;
      slope[i] += speed[i] * dt / 5;
    }
    draw();
    if (run) {
      const now = run;
      if (angle() > margin()) { run = null; now.end(false); } else if (time >= now.seconds) { run = null; now.end(true); } else now.step(time, angle() / margin());
    }
    return !!run || Math.hypot(...speed) + Math.abs(goal(0) - slope[0]) + Math.abs(goal(1) - slope[1]) > 0.01;
  }
  // 컵이 오른쪽(+x)으로 기울면 컵에서 본 물은 오른쪽이 높아진다. 앞(+z)도 같다
  const goal = (i) => lean[i];

  return {
    reset(level) {
      stage.cancel(); stage.clear(drops); run = null;
      lean.fill(0); slope.fill(0); speed.fill(0);
      fill = level; water.visible = true;
      draw(); wake();
    },
    /** 물을 level 까지 천천히 따른다 */
    pour(level) { const from = fill; return move(0.7, (t) => { fill = from + (level - from) * ease(t); }); },
    /** lean(시간)=[오른쪽, 앞] 기울기로 seconds 초를 버티면 true, 넘치면 false */
    hold(seconds, lean, step) { time = 0; return new Promise((end) => { run = { seconds, lean, step, end }; wake(); }); },
    /** 똑바로 세우기 */
    settle() { const [x, z] = lean; return move(0.4, (t) => { lean[0] = x * (1 - ease(t)); lean[1] = z * (1 - ease(t)); }); },
    spill() {
      const size = angle() || 1, dx = slope[0] / size, dz = slope[1] / size, x0 = lean[0], z0 = lean[1], f0 = fill;
      cup.updateMatrixWorld();
      for (let i = 0; i < 46; i++) {
        const side = (Math.random() - 0.5) * 1.3, p = cup.localToWorld(new T.Vector3((dx * Math.cos(side) - dz * Math.sin(side)) * TOP, H, (dz * Math.cos(side) + dx * Math.sin(side)) * TOP));
        const d = ball(0.05 + Math.random() * 0.09, blue, drops, p.x, p.y, p.z);
        d.castShadow = false; d.visible = false;
        const power = 0.8 + Math.random() * 2;
        d.userData = { wait: Math.random() * 0.45, v: new T.Vector3(dx * power + (Math.random() - 0.5), 1 + Math.random() * 1.8, dz * power + (Math.random() - 0.5)) };
      }
      return move(1.5, (t, dt) => {
        const f = ease(Math.min(1, t * 2));
        lean[0] = x0 + (dx * 1.25 - x0) * f; lean[1] = z0 + (dz * 1.25 - z0) * f;
        fill = f0 * (1 - f * 0.93);
        for (const d of drops.children) {
          const u = d.userData;
          if ((u.wait -= dt) > 0) continue;
          d.visible = true; u.v.y -= 8 * dt;
          d.position.addScaledVector(u.v, dt);
          if (d.position.y < -1.3) { d.position.y = -1.3; u.v.set(0, 0, 0); d.scale.set(1.8, 0.2, 1.8); }
        }
      });
    },
    dispose() { run = null; stage.dispose(); }
  };
}

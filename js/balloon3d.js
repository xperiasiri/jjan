// 풍선 펌프 3D 장면. 언제 터질지는 games/balloon.js 가 정한다
import { T, createStage, ease } from './stage3d.js';

const FLOOR = -1.4, KNOT = -0.62; // 바닥과 풍선 매듭의 높이
const START = 0.72; // 처음 크기. 꽉 차면 1.55
/** 풍선 옆모습: 아래는 뾰족하고 위는 둥글다. t 는 0(매듭)~1(꼭대기) */
const side = (t) => new T.Vector2(Math.sin(Math.PI * t) * (0.55 + 0.45 * Math.min(1, t * 1.6)), 1.2 - 1.1 * Math.cos(Math.PI * t));

export function createBalloon(canvas, onAir) {
  const stage = createStage(canvas, aim, tick);
  const { scene, camera, mat, mesh, ball, move, wake } = stage;
  function aim(shake = 0) {
    camera.position.set((Math.random() - 0.5) * shake, 1.7 + (Math.random() - 0.5) * shake, 9.4);
    camera.lookAt(0, 0.92, 0);
  }
  stage.floor(FLOOR);

  const blue = mat('#2f7bff', 0.25), dark = mat('#1d2350', 0.4), gold = mat('#ffb52e', 0.28, { metalness: 0.25 }), white = mat('#ffffff', 0.2), black = mat('#2b1420', 0.4);

  // 받침대와 주둥이
  mesh(new T.CylinderGeometry(0.55, 0.68, 0.34, 48), blue, scene, 0, FLOOR + 0.17, 0);
  mesh(new T.TorusGeometry(0.55, 0.05, 12, 48), gold, scene, 0, FLOOR + 0.34, 0).rotation.x = Math.PI / 2;
  mesh(new T.CylinderGeometry(0.1, 0.24, 0.42, 32), gold, scene, 0, FLOOR + 0.55, 0);

  // 옆에 선 손펌프와 호스
  const px = 1.55;
  mesh(new T.CylinderGeometry(0.42, 0.46, 0.12, 40), dark, scene, px, FLOOR + 0.06, 0.1);
  mesh(new T.CylinderGeometry(0.24, 0.24, 1, 40), blue, scene, px, FLOOR + 0.6, 0.1);
  for (const y of [0.18, 1.08]) mesh(new T.TorusGeometry(0.24, 0.045, 12, 40), gold, scene, px, FLOOR + y, 0.1).rotation.x = Math.PI / 2;
  const plunger = new T.Group();
  plunger.position.set(px, FLOOR + 1.1, 0.1);
  scene.add(plunger);
  mesh(new T.CylinderGeometry(0.05, 0.05, 0.95, 20), white, plunger, 0, 0.05, 0);
  const grip = mesh(new T.CapsuleGeometry(0.1, 0.62, 8, 20), mat('#ff4d5e', 0.3), plunger, 0, 0.55, 0);
  grip.rotation.z = Math.PI / 2;
  const hose = new T.CatmullRomCurve3([[px - 0.2, FLOOR + 0.2, 0.15], [1.05, FLOOR + 0.07, 0.55], [0.8, FLOOR + 0.07, 0.6], [0.4, FLOOR + 0.16, 0.35]].map((p) => new T.Vector3(...p)));
  mesh(new T.TubeGeometry(hose, 40, 0.06, 12), dark, scene);

  // 풍선. 얼굴까지 한 덩어리로 커진다
  const balloon = new T.Group();
  balloon.position.set(0, KNOT, 0);
  scene.add(balloon);
  const skin = new T.MeshPhysicalMaterial({ color: '#ff4f9a', roughness: 0.16, clearcoat: 1, clearcoatRoughness: 0.08 });
  mesh(new T.LatheGeometry(Array.from({ length: 49 }, (_, i) => side(0.03 + 0.97 * i / 48)), 64), skin, balloon);
  mesh(new T.ConeGeometry(0.15, 0.2, 24), skin, balloon, 0, 0.08, 0);
  const shine = new T.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.8 });
  const glow = ball(0.16, shine, balloon, -0.52, 1.88, 0.52, 0.7, 1.25, 0.25);
  glow.rotation.set(-0.5, -0.75, -0.65);
  const glow2 = ball(0.06, shine, balloon, -0.75, 1.52, 0.56, 0.8, 1, 0.4);
  glow.castShadow = glow2.castShadow = false;
  const blush = mat('#ff2f6e', 0.4), eyes = [], brows = [];
  for (const s of [-1, 1]) {
    const eye = new T.Group();
    eye.position.set(s * 0.3, 1.45, 0.87);
    eye.rotation.y = s * 0.3;
    ball(0.17, white, eye, 0, 0, 0, 1, 1.25, 0.45);
    ball(0.09, black, eye, 0, -0.01, 0.055, 1, 1.2, 0.4);
    ball(0.028, white, eye, 0.03, 0.05, 0.09);
    balloon.add(eye);
    eyes.push(eye);
    const brow = mesh(new T.CapsuleGeometry(0.03, 0.18, 6, 12), black, balloon, s * 0.3, 1.77, 0.82);
    brows.push(brow);
    ball(0.12, blush, balloon, s * 0.55, 1.18, 0.75, 1, 0.7, 0.35).rotation.y = s * 0.6;
  }
  const smile = mesh(new T.TorusGeometry(0.15, 0.032, 12, 32, Math.PI), black, balloon, 0, 1.17, 0.95);
  smile.rotation.z = Math.PI;
  const gasp = ball(0.13, black, balloon, 0, 1.08, 0.9, 0.85, 1.1, 0.45);
  const sweat = [-1, 1].map((s) => {
    const drop = ball(0.085, mat('#6fd6ff', 0.1), balloon, s * 0.72, 1.75, 0.55, 0.8, 1.3, 0.6);
    return drop;
  });

  const bits = new T.Group(), rag = new T.Group();
  scene.add(bits, rag);
  mesh(new T.ConeGeometry(0.2, 0.34, 7, 1, true), skin, rag, 0, KNOT + 0.02, 0).rotation.x = Math.PI;
  skin.side = T.DoubleSide;

  let size = START;
  const cool = new T.Color('#ff4f9a'), hot = new T.Color('#ff2020');
  /** f 는 0(여유)~1(터지기 직전). 커질수록 겁먹은 얼굴이 된다 */
  function mood(f) {
    skin.color.lerpColors(cool, hot, f);
    brows.forEach((b, i) => { b.rotation.z = Math.PI / 2 + (i ? -1 : 1) * (f * 0.6 + 0.08); b.position.y = 1.77 + f * 0.05; });
    eyes.forEach((e) => e.scale.setScalar(1 + f * 0.35));
    smile.visible = f < 0.3;
    gasp.visible = !smile.visible;
    gasp.scale.set(0.6 + f * 0.5, 0.5 + f * 1.1, 0.45);
    sweat.forEach((d, i) => { d.visible = f > (i ? 0.45 : 0.65); });
  }
  const shape = (wobble = 0) => balloon.scale.set(size * (1 + wobble), size * (1 - wobble * 0.7), size * (1 + wobble));

  /** 누르고 있는 동안: 펌프가 오르내리고 풍선이 커진다. onAir(dt) 가 크기(0~1)를 정한다 */
  let blowing = false, beat = 0;
  function tick(dt) {
    if (!blowing) return false;
    const level = onAir(dt);
    beat += dt;
    size = START + (1.55 - START) * level;
    mood(level);
    shape(blowing ? Math.sin(beat * 26) * (0.012 + level * 0.025) : 0);
    plunger.position.y = FLOOR + 0.89 + Math.cos(beat * 14) * 0.21;
    return blowing;
  }

  return {
    reset() {
      stage.cancel(); stage.clear(bits);
      blowing = false; size = START; mood(0); shape(); aim();
      balloon.visible = true; rag.visible = false;
      balloon.rotation.set(0, 0, 0);
      plunger.position.y = FLOOR + 1.1;
      wake();
    },
    /** 하던 판의 크기로 바로 맞춘다 */
    fill(level) { size = START + (1.55 - START) * level; mood(level); shape(); wake(); },
    /** 바람을 넣기 시작하거나 멈춘다 */
    hold(on) { blowing = on; if (on) wake(); else { shape(); wake(); } },
    /** 터질 듯 부들부들 */
    tremble(dur, power) {
      return move(dur, (t) => {
        const a = t === 1 ? 0 : power * (0.4 + t);
        balloon.rotation.z = Math.sin(t * dur * 62) * a * 0.6;
        shape(Math.sin(t * dur * 47) * a * 0.5);
      });
    },
    async pop() {
      balloon.visible = false; rag.visible = true;
      const y0 = KNOT + 1.2 * size, piece = new T.MeshPhysicalMaterial({ color: skin.color, roughness: 0.2, clearcoat: 1, side: T.DoubleSide });
      for (let i = 0; i < 34; i++) {
        const p = mesh(new T.SphereGeometry(0.45 * size, 6, 5, Math.random() * 6, 0.35 + Math.random() * 0.6, 0.9, 0.3 + Math.random() * 0.5), piece, bits);
        const d = new T.Vector3(Math.random() - 0.5, Math.random() - 0.4, Math.random() - 0.35).normalize();
        p.position.copy(d).multiplyScalar(size * 0.5).add(new T.Vector3(0, y0, 0));
        p.castShadow = false;
        p.userData.v = d.multiplyScalar(4 + Math.random() * 5);
      }
      const flash = ball(1, new T.MeshBasicMaterial({ color: '#fff6c8', transparent: true }), bits, 0, y0, 0);
      flash.castShadow = false;
      return move(1.5, (t, dt) => {
        const f = Math.min(1, t * 9);
        flash.scale.setScalar(size * (0.8 + f)); flash.material.opacity = 1 - f; flash.visible = f < 1;
        aim(Math.max(0, 0.5 - t * 1.4));
        for (const p of bits.children) {
          const v = p.userData.v;
          if (!v) continue;
          v.y -= 9 * dt; v.multiplyScalar(1 - dt * 1.2);
          p.position.addScaledVector(v, dt);
          p.rotation.x += 8 * dt; p.rotation.z += 6 * dt;
          p.scale.setScalar(Math.max(0.001, Math.min(1, (1 - t) * 3)));
        }
      });
    },
    dispose: stage.dispose
  };
}

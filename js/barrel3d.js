// 통아저씨 3D 장면. 그리기와 움직임만 맡고, 규칙은 games/barrel.js 에 있다
import * as T from './vendor/three.module.js';

const TOP = 1.3;
const REST = TOP + 0.1; // 평소 아저씨 목 높이
const radius = (y) => 1.12 + 0.28 * (1 - (y / TOP) ** 2);
const ease = (t) => 1 - (1 - t) ** 3;

function paint(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'));
  const t = new T.CanvasTexture(c);
  t.colorSpace = T.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

function woodTexture() {
  return paint(1024, 512, (g) => {
    const n = 16, w = 1024 / n;
    for (let i = 0; i < n; i++) {
      const light = 43 + (i * 7 % 5) * 2.2;
      g.fillStyle = `hsl(${25 + i % 3 * 2} 68% ${light}%)`;
      g.fillRect(i * w, 0, w, 512);
      for (let k = 0; k < 9; k++) {
        g.strokeStyle = `hsl(20 70% ${light - 9}% / .45)`;
        g.lineWidth = 1 + Math.random() * 2;
        const x = i * w + 6 + Math.random() * (w - 12), d = Math.random() * 8 - 4;
        g.beginPath(); g.moveTo(x, 0); g.bezierCurveTo(x + d, 170, x - d, 340, x, 512); g.stroke();
      }
      g.fillStyle = 'hsl(18 75% 17%)'; g.fillRect(i * w - 2.5, 0, 5, 512);
      g.fillStyle = 'hsl(33 90% 70% / .45)'; g.fillRect(i * w + 3, 0, 3, 512);
    }
  });
}

/** 구멍 하나: 금색 판, 칼 구멍, 번호 */
function plateTexture(number, used) {
  return paint(160, 192, (g) => {
    const box = (x, y, w, h, r, fill) => { g.fillStyle = fill; g.beginPath(); g.roundRect(x, y, w, h, r); g.fill(); };
    box(2, 2, 156, 188, 34, used ? '#6b5a3a' : '#8a5a10');
    box(9, 9, 142, 174, 28, used ? '#a58d5c' : '#ffd35c');
    box(66, 20, 28, 76, 12, '#1a0c08');
    g.fillStyle = used ? '#6b5a3a' : '#3b1d06';
    g.font = '900 78px system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(number, 80, 142);
  });
}

export function createBarrel(canvas, onTap) {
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

  const shaker = new T.Group();   // 덜컹거림
  const spin = new T.Group();     // 드래그로 도는 부분
  shaker.position.y = -TOP;
  spin.position.y = TOP;
  shaker.add(spin);
  scene.add(shaker);

  const floor = mesh(new T.CircleGeometry(3, 48), new T.ShadowMaterial({ opacity: 0.3 }), scene, 0, -TOP, 0);
  floor.rotation.x = -Math.PI / 2;
  floor.castShadow = false;

  // 통
  const line = Array.from({ length: 25 }, (_, i) => { const y = -TOP + i * TOP / 12; return new T.Vector2(radius(y), y); });
  mesh(new T.LatheGeometry(line, 64), new T.MeshPhysicalMaterial({ map: woodTexture(), roughness: 0.45, clearcoat: 0.5, clearcoatRoughness: 0.3 }), spin);
  const rim = mesh(new T.TorusGeometry(1.08, 0.075, 16, 64), mat('#8a4a1c'), spin, 0, TOP, 0);
  rim.rotation.x = Math.PI / 2;
  const inside = mesh(new T.CircleGeometry(1.08, 48), new T.MeshBasicMaterial({ color: '#1d0d08' }), spin, 0, TOP - 0.03, 0);
  inside.rotation.x = -Math.PI / 2;
  inside.castShadow = false;
  const gold = mat('#ffb52e', 0.28, { metalness: 0.25 });
  const hoops = new T.Group(), slotsGroup = new T.Group();
  spin.add(hoops, slotsGroup);
  function hoop(y, half) {
    const p = [[-half, 0.01], [-half, 0.055], [half, 0.055], [half, 0.01]].map(([d, out]) => new T.Vector2(radius(y + d) + out, y + d));
    mesh(new T.LatheGeometry(p, 64), gold, hoops);
  }

  const { uncle, arms, legs } = makeUncle();
  spin.add(uncle);

  /** 회식 자리의 아저씨: 넥타이를 머리에 두르고 코가 빨갛다. 원점은 목 */
  function makeUncle() {
    const u = new T.Group();
    const skin = mat('#ffc79a', 0.45), red = mat('#e8232f'), dark = mat('#2b1a16', 0.5), shirt = mat('#f7f7ff', 0.6), pants = mat('#2c3f8f', 0.6), blush = mat('#ff7f7a', 0.5), white = mat('#ffffff', 0.2);
    ball(0.6, skin, u, 0, 0.5, 0, 1.06, 0.98, 1);
    for (const s of [-1, 1]) {
      ball(0.15, skin, u, s * 0.63, 0.45, 0, 0.6, 1, 0.8);                // 귀
      ball(0.13, white, u, s * 0.2, 0.58, 0.5, 1, 1.2, 0.6);             // 눈
      ball(0.07, dark, u, s * 0.18, 0.57, 0.575, 1, 1.15, 0.5);
      ball(0.022, white, u, s * 0.18 + 0.025, 0.605, 0.612);
      const brow = mesh(new T.CapsuleGeometry(0.035, 0.17, 6, 12), dark, u, s * 0.22, 0.775, 0.53);
      brow.rotation.z = Math.PI / 2 - s * 0.25;
      ball(0.11, blush, u, s * 0.37, 0.36, 0.45, 1, 0.75, 0.4);          // 볼
      const m1 = ball(0.13, dark, u, s * 0.12, 0.265, 0.575, 1.25, 0.62, 0.6); // 콧수염
      m1.rotation.z = -s * 0.2;
      const m2 = ball(0.075, dark, u, s * 0.285, 0.27, 0.53, 1.35, 0.6, 0.6);
      m2.rotation.z = s * 0.7;
      ball(0.2, dark, u, s * 0.52, 0.62, -0.16, 0.55, 1, 1.4);           // 옆머리
    }
    ball(0.52, dark, u, 0, 0.52, -0.17, 1.05, 0.9, 0.9);                 // 뒷머리
    ball(0.13, mat('#ff4d4d', 0.25), u, 0, 0.42, 0.62);                  // 빨간 코
    ball(0.1, mat('#8c1420', 0.6), u, 0, 0.13, 0.52, 1.1, 0.7, 0.5);     // 입
    for (const x of [-0.07, 0, 0.07]) {                                  // 정수리 머리카락 세 가닥
      const hair = mesh(new T.CapsuleGeometry(0.014, 0.2, 4, 8), dark, u, x, 1.16, 0);
      hair.rotation.z = -x * 6;
    }
    const band = mesh(new T.TorusGeometry(0.545, 0.075, 14, 48), red, u, 0, 0.88, 0);
    band.rotation.x = Math.PI / 2 + 0.12;
    band.scale.set(0.93, 0.9, 1.25);
    ball(0.12, red, u, 0.5, 0.86, 0.22);
    const tie = new T.Shape();
    tie.moveTo(-0.05, 0); tie.lineTo(0.05, 0); tie.lineTo(0.12, -0.5); tie.lineTo(0, -0.64); tie.lineTo(-0.12, -0.5);
    const tieGeometry = new T.ExtrudeGeometry(tie, { depth: 0.03, bevelSize: 0.015, bevelThickness: 0.015, bevelSegments: 2 });
    const t1 = mesh(tieGeometry, red, u, 0.58, 0.84, 0.24); t1.rotation.set(0.1, 0.9, 0.3);
    const t2 = mesh(tieGeometry, red, u, 0.56, 0.84, 0.16); t2.rotation.set(0.1, 1.2, 0.75); t2.scale.setScalar(0.75);
    mesh(new T.CapsuleGeometry(0.5, 0.55, 8, 24), shirt, u, 0, -0.62, 0);
    for (const y of [-0.35, -0.6, -0.85]) ball(0.035, dark, u, 0, y, 0.5);
    const armList = [-1, 1].map((s) => {
      const arm = new T.Group();
      arm.position.set(s * 0.46, -0.28, 0);
      mesh(new T.CapsuleGeometry(0.13, 0.45, 6, 16), shirt, arm, 0, -0.28, 0);
      ball(0.16, skin, arm, 0, -0.68, 0);
      u.add(arm);
      return arm;
    });
    const legList = [-1, 1].map((s) => {
      const leg = new T.Group();
      leg.position.set(s * 0.24, -1.1, 0);
      mesh(new T.CapsuleGeometry(0.19, 0.5, 6, 16), pants, leg, 0, -0.35, 0);
      ball(0.2, dark, leg, 0, -0.78, 0.08, 0.95, 0.65, 1.4);
      u.add(leg);
      return leg;
    });
    return { uncle: u, arms: armList, legs: legList };
  }

  function makeKnife(color) {
    const k = new T.Group(); // +z 가 칼날 쪽
    const steel = mat('#e6edf7', 0.15, { metalness: 0.35 }), grip = mat(color, 0.25);
    const blade = new T.Shape();
    blade.moveTo(0, -0.07); blade.lineTo(0.75, -0.07); blade.lineTo(0.95, 0); blade.lineTo(0.75, 0.07); blade.lineTo(0, 0.07);
    const b = mesh(new T.ExtrudeGeometry(blade, { depth: 0.02, bevelSize: 0.01, bevelThickness: 0.01, bevelSegments: 1 }), steel, k);
    b.rotation.set(0, -Math.PI / 2, 0);
    ball(0.13, gold, k, 0, 0, -0.02, 0.8, 1.35, 0.4);
    const handle = mesh(new T.CapsuleGeometry(0.085, 0.28, 6, 16), grip, k, 0, 0, -0.25);
    handle.rotation.x = Math.PI / 2;
    ball(0.12, grip, k, 0, 0, -0.47);
    return k;
  }

  // ---- 움직임: 움직이는 것이 있을 때만 그린다 ----
  const moves = new Set();
  let frame = 0, last = 0, speed = 0, dragging = false, dead = false, slots = [], round = 0;
  const wake = () => { if (!frame && !dead) { last = performance.now(); frame = requestAnimationFrame(loop); } };
  function loop(now) {
    frame = 0;
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    if (!dragging && speed) {
      spin.rotation.y += speed * dt;
      speed *= Math.exp(-dt * 2.6);
      if (Math.abs(speed) < 0.05) speed = 0;
    }
    for (const m of [...moves]) {
      m.t = Math.min(1, m.t + dt / m.dur);
      m.step(m.t, dt);
      if (m.t === 1) { moves.delete(m); m.done(true); }
    }
    renderer.render(scene, camera);
    if (moves.size || speed || dragging) { frame = requestAnimationFrame(loop); }
  }
  /** 끝나면 true, 다시 시작하거나 나가서 끊기면 false */
  const move = (dur, step) => new Promise((done) => { moves.add({ t: 0, dur, step, done }); wake(); });
  const cancel = () => { for (const m of moves) m.done(false); moves.clear(); };

  /** 0 은 평소, 1 은 뒤로 물러나서 날아가는 아저씨까지 다 보이게 */
  function zoomOut(t) {
    camera.position.set(0, 2 + t * 1.2, 8.7 + t * 5.3);
    camera.lookAt(0, 0.42 + t * 1.35, 0);
  }

  function resize() {
    const w = canvas.clientWidth, height = canvas.clientHeight;
    if (!w || !height) return;
    renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
    renderer.setSize(w, height, false);
    camera.aspect = w / height;
    camera.updateProjectionMatrix();
    wake();
  }
  const watcher = new ResizeObserver(resize);
  watcher.observe(canvas);

  function clear(group) {
    group.traverse((o) => { o.geometry?.dispose(); o.material?.map?.dispose(); });
    group.clear();
  }

  function reset(count) {
    cancel(); round++;
    clear(slotsGroup); clear(hoops);
    zoomOut(0);
    speed = 0; spin.rotation.set(0, 0, 0); shaker.rotation.set(0, 0, 0);
    uncle.position.set(0, REST, 0); uncle.rotation.set(0, 0, 0); uncle.scale.setScalar(1);
    arms.forEach((a, i) => { a.rotation.set(0, 0, 0); legs[i].rotation.set(0, 0, 0); });
    const rows = count <= 8 ? 1 : count <= 20 ? 2 : 3;
    const ys = [[0], [0.45, -0.45], [0.66, 0, -0.66]][rows - 1];
    [-1.08, 1.08, ...(rows === 1 ? [0.6, -0.6] : rows === 2 ? [0] : [0.33, -0.33])].forEach((y) => hoop(y, rows === 3 && Math.abs(y) < 1 ? 0.035 : 0.075));
    slots = [];
    ys.forEach((y, r) => {
      const n = Math.floor(count / rows) + (r < count % rows ? 1 : 0);
      for (let i = 0; i < n; i++) {
        const a = (i + (r % 2) / 2) / n * Math.PI * 2;
        const g = new T.Group();
        const size = rows === 3 ? 0.48 : 0.6;
        g.position.set(Math.sin(a) * radius(y), y, Math.cos(a) * radius(y));
        g.rotation.set(Math.atan(0.56 * -y / TOP ** 2), a, 0, 'YXZ');
        const plate = mesh(new T.PlaneGeometry(size * 0.84, size), new T.MeshStandardMaterial({ map: plateTexture(slots.length + 1), transparent: true, roughness: 0.35 }), g, 0, 0, 0.045);
        plate.castShadow = false;
        slotsGroup.add(g);
        slots.push({ group: g, plate, angle: a, hole: size * 0.2, used: false });
      }
    });
    wake();
  }

  const v = new T.Vector3(), q = new T.Quaternion();
  /** 화면의 누른 자리에서 가장 가까운, 앞쪽을 보는 구멍 번호 */
  function slotAt(x, y) {
    const box = canvas.getBoundingClientRect();
    let best = 0, near = 36;
    scene.updateMatrixWorld();
    slots.forEach((s, i) => {
      if (s.used) return;
      s.group.getWorldPosition(v);
      const facing = new T.Vector3(0, 0, 1).applyQuaternion(s.group.getWorldQuaternion(q)).dot(camera.position.clone().sub(v).normalize());
      if (facing < 0.2) return;
      v.project(camera);
      const d = Math.hypot((v.x + 1) / 2 * box.width + box.left - x, (1 - v.y) / 2 * box.height + box.top - y);
      if (d < near) { near = d; best = i + 1; }
    });
    return best;
  }

  let from = null;
  canvas.onpointerdown = (e) => {
    if (from) return;
    from = { id: e.pointerId, x: e.clientX, y: e.clientY, last: e.clientX, at: e.timeStamp, moved: false };
    speed = 0;
    canvas.setPointerCapture(e.pointerId);
  };
  canvas.onpointermove = (e) => {
    if (e.pointerId !== from?.id) return;
    if (!from.moved && Math.hypot(e.clientX - from.x, e.clientY - from.y) < 9) return;
    if (!from.moved) { from.moved = dragging = true; wake(); }
    const turn = (e.clientX - from.last) / canvas.clientWidth * 4.4;
    const dt = Math.max(1, e.timeStamp - from.at) / 1000;
    spin.rotation.y += turn;
    speed = speed * 0.5 + turn / dt * 0.5;
    from.last = e.clientX; from.at = e.timeStamp;
  };
  const release = (e, tap) => {
    if (e.pointerId !== from?.id) return;
    const { moved, at } = from;
    from = null; dragging = false;
    if (moved) { speed = e.timeStamp - at > 90 ? 0 : Math.max(-14, Math.min(14, speed)); wake(); return; }
    if (tap) { const n = slotAt(e.clientX, e.clientY); if (n) onTap(n); }
  };
  canvas.onpointerup = (e) => release(e, true);
  canvas.onpointercancel = (e) => release(e, false);

  return {
    reset,
    /** 말로 고른 구멍이 뒤에 있으면 앞으로 돌린다 */
    async face(n) {
      const start = spin.rotation.y;
      let d = (-slots[n - 1].angle - start) % (Math.PI * 2);
      if (d > Math.PI) d -= Math.PI * 2; else if (d < -Math.PI) d += Math.PI * 2;
      speed = 0;
      if (Math.abs(d) < 0.9) return true;
      return move(0.25 + Math.abs(d) * 0.12, (t) => { if (!dragging) spin.rotation.y = start + d * ease(t); });
    },
    async stab(n, color) {
      const s = slots[n - 1];
      s.used = true;
      const knife = makeKnife(color);
      knife.rotation.set(-0.42, Math.PI, 0, 'YXZ'); // 손잡이가 살짝 아래로 처져서 정면에서도 색이 보인다
      s.group.add(knife);
      const place = (d) => knife.position.set(0, s.hole - d * 0.45, 0.1 + d);
      place(1.6);
      if (!await move(0.2, (t) => place(1.6 * (1 - t * t)))) return false;
      s.plate.material.map.dispose();
      s.plate.material.map = plateTexture(n, true);
      return move(0.22, (t) => { shaker.rotation.x = -Math.sin(t * Math.PI) * 0.035; });
    },
    /** 덜컹덜컹. power 가 클수록 세다 */
    rattle(dur, power) {
      return move(dur, (t) => {
        const a = power * Math.sin(t * Math.PI) ** 0.5 * (0.4 + t);
        shaker.rotation.z = t === 1 ? 0 : Math.sin(t * dur * 48) * a;
        uncle.position.y = REST + (t === 1 ? 0 : Math.abs(Math.sin(t * dur * 31)) * a * 2.2);
      });
    },
    /** 아저씨가 튀어 올랐다가 거꾸로 통에 처박힌다 */
    async pop(onLand) {
      const mine = round, bits = new T.Group(), colors = ['#ff5c8a', '#ffd35c', '#6fd6ff', '#7ee0a1', '#c6a6ff'];
      const box = new T.BoxGeometry(0.1, 0.1, 0.02);
      for (let i = 0; i < 46; i++) {
        const b = mesh(box, new T.MeshStandardMaterial({ color: colors[i % 5], roughness: 0.4 }), bits, 0, TOP, 0);
        b.castShadow = false;
        const a = Math.random() * 6.28, p = 0.6 + Math.random() * 1.9;
        b.userData.v = [Math.cos(a) * p, 3.5 + Math.random() * 4, Math.sin(a) * p];
      }
      slotsGroup.add(bits);
      move(1.9, (t, dt) => {
        for (const b of bits.children) {
          const f = b.userData.v;
          f[1] -= 8 * dt;
          b.position.x += f[0] * dt; b.position.y += f[1] * dt; b.position.z += f[2] * dt;
          b.rotation.x += 9 * dt; b.rotation.y += 7 * dt;
          b.scale.setScalar(Math.min(1, (1 - t) * 4) || 0.001);
        }
      });
      // 앞을 보면서 날아가야 표정이 보인다
      const back = -spin.rotation.y;
      const ok = await move(1.05, (t) => {
        zoomOut(ease(Math.min(1, t * 2.2)));
        uncle.position.y = REST + 2.7 * ease(t);
        uncle.rotation.y = back * Math.min(1, t * 4) + Math.max(0, t - 0.4) * 10.5;
        arms.forEach((a, i) => { a.rotation.z = (i ? 1 : -1) * (2.5 * Math.min(1, t * 6) + Math.sin(t * 40) * 0.25); });
        legs.forEach((l, i) => { l.rotation.x = Math.sin(t * 34 + i * Math.PI) * 0.6; });
      });
      if (!ok || mine !== round) return false;
      uncle.rotation.set(0, back + Math.PI, 0, 'YXZ');
      arms.forEach((a) => a.rotation.set(0, 0, 0));
      if (!await move(0.42, (t) => { uncle.position.y = 0.25 + (REST + 2.45) * (1 - t * t); uncle.rotation.x = Math.PI * Math.min(1, t * 1.6); })) return false;
      onLand();
      return move(1.7, (t) => {
        const fade = 1 - t;
        zoomOut(1 - ease(Math.min(1, t * 1.6)));
        shaker.rotation.z = Math.sin(t * 40) * 0.05 * fade ** 3;
        legs.forEach((l, i) => { l.rotation.x = Math.sin(t * 30 + i * Math.PI) * 0.55 * fade; l.rotation.z = (i ? 1 : -1) * 0.38 * Math.min(1, t * 5); });
      });
    },
    dispose() {
      dead = true; cancel(); cancelAnimationFrame(frame); watcher.disconnect();
      renderer.dispose(); renderer.forceContextLoss();
    }
  };
}

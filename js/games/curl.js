import { h, button, penaltyButton, sound, players, keeper } from '../core.js';
import { shuffle, CURL, slideCaps, restCaps, launchSpeed, curlLosers } from '../logic.js';

const COLORS = ['#ff4f8b', '#3fc8ff', '#d4ff3f', '#b57bff', '#ffb52e', '#4fe08a', '#ff7a45', '#7f9bff', '#ffffff', '#38e0d0', '#ff9ad5', '#e8c07a'];
const { WIDTH, HEIGHT, LINE, R } = CURL;
const TOP = 16, FULL = HEIGHT + TOP; // 상 끝 너머로 떨어지는 모습이 보이게 위를 비워 둔다
const STEP = 1 / 240;

export default {
  id: 'curl', name: '병뚜껑 컬링', desc: '상 끝까지 아슬아슬!', color: '#ff9f6b', alias: ['컬링', '병뚜껑'],
  hint: '병뚜껑을 위로 튕기세요. 끝나면 “다시”',
  mount(root) {
    const keep = keeper('curl');
    let order = [], at = 0, caps = [], falls = [], stage = 'aim', losers = [], drag = null, crossed = false;
    let frame = 0, timer = 0, last = 0, rest = 0, clacked = 0, dirty = true;
    const info = h('p', { class: 'turn curl-info', role: 'status' });
    const canvas = h('canvas', { class: 'curl-table', role: 'img', 'aria-label': '병뚜껑을 튕기는 술상' });
    const pen = canvas.getContext('2d');
    const penalty = penaltyButton(true), again = button('다시 하기', reset, 'green');
    const wood = new Image();
    wood.onload = () => { dirty = true; };
    wood.src = 'img/table.jpg';

    const mine = () => caps.find((c) => c.id === order[at]);
    const names = (ids) => ids.map((id) => id + 1 + '번').join(', ');

    function reset() {
      clearTimeout(timer); keep.clear();
      order = shuffle(Array.from({ length: players() }, (_, i) => i));
      at = 0; caps = []; falls = []; losers = [];
      penalty.hidden = again.hidden = true;
      ready();
    }
    /** 다음 사람의 병뚜껑을 출발 자리에 놓는다. 튕겨 온 뚜껑이 있으면 피해서 놓는다 */
    function ready(note = '') {
      stage = 'aim'; drag = null; crossed = false; dirty = true;
      const y = HEIGHT - R - 5, spots = [50, 36, 64, 22, 78, 10, 90];
      const free = (x) => caps.every((c) => Math.hypot(c.x - x, c.y - y) > R * 2.1);
      caps.push({ id: order[at], x: spots.find(free) ?? 50, y, vx: 0, vy: 0, turn: 0 });
      const next = order[at + 1];
      info.replaceChildren(note, h('b', {}, `${order[at] + 1}번`), ' 차례!', next === undefined ? ' · 마지막' : ` · 다음은 ${next + 1}번`);
    }
    function shoot(vx, vy) {
      const cap = mine();
      drag = null; dirty = true;
      const v = launchSpeed(vx, vy);
      if (!v) return;
      [cap.vx, cap.vy] = v;
      stage = 'move'; rest = 0; crossed = false;
      // 구르는 중에 나갔다 와서 다시 튕기지 못하게, 어디에 설지 미리 계산해 저장한다
      const { caps: end, reach } = restCaps(caps, cap.id);
      if (reach) keep.save({ order, at: at + 1, caps: end });
      sound.puff(0.18);
      navigator.vibrate?.(15);
    }
    function settled() {
      const cap = mine();
      if (cap && !crossed) {
        caps = caps.filter((c) => c !== cap);
        sound.beep(300, 0, 0.12, 'triangle');
        return ready('선을 못 넘었어요. 다시! ');
      }
      stage = 'wait';
      const close = cap && cap.y < R;
      if (cap) { info.textContent = `${cap.id + 1}번 · 끝에서 ${cap.y.toFixed(1)}cm${close ? ' · 아슬아슬!' : ''}`; if (close) sound.slide(500, 1000, 0.3); }
      at++;
      timer = setTimeout(at < order.length ? ready : finish, 900);
    }
    function finish() {
      stage = 'over'; keep.clear(); dirty = true;
      losers = curlLosers(order, caps);
      const fell = losers.some((id) => !caps.some((c) => c.id === id));
      info.replaceChildren(h('span', { class: 'result-line red-text' + (losers.length > 2 ? ' many' : '') }, `${names(losers)} 당첨!`),
        h('small', {}, fell ? '상에서 떨어졌어요' : '아무도 안 떨어져서 끝에서 가장 먼 사람이 마셔요'));
      sound.buzz();
      penalty.hidden = again.hidden = false;
      window.scrollTo(0, 0);
    }

    // ---- 움직임 ----
    function tick(now) {
      frame = requestAnimationFrame(tick);
      const dt = Math.min(0.05, (now - last) / 1000 || 0);
      last = now;
      if (stage === 'move') {
        rest += dt;
        for (; rest >= STEP; rest -= STEP) {
          const { hit, fell } = slideCaps(caps, STEP);
          const cap = mine();
          if (!cap || cap.y < LINE || hit) crossed = true;
          if (hit > 6 && now - clacked > 50) { clacked = now; sound.beep(1700, 0, 0.05, 'square'); sound.beep(2600, 0.01, 0.06, 'triangle'); navigator.vibrate?.(25); }
          for (const c of fell) { falls.push({ ...c, age: 0 }); crossed = true; info.textContent = `${c.id + 1}번 떨어졌다!`; sound.slide(900, 120, 0.6); navigator.vibrate?.([80, 40, 160]); }
          if (fell.length) caps = caps.filter((c) => !fell.includes(c));
        }
        if (caps.every((c) => !c.vx && !c.vy)) settled();
        dirty = true;
      }
      if (falls.length) { falls.forEach((f) => { f.age += dt; }); falls = falls.filter((f) => f.age < 0.7); dirty = true; }
      if (dirty) draw();
    }

    // ---- 그림 ----
    function drawCap(c, size = 1) {
      const r = R * size, color = COLORS[c.id];
      pen.save();
      pen.translate(c.x, c.y);
      pen.shadowColor = '#000a'; pen.shadowBlur = 8; pen.shadowOffsetY = 3;
      pen.rotate(c.turn || 0);
      pen.beginPath();
      for (let i = 0; i <= 84; i++) { const a = i / 84 * Math.PI * 2, d = r * (0.955 + 0.045 * Math.cos(a * 21)); pen.lineTo(Math.cos(a) * d, Math.sin(a) * d); }
      pen.fillStyle = color; pen.fill();
      pen.shadowColor = 'transparent';
      pen.lineWidth = r * 0.06;
      pen.strokeStyle = '#0005';
      for (let i = 0; i < 21; i++) { const a = (i + 0.5) / 21 * Math.PI * 2; pen.beginPath(); pen.moveTo(Math.cos(a) * r * 0.8, Math.sin(a) * r * 0.8); pen.lineTo(Math.cos(a) * r * 0.93, Math.sin(a) * r * 0.93); pen.stroke(); }
      pen.rotate(-(c.turn || 0));
      const shine = pen.createRadialGradient(-r * 0.35, -r * 0.4, r * 0.05, 0, 0, r);
      shine.addColorStop(0, '#ffffffd0'); shine.addColorStop(0.35, '#ffffff20'); shine.addColorStop(1, '#00000055');
      pen.beginPath(); pen.arc(0, 0, r * 0.78, 0, 7); pen.fillStyle = color; pen.fill(); pen.fillStyle = shine; pen.fill();
      pen.fillStyle = '#15132b'; pen.textAlign = 'center'; pen.textBaseline = 'middle';
      pen.font = `800 ${r * 0.95}px system-ui, sans-serif`;
      pen.fillText(c.id + 1, 0, r * 0.06);
      pen.restore();
    }
    function draw() {
      const wide = canvas.clientWidth;
      if (!wide) return; // 룰렛에 가려져 있다
      dirty = false;
      const scale = wide * Math.min(3, devicePixelRatio || 1) / WIDTH;
      if (canvas.width !== Math.round(WIDTH * scale)) { canvas.width = Math.round(WIDTH * scale); canvas.height = Math.round(FULL * scale); }
      pen.setTransform(scale, 0, 0, scale, 0, TOP * scale);
      pen.fillStyle = '#0a0916'; pen.fillRect(0, -TOP, WIDTH, TOP);
      if (wood.naturalWidth) pen.drawImage(wood, 0, 0, WIDTH, HEIGHT); else { pen.fillStyle = '#8a5229'; pen.fillRect(0, 0, WIDTH, HEIGHT); }
      const near = pen.createLinearGradient(0, 0, 0, 28);
      near.addColorStop(0, '#ff3f6c88'); near.addColorStop(1, '#ff3f6c00');
      pen.fillStyle = near; pen.fillRect(0, 0, WIDTH, 28);
      pen.fillStyle = '#ffd9a0'; pen.fillRect(0, 0, WIDTH, 0.8);
      pen.fillStyle = '#4a2810'; pen.fillRect(0, -2.4, WIDTH, 2.4); // 상의 옆면
      pen.fillStyle = '#a29ed0'; pen.textAlign = 'center'; pen.textBaseline = 'middle'; pen.font = '700 4.4px system-ui, sans-serif';
      pen.fillText('낭떠러지', WIDTH / 2, -TOP / 2 - 1);
      pen.strokeStyle = '#fff9'; pen.lineWidth = 0.7; pen.setLineDash([3, 2.4]);
      pen.beginPath(); pen.moveTo(0, LINE); pen.lineTo(WIDTH, LINE); pen.stroke(); pen.setLineDash([]);
      const cap = stage === 'aim' && mine();
      if (cap && !drag) {
        pen.fillStyle = '#fff'; pen.font = '700 4.6px system-ui, sans-serif';
        pen.fillText('뚜껑을 잡고 위로 튕기세요', WIDTH / 2, LINE + 3.8);
      }
      caps.forEach((c) => drawCap(c));
      for (const c of caps) if (c === cap || (stage === 'over' && losers.includes(c.id))) {
        pen.beginPath(); pen.arc(c.x, c.y, R + 1.6, 0, 7); pen.lineWidth = 1; pen.strokeStyle = c === cap ? '#fff' : '#ff3f6c'; pen.stroke();
      }
      for (const f of falls) { pen.globalAlpha = 1 - f.age / 0.7; drawCap({ ...f, y: f.y - f.age * 12, turn: f.turn + f.age * 8 }, 1 - f.age); pen.globalAlpha = 1; }
    }

    // ---- 손가락 ----
    const spot = (e) => { const box = canvas.getBoundingClientRect(), k = WIDTH / box.width; return { x: (e.clientX - box.left) * k, y: (e.clientY - box.top) * k - TOP, t: e.timeStamp }; };
    /** 손을 떼기 직전 0.08초 동안의 빠르기 */
    function release(e) {
      if (!drag || e.pointerId !== drag.id) return;
      const end = drag.path[drag.path.length - 1], recent = drag.path.filter((p) => end.t - p.t <= 80), first = recent[0];
      const long = (end.t - first.t) / 1000, stale = e.timeStamp - end.t > 90; // 멈췄다가 뗀 것
      if (long <= 0 || stale) { drag = null; dirty = true; return; }
      shoot((end.x - first.x) / long, (end.y - first.y) / long);
    }
    canvas.onpointerdown = (e) => {
      if (stage !== 'aim' || drag || e.button) return;
      const p = spot(e), cap = mine();
      if (Math.hypot(p.x - cap.x, p.y - cap.y) > R * 2.2) return;
      sound.unlock();
      drag = { id: e.pointerId, dx: cap.x - p.x, dy: cap.y - p.y, path: [p] };
      dirty = true;
      try { canvas.setPointerCapture(e.pointerId); } catch { /* 없어도 된다 */ }
    };
    canvas.onpointermove = (e) => {
      if (!drag || e.pointerId !== drag.id) return;
      const p = spot(e), cap = mine();
      drag.path.push(p);
      cap.x = Math.min(WIDTH - R, Math.max(R, p.x + drag.dx));
      cap.y = Math.min(HEIGHT - R, Math.max(LINE + 1, p.y + drag.dy));
      dirty = true;
      if (p.y + drag.dy < LINE - 12) release(e); // 손으로 끝까지 밀고 가지 못한다
    };
    canvas.onpointerup = release;
    canvas.onpointercancel = () => { drag = null; dirty = true; };
    const resized = () => { dirty = true; };
    const watch = new ResizeObserver(resized);

    root.append(h('h1', {}, '병뚜껑 컬링'),
      h('p', { class: 'muted' }, '상 끝에 가깝게 세우세요. 떨어지면 당첨! 남의 뚜껑을 쳐서 떨어뜨려도 돼요.'),
      info, penalty, canvas, again);
    watch.observe(canvas);
    const old = keep.load();
    reset();
    if (old) {
      ({ order, at, caps } = old);
      keep.save(old);
      if (at < order.length) { ready(); again.hidden = false; } else finish();
    }
    frame = requestAnimationFrame(tick);
    return {
      command({ has }) { if (has('다시', '한판') && stage === 'over') reset(); },
      unmount() { cancelAnimationFrame(frame); clearTimeout(timer); watch.disconnect(); }
    };
  }
};

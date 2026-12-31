import { h, button, penaltyButton, sound, store, players, keeper } from '../core.js';
import { shuffle, CURL, slideCaps, restCaps, launchSpeed, flickSpeed, curlLosers } from '../logic.js';

const COLORS = ['#ff4f8b', '#3fc8ff', '#d4ff3f', '#b57bff', '#ffb52e', '#4fe08a', '#ff7a45', '#7f9bff', '#ffffff', '#38e0d0', '#ff9ad5', '#e8c07a'];
const { WIDTH, HEIGHT, LINE, START, R } = CURL;
const TOP = 14, FULL = HEIGHT + TOP; // 상 끝 너머로 떨어지는 모습이 보이게 오른쪽을 비워 둔다
const POWERS = [[0.7, '약하게'], [1, '보통'], [1.5, '세게']];
const DEMO = 2.2; // 날리는 시범 한 번의 길이(초)
const STEP = 1 / 240;

export default {
  id: 'curl', name: '병뚜껑 컬링', desc: '상 끝까지 아슬아슬!', color: '#ff9f6b', alias: ['컬링', '병뚜껑'],
  hint: '병뚜껑을 오른쪽으로 휙 미세요. 끝나면 “다시”',
  mount(root) {
    const keep = keeper('curl-side');
    let order = [], at = 0, caps = [], falls = [], stage = 'aim', losers = [], drag = null, crossed = false;
    let frame = 0, timer = 0, last = 0, rest = 0, clacked = 0, dirty = true, demo = 0;
    const info = h('p', { class: 'turn curl-info', role: 'status' });
    const canvas = h('canvas', { class: 'curl-table', role: 'img', 'aria-label': '병뚜껑을 튕기는 술상' });
    const how = h('p', { class: 'curl-how' });
    const power = h('div');
    let force = store.get('curl-power', 1);
    const HOW = [h('b', {}, '뚜껑을 누르고 오른쪽으로 휙!'), h('small', {}, '멈추지 말고 밀면서 손을 떼세요. 빨리 밀수록 멀리 가요.')];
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
    /** 날아가는 힘. 휴대폰마다 미는 느낌이 달라서 고를 수 있다. 판 도중에는 바꾸지 못한다 */
    function drawPower() {
      power.hidden = at > 0 || stage === 'over';
      power.replaceChildren(h('p', { class: 'muted center' }, '날아가는 힘'), h('div', { class: 'row' }, POWERS.map(([value, label]) => h('button', {
        class: 'btn choice' + (value === force ? ' on' : ''), type: 'button', 'aria-pressed': String(value === force),
        onclick: () => { force = value; store.set('curl-power', value); drawPower(); }
      }, label))));
    }
    /** 다음 사람의 병뚜껑을 출발 자리에 놓는다. 튕겨 온 뚜껑이 있으면 피해서 놓는다 */
    function ready(note = '', wait = 3) {
      stage = 'aim'; drag = null; crossed = false; dirty = true; drawPower();
      how.hidden = false; how.replaceChildren(...HOW);
      demo = at ? -wait : 0; // 첫 사람에게는 바로, 그다음부터는 가만히 있으면 시범을 보여 준다
      const y = START, spots = [60, 44, 76, 28, 92, 14, 106];
      const free = (x) => caps.every((c) => Math.hypot(c.x - x, c.y - y) > R * 2.1);
      caps.push({ id: order[at], x: spots.find(free) ?? 60, y, vx: 0, vy: 0, turn: 0 });
      const next = order[at + 1];
      info.replaceChildren(note, h('b', {}, `${order[at] + 1}번`), ' 차례!', next === undefined ? ' · 마지막' : ` · 다음은 ${next + 1}번`);
    }
    function shoot(vx, vy) {
      const cap = mine();
      drag = null; dirty = true;
      const v = launchSpeed(vx * force, vy * force);
      if (!v) return failed();
      [cap.vx, cap.vy] = v;
      stage = 'move'; rest = 0; crossed = false;
      // 구르는 중에 나갔다 와서 다시 튕기지 못하게, 어디에 설지 미리 계산해 저장한다
      const { caps: end, reach } = restCaps(caps, cap.id);
      if (reach) keep.save({ order, at: at + 1, caps: end });
      sound.puff(0.18);
      navigator.vibrate?.(15);
    }
    /** 뚜껑이 날아가지 않았을 때. 까닭을 알려 주고 시범을 다시 보여 준다 */
    function failed() {
      const cap = mine();
      drag = null; dirty = true; demo = 0;
      cap.y = START;
      how.replaceChildren(h('b', {}, '멈추지 말고 휙 밀면서 떼세요'), h('small', {}, '손가락 시범을 따라 해 보세요.'));
    }
    function settled() {
      const cap = mine();
      if (cap && !crossed) {
        caps = caps.filter((c) => c !== cap);
        sound.beep(300, 0, 0.12, 'triangle');
        return ready('선을 못 넘었어요. 더 빨리! ', 0);
      }
      stage = 'wait';
      const close = cap && cap.y < R;
      if (cap) { info.textContent = `${cap.id + 1}번 · 끝에서 ${cap.y.toFixed(1)}cm${close ? ' · 아슬아슬!' : ''}`; if (close) sound.slide(500, 1000, 0.3); }
      at++;
      timer = setTimeout(at < order.length ? ready : finish, 900);
    }
    function finish() {
      stage = 'over'; how.hidden = power.hidden = true; keep.clear(); dirty = true;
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
      if (stage === 'aim' && !drag) { demo += dt; if (demo > 0) dirty = true; }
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
      pen.rotate(-(c.turn || 0) - Math.PI / 2);
      const shine = pen.createRadialGradient(-r * 0.35, -r * 0.4, r * 0.05, 0, 0, r);
      shine.addColorStop(0, '#ffffffd0'); shine.addColorStop(0.35, '#ffffff20'); shine.addColorStop(1, '#00000055');
      pen.beginPath(); pen.arc(0, 0, r * 0.78, 0, 7); pen.fillStyle = color; pen.fill(); pen.fillStyle = shine; pen.fill();
      pen.fillStyle = '#15132b'; pen.textAlign = 'center'; pen.textBaseline = 'middle';
      pen.font = `800 ${r * 0.95}px system-ui, sans-serif`;
      pen.fillText(c.id + 1, 0, r * 0.06);
      pen.restore();
    }
    /** 눕힌 상 위에 글자를 똑바로 쓴다 */
    function write(text, x, y) { pen.save(); pen.translate(x, y); pen.rotate(-Math.PI / 2); pen.fillText(text, 0, 0); pen.restore(); }
    function draw() {
      const wide = canvas.clientWidth;
      if (!wide) return; // 룰렛에 가려져 있다
      dirty = false;
      const scale = wide * Math.min(3, devicePixelRatio || 1) / FULL;
      if (canvas.width !== Math.round(FULL * scale)) { canvas.width = Math.round(FULL * scale); canvas.height = Math.round(WIDTH * scale); }
      pen.setTransform(0, scale, -scale, 0, HEIGHT * scale, 0);
      pen.fillStyle = '#0a0916'; pen.fillRect(0, -TOP, WIDTH, TOP);
      if (wood.naturalWidth) pen.drawImage(wood, 0, 0, wood.naturalWidth, wood.naturalWidth * HEIGHT / WIDTH, 0, 0, WIDTH, HEIGHT); else { pen.fillStyle = '#8a5229'; pen.fillRect(0, 0, WIDTH, HEIGHT); }
      const near = pen.createLinearGradient(0, 0, 0, 28);
      near.addColorStop(0, '#ff3f6c88'); near.addColorStop(1, '#ff3f6c00');
      pen.fillStyle = near; pen.fillRect(0, 0, WIDTH, 28);
      pen.fillStyle = '#ffd9a0'; pen.fillRect(0, 0, WIDTH, 0.8);
      pen.fillStyle = '#4a2810'; pen.fillRect(0, -2.4, WIDTH, 2.4); // 상의 옆면
      pen.fillStyle = '#a29ed0'; pen.textAlign = 'center'; pen.textBaseline = 'middle'; pen.font = '700 6px system-ui, sans-serif';
      [...'낭떠러지'].forEach((c, i) => write(c, WIDTH / 2 + (i - 1.5) * 8, -TOP / 2 - 1));
      pen.strokeStyle = '#fff9'; pen.lineWidth = 0.7; pen.setLineDash([3, 2.4]);
      pen.beginPath(); pen.moveTo(0, LINE); pen.lineTo(WIDTH, LINE); pen.stroke(); pen.setLineDash([]);
      const cap = stage === 'aim' && mine();
      if (cap && !drag) {
        pen.strokeStyle = '#fff'; pen.lineWidth = 1.3; pen.lineCap = pen.lineJoin = 'round'; // 날릴 방향 화살표
        for (let i = 0; i < 3; i++) { const y = cap.y - R - 5 - i * 4.5; pen.globalAlpha = 0.9 - i * 0.25; pen.beginPath(); pen.moveTo(cap.x - 3, y + 2.5); pen.lineTo(cap.x, y); pen.lineTo(cap.x + 3, y + 2.5); pen.stroke(); }
        pen.globalAlpha = 1;
      }
      caps.forEach((c) => drawCap(c));
      for (const c of caps) if (c === cap || (stage === 'over' && losers.includes(c.id))) {
        pen.beginPath(); pen.arc(c.x, c.y, R + 1.6, 0, 7); pen.lineWidth = 1; pen.strokeStyle = c === cap ? '#fff' : '#ff3f6c'; pen.stroke();
      }
      for (const f of falls) { pen.globalAlpha = 1 - f.age / 0.7; drawCap({ ...f, y: f.y - f.age * 12, turn: f.turn + f.age * 8 }, 1 - f.age); pen.globalAlpha = 1; }
      if (cap && !drag && demo > 0) drawDemo(cap);
    }

    /** 시범: 손가락이 뚜껑을 누르고, 오른쪽으로 밀다가 떼면 흐릿한 뚜껑이 날아간다 */
    function drawDemo(cap) {
      const t = demo % DEMO, push = Math.min(1, Math.max(0, (t - 0.5) / 0.3)) ** 2, fly = Math.min(1, Math.max(0, (t - 0.8) / 0.9));
      const hand = cap.y - push * 24, gone = Math.max(0, (t - 1.8) / 0.4);
      if (t > 0.5) { pen.globalAlpha = 0.55 * (1 - gone); drawCap({ ...cap, y: hand - (1 - (1 - fly) ** 2) * 50 }); }
      const lift = t > 0.8 ? (t - 0.8) * 14 : t < 0.3 ? (0.3 - t) * 14 : 0; // 닿기 전과 뗀 뒤에는 떠 있다
      pen.globalAlpha = t < 0.3 ? t / 0.3 : Math.max(0, 1 - Math.max(0, t - 0.9) / 0.4);
      if (!lift) { pen.beginPath(); pen.arc(cap.x, hand, R * 1.35, 0, 7); pen.lineWidth = 1.2; pen.strokeStyle = '#d4ff3f'; pen.stroke(); }
      pen.font = '17px system-ui, sans-serif'; pen.fillStyle = '#fff';
      write('👆', cap.x + 9 + lift, hand);
      pen.globalAlpha = 1;
    }

    // ---- 손가락 ----
    const spot = (e) => { const box = canvas.getBoundingClientRect(), k = FULL / box.width; return { x: (e.clientY - box.top) * k, y: HEIGHT - (e.clientX - box.left) * k, t: e.timeStamp }; };
    function release(e) {
      if (!drag || e.pointerId !== drag.id) return;
      clearTimeout(drag.late);
      const end = drag.path[drag.path.length - 1];
      if (e.timeStamp - end.t > 90 && !drag.late) return failed(); // 출발선 앞에서 멈췄다가 뗀 것
      shoot(...flickSpeed(drag.path));
    }
    canvas.onpointerdown = (e) => {
      if (stage !== 'aim' || drag || e.button) return;
      const p = spot(e), cap = mine();
      if (p.y < LINE - 6 && Math.hypot(p.x - cap.x, p.y - cap.y) > R * 2.2) return; // 출발선 안쪽은 어디를 잡아도 된다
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
      // 뚜껑은 출발선에서 멈춰 있고, 손가락은 넘어가도 잠깐 더 잰다. 선을 넘은 뒤에 가장 빨라지기 때문이다
      const { pointerId } = e;
      if (p.y + drag.dy < LINE && !drag.late) drag.late = setTimeout(() => release({ pointerId, timeStamp: 0 }), 130);
    };
    canvas.onpointerup = release;
    canvas.onpointercancel = () => { if (drag) { clearTimeout(drag.late); failed(); } };
    const resized = () => { dirty = true; };
    const watch = new ResizeObserver(resized);

    root.append(h('h1', {}, '병뚜껑 컬링'),
      h('p', { class: 'muted' }, '상 끝에 가깝게 세우세요. 떨어지면 당첨! 남의 뚜껑을 쳐서 떨어뜨려도 돼요.'),
      info, penalty, canvas, how, power, again);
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
      unmount() { clearTimeout(drag?.late); cancelAnimationFrame(frame); clearTimeout(timer); watch.disconnect(); }
    };
  }
};

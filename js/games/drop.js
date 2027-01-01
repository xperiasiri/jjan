import { h, button, randomButton, sound, players, keeper } from '../core.js';
import { DROP, dropSlots, dropPins, dropBall } from '../logic.js';
import { penaltyList } from '../penalties.js';

const COLORS = ['#ffc94d', '#6fd6ff', '#ff8f8f', '#9be88b', '#d9b3ff', '#ffa766', '#7fe3cf', '#ff9fd6', '#e6ec6a', '#a9b8ff', '#d9b38c', '#c9d3dc'];
const { WIDTH, HEIGHT } = DROP;

export default {
  id: 'drop', name: '구슬 떨구기', desc: '어느 칸으로 갈까?', color: '#ff8fd0', alias: ['구슬', '구슬떨구기'],
  hint: '“떨어뜨려”, “다음”',
  mount(root) {
    const keep = keeper('drop');
    let turn = 0, x = WIDTH / 2, stage = 'aim', run = null, frame = 0, slots = [], map = null, lit = [];
    const info = h('div', { class: 'turn', role: 'status' });
    const canvas = h('canvas', { class: 'drop-board', role: 'img', 'aria-label': '핀이 박힌 판. 좌우로 밀어 구슬 자리를 고르세요' }), pen = canvas.getContext('2d');
    const row = h('div', { class: 'drop-slots' });
    const go = button('떨어뜨리기!', act, 'lime');
    const list = penaltyList({ key: 'drop-slots', title: '칸', note: '비워 둔 칸은 빠져요. 칸이 적으면 같은 벌칙이 되풀이돼요.', onchange: fill });
    list.el.hidden = true;
    const edit = button('칸에 적힌 벌칙 바꾸기 ▼', () => { list.el.hidden = !list.el.hidden; edit.textContent = `칸에 적힌 벌칙 바꾸기 ${list.el.hidden ? '▼' : '▲'}`; }, 'dark');

    function fill() {
      if (stage === 'done') turn = (turn + 1) % players(); // 결과를 보고 칸을 바꿔도 같은 사람이 또 하지 않는다
      slots = dropSlots(list.items);
      map = slots.length ? dropPins(slots.length) : null;
      row.style.setProperty('--n', slots.length || 1);
      const kinds = [...new Set(slots)];
      row.replaceChildren(...slots.map((text) => h('div', { style: `--c:${COLORS[kinds.indexOf(text) % COLORS.length]}` }, h('span', { class: text.length > 6 ? 'long' : '' }, text))));
      aim();
    }
    function aim(note) {
      stage = 'aim'; run = null; lit = [];
      go.disabled = !map; go.textContent = map ? '떨어뜨리기!' : '칸에 벌칙을 하나 이상 적어 주세요';
      if (!note) info.replaceChildren(h('b', {}, `${turn + 1}번`), ' 차례! 구슬을 좌우로 옮기세요');
      draw();
    }
    function act() {
      if (stage === 'done') { turn = (turn + 1) % players(); aim(); return; }
      if (stage !== 'aim' || !map) return;
      sound.unlock(); sound.hush();
      stage = 'fall'; go.disabled = true; edit.disabled = true; list.el.hidden = true; edit.textContent = '칸에 적힌 벌칙 바꾸기 ▼';
      info.textContent = '어디로 갈까…';
      run = { ...dropBall(slots.length, x), start: performance.now(), at: 0, hit: 0 };
      keep.save({ turn: (turn + 1) % players() });
      frame = requestAnimationFrame(step);
    }
    function step(now) {
      const at = Math.min(run.path.length - 1, Math.floor((now - run.start) / 1000 * 60));
      let knocked = false;
      while (run.hit < run.hits.length && run.hits[run.hit] <= at) { run.hit++; knocked = true; }
      if (knocked) { const [px, py] = run.path[at]; lit.push([px, py, now]); sound.beep(700 + py * 9, 0, 0.05, 'triangle'); navigator.vibrate?.(6); }
      run.at = at; draw(now);
      if (at < run.path.length - 1) { frame = requestAnimationFrame(step); return; }
      land();
    }
    function land() {
      stage = 'done'; lit = []; draw();
      const text = slots[run.slot];
      row.children[run.slot].classList.add('on');
      info.replaceChildren(h('p', {}, h('b', {}, `${turn + 1}번`), ' 결과는'), h('span', { class: 'result-line red-text' + (text.length > 7 ? ' many' : '') }, text));
      [880, 1109, 1319].forEach((f, i) => sound.beep(f, i * 0.1, 0.15, 'square'));
      navigator.vibrate?.([80, 50, 160]);
      sound.say(text);
      go.disabled = edit.disabled = false; go.textContent = `다음 ${(turn + 1) % players() + 1}번 차례`;
    }
    function draw(now = 0) {
      const wide = canvas.clientWidth;
      if (!wide) return;
      const scale = wide * Math.min(3, devicePixelRatio || 1) / WIDTH, w = Math.round(WIDTH * scale), high = Math.round(HEIGHT * scale);
      if (canvas.width !== w) { canvas.width = w; canvas.height = high; }
      pen.setTransform(scale, 0, 0, scale, 0, 0);
      const back = pen.createLinearGradient(0, 0, 0, HEIGHT);
      back.addColorStop(0, '#2b2560'); back.addColorStop(1, '#171432');
      pen.fillStyle = back; pen.fillRect(0, 0, WIDTH, HEIGHT);
      if (!map) return;
      const { pins, pin, ball, gap } = map;
      lit = lit.filter(([, , t]) => now - t < 260);
      for (const [px, py] of pins) {
        const near = lit.some(([a, b]) => Math.hypot(a - px, b - py) < gap * 0.6);
        const shine = pen.createRadialGradient(px - pin * 0.4, py - pin * 0.4, 0, px, py, pin);
        shine.addColorStop(0, '#fff'); shine.addColorStop(1, near ? '#d4ff3f' : '#e0a33a');
        pen.fillStyle = shine; pen.beginPath(); pen.arc(px, py, near ? pin * 1.35 : pin, 0, 7); pen.fill();
      }
      pen.fillStyle = '#4a4390';
      for (let i = 1; i < slots.length; i++) pen.fillRect(i * gap - 0.35, HEIGHT - ball * 1.7, 0.7, ball * 1.7);
      const [bx, by] = run ? run.path[run.at] : [x, 5];
      if (stage === 'aim') { pen.strokeStyle = '#ffffff55'; pen.lineWidth = 0.5; pen.setLineDash([2, 2]); pen.beginPath(); pen.moveTo(x, 5); pen.lineTo(x, 15); pen.stroke(); pen.setLineDash([]); }
      const glow = pen.createRadialGradient(bx - ball * 0.35, by - ball * 0.4, ball * 0.1, bx, by, ball);
      glow.addColorStop(0, '#fff'); glow.addColorStop(0.3, '#ff8ab0'); glow.addColorStop(1, '#e3124f');
      pen.shadowColor = '#ff3f6c'; pen.shadowBlur = 14; pen.fillStyle = glow;
      pen.beginPath(); pen.arc(bx, by, ball, 0, 7); pen.fill(); pen.shadowBlur = 0;
    }
    const move = (e) => {
      if (stage !== 'aim' || !map) return;
      const box = canvas.getBoundingClientRect(), edge = map.ball + 2;
      x = Math.min(WIDTH - edge, Math.max(edge, (e.clientX - box.left) / box.width * WIDTH));
      draw();
    };
    canvas.onpointerdown = (e) => { move(e); try { canvas.setPointerCapture(e.pointerId); } catch { /* 없어도 된다 */ } };
    canvas.onpointermove = (e) => { if (e.buttons) move(e); };
    const watch = new ResizeObserver(() => draw());

    root.append(h('h1', {}, '구슬 떨구기'), h('p', { class: 'muted' }, '구슬이 핀에 튕기다 들어간 칸대로 해요. 어디로 갈지는 아무도 몰라요!'),
      info, h('div', { class: 'drop' }, canvas, row), go, edit, randomButton(), list.el);
    const old = keep.load();
    if (old) turn = old.turn;
    watch.observe(canvas);
    fill();
    return {
      command({ has }) { if (has('떨어', '떨궈', '출발') ? stage === 'aim' : has('다음') && stage === 'done') act(); },
      unmount() { cancelAnimationFrame(frame); watch.disconnect(); sound.hush(); }
    };
  }
};

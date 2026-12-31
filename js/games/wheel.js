import { h, button, sound, store, players } from '../core.js';
import { pickShare, spinPlan, whoSlots, penaltySlots, seats, seatName } from '../logic.js';

const ODDS = [[0, '똑같이'], [50, '50%'], [70, '70%'], [90, '90%']];

const ORDERS = [['penalty', '벌칙 먼저'], ['who', '사람 먼저'], ['random', '랜덤']];
const PENALTY_COLORS = ['#ffc94d', '#6fd6ff', '#ff8f8f', '#9be88b', '#d9b3ff', '#ffa766', '#7fe3cf', '#ff9fd6', '#e6ec6a', '#a9b8ff', '#d9b38c', '#c9d3dc'];

const LENGTH = 30;
/** 긴 벌칙도 잘리지 않고 칸 안에 다 보이도록 글자 폭과 크기를 정한다 */
function fit(text, share) {
  const arc = share * 2 * Math.PI, turned = share < 0.13;
  const width = turned ? 66 : arc * 128 * 0.85, height = turned ? arc * 105 : 62;
  return `;max-width:${Math.round(width)}px;font-size:${Math.min(13, Math.sqrt(width * height * 0.62 / text.length)).toFixed(1)}px`;
}

/** 칸 크기의 합이 곧 당첨 확률이다 */
function paint(wheel, items, slots, radius, color, fitted = false) {
  let end = 0;
  const cuts = slots.map(({ share }) => { const from = end; end += share * 360; return { from, to: end, mid: (from + end) / 2 }; });
  wheel.style.background = !slots.length ? '#2a274a' : `conic-gradient(${slots.map((s, i) => `#15132b ${cuts[i].from}deg ${cuts[i].from + 0.8}deg, ${color(s.item)} ${cuts[i].from + 0.8}deg ${cuts[i].to}deg`).join(',')})`;
  wheel.replaceChildren(...slots.map(({ item, share }, i) => h('span', { style: `transform:translate(-50%,-50%) rotate(${cuts[i].mid}deg) translateY(-${radius}px)${share < 0.13 ? ' rotate(90deg)' : ''}${share < 0.03 ? ';font-size:9px' : ''}${fitted ? fit(items[item], share) : ''}` }, share < 0.018 ? '' : items[item])));
}

export default {
  id: 'wheel', name: '벌칙 룰렛', desc: '누가 + 무슨 벌칙', color: '#c6a6ff',
  hint: '“돌려”, “유지”, “변경” 다음에 새 벌칙 말하기',
  mount(root) {
    const who = seats(players());
    const penalty = { title: '벌칙', max: 12, length: LENGTH, fields: store.get('penalties', ['원샷', '반샷', '노래 한 소절', '애교', '물 마시기']), items: [] };
    // fields 는 입력칸 그대로(빈칸 포함), items 는 룰렛에 올라가는 것(빈칸 제외)
    penalty.items = penalty.fields.filter(Boolean);
    let erased = null;
    const spinButton = button('', spin, 'purple');
    let odds = store.get('wheel-odds', 70);
    let order = store.get('wheel-order', 'penalty');
    let result = null, mode = 'idle', timer = null, frame = 0, news = [], closed = false;
    const outerEl = h('div', { class: 'wheel outer' });
    const innerEl = h('div', { class: 'wheel inner' });
    const outerPointer = h('div', { class: 'pointer', 'aria-hidden': 'true' });
    const innerPointer = h('div', { class: 'pointer small', 'aria-hidden': 'true' });
    const box = h('div', { class: 'wheel-box' }, outerEl, innerEl, h('div', { class: 'hub' }), outerPointer, innerPointer);
    const wheels = {
      penalty: { el: outerEl, pointer: outerPointer, angle: 0, direction: -1, slots: () => penaltySlots(penalty.items.length) },
      who: { el: innerEl, pointer: innerPointer, angle: 0, direction: 1, slots: () => whoSlots(who.length, odds) }
    };
    const panel = h('div', { class: 'panel' });

    function paintAll() {
      paint(outerEl, penalty.items, wheels.penalty.slots(), 128, (i) => PENALTY_COLORS[i], true);
      paint(innerEl, who, wheels.who.slots(), 62, (i) => (i ? ['#2f6fb0', '#8a2f6b'][i % 2] : '#5b3fd1'));
    }
    function update(fields) {
      penalty.fields = fields;
      penalty.items = fields.filter(Boolean);
      store.set('penalties', fields);
      paintAll(); ready();
    }
    function ready() {
      spinButton.disabled = !penalty.items.length;
      spinButton.textContent = penalty.items.length ? '돌리기!' : '벌칙을 하나 이상 적어 주세요';
    }
    function reset() {
      if (erased) { update(erased); erased = null; } else { erased = penalty.fields; update(erased.map(() => '')); }
      render();
    }
    function editor() {
      const list = penalty;
      const count = (d) => () => {
        const n = list.fields.length;
        if (d > 0 && n < list.max) update([...list.fields, '']);
        if (d < 0 && n > 2) update(list.fields.slice(0, -1));
        erased = null; render();
      };
      const resetButton = button(erased ? '되돌리기' : '전체 초기화', reset, 'dark');
      resetButton.disabled = !erased && !list.items.length;
      return [
        h('div', { class: 'stepper' },
          h('button', { 'aria-label': list.title + ' 줄이기', onclick: count(-1) }, '−'),
          h('span', {}, `${list.title} ${list.fields.length}개`),
          h('button', { 'aria-label': list.title + ' 늘리기', onclick: count(1) }, '+')),
        resetButton,
        h('p', { class: 'muted' }, '비워 둔 칸은 룰렛에서 빠져요.'),
        ...list.fields.map((value, i) => h('input', {
          class: 'text', 'aria-label': `${list.title} ${i + 1}`, value, maxlength: list.length, placeholder: `${list.title} ${i + 1}`,
          // 글자를 칠 때마다 저장한다. 다 지우면 빈칸으로 남는다
          oninput: (e) => {
            update(list.fields.map((x, j) => (j === i ? e.target.value.trim() : x)));
            erased = null; resetButton.textContent = '전체 초기화'; resetButton.disabled = !list.items.length;
          }
        }))
      ];
    }
    function oddsPicker() {
      const rest = Math.round((100 - odds) / (who.length - 1) * 10) / 10;
      return [h('div', { class: 'odds' }, ODDS.map(([value, label]) => h('button', {
        class: 'btn choice' + (value === odds ? ' on' : ''), type: 'button', 'aria-pressed': String(value === odds),
        onclick: () => { odds = value; store.set('wheel-odds', value); paintAll(); render(); }
      }, label))), h('p', { class: 'muted' }, odds ? `본인 ${odds}%, 다른 사람은 각각 ${rest}%` : '모두 똑같은 확률로 걸려요.')];
    }
    function orderPicker() {
      return h('div', { class: 'row' }, ORDERS.map(([value, label]) => h('button', {
        class: 'btn choice' + (value === order ? ' on' : ''), type: 'button', 'aria-pressed': String(value === order),
        onclick: () => { order = value; store.set('wheel-order', value); render(); }
      }, label)));
    }

    /** 바퀴 하나를 돌리고, 멈추면 당첨된 항목 번호를 넘긴다 */
    function turn(id, seconds, done) {
      const w = wheels[id], slots = w.slots(), list = slots.map((s) => s.share);
      const index = pickShare(list), dice = Math.random();
      const kind = dice < 0.4 ? 'over' : dice < 0.75 ? 'short' : 'plain';
      const from = w.angle % 360;
      const { edge, end } = spinPlan(from, index, list, w.direction, kind);
      const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
      const main = calm ? 0 : seconds * 1000, hold = calm || kind === 'plain' ? 0 : 900, last = calm || kind === 'plain' ? 0 : 700;
      const slotAt = (angle) => {
        let left = (((-angle % 360) + 360) % 360) / 360, i = 0;
        while (i < list.length - 1 && left >= list[i]) left -= list[i++];
        return i;
      };
      const began = performance.now();
      let slot = slotAt(from), ticked = 0, beats = 0;
      box.className = 'wheel-box on-' + id;
      const step = (now) => {
        const t = Math.max(0, now - began);
        if (t < main) w.angle = from + (edge - from) * (1 - (1 - t / main) ** 3.6);
        // 멈칫: 선을 넘지 않을 만큼만 파르르 떤다
        else if (t < main + hold) w.angle = edge - w.direction * Math.abs(Math.sin((t - main) / 45)) * 0.5;
        else if (t < main + hold + last) { const p = (t - main - hold) / last; w.angle = edge + (end - edge) * p * p * (3 - 2 * p); }
        else w.angle = end;
        w.el.style.transform = `rotate(${w.angle}deg)`;
        if (t > main * 0.62) box.classList.add('zoom');
        const at = slotAt(w.angle);
        if (at !== slot) {
          slot = at;
          if (now - ticked > 45) {
            ticked = now;
            sound.beep(t > main * 0.5 ? 1500 : 1100, 0, 0.04, 'square');
            if (t > main * 0.5) navigator.vibrate?.(12);
            w.pointer.animate?.([{ transform: `rotate(${-w.direction * 16}deg)` }, { transform: 'none' }], 110);
          }
        }
        if (hold && t >= main + beats * 450 && beats < 2) { beats++; sound.beep(220, 0, 0.12, 'triangle'); sound.beep(180, 0.16, 0.14, 'triangle'); navigator.vibrate?.(40); }
        if (t < main + hold + last) { frame = requestAnimationFrame(step); return; }
        timer = setTimeout(() => done(slots[index].item), calm ? 0 : 350);
      };
      frame = requestAnimationFrame(step);
    }
    function spin() {
      if (mode !== 'idle' || !penalty.items.length) return;
      sound.unlock(); sound.hush();
      const first = order === 'random' ? (Math.random() < 0.5 ? 'penalty' : 'who') : order;
      const second = first === 'penalty' ? 'who' : 'penalty';
      const label = (id, i) => (id === 'who' ? seatName(who[i]) : penalty.items[i]);
      const got = {};
      mode = 'spinning';
      news = [h('p', { class: 'center' }, first === 'penalty' ? '벌칙은…?' : '걸린 사람은…?')];
      render();
      box.scrollIntoView({ block: 'nearest' });
      turn(first, 3.6, (a) => {
        got[first] = a;
        box.className = 'wheel-box';
        sound.beep(880, 0, 0.15); sound.beep(1175, 0.15, 0.3);
        const told = sound.say(label(first, a));
        news = [h('div', { class: 'huge reveal' }, label(first, a)), h('p', { class: 'center' }, first === 'penalty' ? '과연 누가 걸릴까…?' : '과연 무슨 벌칙일까…?')];
        render();
        // 긴 벌칙은 다 읽은 다음에 돌린다. 도는 소리에 말이 묻히지 않게
        const next = () => turn(second, 4.8, (b) => {
          got[second] = b;
          box.className = 'wheel-box';
          result = { a: got.who, b: got.penalty }; mode = 'result'; render();
          [880, 1109, 1319, 1760].forEach((f, i) => sound.beep(f, i * 0.11, i === 3 ? 0.6 : 0.12, 'square'));
          navigator.vibrate?.([120, 60, 300]);
          sound.say(`${seatName(who[result.a])}, ${penalty.items[result.b]}`);
        });
        timer = setTimeout(async () => { await told; if (!closed) timer = setTimeout(next, 200); }, 1300);
      });
    }
    function keep() { mode = 'idle'; render(); }
    function edit() { mode = 'edit'; render(); }
    function change(value) {
      let at = -1;
      if (value.trim()) update(penalty.fields.map((p) => (p && ++at === result.b ? value.trim().slice(0, LENGTH) : p)));
      mode = 'idle'; render();
    }
    function render() {
      if (mode === 'spinning') return panel.replaceChildren(h('div', { class: 'card center', role: 'status' }, news));
      if (mode === 'result') {
        return panel.replaceChildren(
          h('div', { class: 'card center reveal', role: 'status' }, h('b', { class: 'accent' }, seatName(who[result.a])), ' → ', h('b', { class: 'red-text' }, penalty.items[result.b])),
          h('p', { class: 'muted center' }, '방금 걸린 벌칙을 계속 둘까요?'),
          h('div', { class: 'row' }, button('유지', keep, 'dark'), button('변경', edit, 'red')));
      }
      if (mode === 'edit') {
        const input = h('input', { class: 'text', 'aria-label': '새 벌칙', maxlength: LENGTH, placeholder: '새 벌칙 입력' });
        return panel.replaceChildren(h('form', { class: 'row', onsubmit: (e) => { e.preventDefault(); change(input.value); } },
          input, h('button', { class: 'btn lime small', type: 'submit' }, '저장')));
      }
      ready();
      panel.replaceChildren(
        spinButton,
        h('h2', {}, '공개 순서'), orderPicker(),
        h('h2', {}, '본인이 걸릴 확률'), ...oddsPicker(),
        h('h2', {}, '벌칙'), ...editor());
    }
    paintAll(); render();
    root.append(h('h1', {}, '벌칙 룰렛'),
      h('p', { class: 'muted' }, `걸린 사람이 “본인”이에요. 대상은 참가 인원 ${players()}명에 맞춰져 있어요.`),
      box,
      panel);
    return {
      command({ has, said }) {
        if (mode === 'edit') change(said);
        else if (mode === 'result') { if (has('유지')) keep(); else if (has('변경', '바꿔')) edit(); }
        else if (has('돌려', '돌리')) spin();
      },
      unmount() { closed = true; clearTimeout(timer); cancelAnimationFrame(frame); sound.hush(); }
    };
  }
};

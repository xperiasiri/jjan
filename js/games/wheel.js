import { h, button, sound, store } from '../core.js';
import { rand, spinTo } from '../logic.js';

const DEFAULT_WHO = ['본인', '왼1', '왼2', '왼3', '오1', '오2', '오3'];
// 바퀴에는 짧게 적고, 결과에서는 풀어 읽는다
const FULL = { 왼1: '왼쪽 첫 번째', 왼2: '왼쪽 두 번째', 왼3: '왼쪽 세 번째', 오1: '오른쪽 첫 번째', 오2: '오른쪽 두 번째', 오3: '오른쪽 세 번째' };
const full = (name) => FULL[name] || name;

function paint(wheel, items, radius, colors) {
  const step = 360 / items.length;
  // 첫 칸과 마지막 칸의 색이 같아지지 않게 한다
  const color = (i) => (i === items.length - 1 && items.length % colors.length === 1 ? colors[1] : colors[i % colors.length]);
  wheel.style.background = `conic-gradient(${items.map((_, i) => `${color(i)} ${i * step}deg ${(i + 1) * step}deg`).join(',')})`;
  wheel.replaceChildren(...items.map((text, i) => h('span', { style: `transform:translate(-50%,-50%) rotate(${(i + 0.5) * step}deg) translateY(-${radius}px)` }, text)));
}

export default {
  id: 'wheel', name: '벌칙 룰렛', desc: '누가 + 무슨 벌칙', color: '#c6a6ff',
  hint: '“돌려”, “유지”, “변경” 다음에 새 벌칙 말하기',
  mount(root) {
    const lists = {
      who: { title: '대상', max: 12, length: 5, items: store.get('wheel-who', DEFAULT_WHO), key: 'wheel-who' },
      penalty: { title: '벌칙', max: 8, length: 12, items: store.get('penalties', ['원샷', '반샷', '노래 한 소절', '애교', '물 마시기']), key: 'penalties' }
    };
    let inner = 0, outer = 0, result = null, mode = 'idle', timer = null;
    const outerEl = h('div', { class: 'wheel outer' });
    const innerEl = h('div', { class: 'wheel inner' });
    const panel = h('div', { class: 'panel' });

    function paintAll() {
      paint(outerEl, lists.penalty.items, 128, ['#ffc94d', '#6fd6ff', '#ff8f8f']);
      paint(innerEl, lists.who.items, 66, ['#5b3fd1', '#2f6fb0', '#8a2f6b']);
    }
    function update(list, items) {
      list.items = items;
      store.set(list.key, items);
      paintAll();
    }
    function editor(list) {
      const count = (d) => () => {
        const n = list.items.length;
        if (d > 0 && n < list.max) update(list, [...list.items, list.title + (n + 1)]);
        if (d < 0 && n > 2) update(list, list.items.slice(0, -1));
        render();
      };
      return [
        h('div', { class: 'stepper' },
          h('button', { 'aria-label': list.title + ' 줄이기', onclick: count(-1) }, '−'),
          h('span', {}, `${list.title} ${list.items.length}개`),
          h('button', { 'aria-label': list.title + ' 늘리기', onclick: count(1) }, '+')),
        ...list.items.map((value, i) => h('input', {
          class: 'text', 'aria-label': `${list.title} ${i + 1}`, value, maxlength: list.length,
          onchange: (e) => update(list, list.items.map((x, j) => (j === i ? e.target.value.trim() || x : x)))
        }))
      ];
    }
    function spin() {
      if (mode !== 'idle') return;
      sound.unlock();
      const who = lists.who.items, penalties = lists.penalty.items;
      const a = rand(0, who.length - 1), b = rand(0, penalties.length - 1);
      inner = spinTo(inner, a, who.length, 1);
      outer = spinTo(outer, b, penalties.length, -1);
      innerEl.style.transform = `rotate(${inner}deg)`;
      outerEl.style.transform = `rotate(${outer}deg)`;
      mode = 'spinning'; render();
      timer = setTimeout(() => {
        result = { a, b }; mode = 'result'; render();
        sound.beep(880, 0, 0.3);
        sound.say(`${full(who[a])}, ${penalties[b]}`);
      }, 3200);
    }
    function keep() { mode = 'idle'; render(); }
    function edit() { mode = 'edit'; render(); }
    function change(value) {
      if (value.trim()) update(lists.penalty, lists.penalty.items.map((p, i) => (i === result.b ? value.trim().slice(0, 12) : p)));
      mode = 'idle'; render();
    }
    function render() {
      if (mode === 'spinning') return panel.replaceChildren(h('p', { class: 'muted center' }, '돌아가는 중…'));
      if (mode === 'result') {
        return panel.replaceChildren(
          h('div', { class: 'card center', role: 'status' }, h('b', { class: 'accent' }, full(lists.who.items[result.a])), ' → ', h('b', { class: 'red-text' }, lists.penalty.items[result.b])),
          h('p', { class: 'muted center' }, '방금 걸린 벌칙을 계속 둘까요?'),
          h('div', { class: 'row' }, button('유지', keep, 'dark'), button('변경', edit, 'red')));
      }
      if (mode === 'edit') {
        const input = h('input', { class: 'text', 'aria-label': '새 벌칙', placeholder: '새 벌칙 입력' });
        return panel.replaceChildren(h('form', { class: 'row', onsubmit: (e) => { e.preventDefault(); change(input.value); } },
          input, h('button', { class: 'btn lime small', type: 'submit' }, '저장')));
      }
      panel.replaceChildren(
        button('돌리기!', spin, 'purple'),
        h('h2', {}, '벌칙 (바깥 원)'), ...editor(lists.penalty),
        h('h2', {}, '대상 (안쪽 원)'),
        h('p', { class: 'muted' }, '이름이나 별명으로 바꿀 수 있어요. (5글자까지)'),
        ...editor(lists.who),
        button('대상을 처음 값으로', () => { update(lists.who, DEFAULT_WHO); render(); }, 'dark'));
    }
    paintAll(); render();
    root.append(h('h1', {}, '벌칙 룰렛'),
      h('div', { class: 'wheel-box' }, outerEl, innerEl, h('div', { class: 'hub' }), h('div', { class: 'pointer', 'aria-hidden': 'true' })),
      panel);
    return {
      command({ has, said }) {
        if (mode === 'edit') change(said);
        else if (mode === 'result') { if (has('유지')) keep(); else if (has('변경', '바꿔')) edit(); }
        else if (has('돌려', '돌리')) spin();
      },
      unmount() { clearTimeout(timer); sound.hush(); }
    };
  }
};

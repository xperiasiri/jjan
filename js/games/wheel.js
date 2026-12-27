import { h, button, sound, store } from '../core.js';
import { rand, spinTo } from '../logic.js';

const WHO = ['본인', '왼1', '왼2', '왼3', '오1', '오2', '오3'];
const WHO_FULL = ['본인', '왼쪽 첫 번째', '왼쪽 두 번째', '왼쪽 세 번째', '오른쪽 첫 번째', '오른쪽 두 번째', '오른쪽 세 번째'];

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
    let penalties = store.get('penalties', ['원샷', '반샷', '노래 한 소절', '애교', '물 마시기']);
    let inner = 0, outer = 0, result = null, mode = 'idle', timer = null, input = null;
    const outerEl = h('div', { class: 'wheel outer' });
    const innerEl = h('div', { class: 'wheel inner' });
    const panel = h('div', { class: 'panel' });

    const save = () => store.set('penalties', penalties);
    function paintAll() {
      paint(outerEl, penalties, 128, ['#ffc94d', '#6fd6ff', '#ff8f8f']);
      paint(innerEl, WHO, 66, ['#5b3fd1', '#2f6fb0', '#8a2f6b']);
    }
    function setCount(d) {
      if (d > 0 && penalties.length < 8) penalties = [...penalties, '벌칙 ' + (penalties.length + 1)];
      if (d < 0 && penalties.length > 2) penalties = penalties.slice(0, -1);
      save(); paintAll(); render();
    }
    function spin() {
      if (mode !== 'idle') return;
      sound.unlock();
      const a = rand(0, WHO.length - 1), b = rand(0, penalties.length - 1);
      inner = spinTo(inner, a, WHO.length, 1);
      outer = spinTo(outer, b, penalties.length, -1);
      innerEl.style.transform = `rotate(${inner}deg)`;
      outerEl.style.transform = `rotate(${outer}deg)`;
      mode = 'spinning'; render();
      timer = setTimeout(() => {
        result = { a, b }; mode = 'result'; render();
        sound.beep(880, 0, 0.3);
        sound.say(`${WHO_FULL[a]}, ${penalties[b]}`);
      }, 3200);
    }
    function keep() { mode = 'idle'; render(); }
    function edit() { mode = 'edit'; render(); }
    function change(value) {
      if (value.trim()) { penalties = penalties.map((p, i) => (i === result.b ? value.trim().slice(0, 12) : p)); save(); paintAll(); }
      mode = 'idle'; render();
    }
    function render() {
      if (mode === 'spinning') return panel.replaceChildren(h('p', { class: 'muted center' }, '돌아가는 중…'));
      if (mode === 'result') {
        return panel.replaceChildren(
          h('div', { class: 'card center', role: 'status' }, h('b', { class: 'accent' }, WHO_FULL[result.a]), ' → ', h('b', { class: 'red-text' }, penalties[result.b])),
          h('p', { class: 'muted center' }, '방금 걸린 벌칙을 계속 둘까요?'),
          h('div', { class: 'row' }, button('유지', keep, 'dark'), button('변경', edit, 'red')));
      }
      if (mode === 'edit') {
        input = h('input', { class: 'text', 'aria-label': '새 벌칙', placeholder: '새 벌칙 입력' });
        return panel.replaceChildren(h('form', { class: 'row', onsubmit: (e) => { e.preventDefault(); change(input.value); } },
          input, h('button', { class: 'btn lime small', type: 'submit' }, '저장')));
      }
      panel.replaceChildren(
        button('돌리기!', spin, 'purple'),
        h('div', { class: 'stepper' },
          h('button', { 'aria-label': '벌칙 개수 줄이기', onclick: () => setCount(-1) }, '−'),
          h('span', {}, `벌칙 ${penalties.length}개`),
          h('button', { 'aria-label': '벌칙 개수 늘리기', onclick: () => setCount(1) }, '+')),
        ...penalties.map((value, i) => h('input', {
          class: 'text', 'aria-label': `벌칙 ${i + 1}`, value,
          onchange: (e) => { penalties = penalties.map((p, j) => (j === i ? e.target.value.slice(0, 12) : p)); save(); paintAll(); }
        })));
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

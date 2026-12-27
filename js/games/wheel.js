import { h, button, sound, store, players } from '../core.js';
import { shares, pickShare, spinTo, seats, seatName } from '../logic.js';

const ODDS = [[0, '똑같이'], [50, '50%'], [70, '70%'], [90, '90%']];

/** 칸 크기가 곧 당첨 확률이다 */
function paint(wheel, items, parts, radius, colors) {
  let end = 0;
  const slices = parts.map((p) => { const from = end; end += p * 360; return { from, to: end, mid: (from + end) / 2 }; });
  // 첫 칸과 마지막 칸의 색이 같아지지 않게 한다
  const color = (i) => (i === items.length - 1 && items.length % colors.length === 1 ? colors[1] : colors[i % colors.length]);
  wheel.style.background = `conic-gradient(${slices.map((s, i) => `${color(i)} ${s.from}deg ${s.to}deg`).join(',')})`;
  wheel.replaceChildren(...items.map((text, i) => h('span', { style: `transform:translate(-50%,-50%) rotate(${slices[i].mid}deg) translateY(-${radius}px)${parts[i] < 0.085 ? ' rotate(90deg)' : ''}${parts[i] < 0.03 ? ';font-size:9px' : ''}` }, parts[i] < 0.018 ? '' : text)));
}

export default {
  id: 'wheel', name: '벌칙 룰렛', desc: '누가 + 무슨 벌칙', color: '#c6a6ff',
  hint: '“돌려”, “유지”, “변경” 다음에 새 벌칙 말하기',
  mount(root) {
    const who = seats(players());
    const penalty = { title: '벌칙', max: 8, length: 12, items: store.get('penalties', ['원샷', '반샷', '노래 한 소절', '애교', '물 마시기']), key: 'penalties' };
    let odds = store.get('wheel-odds', 70);
    const whoParts = () => shares(who.length, 0, odds);
    const penaltyParts = () => shares(penalty.items.length);
    let inner = 0, outer = 0, result = null, mode = 'idle', timer = null;
    const outerEl = h('div', { class: 'wheel outer' });
    const innerEl = h('div', { class: 'wheel inner' });
    const panel = h('div', { class: 'panel' });

    function paintAll() {
      paint(outerEl, penalty.items, penaltyParts(), 128, ['#ffc94d', '#6fd6ff', '#ff8f8f']);
      paint(innerEl, who, whoParts(), 62, ['#5b3fd1', '#2f6fb0', '#8a2f6b']);
    }
    function update(items) {
      penalty.items = items;
      store.set('penalties', items);
      paintAll();
    }
    function editor() {
      const list = penalty;
      const count = (d) => () => {
        const n = list.items.length;
        if (d > 0 && n < list.max) update([...list.items, list.title + (n + 1)]);
        if (d < 0 && n > 2) update(list.items.slice(0, -1));
        render();
      };
      return [
        h('div', { class: 'stepper' },
          h('button', { 'aria-label': list.title + ' 줄이기', onclick: count(-1) }, '−'),
          h('span', {}, `${list.title} ${list.items.length}개`),
          h('button', { 'aria-label': list.title + ' 늘리기', onclick: count(1) }, '+')),
        ...list.items.map((value, i) => h('input', {
          class: 'text', 'aria-label': `${list.title} ${i + 1}`, value, maxlength: list.length,
          onchange: (e) => update(list.items.map((x, j) => (j === i ? e.target.value.trim() || x : x)))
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
    function spin() {
      if (mode !== 'idle') return;
      sound.unlock();
      const penalties = penalty.items;
      const a = pickShare(whoParts()), b = pickShare(penaltyParts());
      inner = spinTo(inner, a, whoParts(), 1);
      outer = spinTo(outer, b, penaltyParts(), -1);
      innerEl.style.transform = `rotate(${inner}deg)`;
      outerEl.style.transform = `rotate(${outer}deg)`;
      mode = 'spinning'; render();
      timer = setTimeout(() => {
        result = { a, b }; mode = 'result'; render();
        sound.beep(880, 0, 0.3);
        sound.say(`${seatName(who[a])}, ${penalties[b]}`);
      }, 3200);
    }
    function keep() { mode = 'idle'; render(); }
    function edit() { mode = 'edit'; render(); }
    function change(value) {
      if (value.trim()) update(penalty.items.map((p, i) => (i === result.b ? value.trim().slice(0, 12) : p)));
      mode = 'idle'; render();
    }
    function render() {
      if (mode === 'spinning') return panel.replaceChildren(h('p', { class: 'muted center' }, '돌아가는 중…'));
      if (mode === 'result') {
        return panel.replaceChildren(
          h('div', { class: 'card center', role: 'status' }, h('b', { class: 'accent' }, seatName(who[result.a])), ' → ', h('b', { class: 'red-text' }, penalty.items[result.b])),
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
        h('h2', {}, '본인이 걸릴 확률'), ...oddsPicker(),
        h('h2', {}, '벌칙'), ...editor());
    }
    paintAll(); render();
    root.append(h('h1', {}, '벌칙 룰렛'),
      h('p', { class: 'muted' }, `걸린 사람이 “본인”이에요. 대상은 참가 인원 ${players()}명에 맞춰져 있어요.`),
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

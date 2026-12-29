import { h, art, button, penaltyButton, sound, players, keeper } from '../core.js';
import { rand, numberIn } from '../logic.js';

export default {
  id: 'updown', name: '업다운', desc: '숨은 숫자 맞히기', color: '#ffd1e8',
  hint: '숫자만 말하세요. 예: “오십칠”. “다시”',
  mount(root) {
    const keep = keeper('updown');
    let target, low, high, turn, typed = '';
    const info = h('p', { class: 'turn' });
    const result = h('div', { class: 'huge pink', role: 'status' });
    const shown = h('div', { class: 'typed' }, '—');
    const penalty = penaltyButton(true);
    function update() {
      info.textContent = `지금 차례: ${turn}번 · ${low}~${high}`;
      shown.textContent = typed || '—';
    }
    function reset() {
      target = rand(1, 100); low = 1; high = 100; turn = 1; typed = '';
      result.textContent = '1~100';
      keep.clear();
      penalty.hidden = true;
      update();
    }
    function guess(n) {
      if (!target) return;
      if (n < low || n > high) {
        sound.beep(300, 0, 0.12, 'square');
        result.textContent = `${n}? ${low}~${high}만 돼요`;
        return;
      }
      if (n === target) {
        target = 0; keep.clear();
        sound.beep(1320, 0, 0.5); sound.say(turn + '번 당첨');
        result.textContent = turn + '번 당첨!';
        penalty.hidden = false;
        return;
      }
      const up = n < target;
      // 말로 읽어 주면 그동안 다음 사람의 숫자를 못 듣는다. 소리로만 알린다
      if (up) sound.slide(440, 1100); else sound.slide(880, 330);
      result.textContent = `${n} ${up ? 'UP ▲' : 'DOWN ▼'}`;
      if (up) low = n + 1; else high = n - 1;
      turn = turn % players() + 1;
      keep.save({ target, low, high, turn });
      update();
    }
    function press(key) {
      sound.unlock();
      if (key === '지움') typed = typed.slice(0, -1);
      else if (key === '확인') { const n = Number(typed); typed = ''; if (n) guess(n); }
      else typed = (typed + key).slice(0, 3);
      update();
    }
    const keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '지움', '0', '확인'].map((k) => h('button', { onclick: () => press(k) }, k));
    const pad = h('div', { hidden: true }, shown, h('div', { class: 'keypad' }, keys));
    const toggle = button('숫자 버튼으로 입력하기', () => {
      pad.hidden = !pad.hidden;
      toggle.textContent = pad.hidden ? '숫자 버튼으로 입력하기' : '숫자 버튼 닫기';
    }, 'dark');
    const old = keep.load();
    if (old) { ({ target, low, high, turn } = old); result.textContent = `${low}~${high}`; update(); } else reset();
    root.append(h('h1', {}, '업다운'), art('updown', 140), info, result, penalty,
      h('p', { class: 'muted center' }, '음성을 켜고 숫자를 말하세요.'), toggle, pad, button('새 숫자로 다시', reset, 'dark'));
    return {
      command({ has, list }) {
        if (has('다시', '새숫자')) return reset();
        const n = list.map(numberIn).find((x) => x !== null);
        if (n === undefined) return false;
        const ok = n >= low && n <= high;
        guess(n);
        return ok;
      },
      isAnswer: (list) => { const n = numberIn(list[0]); return n >= low && n <= high; },
      unmount: () => sound.hush()
    };
  }
};

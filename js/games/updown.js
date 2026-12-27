import { h, art, button, penaltyButton, sound, players } from '../core.js';
import { rand, toNumber } from '../logic.js';

export default {
  id: 'updown', name: '업다운', desc: '숨은 숫자 맞히기', color: '#ffd1e8',
  hint: '숫자만 말하세요. 예: “오십칠”. “다시”',
  mount(root) {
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
      penalty.hidden = true;
      update();
    }
    function guess(n) {
      if (!target || n < low || n > high) return;
      if (n === target) {
        target = 0;
        sound.beep(1320, 0, 0.5); sound.say(turn + '번 당첨');
        result.textContent = turn + '번 당첨!';
        penalty.hidden = false;
        return;
      }
      const up = n < target;
      sound.beep(up ? 880 : 440, 0, 0.2);
      sound.say(up ? '업' : '다운');
      result.textContent = `${n} ${up ? 'UP ▲' : 'DOWN ▼'}`;
      if (up) low = n + 1; else high = n - 1;
      turn = turn % players() + 1;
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
    reset();
    root.append(h('h1', {}, '업다운'), art('updown', 140), info, result, penalty,
      h('p', { class: 'muted center' }, '음성을 켜고 숫자를 말하세요.'), toggle, pad, button('새 숫자로 다시', reset, 'dark'));
    return {
      command({ has, list }) {
        if (has('다시', '새숫자')) return reset();
        const n = list.map(toNumber).find((x) => x !== null);
        if (n !== undefined) guess(n);
      },
      unmount: () => sound.hush()
    };
  }
};

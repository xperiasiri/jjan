import { h, art, button, penaltyButton, stepper, sound, players, store } from '../core.js';
import { numberIn } from '../logic.js';

export default {
  id: 'count31', name: '31 카운트', desc: '안 보이는 베스킨라빈스', color: '#d9a6ff',
  hint: '“하나”, “둘”, “셋” 중에 말하세요. “다시”',
  mount(root) {
    let goal = store.get('count-goal', 31), hide = store.get('count-hide', true);
    let total = 0, turn = 0, log = [], playing = false, locked = 0, ui = {};

    function setup() {
      playing = false;
      const title = h('h1', {}, `${goal} 카운트`);
      const modes = h('div', { class: 'row' }, [[true, '숫자 숨기기', '몇까지 셌는지 기억!'], [false, '숫자 보이기', '처음 하는 사람용']].map(([value, label, note]) => h('button', {
        class: 'btn choice' + (value === hide ? ' on' : ''), type: 'button', 'aria-pressed': String(value === hide),
        onclick: () => { hide = value; store.set('count-hide', value); setup(); }
      }, label, h('small', {}, note))));
      root.replaceChildren(title, art('count31', 150),
        h('p', { class: 'muted center' }, '차례마다 +1, +2, +3 중 하나를 누르고 넘기세요. 목표 숫자에 닿으면 당첨!'),
        stepper({ value: goal, min: 10, max: 99, label: '목표 숫자', onchange: (n) => { goal = n; store.set('count-goal', n); title.textContent = `${n} 카운트`; } }),
        modes, button('시작하기', begin, 'green'));
    }
    function begin() {
      sound.unlock();
      total = turn = 0; log = []; playing = true; locked = Date.now() + 300;
      ui = {
        turn: h('p', { class: 'turn', role: 'status' }), number: h('div', { class: 'count-number' }),
        adds: h('div', { class: 'row count-adds' }, [1, 2, 3].map((n) => h('button', { class: 'btn ' + ['blue', 'yellow', 'red'][n - 1], type: 'button', onclick: () => add(n) }, '+' + n))),
        end: h('div', { class: 'panel' }, button('처음부터 다시', setup, 'dark'))
      };
      root.replaceChildren(h('h1', {}, `${goal} 카운트`), ui.turn, ui.number, ui.adds, ui.end);
      draw();
    }
    function draw() {
      ui.turn.replaceChildren('지금 차례: ', h('b', {}, `${turn + 1}번`));
      ui.number.textContent = hide ? '?' : total;
      ui.number.classList.remove('bump');
      void ui.number.offsetWidth; // 애니메이션을 처음부터 다시
      ui.number.classList.add('bump');
    }
    function add(n) {
      if (!playing || Date.now() < locked) return;
      locked = Date.now() + 350; // 두 번 눌려서 다음 사람 차례까지 쓰지 않게
      sound.unlock();
      log.push([turn, n]);
      total = Math.min(goal, total + n);
      if (total >= goal) return lose();
      turn = (turn + 1) % players();
      // 더한 만큼 울려서, 화면을 못 본 사람도 몇을 더했는지 들린다
      for (let i = 0; i < n; i++) sound.beep(660, i * 0.09, 0.07, 'triangle');
      navigator.vibrate?.(25);
      draw();
    }
    function lose() {
      playing = false;
      sound.buzz();
      ui.number.textContent = goal;
      ui.number.classList.add('hit');
      ui.turn.replaceChildren(h('span', { class: 'result-line red-text' }, `${turn + 1}번 당첨!`));
      ui.adds.hidden = true;
      let sum = 0;
      const story = log.map(([who, n]) => { sum = Math.min(goal, sum + n); return `${who + 1}번 +${n} → ${sum}`; });
      ui.end.replaceChildren(penaltyButton(), button('한 판 더', begin, 'green'), button('숫자 바꾸기', setup, 'dark'),
        h('p', { class: 'muted used' }, '지나온 숫자: ' + story.join(', ')));
    }
    /** "둘", "플러스 이", "+2" → 2 */
    const spoken = (list) => {
      const n = numberIn(list[0].replace(/플러스|더하기|\+/g, ''));
      return n >= 1 && n <= 3 ? n : 0;
    };
    setup();
    return {
      isAnswer: (list) => playing && spoken(list) > 0,
      command({ has, list }) {
        if (has('다시', '한판')) return playing ? setup() : begin();
        if (!playing) { if (has('시작')) begin(); return; }
        const n = spoken(list);
        if (n) add(n);
      }
    };
  }
};

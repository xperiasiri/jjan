import { h, art, button, penaltyButton, stepper, sound, players, store, keeper } from '../core.js';

// 몇을 더했는지 아무도 모르게 하는 게임이라, 소리·진동·화면이 +1, +2, +3 모두 똑같다. 말로 하면 들통나서 음성 입력도 없다
export default {
  id: 'count31', name: '히든 배스킨라빈스', desc: '숫자가 안 보이는 31', color: '#d9a6ff', alias: ['베스킨라빈스', '배스킨라빈스', '히든'],
  hint: '몰래 눌러야 해서 말로는 안 돼요. “다시”',
  mount(root) {
    const keep = keeper('count31');
    let goal = store.get('count-goal', 31), total = 0, turn = 0, log = [], playing = false, locked = 0, ui = {};
    const title = () => h('h1', {}, '히든 배스킨라빈스');

    function setup() {
      playing = false; keep.clear();
      root.replaceChildren(title(), art('count31', 150),
        h('p', { class: 'muted center' }, '차례마다 +1, +2, +3 중 하나를 몰래 누르고 넘기세요. 지금 몇인지는 아무도 몰라요. 목표 숫자를 채운 사람이 당첨!'),
        h('p', { class: 'muted center' }, '목표 숫자'),
        stepper({ value: goal, min: 10, max: 99, label: '목표 숫자', onchange: (n) => { goal = n; store.set('count-goal', n); } }),
        button('시작하기', () => begin(), 'green'));
    }
    function begin(old) {
      sound.unlock();
      if (old) ({ goal, total, turn, log } = old); else { total = turn = 0; log = []; }
      playing = true; locked = Date.now() + 300;
      ui = {
        turn: h('p', { class: 'turn', role: 'status' }), number: h('div', { class: 'count-number' }),
        adds: h('div', { class: 'row count-adds' }, [1, 2, 3].map((n) => h('button', { class: 'btn', type: 'button', onclick: () => add(n) }, '+' + n))),
        end: h('div', { class: 'panel' }, h('p', { class: 'muted center' }, `${goal}을 채우면 당첨! 손으로 가리고 누르세요`), button('처음부터 다시', setup, 'dark'))
      };
      root.replaceChildren(title(), ui.turn, ui.number, ui.adds, ui.end);
      draw();
    }
    function draw() {
      ui.turn.replaceChildren('지금 차례: ', h('b', {}, `${turn + 1}번`));
      ui.number.textContent = '?';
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
      keep.save({ goal, total, turn, log });
      sound.beep(660, 0, 0.09, 'triangle'); sound.beep(990, 0.09, 0.12, 'triangle');
      navigator.vibrate?.(25);
      document.activeElement?.blur(); // 누른 버튼에 테두리가 남지 않게
      draw();
    }
    function lose() {
      playing = false; keep.clear();
      sound.buzz();
      ui.number.textContent = goal;
      ui.number.classList.add('hit');
      ui.turn.replaceChildren(h('span', { class: 'result-line red-text' }, `${turn + 1}번 당첨!`));
      ui.adds.hidden = true;
      let sum = 0;
      const story = log.map(([who, n]) => { sum = Math.min(goal, sum + n); return `${who + 1}번 +${n} → ${sum}`; });
      ui.end.replaceChildren(penaltyButton(), button('한 판 더', () => begin(), 'green'), button('숫자 바꾸기', setup, 'dark'),
        h('p', { class: 'muted used' }, '이제 공개! ' + story.join(', ')));
    }
    const old = keep.load();
    if (old) begin(old); else setup();
    return { command({ has }) { if (has('다시', '한판')) { if (playing) setup(); else begin(); } } };
  }
};

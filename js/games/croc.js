import { h, button, penaltyButton, sound, players, store, keeper } from '../core.js';
import { rand, numberIn } from '../logic.js';

export default {
  id: 'croc', name: '악어 이빨', desc: '물리면 당첨!', color: '#8be36b',
  hint: '이빨 번호를 말하세요. 예: “칠 번”. “다시”',
  mount(root) {
    let each = store.get('croc-each', 2);
    const keep = keeper('croc');
    let trap, pressed, over, teeth;
    // 입을 벌린 악어(입 안에 이빨 버튼이 들어간다)와, 물린 뒤 보여 줄 입 다문 악어
    const info = h('p', { class: 'turn', role: 'status' });
    const mouth = h('div', { class: 'mouth' });
    const open = h('div', { class: 'croc' }, mouth);
    const shut = h('img', { src: 'img/crocshut.webp', alt: '입을 다문 악어', class: 'croc-shut', hidden: true });
    const penalty = penaltyButton(true);
    const choices = h('div', { class: 'row' });
    const again = button('다시 하기', () => reset(), 'green');
    const turn = () => (pressed % players()) + 1;

    function drawChoices() {
      choices.replaceChildren(...[1, 2, 3].map((n) => h('button', {
        class: 'btn choice' + (n === each ? ' on' : ''), type: 'button', 'aria-pressed': String(n === each),
        onclick: () => { each = n; store.set('croc-each', n); reset(); }
      }, `${n}번씩`, h('small', {}, `이빨 ${players() * n}개`))));
    }
    const showTurn = () => { info.replaceChildren('지금 차례: ', h('b', {}, turn() + '번')); };
    /** 이빨 수는 인원수 × 한 사람당 횟수라서 모두 똑같이 누른다 */
    function reset() {
      const count = players() * each;
      keep.clear();
      trap = rand(1, count); pressed = 0; over = false;
      teeth = Array.from({ length: count }, (_, i) => h('button', {
        class: 'tooth', type: 'button', 'aria-label': `${i + 1}번 이빨`, onclick: () => press(i + 1)
      }, String(i + 1)));
      const half = Math.ceil(count / 2);
      mouth.replaceChildren(h('div', { class: 'jaw upper' }, teeth.slice(0, half)), h('div', { class: 'jaw lower' }, teeth.slice(half)));
      open.hidden = false; shut.hidden = true;
      choices.hidden = false; penalty.hidden = again.hidden = true;
      drawChoices(); showTurn();
    }
    function press(n) {
      const tooth = teeth[n - 1];
      if (over || !tooth || tooth.disabled) return;
      sound.unlock();
      tooth.disabled = true;
      choices.hidden = true; again.hidden = false;
      if (n === trap) return bite(tooth);
      pressed++;
      tooth.classList.add('down');
      sound.beep(700 + rand(0, 200), 0, 0.08, 'triangle');
      navigator.vibrate?.(20);
      keep.save({ each, trap, down: teeth.flatMap((t, i) => (t.disabled ? [i] : [])) });
      showTurn();
    }
    async function bite(tooth) {
      over = true; keep.clear();
      const mine = teeth;
      teeth.forEach((t) => { t.disabled = true; });
      tooth.classList.add('trap');
      sound.clap(); sound.clap(0.05);
      [0.05, 0.2].forEach((d) => sound.beep(480, d, 0.5, 'sawtooth'));
      navigator.vibrate?.([400, 80, 400]);
      info.replaceChildren(h('span', { class: 'result-line red-text' }, `콱! ${turn()}번 당첨!`));
      penalty.hidden = false;
      window.scrollTo(0, 0);
      // 턱이 확 닫힌다
      mouth.style.overflow = 'hidden';
      await mouth.animate([{ height: mouth.offsetHeight + 'px' }, { height: 0 }], { duration: 140, easing: 'ease-in' }).finished.catch(() => {});
      mouth.style.overflow = '';
      if (mine !== teeth) return; // 닫히는 사이에 다시 시작했다
      open.hidden = true; shut.hidden = false;
    }
    const old = keep.load();
    if (old) each = old.each;
    reset();
    if (old) {
      trap = old.trap; pressed = old.down.length;
      old.down.forEach((i) => { teeth[i].disabled = true; teeth[i].classList.add('down'); });
      choices.hidden = true; again.hidden = false;
      showTurn();
      keep.save(old);
    }
    root.append(h('h1', {}, '악어 이빨'),
      h('p', { class: 'muted' }, '이빨을 하나 누르고 폰을 옆 사람에게 넘기세요. 함정은 하나뿐이에요.'),
      info, open, shut, penalty, choices, again);
    return {
      isAnswer: (list) => numberIn(list[0]) !== null,
      command({ has, list }) {
        if (has('다시', '한판')) return reset();
        const n = list.map(numberIn).find((x) => x !== null);
        if (n === undefined) return false;
        press(n);
      }
    };
  }
};

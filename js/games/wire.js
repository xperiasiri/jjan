import { h, button, penaltyButton, sound, players, keeper } from '../core.js';
import { rand, WIRE_COLORS, makeWires, wireClue } from '../logic.js';

const wait = (ms) => new Promise((done) => { setTimeout(done, ms); });

export default {
  id: 'wire', name: '전선 자르기', desc: '단서를 보고 잘라라!', color: '#ffb04f', alias: ['전선'],
  hint: '전선을 고르고 “잘라”. 끝나면 “다시”',
  mount(root) {
    const keep = keeper('wire');
    let set, cut, left, clues, turn, chosen = -1, stage = 'pick', job = 0;
    const info = h('div', { class: 'turn', role: 'status' });
    const bomb = h('div', { class: 'wire-bomb' });
    const notes = h('div', { class: 'card wire-clues' });
    const go = button('', snip, 'red'), penalty = penaltyButton(true), again = button('새 폭탄으로 다시', reset, 'dark');

    function draw() {
      const half = set.wires.length / 2;
      const wire = ({ color, stripe }, i) => h('button', {
        type: 'button', class: 'wire' + (cut.includes(i) ? ' cut' : '') + (i === chosen ? ' on' : '') + (stage === 'over' && i === set.bomb ? ' boom' : ''), disabled: cut.includes(i) || stage !== 'pick',
        'aria-label': `${i + 1}번 ${WIRE_COLORS[color][0]} ${stripe ? '줄무늬 ' : ''}선`, style: `--c:${WIRE_COLORS[color][1]}`, onclick: () => choose(i)
      }, h('i', { class: stripe ? 'stripe' : '' }), h('i', { class: stripe ? 'stripe' : '' }), h('b', {}, i + 1));
      bomb.replaceChildren(...[0, half].map((from) => h('div', { class: 'wire-row', style: `--n:${half}` }, set.wires.slice(from, from + half).map((w, k) => wire(w, from + k)))));
      notes.replaceChildren(h('b', {}, '🔍 폭탄 선은…'), ...(clues.length ? clues.map((text, i) => h('span', { class: i === clues.length - 1 ? 'new' : '' }, text)) : [h('span', {}, '아직 단서가 없어요. 첫 선은 운이에요!')]));
    }
    function label() {
      info.replaceChildren(h('b', {}, `${turn + 1}번`), ' 차례! 자를 선을 고르세요');
      go.disabled = chosen < 0; go.textContent = chosen < 0 ? '선을 먼저 고르세요' : `${chosen + 1}번 선 자르기!`;
    }
    function begin() { chosen = -1; stage = 'pick'; penalty.hidden = true; go.hidden = false; draw(); label(); }
    function reset() {
      job++; keep.clear();
      set = makeWires(players()); cut = []; clues = []; left = set.wires.map((_, i) => i); turn = rand(0, players() - 1);
      begin();
      keep.save({ set, cut, left, clues, turn });
    }
    function choose(i) {
      if (stage !== 'pick') return;
      sound.unlock(); sound.beep(900, 0, 0.05, 'triangle');
      chosen = i; draw(); label();
    }
    async function snip() {
      if (stage !== 'pick' || chosen < 0) return;
      const mine = ++job, pick = chosen, who = turn, boom = pick === set.bomb;
      stage = 'cut'; go.disabled = true;
      let clue = null;
      if (boom) keep.clear(); // 터지는 중에 나갔다 와도 다시 고를 수 없다
      else {
        cut = [...cut, pick]; left = left.filter((i) => i !== pick); turn = (turn + 1) % players();
        clue = wireClue(set, left);
        if (clue) { left = clue.left; clues = [...clues, clue.text]; }
        keep.save({ set, cut, left, clues, turn });
      }
      info.textContent = `${pick + 1}번 선을 자르는 중…`;
      for (const d of [0, 1, 2]) { sound.beep(1000, 0, 0.05, 'square'); navigator.vibrate?.(15); await wait(430 - d * 60); if (mine !== job) return; }
      sound.clap();
      if (boom) {
        stage = 'over'; draw();
        sound.buzz(); sound.slide(300, 40, 1); navigator.vibrate?.([300, 80, 500]);
        const blast = h('div', { class: 'blast' }, h('img', { src: 'img/boom.jpg', alt: '펑!' }));
        root.append(blast); setTimeout(() => blast.remove(), 1500);
        info.replaceChildren(h('span', { class: 'result-line red-text' }, `${who + 1}번 당첨!`), h('p', { class: 'muted' }, `${pick + 1}번이 폭탄 선이었어요!`));
        go.hidden = true; penalty.hidden = false;
        window.scrollTo(0, 0);
        return;
      }
      sound.beep(880, 0.05, 0.1); sound.beep(1320, 0.15, 0.2);
      chosen = -1; stage = 'pick'; draw(); label();
      info.prepend(h('small', { class: 'safe-note' }, clue ? '휴, 살았다! 새 단서가 나왔어요' : '휴, 살았다! 이제 단서가 없어요. 감으로!'));
    }

    root.append(h('h1', {}, '전선 자르기'),
      h('p', { class: 'muted' }, '폭탄 선을 자르면 당첨! 안전한 선을 자를 때마다 단서가 하나씩 나와요.'),
      info, penalty, bomb, go, notes, again);
    const old = keep.load();
    if (old) { ({ set, cut, left, clues, turn } = old); begin(); } else reset();
    return {
      command({ has }) {
        if (has('다시', '한판')) { if (stage === 'over') reset(); } else if (has('잘라', '자르')) snip();
      },
      unmount() { job++; }
    };
  }
};

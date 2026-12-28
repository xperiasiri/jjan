import { h, art, button, penaltyButton, sound, players, store } from '../core.js';
import { pick, initials, hearInitials, numberIn } from '../logic.js';
import { TWO, THREE } from '../initials.js';

const TILES = ['#ff5c8a', '#6fd6ff', '#d4ff3f'];
const MIN = 3, MAX = 60; // 한 사람당 시간(초)
const SIZES = [['2', '2글자'], ['3', '3글자'], ['mix', '섞어서']];

export default {
  id: 'chosung', name: '초성게임', desc: '초성 보고 단어 대기', color: '#ff9ec4',
  hint: '초성에 맞는 단어를 말하세요. “없는 단어”, “다른 초성”',
  mount(root, voice) {
    let size = store.get('chosung-size', '2'), seconds = store.get('chosung-time', 10);
    // stage: setup(고르기) → play(하는 중) → over(당첨)
    let stage = 'setup', turn = 0, words = [], letters = '', used = [], last = null, recent = [];
    let timer = null, deadline = 0, ticked = 0, ui = {};

    const halt = () => { clearInterval(timer); timer = null; };
    const next = (i, d = 1) => (i + d + players()) % players();

    const setTime = (n) => { seconds = Math.min(MAX, Math.max(MIN, n)); store.set('chosung-time', seconds); };

    function setup() {
      halt(); stage = 'setup';
      const choose = (list, now, set) => h('div', { class: 'row' }, list.map(([value, label]) => h('button', {
        class: 'btn choice' + (value === now ? ' on' : ''), type: 'button', 'aria-pressed': String(value === now), onclick: () => { set(value); setup(); }
      }, label)));
      const time = h('div', { class: 'big-label', role: 'status' }, seconds + '초');
      const change = (d) => { setTime(seconds + d); time.textContent = seconds + '초'; };
      root.replaceChildren(h('h1', {}, '초성게임'), art('chosung', 140),
        h('p', { class: 'muted center' }, '차례대로 단어를 하나씩! 못 말하면 당첨이에요.'),
        choose(SIZES, size, (v) => { size = v; store.set('chosung-size', v); }),
        h('p', { class: 'muted center' }, '한 사람당 시간'),
        h('div', { class: 'stepper' },
          h('button', { type: 'button', 'aria-label': '시간 줄이기', onclick: () => change(-1) }, '▼'), time,
          h('button', { type: 'button', 'aria-label': '시간 늘리기', onclick: () => change(1) }, '▲')),
        button('시작!', () => { turn = 0; draw(); }, 'green'),
        h('p', { class: 'muted center' }, '음성 켜기를 누르면 말한 단어를 듣고 알아서 넘어가요.'));
    }

    function draw() {
      halt(); sound.unlock();
      const pool = size === '2' ? TWO : size === '3' ? THREE : Math.random() < 0.5 ? TWO : THREE;
      words = pick(pool.filter((w) => !recent.includes(w)));
      recent = [...recent, words].slice(-12);
      letters = initials(words[0]);
      used = []; last = null; stage = 'play';
      ui = {
        turn: h('p', { class: 'turn' }), bar: h('i'), judge: h('div', { class: 'judge', role: 'status' }),
        used: h('p', { class: 'muted used' }), actions: h('div', { class: 'panel' })
      };
      root.replaceChildren(
        h('div', { class: 'cho', 'aria-label': [...letters].join(' ') }, [...letters].map((c, i) => h('b', { style: `background:${TILES[i]}` }, c))),
        ui.turn, h('div', { class: 'time' }, ui.bar), ui.judge, ui.actions, ui.used);
      sound.beep(660, 0, 0.12, 'triangle'); sound.beep(990, 0.12, 0.25, 'triangle');
      begin(`${turn + 1}번부터 시작!`, 1500);
    }

    /** 지금 차례의 시간을 새로 잰다. ready 는 초성을 읽을 여유 시간 */
    function begin(message, ready = 0) {
      halt(); stage = 'play';
      ui.turn.replaceChildren('지금 차례: ', h('b', {}, `${turn + 1}번`));
      ui.judge.className = 'judge';
      ui.judge.textContent = message;
      ui.used.textContent = used.length ? '나온 단어: ' + used.join(', ') : '';
      ui.actions.replaceChildren(...[
        button('통과! 다음 사람', () => { if (Date.now() - began > 400) pass(null); }, 'green tall'),
        last !== null && button(`없는 단어야! (${last + 1}번 당첨)`, deny, 'dark')
      ].filter(Boolean));
      const began = Date.now(); // 연달아 두 번 눌려서 한 명을 건너뛰지 않게
      deadline = began + ready + seconds * 1000;
      ticked = seconds + 1;
      let before = began;
      const step = () => {
        const now = Date.now();
        if (root.hidden) deadline += now - before; // 룰렛을 보는 동안은 멈춘다
        before = now;
        const left = (deadline - now) / 1000;
        ui.bar.style.width = Math.max(0, Math.min(1, left / seconds)) * 100 + '%';
        ui.bar.className = left <= 3 ? 'hurry' : '';
        // 마지막 3초는 두 배로 급하게
        const beat = left > 3 ? Math.ceil(left) : Math.ceil(left * 2) / 2;
        if (left > 0 && beat < ticked) { ticked = beat; if (beat <= seconds - 1) sound.beep(left <= 3 ? 1100 : 700, 0, 0.05, 'triangle'); }
        // 시간 안에 한 말도 알아듣는 데 잠깐 걸리므로, 음성을 켰으면 조금 더 기다린다
        if (left <= 0 && voice?.on && left > -1.5) ui.judge.textContent = '땡! 들은 말 확인 중…';
        else if (left <= 0) lose(turn, '시간 끝!');
      };
      step();
      timer = setInterval(step, 50);
    }

    function pass(word) {
      if (stage !== 'play') return;
      if (word) used = [...used, word];
      last = turn; turn = next(turn);
      sound.unlock();
      sound.beep(880, 0, 0.12); sound.beep(1320, 0.1, 0.18);
      begin(word ? `좋아요! “${word}”` : '통과!');
    }
    const deny = () => { if (last !== null) lose(last, '없는 단어!'); };

    /** undo: 잘못 알아들었을 때 이어서 할 수 있게 하는 함수 */
    function lose(who, why, undo) {
      halt(); stage = 'over';
      turn = who; last = null;
      sound.buzz();
      ui.turn.replaceChildren(why);
      ui.bar.style.width = '0';
      ui.judge.className = 'judge bad';
      ui.judge.textContent = `${who + 1}번 당첨!`;
      const left = words.filter((w) => !used.includes(w));
      ui.used.textContent = left.length ? `이런 답도 있었어요: ${left.join(', ')}` : '';
      ui.actions.replaceChildren(...[
        penaltyButton(),
        undo && button('잘못 알아들었어요 · 이어서 하기', undo, 'dark'),
        button('다른 초성으로 한 판 더', draw, 'green'),
        button('글자 수·시간 바꾸기', setup, 'dark')
      ].filter(Boolean));
    }

    setup();
    return {
      isAnswer: (list) => stage === 'play' && hearInitials(list, letters, used)?.result === 'ok',
      command({ has, list }) {
        if (stage === 'setup') {
          if (has('두글자', '2글자')) { size = '2'; return setup(); }
          if (has('세글자', '3글자')) { size = '3'; return setup(); }
          if (has('섞어')) { size = 'mix'; return setup(); }
          const n = has('초') ? numberIn(list[0].replace(/초.*/, '')) : null;
          if (n) { setTime(n); return setup(); }
          if (has('시작')) { turn = 0; draw(); }
          return;
        }
        if (has('다른초성')) return draw();
        if (stage === 'over') { if (has('한판', '다시', '시작')) draw(); return; }
        if (has('없는단어')) return deny();
        const heard = hearInitials(list, letters, used);
        if (!heard) return;
        const { word, result } = heard;
        if (result === 'ok') return pass(word);
        const who = turn, before = last;
        lose(who, result === 'used' ? `“${word}” 이미 나왔어요!` : `“${word}” 초성은 ${initials(word)}!`, () => { turn = who; last = before; begin('다시 말해 주세요!'); });
      },
      unmount: halt
    };
  }
};

import { h, art, button, penaltyButton, stepper, sound, players, store } from '../core.js';
import { judgeQuiz, quizKey, saysAnswer, shuffle } from '../logic.js';
import { QUIZ } from '../quiz.js';

const WHY = { wrong: '정답을 말해야 했어요', truth: '정답을 말해 버렸어요!', copy: '앞사람과 같은 답이에요!', late: '시간 초과!', friends: '친구들이 걸렸대요!' };
const ALL = QUIZ.flatMap(([, ...answers]) => answers).filter((a) => typeof a === 'number' || a.length > 1);

export default {
  id: 'quiz', name: '정답? 오답!', desc: '시키는 대로 답해라!', color: '#8ff0b4',
  hint: '화면에 뜬 문제에 말로 답하세요',
  mount(root, voice) {
    let seconds = store.get('quiz-time', 3), byVoice = store.get('quiz-voice', true);
    let stage = 'setup', turn = 0, deck = [], quiz = null, truth = true, previous = '', before = '', asked = 0, heard = false, timers = [];
    const show = (...parts) => root.replaceChildren(...parts.filter(Boolean));
    const halt = () => { timers.forEach(clearTimeout); timers = []; };
    const later = (f, ms) => timers.push(setTimeout(f, ms));
    const listening = () => byVoice && voice.on;
    const title = () => h('h1', {}, '정답? 오답!');

    function setup() {
      halt(); stage = 'setup';
      show(title(), art('quiz', 150),
        h('p', { class: 'muted center' }, '“정답!”이 뜨면 맞는 답을, “오답!”이 뜨면 일부러 틀린 답을 말하세요. 앞사람의 오답을 따라 해도 걸려요.'),
        h('p', { class: 'muted center' }, '제한 시간'),
        stepper({ value: seconds, min: 2, max: 10, unit: '초', label: '제한 시간', onchange: (n) => { seconds = n; store.set('quiz-time', n); } }),
        h('div', { class: 'row' }, [[true, '앱이 듣고 판정', '마이크를 써요'], [false, '친구들이 판정', '버튼을 눌러요']].map(([value, label, note]) => h('button', {
          class: 'btn choice' + (value === byVoice ? ' on' : ''), type: 'button', 'aria-pressed': String(value === byVoice),
          onclick: () => { byVoice = value; store.set('quiz-voice', value); setup(); }
        }, label, h('small', {}, note)))),
        button('시작하기', () => {
          sound.unlock();
          if (byVoice && !voice.on) voice.start();
          turn = 0; previous = before = '';
          ready();
        }, 'green'));
    }
    /** 마이크가 켜질 시간을 벌면서 첫 사람이 준비하게 한다 */
    function ready() {
      halt(); stage = 'ready';
      show(title(), h('div', { class: 'card fill' }, h('div', { class: 'huge' }, `${turn + 1}번`), h('p', {}, '준비되면 문제 보기를 누르세요'), h('p', { class: 'muted' }, `문제가 뜨면 ${seconds}초 안에 답해야 해요`)),
        button('문제 보기', ask, 'green tall'), button('설정으로', setup, 'dark'));
    }
    function ask() {
      halt();
      if (!deck.length) deck = shuffle(QUIZ);
      quiz = deck.pop(); truth = Math.random() < 0.5; heard = false; stage = 'ask'; asked = performance.now();
      const time = h('i', { style: `animation-duration:${seconds}s` });
      show(h('p', { class: 'turn' }, h('b', {}, `${turn + 1}번`), ' 차례'),
        h('div', { class: 'quiz-order ' + (truth ? 'yes' : 'no') }, truth ? '정답!' : '오답!'),
        h('div', { class: 'card quiz-ask' }, quiz[0]), h('div', { class: 'quiz-time' }, time),
        listening() ? h('p', { class: 'muted center' }, '지금 말하세요!')
          : h('div', { class: 'row' }, button('통과', () => pass(''), 'green tall'), button('걸렸다', () => lose('friends'), 'red tall')));
      sound.beep(truth ? 990 : 420, 0, 0.12, truth ? 'triangle' : 'square');
      later(timeUp, seconds * 1000);
    }
    function timeUp() {
      sound.beep(300, 0, 0.4, 'square');
      navigator.vibrate?.(200);
      if (!listening()) return; // 버튼으로 친구들이 정한다
      stage = 'late'; // 시간 안에 시작한 말은 결과가 늦게 와도 기다린다
      later(() => lose('late'), heard ? 2500 : 900);
    }
    /** overruled: 걸렸다고 했지만 실제로는 맞아서 친구들이 이어하기를 눌렀을 때. 잘못 들은 말은 버린다 */
    function pass(said, overruled = false) {
      if (overruled ? stage !== 'over' : stage !== 'ask' && stage !== 'late') return;
      halt(); stage = 'pass';
      before = previous;
      previous = truth ? '' : quizKey(said);
      sound.beep(880, 0, 0.1, 'triangle'); sound.beep(1320, 0.1, 0.18, 'triangle');
      const next = (turn + 1) % players();
      show(title(), h('div', { class: 'card fill good' }, h('div', { class: 'huge' }, '통과!'), said ? h('p', {}, `들은 말: “${said}”`) : null, h('p', { class: 'quiz-next' }, `다음은 ${next + 1}번!`)),
        said ? button('아니야, 걸렸어!', () => { previous = before; lose('friends'); }, 'dark') : null);
      later(() => { turn = next; ask(); }, 1900);
    }
    function lose(why, said = '') {
      if (stage === 'over') return;
      halt(); stage = 'over';
      sound.buzz();
      const right = typeof quiz[1] === 'number' ? String(quiz[1]) : quiz[1];
      show(title(), h('div', { class: 'card fill bad' }, h('div', { class: 'huge' }, `${turn + 1}번 당첨!`), h('p', {}, WHY[why]), said ? h('p', {}, `들은 말: “${said}”`) : null,
        h('p', { class: 'quiz-was' }, `${truth ? '정답!' : '오답!'} ${quiz[0]}`, why === 'wrong' || why === 'late' && truth ? h('br') : null, why === 'wrong' || why === 'late' && truth ? `정답: ${right}` : null)),
        button(`맞았어요! ${(turn + 1) % players() + 1}번으로 이어하기`, () => pass('', true), 'yellow'),
        penaltyButton(), byVoice ? button(`${turn + 1}번이 다시 하기`, ready) : null,
        button('한 판 더', () => { previous = before = ''; ready(); }, 'green'), button('설정으로', setup, 'dark'));
    }
    const open = () => listening() && (stage === 'ask' || stage === 'late') && performance.now() - asked > 350; // 문제가 뜨기 전에 하던 말은 답이 아니다
    setup();
    return {
      isAnswer: (list) => open() && saysAnswer(list[0], ALL),
      /** 아직 말하는 중 */
      hearing() {
        if (!open() || heard) return;
        heard = true;
        if (stage === 'late') { halt(); later(() => lose('late'), 2500); }
      },
      command({ list, said, has }) {
        if (stage === 'over' && has('이어서', '이어하기')) return pass('', true);
        if (!open()) return;
        const result = judgeQuiz(list, quiz.slice(1), truth, previous);
        if (result === 'pass') pass(said); else if (result) lose(result, said);
      },
      unmount() { halt(); stage = 'gone'; }
    };
  }
};

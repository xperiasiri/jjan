// 문제가 뜨면 제한 시간 안에 말로 답하는 게임의 공통 진행(정답? 오답!, 색깔 함정)
import { h, art, button, penaltyButton, stepper, sound, players, store, keeper } from './core.js';

/**
 * game: { id, name, intro, note, seconds:[기본, 최소, 최대], pace(정한 시간, 바퀴 수), why:{이유: 문구},
 *   begin(), ask() → { yes, order, body, was, right, judge(list) → 'pass' | 이유 | null }, passed(said), undo(), known(list) }
 */
export function spokenGame(root, voice, game) {
  const key = (name) => `${game.id}-${name}`, why = { late: '시간 초과!', friends: '친구들이 걸렸대요!', ...game.why };
  let seconds = store.get(key('time'), game.seconds[0]), byVoice = store.get(key('voice'), true);
  const keep = keeper(game.id);
  let stage = 'setup', turn = 0, lap = 0, quiz = null, asked = 0, heard = false, timers = [], hearingText = null;
  const show = (...parts) => root.replaceChildren(...parts.filter(Boolean));
  const halt = () => { timers.forEach(clearTimeout); timers = []; };
  const later = (f, ms) => timers.push(setTimeout(f, ms));
  const listening = () => byVoice && voice.on;
  const title = () => h('h1', {}, game.name);
  const limit = () => (game.pace ? game.pace(seconds, lap) : seconds);
  const restart = () => { turn = lap = 0; game.begin?.(); ready(); };

  function setup() {
    halt(); stage = 'setup'; keep.clear();
    show(title(), art(game.id, 150),
      h('p', { class: 'muted center' }, game.intro),
      h('p', { class: 'muted center' }, game.note || '제한 시간'),
      stepper({ value: seconds, min: game.seconds[1], max: game.seconds[2], unit: '초', label: '제한 시간', onchange: (n) => { seconds = n; store.set(key('time'), n); } }),
      h('div', { class: 'row' }, [[true, '앱이 듣고 판정', '마이크를 써요'], [false, '친구들이 판정', '버튼을 눌러요']].map(([value, label, note]) => h('button', {
        class: 'btn choice' + (value === byVoice ? ' on' : ''), type: 'button', 'aria-pressed': String(value === byVoice),
        onclick: () => { byVoice = value; store.set(key('voice'), value); setup(); }
      }, label, h('small', {}, note)))),
      button('시작하기', () => {
        sound.unlock();
        if (byVoice && !voice.on) voice.start();
        restart();
      }, 'green'));
  }
  /** 마이크가 켜질 시간을 벌면서 첫 사람이 준비하게 한다 */
  function ready(message = '', listen = false) {
    halt(); stage = 'ready';
    keep.save({ turn, lap });
    show(title(), h('div', { class: 'card fill' }, h('div', { class: 'huge' }, `${turn + 1}번`), h('p', {}, message || '준비되면 문제 보기를 누르세요'), h('p', { class: 'muted' }, `문제가 뜨면 ${+limit().toFixed(1)}초 안에 답해야 해요`)),
      button('문제 보기', () => { sound.unlock(); if (listen && byVoice && !voice.on) voice.start(); ask(); }, 'green tall'), button('설정으로', setup, 'dark'));
  }
  function ask(tries = 0) {
    halt();
    // 마이크가 다시 켜지는 중이면 잠깐 기다렸다가 문제를 낸다
    if (listening() && voice.ready === false && tries < 15) { stage = 'wait'; return later(() => ask(tries + 1), 100); }
    voice.mark?.();
    quiz = game.ask(); heard = false; stage = 'ask'; asked = performance.now();
    const time = limit();
    show(h('p', { class: 'turn' }, h('b', {}, `${turn + 1}번`), ' 차례'),
      h('div', { class: 'quiz-order ' + (quiz.look || (quiz.yes ? 'yes' : 'no')) }, quiz.order),
      quiz.body, h('div', { class: 'quiz-time' }, h('i', { style: `animation-duration:${time}s` })),
      listening() ? hearingText = h('p', { class: 'quiz-hearing', role: 'status' }, '지금 말하세요!')
        : h('div', { class: 'row' }, button('통과', () => pass(''), 'green tall'), button('걸렸다', () => lose('friends'), 'red tall')));
    sound.beep(quiz.yes ? 990 : 420, 0, 0.12, quiz.yes ? 'triangle' : 'square');
    later(timeUp, time * 1000);
  }
  function timeUp() {
    sound.beep(300, 0, 0.4, 'square');
    navigator.vibrate?.(200);
    if (!listening()) return; // 버튼으로 친구들이 정한다
    stage = 'late'; // 시간 안에 시작한 말은 결과가 늦게 와도 기다린다
    later(silent, heard ? 2500 : 1400);
  }
  function silent() {
    // 마이크가 꺼져 있었다면 말을 안 한 게 아닐 수 있다
    if (voice.ready === false) return ready('마이크가 잠깐 끊겼어요. 다시 해 볼게요!');
    lose('late');
  }
  /** overruled: 걸렸다고 했지만 실제로는 맞아서 친구들이 이어하기를 눌렀을 때. 잘못 들은 말은 버린다 */
  function pass(said, overruled = false) {
    if (overruled ? stage !== 'over' : stage !== 'ask' && stage !== 'late') return;
    halt(); stage = 'pass';
    game.passed?.(said);
    sound.beep(880, 0, 0.1, 'triangle'); sound.beep(1320, 0.1, 0.18, 'triangle');
    const next = (turn + 1) % players(), faster = !next && game.pace;
    keep.save({ turn: next, lap: next ? lap : lap + 1 });
    show(title(), h('div', { class: 'card fill good' }, h('div', { class: 'huge' }, '통과!'), said ? h('p', {}, `들은 말: “${said}”`) : null, h('p', { class: 'quiz-next' }, `다음은 ${next + 1}번!`), faster ? h('p', {}, '이제 더 빨라져요!') : null),
      said ? button('아니야, 걸렸어!', () => { game.undo?.(); lose('friends'); }, 'dark') : null);
    later(() => { turn = next; if (!next) lap++; ask(); }, 1900);
  }
  function lose(reason, said = '') {
    if (stage === 'over') return;
    halt(); stage = 'over'; keep.clear();
    sound.buzz();
    show(title(), h('div', { class: 'card fill bad' }, h('div', { class: 'huge' }, `${turn + 1}번 당첨!`), h('p', {}, why[reason]), said ? h('p', {}, `들은 말: “${said}”`) : null,
      h('p', { class: 'quiz-was' }, quiz.was, quiz.right ? h('br') : null, quiz.right ? `정답: ${quiz.right}` : null)),
      button(`맞았어요! ${(turn + 1) % players() + 1}번으로 이어하기`, () => pass('', true), 'yellow'),
      penaltyButton(), byVoice ? button(`${turn + 1}번이 다시 하기`, () => ready()) : null,
      button('한 판 더', restart, 'green'), button('설정으로', setup, 'dark'));
  }
  const open = () => listening() && (stage === 'ask' || stage === 'late') && performance.now() - asked > 350; // 문제가 뜨기 전에 하던 말은 답이 아니다
  const old = keep.load();
  if (old) { ({ turn, lap } = old); game.begin?.(); ready('하던 게임을 이어서 해요. 준비되면 문제 보기를 누르세요', true); } else setup();
  return {
    isAnswer: (list) => open() && game.known(list),
    /** 아직 말하는 중 */
    hearing(list) {
      if (!open()) return;
      if (hearingText) hearingText.textContent = `듣는 중: “${list[0]}”`;
      if (heard) return;
      heard = true;
      if (stage === 'late') { halt(); later(silent, 2500); }
    },
    command({ list, said, has }) {
      if (stage === 'over' && has('이어서', '이어하기')) return pass('', true);
      if (!open()) return false;
      const result = quiz.judge(list);
      if (!result) return false;
      if (result === 'pass') pass(said); else if (result) lose(result, said);
    },
    unmount() { halt(); stage = 'gone'; }
  };
}

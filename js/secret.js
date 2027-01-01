import { h, button, penaltyButton, randomButton, sound, keeper } from './core.js';

const pause = (ms) => new Promise((done) => { setTimeout(done, ms); });
export const names = (ids) => ids.map((i) => i + 1 + '번').join(', ');

/**
 * 폰을 돌리며 한 명씩 몰래 고르고 마지막에 한꺼번에 여는 게임의 뼈대.
 * size(): 인원 / options(redraw): 설정 화면 / state(), load(data): 저장할 설정
 * choices(take): 고르는 화면. 고르면 take(값) / board(picks, tool): 공개. {losers, title, note} 를 돌려준다
 */
export function secretGame(root, { id, title, guide, size, options, state, load, question, choices, board }) {
  const keep = keeper(id);
  let picks = [], stage = '', job = 0, pickedAt = 0;
  const show = (name, ...nodes) => { stage = name; root.replaceChildren(h('h1', {}, title), ...nodes.filter(Boolean)); window.scrollTo(0, 0); };
  const save = () => keep.save({ ...state(), picks });

  function setup() {
    job++; picks = []; keep.clear();
    show('setup', h('p', { class: 'muted' }, guide), ...options(setup), button('시작!', start, 'lime tall'));
  }
  function start() { job++; sound.unlock(); picks = []; pickedAt = 0; save(); pass(); }

  /** 앞사람이 고른 것이 안 보이게 한 번 가린다 */
  function pass() {
    const turn = picks.length;
    if (turn >= size()) return show('open', h('p', { class: 'turn push' }, '모두 골랐어요!'), h('p', { class: 'muted center' }, '폰을 가운데 두고 다 같이 보세요.'), button('공개하기', reveal, 'lime tall'), redo());
    show('pass', h('button', { class: 'cover', type: 'button', onclick: () => { if (Date.now() - pickedAt > 500) choose(); } },
      h('span', { class: 'cover-no' }, `${turn + 1}번`),
      h('span', { class: 'muted' }, `전체 ${size()}명 중 ${turn + 1}번째`),
      h('span', {}, `${turn + 1}번만 보고, 화면을 눌러 고르기`)), turn > 0 && redo());
  }
  const redo = () => button(`${picks.length}번이 잘못 골랐으면 다시 고르기`, () => { picks.pop(); save(); choose(); }, 'dark');
  function choose() {
    let done = false;
    show('choose', h('p', { class: 'turn', role: 'status' }, h('b', {}, `${picks.length + 1}번`), ', ' + question), choices((value) => {
      if (done) return;
      done = true;
      sound.beep(700, 0, 0.08, 'triangle'); // 무엇을 골라도 같은 소리
      navigator.vibrate?.(20);
      picks.push(value); save();
      pickedAt = Date.now();
      pass();
    }), h('p', { class: 'muted center' }, '고르면 화면이 바로 가려져요.'));
  }
  async function reveal() {
    if (Date.now() - pickedAt < 500) return;
    const mine = ++job, off = () => mine !== job;
    const info = h('div', { class: 'turn', role: 'status' }, '두구두구…'), place = h('div'), foot = h('div', { class: 'panel' });
    show('reveal', info, place, foot);
    /** 두구두구 한 뒤에 이어 간다. 그사이 화면을 떠났으면 false */
    const drum = async (ms) => { [0, 0.2, 0.4].filter((d) => d * 1000 < ms).forEach((d) => sound.beep(420, d, 0.07, 'triangle')); await pause(ms); return !off(); };
    const end = await board(picks, { place, drum });
    if (!end || off()) return;
    const { losers, note } = end;
    info.replaceChildren(h('span', { class: 'result-line ' + (losers.length ? 'red-text' : 'accent') + (losers.length > 2 ? ' many' : '') }, end.title || (losers.length === picks.length ? '전원 당첨!' : `${names(losers)} 당첨!`)), h('p', { class: 'muted' }, note));
    if (losers.length) { sound.buzz(); navigator.vibrate?.([120, 60, 300]); } else { sound.beep(880, 0, 0.12); sound.beep(1320, 0.12, 0.3); }
    stage = 'over'; keep.clear();
    foot.append(...[losers.length ? penaltyButton() : randomButton(), button('한 판 더', start, 'lime'), button('설정 바꾸기', setup, 'dark')].filter(Boolean));
    window.scrollTo(0, 0);
  }

  const old = keep.load();
  if (old) { load(old); picks = old.picks; pass(); root.append(button('이 판 그만두고 처음부터', setup, 'dark')); } else setup();
  return {
    command({ has }) {
      if (stage === 'setup' && has('시작')) start();
      else if (stage === 'over' && has('다시', '한판')) start();
    },
    unmount() { job++; }
  };
}

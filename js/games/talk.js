import { h, art, button, penaltyButton, sound, players, keeper } from '../core.js';
import { rand, shuffle } from '../logic.js';
import { TALKS } from '../talks.js';
import { drawQuestion } from '../questions.js';

const pause = (ms) => new Promise((done) => { setTimeout(done, ms); });
const keep = keeper('talk', 30);
/** 랜덤 게임이 새로 뽑을 때 부른다. 같은 게임이 또 나와도 조건을 새로 정한다 */
export const freshTalk = () => keep.clear();

/** 폰 없이 하는 게임의 화면: 이름과 조건을 크게 보여 주고 읽어 준다 */
const talkGame = ({ id, name, count, seats, fixed, draw }) => ({
  id: 'talk-' + id, name, desc: '말로 하는 게임', color: '#ffd84f',
  hint: '“다시 듣기”, “다음 게임”',
  mount(root) {
    let deal, job = 0;
    const title = h('h1', { class: 'talk-name' }), facts = h('div', { class: 'talk-facts' + (seats ? ' seats' : '') }), how = h('ol', { class: 'talk-how' }), big = h('div', { class: 'talk-count', role: 'status', hidden: true });
    const any = (list) => list[rand(0, list.length - 1)];
    function show() {
      title.textContent = deal.title || name;
      facts.hidden = !deal.facts.length;
      facts.replaceChildren(...deal.facts.map(([label, value]) => h('div', {}, h('small', {}, label), h('b', { class: String(value).length > 7 ? 'long' : '' }, value))));
      how.replaceChildren(...deal.how.map((text) => h('li', {}, text)));
    }
    async function tell() {
      const mine = ++job, off = () => mine !== job;
      sound.unlock(); sound.hush();
      big.hidden = true;
      await sound.say(deal.say);
      if (!count || off()) return;
      big.hidden = false;
      for (const [text, word] of [['3', '삼'], ['2', '이'], ['1', '일']]) {
        big.textContent = text; sound.beep(700, 0, 0.12); sound.say(word);
        await pause(1000); if (off()) return;
      }
      big.textContent = '시작!'; sound.beep(1400, 0, 0.4); sound.say('시작!'); navigator.vibrate?.(200);
      await pause(1600); if (!off()) big.hidden = true;
    }
    function fresh() {
      deal = draw(players(), { rand, any, mix: shuffle, question: () => drawQuestion() || '오늘 제일 웃긴 사람' });
      keep.save({ id, deal }); show(); tell();
    }
    const next = () => document.dispatchEvent(new Event('random-next'));
    root.append(h('div', { class: 'talk-head' }, art('talk', 92), title), facts, big, how,
      button(count ? '🔊 3, 2, 1 시작!' : '🔊 다시 듣기', tell, 'lime'),
      ...[!count && !fixed && button(seats ? '자리 다시 섞기' : '조건 다시 뽑기', fresh, 'dark')].filter(Boolean),
      ...[!seats && penaltyButton()].filter(Boolean), button('🎲 다음 랜덤 게임', next, 'dark'));
    const old = keep.load();
    if (old?.id === id) { deal = old.deal; show(); } else fresh();
    return {
      command({ has }) { if (has('다음게임', '랜덤')) next(); else if (has('다시듣기', '다시')) tell(); else if (has('다시뽑')) fresh(); },
      unmount() { job++; sound.hush(); }
    };
  }
});
export const TALK_GAMES = TALKS.map(talkGame);

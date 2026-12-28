import { h } from '../core.js';
import { HUES, judgeColor, saidColor, rand, pick } from '../logic.js';
import { spokenGame } from '../spoken.js';

const INK = { 빨강: '#ff3f3f', 파랑: '#3f8cff', 노랑: '#ffe02e', 초록: '#2fd05c', 보라: '#b65cff', 하양: '#ffffff' };
const NAMES = Object.keys(HUES);

export default {
  id: 'color', name: '색깔 함정', desc: '글자에 속지 마라!', color: '#ffb0e0',
  hint: '색깔을 말로 답하세요',
  mount(root, voice) {
    let last = '';
    return spokenGame(root, voice, {
      id: 'color', name: '색깔 함정', seconds: [3, 2, 6], note: '처음 제한 시간 (한 바퀴마다 빨라져요)',
      intro: '“색을 말해!”면 글자의 색깔을, “글자를 읽어!”면 쓰인 글자를 말하세요.',
      pace: (seconds, lap) => Math.max(1.2, seconds * 0.87 ** lap),
      why: { word: '글자를 읽어 버렸어요!', ink: '색을 말해 버렸어요!', other: '엉뚱한 색이에요!' },
      ask() {
        let word, ink;
        do { word = pick(NAMES); ink = pick(NAMES); } while (word === ink || word + ink === last);
        last = word + ink;
        const byInk = rand(1, 10) <= 6, order = byInk ? '색을 말해!' : '글자를 읽어!', answer = byInk ? ink : word;
        return {
          yes: byInk, look: byInk ? 'say-ink' : 'say-word', order,
          body: h('div', { class: 'color-word', style: `color:${INK[ink]}` }, word),
          was: `${order} ${ink} 색으로 쓴 “${word}”`, right: answer,
          judge: (list) => judgeColor(list, answer, byInk ? word : ink, byInk ? 'word' : 'ink')
        };
      },
      known: (list) => !!saidColor(list[0])
    });
  }
};

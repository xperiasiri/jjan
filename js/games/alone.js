import { h, players, store, sound } from '../core.js';
import { aloneLosers } from '../logic.js';
import { secretGame } from '../secret.js';

const MODES = [
  ['same', '겹치면 벌칙', '같은 숫자를 고른 사람끼리 마셔요.'],
  ['one', '한 명만 생존', '혼자 고른 사람 중 가장 작은 숫자만 살아요. 나머지는 다 마셔요.'],
  ['most', '최다 숫자 벌칙', '가장 많이 고른 숫자만 걸려요. 수가 같으면 그 숫자들 모두 걸려요.']
];

export default {
  id: 'alone', name: '나 혼자 숫자', desc: '남과 겹치지 마라!', color: '#ffd84f', alias: ['나혼자숫자', '혼자숫자'],
  hint: '“시작”, “한 판 더”',
  mount(root) {
    let mode = store.get('alone-mode', 'same');
    const top = players();
    return secretGame(root, {
      id: 'alone', title: '나 혼자 숫자',
      guide: `한 명씩 몰래 1~${top} 가운데 하나를 골라요. 남들이 안 고를 숫자를 노리세요!`,
      size: () => top,
      state: () => ({ mode }),
      load: (old) => { mode = old.mode; },
      options: (redraw) => [
        h('h2', {}, '누가 마실까요?'),
        ...MODES.map(([id, label, text]) => h('button', {
          class: 'btn choice' + (id === mode ? ' on' : ''), type: 'button', 'aria-pressed': String(id === mode),
          onclick: () => { mode = id; store.set('alone-mode', id); redraw(); }
        }, label, h('small', {}, text)))
      ],
      question: '몰래 숫자를 고르세요',
      choices: (take) => h('div', { class: 'numbers' }, Array.from({ length: top }, (_, i) => h('button', { type: 'button', onclick: () => take(i + 1) }, i + 1))),
      async board(picks, { place, drum }) {
        const { losers, alive } = aloneLosers(picks, mode);
        const rows = Array.from({ length: top }, (_, i) => h('div', { class: 'number-row' }, h('b', {}, i + 1), h('span', {}, '?')));
        place.replaceChildren(h('div', { class: 'number-rows' }, rows));
        for (let n = 1; n <= top; n++) {
          if (!await drum(n === top ? 1000 : 600)) return null;
          const who = picks.flatMap((p, i) => (p === n ? [i] : []));
          rows[n - 1].lastChild.textContent = who.length ? who.map((i) => i + 1 + '번').join(' · ') : '아무도 없음';
          rows[n - 1].classList.add(who.length > 1 ? 'same' : who.length ? 'single' : 'none');
          sound.beep(who.length > 1 ? 220 : who.length ? 1100 : 400, 0, 0.18, who.length > 1 ? 'square' : 'sine');
        }
        if (!await drum(700)) return null;
        rows.forEach((row, i) => { if (picks.some((p, who) => p === i + 1 && losers.includes(who))) row.classList.add('lost'); });
        if (!losers.length) return { losers, title: '전원 생존!', note: '아무도 겹치지 않았어요. 한 판 더!' };
        if (alive !== null) return { losers, title: `${alive + 1}번만 생존!`, note: `혼자 고른 가장 작은 숫자 ${picks[alive]}! 나머지는 다 마셔요.` };
        const note = mode === 'same' ? '숫자가 겹쳤어요.' : mode === 'most' ? '가장 많이 고른 숫자예요.' : '혼자 고른 사람이 아무도 없어요!';
        return { losers, note };
      }
    });
  }
};

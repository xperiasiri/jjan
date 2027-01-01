import { h, stepper, players, store, sound } from '../core.js';
import { shuffle, traitorLosers } from '../logic.js';
import { secretGame } from '../secret.js';

export default {
  id: 'traitor', name: '배신자', desc: '협동할까, 배신할까?', color: '#ff7d7d',
  hint: '“시작”, “한 판 더”',
  mount(root) {
    let count = store.get('traitor-count', 0) || players(), allow = store.get('traitor-allow', 1);
    const fit = () => { allow = Math.min(allow, count - 1); };
    fit();
    return secretGame(root, {
      id: 'traitor', title: '배신자',
      guide: '한 명씩 몰래 협동이나 배신을 골라요. 배신자가 적으면 배신자가 살고, 너무 많으면 배신자들이 마셔요.',
      size: () => count,
      state: () => ({ count, allow }),
      load: (old) => { ({ count, allow } = old); },
      options: (redraw) => [
        h('h2', {}, '이 게임만 할 사람'),
        stepper({ value: count, min: 2, max: 12, unit: '명', label: '할 사람', onchange: (n) => { count = n; store.set('traitor-count', n === players() ? 0 : n); fit(); redraw(); } }),
        h('h2', {}, '살 수 있는 배신자'),
        stepper({ value: allow, min: 1, max: count - 1, unit: '명까지', label: '살 수 있는 배신자', onchange: (n) => { allow = n; store.set('traitor-allow', n); redraw(); } }),
        h('div', { class: 'card rules' },
          h('p', {}, h('b', {}, '배신자 0명'), ' → 다 같이 한 모금'),
          h('p', {}, h('b', {}, `배신자 ${allow > 1 ? '1~' + allow : 1}명`), ' → 협동한 사람이 마셔요'),
          h('p', {}, h('b', {}, `배신자 ${allow + 1}명${allow + 1 < count ? ' 이상' : ''}`), ' → 배신자들이 마셔요'))
      ],
      question: '몰래 고르세요',
      choices: (take) => h('div', { class: 'sides' }, [[false, '🤝', '협동'], [true, '😈', '배신']].map(([value, face, label]) => h('button', { type: 'button', class: 'side', onclick: () => take(value) }, h('i', {}, face), label))),
      async board(picks, { place, drum }) {
        const cards = picks.map((_, i) => h('div', { class: 'flip' }, h('i', {}, '?'), `${i + 1}번`));
        place.replaceChildren(h('div', { class: 'flips' }, cards));
        const order = shuffle(picks.map((_, i) => i));
        for (const [n, i] of order.entries()) {
          if (!await drum(n === order.length - 1 ? 1100 : 550)) return null;
          cards[i].firstChild.textContent = picks[i] ? '😈' : '🤝';
          cards[i].classList.add(picks[i] ? 'evil' : 'kind');
          sound.beep(picks[i] ? 220 : 990, 0, 0.2, picks[i] ? 'square' : 'sine');
        }
        if (!await drum(600)) return null;
        const bad = picks.filter(Boolean).length, losers = traitorLosers(picks, allow);
        losers.forEach((i) => cards[i].classList.add('lost'));
        if (!bad) return { losers, title: '모두 협동!', note: '배신자가 없어요. 다 같이 한 모금!' };
        return { losers, note: bad > allow ? `배신자가 ${bad}명이나 돼요. 배신자들이 마셔요.` : `배신자 ${bad}명은 살았어요. 협동한 사람이 마셔요.` };
      }
    });
  }
};

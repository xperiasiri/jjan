import { h, button, penaltyButton, sound, store } from '../core.js';
import { rand, pick } from '../logic.js';
import { BOMB_TOPICS } from '../topics.js';

const RANGES = [
  { id: '30-60', name: '30초~1분', min: 30, max: 60 },
  { id: '60-180', name: '1~3분', min: 60, max: 180 },
  { id: '60-300', name: '1~5분', min: 60, max: 300 }
];

export default {
  id: 'bomb', name: '폭탄 돌리기', desc: '터지기 전에 넘겨라', color: '#ff9a5c',
  hint: '“폭탄 켜”',
  mount(root) {
    let on = false, tick = null, fuse = null;
    let range = RANGES.find((r) => r.id === store.get('bomb-range', '60-180')) || RANGES[1];
    const img = h('img', { src: 'img/bomb.jpg', alt: '폭탄', class: 'bomb-img', width: 240, height: 240 });
    const topic = h('p', { class: 'center' }, '준비되면');
    const text = h('div', { class: 'huge', role: 'status' }, '폭탄 대기');
    const card = h('div', { class: 'card center' }, img, topic, text);
    const choices = h('div', { class: 'row' });
    const penalty = penaltyButton(true);
    const main = button('폭탄 켜기', () => start(), 'orange tall');
    const stop = () => { clearInterval(tick); clearTimeout(fuse); on = false; };
    function drawChoices() {
      choices.replaceChildren(...RANGES.map((r) => h('button', {
        class: 'btn choice' + (r === range ? ' on' : ''), type: 'button', 'aria-pressed': String(r === range),
        onclick: () => { range = r; store.set('bomb-range', r.id); drawChoices(); }
      }, r.name, h('small', {}, '사이 랜덤'))));
    }
    function start() {
      stop(); sound.unlock();
      on = true;
      card.classList.remove('bad');
      img.src = 'img/bomb.jpg'; img.alt = '폭탄';
      img.className = 'bomb-img wobble';
      topic.textContent = '주제: ' + pick(BOMB_TOPICS);
      text.textContent = '폰을 돌리세요!';
      main.hidden = choices.hidden = penalty.hidden = true;
      tick = setInterval(() => sound.beep(300, 0, 0.06), 700);
      fuse = setTimeout(boom, rand(range.min, range.max) * 1000);
    }
    function boom() {
      stop();
      [0, 0.1, 0.2, 0.3].forEach((d, i) => sound.beep(520 - i * 70, d, 0.7, 'sawtooth'));
      navigator.vibrate?.([500, 100, 500]);
      img.src = 'img/boom.jpg'; img.alt = '폭발';
      img.className = 'bomb-img pop';
      card.classList.add('bad');
      text.textContent = '펑! 당첨!';
      main.textContent = '한 판 더';
      main.hidden = choices.hidden = penalty.hidden = false;
    }
    new Image().src = 'img/boom.jpg';
    drawChoices();
    root.append(h('h1', {}, '폭탄 돌리기'), h('p', { class: 'muted' }, '주제에 맞는 말을 하고 폰을 옆 사람에게 넘기세요. 터질 때 폰을 든 사람이 벌칙!'), card, penalty, choices, main);
    return {
      command({ has }) { if (!on && has('켜', '시작', '한판')) start(); },
      unmount: stop
    };
  }
};

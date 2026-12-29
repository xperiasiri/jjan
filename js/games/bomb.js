import { h, button, penaltyButton, sound, store, keeper } from '../core.js';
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
    const keep = keeper('bomb');
    let on = false, tick = null, fuse = null, paused = null; // paused: 나갔다 와서 멈춰 있는 폭탄 { topic, left }
    let range = RANGES.find((r) => r.id === store.get('bomb-range', '60-180')) || RANGES[1];
    const img = h('img', { src: 'img/bomb.jpg', alt: '폭탄', class: 'bomb-img', width: 240, height: 240 });
    const topic = h('p', { class: 'center' }, '준비되면');
    const text = h('div', { class: 'huge', role: 'status' }, '폭탄 대기');
    const card = h('div', { class: 'card center' }, img, topic, text);
    const choices = h('div', { class: 'row' });
    const penalty = penaltyButton(true);
    const main = button('폭탄 켜기', () => start(), 'orange tall');
    const fresh = button('새 폭탄으로 시작', () => { paused = null; start(); }, 'dark');
    fresh.hidden = true;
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
      const word = paused?.topic || pick(BOMB_TOPICS), left = paused?.left || rand(range.min, range.max) * 1000, end = Date.now() + left;
      paused = null;
      topic.textContent = '주제: ' + word;
      text.textContent = '폰을 돌리세요!';
      main.hidden = choices.hidden = penalty.hidden = fresh.hidden = true;
      const keepLeft = () => keep.save({ topic: word, left: Math.max(500, end - Date.now()) });
      keepLeft();
      tick = setInterval(() => { sound.beep(300, 0, 0.06); keepLeft(); }, 700);
      fuse = setTimeout(boom, left);
    }
    function boom() {
      stop(); keep.clear();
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
    root.append(h('h1', {}, '폭탄 돌리기'), h('p', { class: 'muted' }, '주제에 맞는 말을 하고 폰을 옆 사람에게 넘기세요. 터질 때 폰을 든 사람이 벌칙!'), card, penalty, choices, main, fresh);
    paused = keep.load();
    if (paused) {
      topic.textContent = '주제: ' + paused.topic;
      text.textContent = '폭탄이 멈춰 있어요';
      main.textContent = '이어서 돌리기';
      choices.hidden = true; fresh.hidden = false;
    }
    return {
      command({ has }) { if (!on && has('켜', '시작', '한판', '이어서')) start(); },
      unmount: stop
    };
  }
};

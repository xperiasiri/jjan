import { h, button, sound, players } from '../core.js';
import { rand, pick } from '../logic.js';
import { BOMB_TOPICS } from '../topics.js';

export default {
  id: 'bomb', name: '폭탄 돌리기', desc: '터지기 전에 넘겨라', color: '#ff9a5c',
  hint: '“폭탄 켜”, “넘겨”',
  mount(root) {
    let on = false, holder = 1, tick = null, fuse = null;
    const img = h('img', { src: 'img/bomb.jpg', alt: '폭탄', class: 'bomb-img', width: 240, height: 240 });
    const topic = h('p', { class: 'center' }, '준비되면');
    const text = h('div', { class: 'huge', role: 'status' }, '폭탄 대기');
    const card = h('div', { class: 'card center' }, img, topic, text);
    const main = button('폭탄 켜기', () => (on ? pass() : start()), 'orange tall');
    const stop = () => { clearInterval(tick); clearTimeout(fuse); on = false; };
    function start() {
      stop(); sound.unlock();
      on = true; holder = 1;
      card.classList.remove('bad');
      img.src = 'img/bomb.jpg'; img.alt = '폭탄';
      img.className = 'bomb-img wobble';
      topic.textContent = '주제: ' + pick(BOMB_TOPICS);
      text.textContent = holder + '번 차례';
      main.textContent = '말했다! 넘기기';
      tick = setInterval(() => sound.beep(300, 0, 0.06), 700);
      fuse = setTimeout(boom, rand(20, 60) * 1000);
    }
    function pass() {
      holder = holder % players() + 1;
      text.textContent = holder + '번 차례';
    }
    function boom() {
      stop();
      [0, 0.1, 0.2, 0.3].forEach((d, i) => sound.beep(520 - i * 70, d, 0.7, 'sawtooth'));
      navigator.vibrate?.([500, 100, 500]);
      img.src = 'img/boom.jpg'; img.alt = '폭발';
      img.className = 'bomb-img pop';
      card.classList.add('bad');
      text.textContent = `펑! ${holder}번`;
      main.textContent = '한 판 더';
    }
    new Image().src = 'img/boom.jpg';
    root.append(h('h1', {}, '폭탄 돌리기'), h('p', { class: 'muted' }, '언제 터질지 몰라요. 주제에 맞는 말을 하고 옆 사람에게 넘기세요.'), card, main);
    return {
      command({ has }) {
        if (on) { if (has('넘겨', '넘기', '패스', '다음', '통과')) pass(); }
        else if (has('켜', '시작', '한판')) start();
      },
      unmount: stop
    };
  }
};

import { h, art, button, sound, players, playerStepper } from '../core.js';
import { rand } from '../logic.js';

export default {
  id: 'apt', name: '아파트 게임', desc: '박자 소리 후 층수 공개', color: '#ffc94d',
  hint: '“시작”',
  mount(root) {
    let timers = [];
    const floor = h('div', { class: 'floor' }, '준비');
    const range = h('p', { class: 'muted center' });
    const update = () => { range.textContent = `1 ~ ${players() * 2}층 (한 사람이 두 손)`; };
    const stop = () => { timers.forEach(clearTimeout); timers = []; sound.hush(); };
    const later = (fn, ms) => timers.push(setTimeout(fn, ms));
    function start() {
      stop();
      sound.unlock();
      for (let i = 0; i < 4; i++) {
        later(() => { sound.beep(i % 2 ? 660 : 520, 0, 0.18); sound.say('아파트'); floor.classList.remove('result'); floor.textContent = '아파트!'; }, i * 800);
        later(() => { floor.textContent = ''; }, i * 800 + 600);
      }
      later(() => {
        const f = rand(1, players() * 2);
        sound.beep(880, 0, 0.5);
        sound.say(f + '층');
        floor.textContent = f + '층';
        floor.classList.add('result');
      }, 3500);
    }
    update();
    root.append(h('h1', {}, '아파트 게임'), art('apt', 160), playerStepper(update).el, range, floor, button('아파트~ 시작!', start, 'yellow'));
    return { command({ has }) { if (has('시작')) start(); }, unmount: stop };
  }
};

import { h, art, button, penaltyButton, stepper, sound, players, store, keeper } from '../core.js';
import { farthest } from '../logic.js';

const FADE = 1.5; // 숫자가 보이는 시간(초)

export default {
  id: 'seven', name: '딱 7초', desc: '감으로 멈춰라!', color: '#6fe3ff',
  hint: '시작과 멈춤은 손으로 눌러요. “다시”',
  mount(root) {
    let goal = store.get('seven-goal', 7);
    const keep = keeper('seven');
    let times = [], began = 0, ready = 0, frame = 0, timers = [], running = false;
    const halt = () => { cancelAnimationFrame(frame); timers.forEach(clearTimeout); timers = []; running = false; };
    const sec = (ms) => (ms / 1000).toFixed(2);

    /** 손가락이 닿는 순간을 잰다. 떼는 순간(click)을 쓰면 그만큼 늦어진다 */
    function bigButton(label, cls, act) {
      const b = h('button', { class: 'btn huge-press ' + cls, type: 'button' }, label);
      b.onpointerdown = (e) => { if (e.button === 0) act(); };
      b.onclick = (e) => { if (e.detail === 0) act(); }; // 키보드로 눌렀을 때
      return b;
    }

    function setup() {
      halt(); times = []; keep.clear();
      const title = h('h1', {}, `딱 ${goal}초`);
      root.replaceChildren(title, art('seven', 150),
        h('p', { class: 'muted center' }, '시작하면 숫자가 사라져요. 감으로 멈추고, 가장 많이 빗나간 사람이 당첨!'),
        stepper({ value: goal, min: 3, max: 30, unit: '초', label: '맞힐 시간', onchange: (n) => { goal = n; store.set('seven-goal', n); title.textContent = `딱 ${n}초`; } }),
        button('시작하기', () => { sound.unlock(); wait(); }, 'green'));
    }
    /** 다음 사람이 누르기를 기다리는 화면 */
    function wait() {
      halt();
      const n = times.length;
      ready = performance.now() + (n ? 700 : 300); // 앞사람이 두 번 눌러서 바로 시작되지 않게
      root.replaceChildren(h('h1', {}, `딱 ${goal}초`),
        h('p', { class: 'turn' }, n ? `${n}번 기록 완료! 폰을 넘기세요` : '첫 번째 사람부터!'),
        h('div', { class: 'seven-clock' }, h('span', {}, `${n + 1}번`)),
        bigButton('시작', 'green', run),
        button('처음부터 다시', setup, 'dark'));
    }
    function run() {
      if (running || performance.now() < ready) return;
      running = true;
      began = performance.now();
      sound.unlock(); sound.beep(880, 0, 0.08, 'triangle');
      const digits = h('span', {}, '0.00');
      root.replaceChildren(h('h1', {}, `딱 ${goal}초`),
        h('p', { class: 'turn' }, h('b', {}, `${times.length + 1}번`), ` · ${goal}초에 멈추세요!`),
        h('div', { class: 'seven-clock' }, digits),
        bigButton('멈춰!', 'red', stop));
      const show = () => {
        const t = (performance.now() - began) / 1000;
        if (t >= FADE) { digits.textContent = '?'; digits.style.opacity = 1; return; }
        digits.textContent = t.toFixed(2);
        digits.style.opacity = Math.min(1, (FADE - t) / 0.8);
        frame = requestAnimationFrame(show);
      };
      show();
      timers.push(setTimeout(stop, (goal + 30) * 1000)); // 멈추는 걸 잊었을 때
    }
    function stop() {
      const t = performance.now() - began;
      if (!running || t < 400) return;
      halt();
      times.push(t);
      keep.save({ goal, times });
      sound.beep(520, 0, 0.12, 'triangle');
      navigator.vibrate?.(40);
      if (times.length < players()) wait(); else reveal();
    }
    /** 가까운 사람부터 한 명씩 공개하고, 당첨자를 마지막에 보여 준다 */
    function reveal() {
      const target = goal * 1000, { order, losers } = farthest(times, target);
      const list = h('div', { class: 'seven-list' + (times.length > 7 ? ' many' : '') });
      const result = h('p', { class: 'turn', role: 'status' }, '두구두구… 결과 공개!');
      const again = button('한 판 더', () => { times = []; keep.clear(); wait(); }, 'green'), change = button('시간 바꾸기', setup, 'dark'), penalty = penaltyButton(true);
      again.hidden = change.hidden = true;
      root.replaceChildren(h('h1', {}, `딱 ${goal}초`), result, list, penalty, again, change);
      const step = Math.min(700, 4200 / order.length);
      order.forEach((i, k) => timers.push(setTimeout(() => {
        const lost = losers.includes(i), diff = times[i] - target;
        list.append(h('div', { class: 'seven-row' + (lost ? ' lost' : k ? '' : ' best') },
          h('b', {}, `${i + 1}번`), h('span', {}, sec(times[i]) + '초'), h('small', {}, `${diff < 0 ? '−' : '+'}${sec(Math.abs(diff))}`)));
        if (!lost) return sound.beep(500 + k * 60, 0, 0.1, 'triangle');
        if (k < order.length - 1) return;
        sound.buzz(); keep.clear();
        result.replaceChildren(h('span', { class: 'result-line red-text' }, `${losers.map((x) => x + 1 + '번').join(', ')} 당첨!`));
        penalty.hidden = again.hidden = change.hidden = false;
      }, 900 + k * step + (losers.includes(i) ? 900 : 0))));
    }
    const old = keep.load();
    if (old) { ({ goal, times } = old); if (times.length < players()) wait(); else reveal(); } else setup();
    return {
      command({ has }) { if (has('다시', '한판') && !running) setup(); },
      unmount: halt
    };
  }
};

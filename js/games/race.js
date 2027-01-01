import { h, button, penaltyButton, randomButton, sound, players, store, keeper } from '../core.js';
import { rand, runRace } from '../logic.js';

// 순서는 img/cups.jpg, img/cupssad.jpg 의 칸 순서(가로 4 × 세로 3)와 같다
const CUPS = ['소주', '맥주', '와인', '막걸리', '칵테일', '위스키', '사케', '샴페인', '고량주', '데킬라', '하이볼', '소맥'];
const CALLS = { sprint: '치고 나갑니다!', stumble: '비틀비틀…', fall: '넘어졌다!' };

const cup = (i, sad = false) => h('span', {
  class: 'cup' + (sad ? ' sad' : ''),
  style: `background-position:${(i % 4) * 100 / 3}% ${Math.floor(i / 4) * 50}%`
});

export default {
  id: 'race', name: '술잔 경마', desc: '꼴찌가 마셔라', color: '#ffb3c7',
  hint: '“출발”, “다시”',
  mount(root) {
    let rule = store.get('race-rule', 'last');
    let frame = 0, timers = [], running = false, hushMusic = () => {};
    const keep = keeper('race');
    const old = keep.load(), picked = new Set(old?.picked);
    const count = players();
    const stop = () => { cancelAnimationFrame(frame); timers.forEach(clearTimeout); timers = []; running = false; hushMusic(); hushMusic = () => {}; };

    function setup() {
      stop();
      const option = (id, title, sub) => h('button', {
        class: 'btn choice' + (rule === id ? ' on' : ''), type: 'button', 'aria-pressed': String(rule === id),
        onclick: () => { rule = id; store.set('race-rule', id); setup(); }
      }, title, h('small', {}, sub));
      const left = h('p', { class: 'center', role: 'status' });
      const cards = CUPS.slice(0, count).map((name, i) => h('button', {
        class: 'cup-card', type: 'button',
        onclick: () => { if (!picked.delete(i)) picked.add(i); keep.save({ picked: [...picked] }); draw(); }
      }, cup(i), h('b', {}, name)));
      const draw = () => {
        cards.forEach((card, i) => {
          card.classList.toggle('picked', picked.has(i));
          card.setAttribute('aria-pressed', String(picked.has(i)));
        });
        left.textContent = picked.size === count ? '모두 골랐어요! 출발하세요'
          : picked.size ? `${count}명 중 ${picked.size}명 골랐어요 (다시 누르면 취소)` : '아직 아무도 안 골랐어요';
      };
      draw();
      root.replaceChildren(h('h1', {}, '술잔 경마'),
        h('p', { class: 'muted' }, '각자 자기 술잔을 하나씩 눌러 고르세요. 꼴찌로 들어온 술잔이 벌칙!'),
        left,
        h('div', { class: 'cups' }, cards),
        h('div', { class: 'row' }, option('last', '룰렛으로 벌칙', '꼴찌가 룰렛 돌리기'), option('winner', '1등이 벌칙', '1등이 마음대로 정하기')),
        button('출발!', start, 'lime tall'));
    }

    const again = () => { picked.clear(); keep.clear(); setup(); };

    function start() {
      if (running) return;
      stop(); running = true;
      sound.unlock();
      const { track, events, times } = runRace(count);
      keep.save({ picked: [...picked], times }); // 달리는 중에 나갔다 오면 결과부터 보여 준다
      const total = rand(15, 20) * 1000;
      const lastTime = Math.max(...times);
      const call = h('div', { class: 'judge', role: 'status' }, '준비…');
      const runners = track.map((_, i) => h('div', { class: 'runner' }, cup(i)));
      const lanes = runners.map((r, i) => h('div', { class: 'lane' }, h('span', { class: 'lane-name' }, CUPS[i]), h('div', { class: 'lane-run' }, r)));
      root.replaceChildren(h('h1', {}, '술잔 경마'), call, h('div', { class: 'track' + (count > 8 ? ' tight' : '') }, lanes));
      window.scrollTo(0, 0);
      [0, 0.8, 1.6].forEach((d) => sound.beep(660, d, 0.15));
      sound.beep(1320, 2.4, 0.5);

      timers.push(setTimeout(() => {
        const began = performance.now();
        const done = new Set();
        let step = -1;
        call.textContent = '출발!';
        hushMusic = sound.gallop();
        const tick = () => {
          const at = Math.min(1, (performance.now() - began) / total) * lastTime;
          const now = Math.floor(at);
          runners.forEach((r, i) => {
            const from = track[i][Math.min(now, track[i].length - 1)];
            const to = track[i][Math.min(now + 1, track[i].length - 1)];
            r.style.left = `calc((100% - var(--cup)) * ${Math.min(1, from + (to - from) * (at - now))})`;
            if (at >= times[i] && !done.has(i)) {
              done.add(i);
              r.className = 'runner';
              lanes[i].append(h('b', { class: 'rank' }, done.size + '등'));
              sound.beep(done.size === 1 ? 1320 : 880, 0, 0.2);
              if (done.size === 1) call.textContent = `${CUPS[i]} 1등!`;
            }
          });
          if (now !== step) {
            step = now;
            runners.forEach((r, i) => {
              if (done.has(i)) return;
              const e = events[i][now] || '';
              r.className = 'runner run ' + e;
              if (e && e !== events[i][now - 1] && !done.size) call.textContent = `${CUPS[i]} ${CALLS[e]}`;
            });
          }
          if (done.size < count) frame = requestAnimationFrame(tick);
          else timers.push(setTimeout(() => finish(times), 900));
        };
        tick();
      }, 2400));
    }

    function finish(times) {
      stop(); keep.clear();
      const order = times.map((_, i) => i).sort((a, b) => times[a] - times[b]);
      const first = order[0], last = order[order.length - 1];
      sound.buzz();
      root.replaceChildren(...[h('h1', {}, '술잔 경마'),
        h('div', { class: 'card center bad' }, h('div', { class: 'big-cup' }, cup(last, true)),
          h('div', { class: 'huge', role: 'status' }, `${CUPS[last]} 꼴찌!`),
          rule === 'winner' && h('p', {}, `1등은 ${CUPS[first]}! 벌칙을 정해 주세요.`)),
        rule === 'last' ? penaltyButton() : randomButton(),
        h('ol', { class: 'ranks' }, order.map((i) => h('li', {}, cup(i, i === last), CUPS[i]))),
        button('한 판 더', again, 'lime')].filter(Boolean));
      window.scrollTo(0, 0);
    }

    new Image().src = 'img/cupssad.jpg';
    if (old?.times) finish(old.times); else setup();
    return {
      command({ has }) {
        if (running) return;
        if (has('출발', '시작')) start(); else if (has('다시', '한판')) again();
      },
      unmount: stop
    };
  }
};

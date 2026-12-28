import { h, button, penaltyButton, stepper, sound, players, store } from '../core.js';
import { shuffle } from '../logic.js';

const COLORS = ['#ff4f8b', '#3fc8ff', '#d4ff3f', '#b57bff', '#ffb52e', '#4fe08a', '#ff7a45', '#7f9bff', '#ffffff', '#38e0d0', '#ff9ad5', '#e8c07a'];
const WAIT = 2000; // 아무도 움직이지 않아야 하는 시간

export default {
  id: 'finger', name: '손가락 룰렛', desc: '다 같이 손가락을 올려!', color: '#ffd76a',
  hint: '손가락을 화면에 올리세요',
  mount(root) {
    let want = store.get('finger-count', 1), stage = 'wait', timers = [];
    const fingers = new Map(); // 닿아 있는 손가락
    const halt = () => { timers.forEach(clearTimeout); timers = []; };
    const later = (f, ms) => timers.push(setTimeout(f, ms));
    const info = h('p', { class: 'turn finger-info', role: 'status' });
    const area = h('div', { class: 'finger-area', oncontextmenu: (e) => e.preventDefault() });
    const guide = h('p', { class: 'finger-guide' });
    const count = stepper({ value: want, min: 1, max: 3, unit: '명 뽑기', label: '뽑을 사람', onchange: (n) => { want = n; store.set('finger-count', n); settle(); } });
    const penalty = penaltyButton(true), again = button('다시 하기', reset, 'green');

    function reset() {
      halt(); stage = 'wait';
      fingers.clear(); area.replaceChildren(guide);
      area.classList.remove('over');
      penalty.hidden = again.hidden = true; count.hidden = false; count.style.visibility = '';
      settle();
    }
    /** 손가락 수가 바뀔 때마다 처음부터 2초를 센다 */
    function settle(message = '') {
      if (stage !== 'wait') return;
      halt();
      const n = fingers.size, limit = navigator.maxTouchPoints || 0;
      area.classList.toggle('steady', n > want);
      guide.hidden = n > 0;
      guide.textContent = '여기에 다 같이\n손가락을 하나씩 올리세요' + (limit > 1 && limit < players() ? `\n(이 폰은 한 번에 ${limit}개까지 알아봐요)` : '');
      if (n <= want) { info.textContent = message || (n ? `손가락 ${n}개 · ${want + 1}개부터 시작해요` : `${want}명을 뽑아요`); return; }
      info.replaceChildren(h('b', {}, `손가락 ${n}개`), ' · 떼지 마세요!');
      sound.beep(440, 0, 0.08, 'triangle');
      later(() => sound.beep(560, 0, 0.08, 'triangle'), WAIT / 2);
      later(spin, WAIT);
    }
    function spin() {
      stage = 'spin';
      count.style.visibility = 'hidden';
      info.textContent = '두구두구…';
      // 가운데를 기준으로 시계 방향으로 돈다
      const all = [...fingers.values()], cx = all.reduce((s, f) => s + f.x, 0) / all.length, cy = all.reduce((s, f) => s + f.y, 0) / all.length;
      const ring = all.sort((a, b) => Math.atan2(a.y - cy, a.x - cx) - Math.atan2(b.y - cy, b.x - cx));
      const winners = shuffle(ring).slice(0, want);
      let place = Math.floor(Math.random() * ring.length);
      const round = (k) => {
        const open = ring.filter((f) => !winners.slice(0, k).includes(f)), goal = open.indexOf(winners[k]);
        place %= open.length;
        const least = k ? 10 : 24, steps = least + ((goal - place - least) % open.length + open.length) % open.length;
        const hop = (i) => {
          ring.forEach((f) => f.el.classList.toggle('lit', f === open[(place + i) % open.length]));
          sound.beep(520 + (i % 2) * 120, 0, 0.05, 'triangle');
          navigator.vibrate?.(12);
          if (i < steps) return later(() => hop(i + 1), 60 + 420 * (i / steps) ** 4);
          place += i;
          later(() => {
            winners[k].el.classList.remove('lit');
            winners[k].el.classList.add('picked');
            sound.clap(); sound.beep(990, 0, 0.25, 'square');
            navigator.vibrate?.(200);
            if (k + 1 < want) later(() => round(k + 1), 700); else finish(ring, winners);
          }, 450);
        };
        hop(0);
      };
      round(0);
    }
    function finish(ring, winners) {
      stage = 'over';
      area.classList.add('over');
      ring.forEach((f) => { f.el.classList.remove('lit'); if (!winners.includes(f)) f.el.classList.add('out'); });
      info.replaceChildren(h('span', { class: 'result-line red-text' }, '당첨!'));
      sound.buzz();
      count.hidden = true; penalty.hidden = again.hidden = false;
    }
    const spot = (e) => { const box = area.getBoundingClientRect(); return [e.clientX - box.left, e.clientY - box.top]; };
    const put = (f) => { f.el.style.left = f.x + 'px'; f.el.style.top = f.y + 'px'; };

    area.onpointerdown = (e) => {
      e.preventDefault();
      if (stage !== 'wait' || fingers.has(e.pointerId) || fingers.size >= COLORS.length) return;
      sound.unlock();
      const used = [...fingers.values()].map((f) => f.color), color = COLORS.find((c) => !used.includes(c));
      const [x, y] = spot(e), f = { x, y, color, el: h('i', { class: 'finger', style: `--c:${color}` }) };
      fingers.set(e.pointerId, f);
      put(f); area.append(f.el);
      try { area.setPointerCapture(e.pointerId); } catch { /* 없어도 된다 */ }
      settle();
    };
    area.onpointermove = (e) => {
      const f = stage !== 'over' && fingers.get(e.pointerId);
      if (f) { [f.x, f.y] = spot(e); put(f); }
    };
    area.onpointerup = area.onpointercancel = (e) => {
      const f = fingers.get(e.pointerId);
      if (!f || stage === 'over') return;
      f.el.remove(); fingers.delete(e.pointerId);
      const broke = stage === 'spin';
      if (broke) {
        halt(); stage = 'wait'; count.style.visibility = '';
        fingers.forEach((x) => x.el.classList.remove('lit', 'picked'));
        sound.beep(220, 0, 0.3, 'square');
      }
      settle(broke ? '누가 손을 뗐어요! 다시 올리세요' : '');
    };
    // 아래 칸은 높이가 고정이라 버튼이 바뀌어도 손가락 자리가 밀리지 않는다
    root.append(h('h1', {}, '손가락 룰렛'), info, area, h('div', { class: 'finger-foot' }, count, penalty, again));
    reset();
    return { command({ has }) { if (has('다시', '한판') && stage === 'over') reset(); }, unmount: halt };
  }
};

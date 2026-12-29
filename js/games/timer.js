import { h, art, button, penaltyButton, sound, store, keeper } from '../core.js';
import { rand } from '../logic.js';

export default {
  id: 'timer', name: '랜덤 타이머', desc: '중간중간 띠링! 알람', color: '#6fd6ff',
  hint: '“시작”, “멈춰”',
  mount(root) {
    const cfg = { total: 180, minGap: 10, maxGap: 30, ...store.get('timer', {}) };
    const keep = keeper('timer');
    let left = Math.min(cfg.total, keep.load() ?? cfg.total), iv = null, clearDing = null;
    const clock = h('div', { class: 'clock' });
    const ding = h('div', { class: 'ding', role: 'status' });
    const penalty = penaltyButton(true);
    const fmt = (v) => Math.floor(v / 60) + ':' + String(v % 60).padStart(2, '0');
    const main = button('시작', () => (iv ? pause() : start()), 'blue');
    const rows = [
      ['total', 30, 30, 1800, () => '전체 ' + fmt(cfg.total), '30초'],
      ['minGap', 5, 5, 120, () => `띠링 최소 ${cfg.minGap}초`, '5'],
      ['maxGap', 5, 5, 120, () => `띠링 최대 ${cfg.maxGap}초`, '5']
    ].map(([key, step, min, max, text, unit]) => {
      const label = h('span');
      const change = (d) => () => {
        if (iv && key === 'total') return;
        cfg[key] = Math.min(max, Math.max(min, cfg[key] + d));
        // 최소가 최대보다 커지지 않게 함께 움직인다
        if (cfg.minGap > cfg.maxGap) cfg[key === 'minGap' ? 'maxGap' : 'minGap'] = cfg[key];
        if (key === 'total') { left = cfg.total; keep.clear(); }
        store.set('timer', cfg);
        draw();
      };
      const el = h('div', { class: 'stepper' },
        h('button', { onclick: change(-step) }, '−' + unit), label, h('button', { onclick: change(step) }, '+' + unit));
      return { el, draw: () => { label.textContent = text(); } };
    });
    function draw() {
      clock.textContent = fmt(left);
      main.textContent = iv ? '일시정지' : '시작';
      rows.forEach((r) => r.draw());
    }
    function pause() { clearInterval(iv); iv = null; draw(); }
    function start() {
      sound.unlock();
      if (left <= 0) left = cfg.total;
      const end = Date.now() + left * 1000;
      const gap = () => rand(cfg.minGap, cfg.maxGap) * 1000;
      let next = Date.now() + gap();
      ding.textContent = '';
      penalty.hidden = true;
      iv = setInterval(() => {
        const now = Date.now();
        left = Math.max(0, Math.ceil((end - now) / 1000));
        if (left === 0) {
          keep.clear();
          [0, 0.35, 0.7].forEach((d) => sound.beep(990, d, 0.3));
          navigator.vibrate?.([300, 100, 300]);
          ding.textContent = '시간 끝!';
          penalty.hidden = false;
          pause();
          return;
        }
        keep.save(left);
        if (now >= next) {
          next = now + gap();
          sound.beep(1320, 0, 0.25); sound.beep(1760, 0.15, 0.35);
          ding.textContent = '띠링!';
          clearDing = setTimeout(() => { ding.textContent = ''; }, 1500);
        }
        clock.textContent = fmt(left);
      }, 250);
      draw();
    }
    root.append(h('h1', {}, '랜덤 타이머'), art('timer', 130), clock, ding, penalty, ...rows.map((r) => r.el), main);
    draw();
    return {
      command({ has }) {
        if (has('멈춰', '정지', '스톱')) { if (iv) pause(); }
        else if (has('시작') && !iv) start();
      },
      unmount() { clearInterval(iv); clearTimeout(clearDing); }
    };
  }
};

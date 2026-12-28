import { h, button, penaltyButton, sound, players } from '../core.js';
import { cupRound } from '../logic.js';

const HOLD = 3, RAD = Math.PI / 180;

export default {
  id: 'cup', name: '컵 안 쏟기', desc: '3초만 버텨라!', color: '#7fd0ff',
  hint: '시작은 손으로 눌러요. “다시”',
  mount(root) {
    let scene = null, turn = 0, lap = 0, playing = false, over = false, alive = true, readyAt = 0;
    let down = null, zero = null; // 폰에서 본 아래 방향: 지금, 시작할 때
    let drag = null, pull = [0, 0]; // 기울기 센서가 없을 때 손가락으로 기울인 만큼
    const info = h('p', { class: 'turn', role: 'status' }, '컵을 가져오는 중…');
    const left = h('div', { class: 'turn cup-left' }, ' ');
    const canvas = h('canvas', { class: 'barrel water-cup', role: 'img', 'aria-label': '물이 든 컵' });
    const penalty = penaltyButton(true), start = button('시작', begin, 'green tall'), again = button('다시 하기', reset, 'dark');
    const note = h('p', { class: 'muted center' });
    start.hidden = again.hidden = true;

    // 각도(beta, gamma)는 폰을 세우면 값이 튀므로 아래 방향 벡터로 바꿔 쓴다
    const onTilt = (e) => {
      if (e.beta == null || e.gamma == null) return;
      const b = e.beta * RAD, g = e.gamma * RAD;
      down = [Math.cos(b) * Math.sin(g), -Math.sin(b), -Math.cos(b) * Math.cos(g)];
    };
    window.addEventListener('deviceorientation', onTilt);
    /** 시작할 때보다 [오른쪽, 앞]으로 얼마나 기울었나(라디안) */
    function tilt() {
      if (!zero || !down) return pull;
      const side = (d) => Math.asin(Math.max(-1, Math.min(1, d[0]))), back = (d) => Math.atan2(-d[2], -d[1]);
      const turnBack = back(down) - back(zero);
      return [side(down) - side(zero), -Math.atan2(Math.sin(turnBack), Math.cos(turnBack))];
    }
    canvas.onpointerdown = (e) => { drag = [e.clientX, e.clientY]; canvas.setPointerCapture(e.pointerId); };
    canvas.onpointermove = (e) => { if (drag) pull = [(e.clientX - drag[0]) / 250, (e.clientY - drag[1]) / 250]; };
    canvas.onpointerup = canvas.onpointercancel = () => { drag = null; pull = [0, 0]; };

    function reset() {
      if (!scene) return;
      turn = lap = 0; over = false; playing = false;
      scene.reset(cupRound(0, players()).fill);
      waitTurn();
    }
    function waitTurn() {
      info.replaceChildren('지금 차례: ', h('b', {}, `${turn + 1}번`), ` · ${lap + 1}바퀴째`);
      left.textContent = HOLD.toFixed(1);
      note.textContent = '폰을 세워 들고 시작을 누르세요. 컵이 기울면 폰을 반대로 기울여 세우세요!';
      readyAt = performance.now() + 500;
      penalty.hidden = true; start.hidden = false; again.hidden = !(turn || lap);
    }
    async function begin() {
      if (!scene || playing || over || performance.now() < readyAt) return;
      playing = true;
      sound.unlock();
      start.hidden = again.hidden = true;
      // 아이폰은 누른 순간에 센서 사용을 물어봐야 한다
      try { await window.DeviceOrientationEvent?.requestPermission?.(); } catch { /* 허락하지 않으면 손가락으로 한다 */ }
      if (!down) await new Promise((r) => setTimeout(r, 400));
      if (!alive) return;
      zero = down;
      note.textContent = down ? '버텨요!' : '기울기 센서가 없어서 손가락으로 해요. 컵을 끌어서 세우세요!';
      const now = scene, { push } = cupRound(lap, players()), a = Math.random() * 6.28, b = Math.random() * 6.28, sign = Math.random() < 0.5 ? -1 : 1;
      let second = HOLD, slosh = 0;
      const safe = await now.hold(HOLD, (t) => {
        const [x, z] = tilt(), grow = Math.min(1, t / 0.7) * push;
        return [x + grow * sign * Math.sin(1.9 * t + a), z + 0.4 * grow * Math.sin(1.5 * t + b)];
      }, (t, danger) => {
        left.textContent = (HOLD - t).toFixed(1);
        if (Math.ceil(HOLD - t) < second) { second = Math.ceil(HOLD - t); sound.beep(700, 0, 0.08, 'triangle'); }
        if (danger > 0.7 && t - slosh > 0.35) { slosh = t; sound.puff(0.18); navigator.vibrate?.(30); }
      });
      if (!alive) return;
      if (safe) succeed(); else lose();
    }
    async function succeed() {
      left.textContent = '성공!';
      note.textContent = '다음 사람에게 넘기세요';
      sound.beep(880, 0, 0.1, 'triangle'); sound.beep(1320, 0.1, 0.18, 'triangle');
      await scene.settle();
      if (!alive) return;
      turn = (turn + 1) % players();
      if (!turn) {
        lap++;
        left.textContent = '물 추가!';
        sound.slide(300, 700, 0.6);
        await scene.pour(cupRound(lap, players()).fill);
      }
      await new Promise((r) => setTimeout(r, 600));
      if (!alive) return;
      playing = false;
      waitTurn();
    }
    async function lose() {
      over = true;
      left.textContent = ' ';
      info.replaceChildren(h('span', { class: 'result-line red-text' }, `쏟았다! ${turn + 1}번 당첨!`));
      note.textContent = `${lap + 1}바퀴째에 쏟았어요`;
      sound.puff(0.9); sound.buzz();
      await scene.spill();
      if (!alive) return;
      playing = false;
      penalty.hidden = again.hidden = false;
    }

    root.append(h('h1', {}, '컵 안 쏟기'), info, left, canvas, note, penalty, start, again);
    import('../cup3d.js').then(({ createCup }) => {
      if (!alive) return;
      scene = createCup(canvas);
      reset();
    }).catch((e) => {
      console.error(e);
      canvas.hidden = true;
      info.textContent = '이 휴대폰에서는 3D 화면을 열 수 없어요.';
    });
    return {
      command({ has }) { if (has('다시', '한판') && !playing) reset(); },
      unmount() { alive = false; window.removeEventListener('deviceorientation', onTilt); scene?.dispose(); }
    };
  }
};

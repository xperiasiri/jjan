import { h, button, penaltyButton, sound, players, store, keeper } from '../core.js';
import { rand, balloonRange, numberIn } from '../logic.js';

const UNIT = 0.5; // 이만큼(초) 누르면 바람 한 번. 한 차례에 적어도 한 번은 넣어야 넘어간다
const LEVELS = [['short', '짧게'], ['normal', '보통'], ['long', '길게']];

export default {
  id: 'balloon', name: '풍선 펌프', desc: '터뜨리면 당첨!', color: '#ff8fc0',
  hint: '“한 번”, “두 번”, “세 번”. “다시”',
  mount(root) {
    let level = store.get('balloon-level', 'normal');
    const keep = keeper('balloon');
    let scene = null, limit = 0, most = 1, total = 0, turn = 0, mine = 0, goal = 0, beat = 0, holding = false, busy = false, over = false, round = 0, alive = true;
    const info = h('p', { class: 'turn', role: 'status' }, '풍선을 가져오는 중…');
    const canvas = h('canvas', { class: 'barrel balloon', role: 'img', 'aria-label': '점점 커지는 풍선' });
    const penalty = penaltyButton(true);
    const blow = button('', null, 'lime tall pump');
    const choices = h('div', { class: 'row' });
    const again = button('다시 하기', () => reset(), 'green');
    blow.hidden = again.hidden = true;

    function draw() {
      info.replaceChildren('지금 차례: ', h('b', {}, `${turn + 1}번`));
      blow.textContent = holding ? '부우우우…' : mine ? '조금만 더!' : '꾹 누르기';
      blow.disabled = busy;
      choices.hidden = holding || total > 0;
      again.hidden = !holding && !total;
    }
    function reset() {
      if (!scene) return;
      round++; keep.clear();
      const [min, max] = balloonRange(players(), level);
      limit = rand(min, max); most = max;
      total = turn = mine = goal = 0; holding = busy = over = false;
      scene.reset();
      blow.hidden = false; penalty.hidden = true;
      choices.replaceChildren(...LEVELS.map(([id, label]) => h('button', {
        class: 'btn choice' + (id === level ? ' on' : ''), type: 'button', 'aria-pressed': String(id === level),
        onclick: () => { level = id; store.set('balloon-level', id); reset(); }
      }, label)));
      draw();
    }
    /** 누르기 시작. seconds 를 주면(말로 할 때) 그만큼 넣고 저절로 뗀다 */
    function press(seconds = 0) {
      if (!scene || busy || over || holding) return;
      sound.unlock();
      holding = true; goal = seconds; beat = 0;
      scene.hold(true);
      draw();
    }
    /** 누르고 있는 동안 매 장면 불린다. 풍선 크기(0~1)를 돌려준다 */
    function air(dt) {
      total += dt / UNIT; mine += dt; beat -= dt;
      const share = Math.min(1, total / most); // 가장 오래 버틸 때를 기준으로 커지므로, 크기만 봐서는 언제 터질지 모른다
      if (total >= limit) { holding = false; scene.hold(false); burst(round); return share; }
      if (beat <= 0) {
        beat = 0.22;
        keep.save({ level, limit, most, total, turn, mine });
        sound.puff(0.3); sound.slide(170 + share * 420, 200 + share * 470, 0.24);
        navigator.vibrate?.(20);
      }
      if (goal && mine >= goal) release();
      return share;
    }
    /** 손을 뗐다. 가끔 터질 듯 떨다가 다음 사람으로 넘어간다 */
    async function release() {
      if (!holding) return;
      const now = round;
      holding = false;
      scene.hold(false);
      const enough = mine >= UNIT;
      keep.save({ level, limit, most, total, turn: enough ? (turn + 1) % players() : turn, mine: enough ? 0 : mine });
      if (!enough) return draw();
      busy = true;
      draw();
      if (Math.random() < 0.12 + total / most * 0.3) {
        const seconds = 0.5 + Math.random() * 0.6;
        info.replaceChildren('부들부들…');
        for (let t = 0; t < seconds; t += 0.13) sound.beep(rand(900, 1300), t, 0.07, 'triangle');
        navigator.vibrate?.(Array(Math.ceil(seconds / 0.06)).fill(30));
        if (!await scene.tremble(seconds, 0.07)) return;
      }
      if (now !== round) return;
      busy = false;
      turn = (turn + 1) % players(); mine = 0;
      sound.beep(620, 0, 0.08, 'triangle'); sound.beep(830, 0.08, 0.1, 'triangle');
      draw();
    }
    async function burst(now) {
      over = true; keep.clear();
      blow.hidden = true;
      info.replaceChildren(h('span', { class: 'result-line red-text' }, `펑! ${turn + 1}번 당첨!`));
      sound.puff(0.5); sound.clap(); sound.clap(0.03); sound.beep(140, 0, 0.35, 'square');
      navigator.vibrate?.([400, 60, 200]);
      await scene.pop();
      if (now === round) penalty.hidden = false;
    }
    for (const el of [blow, canvas]) {
      el.onpointerdown = (e) => {
        if (e.button) return;
        try { el.setPointerCapture(e.pointerId); } catch { /* 손가락이 밖으로 나가면 떼는 것으로 친다 */ }
        press();
      };
      el.onpointerup = el.onpointercancel = el.onlostpointercapture = release;
    }
    blow.onkeydown = (e) => { if (!e.repeat && [' ', 'Enter'].includes(e.key)) press(); };
    blow.onkeyup = release;
    window.addEventListener('blur', release);

    root.append(h('h1', {}, '풍선 펌프'),
      h('p', { class: 'muted' }, '누르고 있는 동안 풍선이 커져요. 손을 떼면 다음 사람! 터뜨리면 당첨!'),
      info, canvas, penalty, blow, choices, again);
    import('../balloon3d.js').then(({ createBalloon }) => {
      if (!alive) return;
      scene = createBalloon(canvas, air);
      const old = keep.load();
      if (old) level = old.level;
      reset();
      if (!old) return;
      ({ limit, most, total, turn, mine } = old);
      scene.fill(Math.min(1, total / most));
      draw();
      keep.save(old);
    }).catch((e) => {
      console.error(e);
      canvas.hidden = true;
      info.textContent = '이 휴대폰에서는 3D 화면을 열 수 없어요.';
    });
    const count = (list) => {
      const said = list[0].replace(/\s/g, '');
      const word = said.match(/(한|두|세)번/);
      const n = word ? '한두세'.indexOf(word[1]) + 1 : numberIn(list[0]);
      return n >= 1 && n <= 3 ? n : 0;
    };
    return {
      isAnswer: (list) => count(list) > 0,
      command({ has, list }) {
        if (has('다시', '한판')) return reset();
        const n = count(list);
        if (n && !mine) press(n * UNIT);
      },
      unmount() { alive = false; window.removeEventListener('blur', release); round++; scene?.dispose(); }
    };
  }
};

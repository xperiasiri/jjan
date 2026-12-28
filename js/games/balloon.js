import { h, button, penaltyButton, sound, players, store } from '../core.js';
import { rand, balloonRange, numberIn } from '../logic.js';

const LEVELS = [['short', '짧게'], ['normal', '보통'], ['long', '길게']];

export default {
  id: 'balloon', name: '풍선 펌프', desc: '터뜨리면 당첨!', color: '#ff8fc0',
  hint: '“한 번”, “두 번”, “세 번”, “넘겨”. “다시”',
  mount(root) {
    let level = store.get('balloon-level', 'normal');
    let scene = null, limit = 0, most = 1, total = 0, turn = 0, mine = 0, busy = false, over = false, round = 0, alive = true;
    const info = h('p', { class: 'turn', role: 'status' }, '풍선을 가져오는 중…');
    const canvas = h('canvas', { class: 'barrel balloon', role: 'img', 'aria-label': '점점 커지는 풍선' });
    const penalty = penaltyButton(true);
    const blow = button('바람 넣기!', () => pump(), 'lime tall');
    const give = button('넘기기', () => pass(), 'blue');
    const moves = h('div', { class: 'row pump-row' }, blow, give);
    const choices = h('div', { class: 'row' });
    const again = button('다시 하기', () => reset(), 'green');
    moves.hidden = again.hidden = true;

    function draw() {
      info.replaceChildren('지금 차례: ', h('b', {}, `${turn + 1}번`), ` · 넣은 바람 ${mine}/3`);
      blow.disabled = busy;
      give.disabled = busy || !mine;
      choices.hidden = total > 0;
      again.hidden = !total;
    }
    function reset() {
      if (!scene) return;
      round++;
      const [min, max] = balloonRange(players(), level);
      limit = rand(min, max); most = max;
      total = turn = mine = 0; busy = over = false;
      scene.reset();
      moves.hidden = false; penalty.hidden = true;
      choices.replaceChildren(...LEVELS.map(([id, label]) => h('button', {
        class: 'btn choice' + (id === level ? ' on' : ''), type: 'button', 'aria-pressed': String(id === level),
        onclick: () => { level = id; store.set('balloon-level', id); reset(); }
      }, label)));
      draw();
    }
    function pass() {
      if (busy || over || !mine) return;
      turn = (turn + 1) % players(); mine = 0;
      sound.beep(620, 0, 0.08, 'triangle'); sound.beep(830, 0.08, 0.1, 'triangle');
      draw();
    }
    /** 터졌거나 도중에 끊기면 false */
    async function pump() {
      if (!scene || busy || over) return false;
      const now = round;
      busy = true;
      total++; mine++;
      sound.unlock(); draw();
      const share = total / most; // 가장 오래 버틸 때를 기준으로 커지므로, 크기만 봐서는 언제 터질지 모른다
      sound.puff(0.3); sound.slide(170 + share * 200, 300 + share * 500, 0.28);
      navigator.vibrate?.(30);
      if (!await scene.pump(share)) return false;
      const hit = total >= limit;
      if (hit || Math.random() < 0.12 + share * 0.3) {
        const seconds = 0.5 + Math.random() * 0.6;
        info.replaceChildren('부들부들…');
        for (let t = 0; t < seconds; t += 0.13) sound.beep(rand(900, 1300), t, 0.07, 'triangle');
        navigator.vibrate?.(Array(Math.ceil(seconds / 0.06)).fill(30));
        if (!await scene.tremble(seconds, 0.07)) return false;
      }
      if (now !== round) return false;
      if (hit) { burst(now); return false; }
      busy = false;
      if (mine === 3) pass(); else draw();
      return true;
    }
    async function burst(now) {
      over = true;
      moves.hidden = true;
      info.replaceChildren(h('span', { class: 'result-line red-text' }, `펑! ${turn + 1}번 당첨!`));
      sound.puff(0.5); sound.clap(); sound.clap(0.03); sound.beep(140, 0, 0.35, 'square');
      navigator.vibrate?.([400, 60, 200]);
      await scene.pop();
      if (now === round) penalty.hidden = false;
    }
    /** 말로 "두 번" 이라고 하면 두 번 넣고 넘긴다 */
    async function pumpTimes(n) {
      if (busy || over || mine) return;
      for (let i = 0; i < n; i++) if (!await pump()) return;
      if (n < 3) pass();
    }

    root.append(h('h1', {}, '풍선 펌프'),
      h('p', { class: 'muted' }, '차례마다 바람을 1~3번 넣고 넘기세요. 터뜨리면 당첨!'),
      info, canvas, penalty, moves, choices, again);
    import('../balloon3d.js').then(({ createBalloon }) => {
      if (!alive) return;
      scene = createBalloon(canvas, pump);
      reset();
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
        if (has('넘겨', '넘길', '넘기', '패스')) return pass();
        const n = count(list);
        if (n) pumpTimes(n);
      },
      unmount() { alive = false; round++; scene?.dispose(); }
    };
  }
};

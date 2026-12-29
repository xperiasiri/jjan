import { h, button, penaltyButton, sound, players, store, keeper } from '../core.js';
import { rand, numberIn } from '../logic.js';

const COLORS = ['#ff4d5e', '#3d8bff', '#ffd23c', '#35c46a', '#b36bff', '#ff8a2b', '#27d3e6', '#ff6fc2', '#a8e02f', '#8a5a3c', '#f4f4ff', '#4a4a68'];

export default {
  id: 'barrel', name: '통아저씨', desc: '돌려서 칼을 푹!', color: '#ffb066',
  hint: '구멍 번호를 말하세요. 예: “칠 번”. “다시”',
  mount(root) {
    let each = store.get('barrel-each', 2);
    const keep = keeper('barrel');
    let scene = null, trap = 0, turn = 0, used = new Set(), busy = false, over = false, round = 0, alive = true;
    const info = h('p', { class: 'turn', role: 'status' }, '통을 가져오는 중…');
    const canvas = h('canvas', { class: 'barrel', role: 'img', 'aria-label': '칼을 꽂는 나무통' });
    const penalty = penaltyButton(true);
    const choices = h('div', { class: 'row' });
    const again = button('다시 하기', () => reset(), 'green');
    again.hidden = true;

    const who = () => turn % players();
    const showTurn = () => info.replaceChildren('지금 차례: ', h('b', {}, `${who() + 1}번`), h('i', { class: 'knife-dot', style: `background:${COLORS[who()]}` }));
    function drawChoices() {
      choices.replaceChildren(...[1, 2, 3].map((n) => h('button', {
        class: 'btn choice' + (n === each ? ' on' : ''), type: 'button', 'aria-pressed': String(n === each),
        onclick: () => { each = n; store.set('barrel-each', n); reset(); }
      }, `${n}번씩`, h('small', {}, `구멍 ${players() * n}개`))));
    }
    /** 구멍 수는 인원수 × 한 사람당 횟수라서 모두 똑같이 꽂는다 */
    function reset() {
      if (!scene) return;
      const count = players() * each;
      round++; keep.clear();
      trap = rand(1, count); turn = 0; used = new Set(); busy = over = false;
      scene.reset(count);
      choices.hidden = false; penalty.hidden = again.hidden = true;
      drawChoices(); showTurn();
    }
    function clatter(seconds) {
      for (let t = 0; t < seconds; t += 0.09) sound.beep(rand(130, 210), t, 0.06, 'square');
      navigator.vibrate?.(Array(Math.ceil(seconds / 0.09)).fill(45));
    }
    async function stab(n) {
      if (!scene || busy || over || used.has(n) || n < 1 || n > players() * each) return;
      const mine = round;
      busy = true;
      used.add(n);
      sound.unlock();
      choices.hidden = true; again.hidden = false;
      if (!await scene.face(n)) return;
      if (!await scene.stab(n, COLORS[who()])) return;
      sound.clap(); sound.beep(170, 0, 0.12, 'triangle');
      navigator.vibrate?.(35);
      const hit = n === trap;
      if (hit) keep.clear(); else keep.save({ each, trap, used: [...used] });
      // 함정이 아니어도 가끔 덜컹거려서 끝까지 모르게 한다
      if (hit || Math.random() < 0.3) {
        info.replaceChildren('덜컹덜컹…');
        const seconds = 0.7 + Math.random() * 0.5;
        clatter(seconds);
        if (!await scene.rattle(seconds, 0.07)) return;
      }
      if (mine !== round) return;
      busy = false;
      if (!hit) { turn++; return showTurn(); }
      over = true;
      info.replaceChildren(h('span', { class: 'result-line red-text' }, `펑! ${who() + 1}번 당첨!`));
      sound.clap(); sound.slide(220, 1500, 0.8);
      navigator.vibrate?.([300, 60, 300]);
      await scene.pop(() => { sound.clap(); sound.beep(110, 0, 0.3, 'square'); navigator.vibrate?.(120); });
      if (mine === round) penalty.hidden = false;
    }

    root.append(h('h1', {}, '통아저씨'),
      h('p', { class: 'muted' }, '통을 밀어서 돌리고, 구멍을 톡 눌러 칼을 꽂아요.'),
      info, canvas, penalty, choices, again);
    import('../barrel3d.js').then(({ createBarrel }) => {
      if (!alive) return;
      scene = createBarrel(canvas, stab);
      const old = keep.load();
      if (old) each = old.each;
      reset();
      if (!old) return;
      trap = old.trap;
      old.used.forEach((n) => { scene.put(n, COLORS[who()]); used.add(n); turn++; });
      choices.hidden = true; again.hidden = false;
      showTurn();
      keep.save(old);
    }).catch((e) => {
      console.error(e);
      canvas.hidden = true;
      info.textContent = '이 휴대폰에서는 3D 화면을 열 수 없어요.';
    });
    return {
      isAnswer: (list) => numberIn(list[0]) !== null,
      command({ has, list }) {
        if (has('다시', '한판')) return reset();
        const n = list.map(numberIn).find((x) => x !== null);
        if (n === undefined) return false;
        stab(n);
      },
      unmount() { alive = false; round++; scene?.dispose(); }
    };
  }
};

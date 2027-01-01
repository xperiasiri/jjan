import { h, button, penaltyButton, sound, players, keeper } from '../core.js';
import { rand, spinTo, readNo } from '../logic.js';
import { QUESTIONS, questions, saveQuestions, drawQuestion } from '../questions.js';

const PAINT = ['#ff6f91', '#ffc94d', '#8be04e', '#55c8ff', '#b78bff', '#ff9a5a', '#5fe0c0', '#ff8fd8', '#e6ec6a', '#8fa6ff', '#e0b080', '#c9d3dc'];
const pause = (ms) => new Promise((done) => { setTimeout(done, ms); });

export default {
  id: 'rank', name: '랭킹 게임', desc: '첫인상으로 순위 매기기', color: '#ffcf5a', alias: ['랭킹', '순위게임'],
  hint: '“돌려”, “질문 뽑기”, “공개”, “한 판 더”',
  mount(root) {
    const keep = keeper('rank');
    // stage: spin 룰렛 → down 엎드리기 → show 번호 보기 → up 일어나기 → ask 순위 정하기 → over 공개
    let game = null, job = 0, touched = 0, angle = 0;
    const size = () => players();
    const save = () => { if (game.stage === 'over') keep.clear(); else keep.save(game); };
    const set = (stage) => { game.stage = stage; touched = Date.now(); save(); draw(); };
    // 두 번 눌려서 번호가 바로 가려지거나, 엎드리기 전에 보이지 않게 잠깐 막는다
    const calm = (act) => () => { if (Date.now() - touched > 600) act(); };
    const cover = (cls, act, ...nodes) => h('button', { class: 'cover ' + cls, type: 'button', onclick: calm(act) }, nodes);

    function reset() { job++; keep.clear(); game = { stage: 'spin', who: -1, number: 0, question: '' }; angle = 0; draw(); }
    function draw() {
      const { stage, who, number, question } = game, me = `${who + 1}번`;
      const body = {
        spin: () => spinView(),
        down: () => [h('p', { class: 'turn' }, h('b', {}, me), ' 엎드리세요!'), cover('rank-cover', () => { sound.beep(660, 0, 0.1); set('show'); }, h('span', { class: 'rank-big' }, '🙈'), h('span', {}, `${me}이 엎드렸으면`), h('b', {}, '화면을 눌러 번호 보기'))],
        show: () => [h('p', { class: 'turn' }, `${me}만 빼고 다 같이 외우세요`), cover('rank-cover', () => { set('up'); sound.say(`${readNo(me)}, 일어나세요!`); }, h('span', { class: 'cover-no' }, number), h('b', {}, '외웠으면 눌러서 가리기'))],
        up: () => [h('p', { class: 'turn' }, h('b', {}, me), ' 일어나세요!'), h('div', { class: 'card fill' }, h('span', { class: 'rank-big' }, '🤫'), h('p', {}, '번호는 말하지 마세요!')), button('질문 뽑기', ask, 'lime tall')],
        ask: () => [h('p', { class: 'turn' }, h('b', {}, me), '이 순위를 정하세요'), h('div', { class: 'card fill rank-question' }, h('b', {}, question), h('p', { class: 'muted' }, `1위부터 ${size()}위까지 한 명씩 가리키며 말하세요. 본인도 넣어요!`)),
          button('다 정했어요. 번호 공개!', open, 'lime tall'), button('다른 질문 뽑기', ask, 'dark')],
        over: () => [h('div', { class: 'turn', role: 'status' }, h('span', { class: 'result-line red-text' }, `${number}위 당첨!`), h('p', { class: 'muted' }, `“${question}” ${number}위로 뽑힌 사람이 걸렸어요.`)), penaltyButton(), button('한 판 더', reset, 'lime')]
      }[stage]();
      root.replaceChildren(h('h1', {}, '랭킹 게임'), ...body, ...(['spin', 'over'].includes(stage) ? [] : [button('이 판 그만두기', reset, 'dark')]));
      window.scrollTo(0, 0);
    }

    function spinView() {
      const n = size(), share = 360 / n;
      const wheel = h('div', { class: 'rank-wheel', style: `background:conic-gradient(${Array.from({ length: n }, (_, i) => `${PAINT[i]} ${i * share}deg ${(i + 1) * share}deg`).join(',')})` },
        Array.from({ length: n }, (_, i) => h('span', { style: `transform:translate(-50%,-50%) rotate(${(i + 0.5) * share}deg) translateY(-88px)` }, i + 1)));
      const info = h('p', { class: 'turn', role: 'status' }, '누가 순위를 매길까요?');
      const go = button('룰렛 돌리기!', async () => {
        if (!questions().length) { info.textContent = '질문을 하나 이상 넣어 주세요'; return; }
        const mine = ++job;
        go.disabled = true; editor.hidden = true; sound.unlock(); sound.hush();
        const who = rand(0, n - 1);
        angle = spinTo(angle, who, Array(n).fill(1 / n));
        wheel.style.transform = `rotate(${angle}deg)`;
        for (let k = 0; k < 20; k++) { sound.beep(1000, 0, 0.03, 'square'); navigator.vibrate?.(8); await pause(55 + k * k * 0.85); if (mine !== job) return; }
        await pause(350); if (mine !== job) return;
        game = { stage: 'down', who, number: rand(1, n), question: '' };
        sound.beep(880, 0, 0.12); sound.beep(1320, 0.12, 0.3); navigator.vibrate?.(120);
        set('down'); sound.say(`${readNo(who + 1 + '번')}! 엎드리세요!`);
      }, 'lime tall');
      go.dataset.go = '1';
      const editor = questionEditor();
      return [h('p', { class: 'muted' }, '걸린 사람이 엎드린 사이 나머지가 번호를 봐요. 일어나서 첫인상 순위를 매기면, 그 번호의 순위에 뽑힌 사람이 당첨!'), info,
        h('div', { class: 'rank-spin' }, wheel, h('i')), go, editor];
    }
    function ask() { sound.unlock(); game.question = drawQuestion() || ''; if (!game.question) return reset(); set('ask'); sound.hush(); sound.say(`${game.question}! 1위부터 말해 주세요!`); }
    async function open() {
      if (game.stage !== 'ask') return;
      const mine = ++job;
      sound.hush(); sound.unlock();
      root.querySelectorAll('button').forEach((b) => { b.disabled = true; });
      for (const d of [0, 1, 2, 3, 4]) { sound.beep(420, 0, 0.07, 'triangle'); navigator.vibrate?.(20); await pause(330 - d * 30); if (mine !== job) return; }
      set('over'); sound.buzz(); sound.say(`번호는 ${game.number}! ${game.number}위 당첨!`);
    }

    /** 질문 넣고 빼기. 여러 줄을 한꺼번에 넣을 수 있다 */
    function questionEditor() {
      const el = h('div', { class: 'panel' }), list = h('div', { class: 'questions' });
      const input = h('textarea', { class: 'text area', rows: 3, 'aria-label': '새 질문', placeholder: '새 질문을 적으세요. 줄을 바꾸면 여러 개가 들어가요.' });
      const note = h('p', { class: 'muted', role: 'status' });
      const body = h('div', { class: 'panel', hidden: true });
      const toggle = button('', () => { body.hidden = !body.hidden; show(); }, 'dark');
      function show() {
        const all = questions();
        toggle.textContent = `질문 ${all.length}개 · ${body.hidden ? '추가하거나 빼기 ▼' : '닫기 ▲'}`;
        list.replaceChildren(...all.map((q) => h('div', {}, h('span', {}, q), h('button', { type: 'button', 'aria-label': `${q} 빼기`, onclick: () => { saveQuestions(questions().filter((x) => x !== q)); note.textContent = '뺐어요.'; show(); } }, '✕'))));
      }
      const add = button('질문 추가', () => {
        const all = questions(), lines = [...new Set(input.value.split('\n').map((x) => x.trim().slice(0, 60)).filter(Boolean))].filter((x) => !all.includes(x));
        if (!lines.length) { note.textContent = input.value.trim() ? '이미 있는 질문이에요.' : '질문을 먼저 적어 주세요.'; return; }
        saveQuestions([...lines, ...all]); input.value = ''; note.textContent = `${lines.length}개를 넣었어요.`; show();
      }, 'lime');
      const restore = button('기본 질문 다시 넣기', () => { const all = questions(), back = QUESTIONS.filter((q) => !all.includes(q)); saveQuestions([...all, ...back]); note.textContent = back.length ? `${back.length}개를 다시 넣었어요.` : '기본 질문이 이미 다 있어요.'; show(); }, 'dark');
      body.append(input, add, note, list, restore);
      el.append(toggle, body); show();
      return el;
    }

    const old = keep.load();
    if (old && old.stage !== 'spin') { game = old; draw(); } else reset();
    return {
      command({ has }) {
        if (game.stage === 'spin' && has('돌려', '돌리')) root.querySelector('[data-go]').click();
        else if (game.stage === 'up' && has('질문')) ask();
        else if (game.stage === 'ask' && has('공개')) open();
        else if (game.stage === 'over' && has('다시', '한판')) reset();
      },
      unmount() { job++; sound.hush(); }
    };
  }
};

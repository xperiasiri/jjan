import { h, art, button, penaltyButton, sound, players, store } from '../core.js';
import { rand, pick } from '../logic.js';
import { TOPICS } from '../topics.js';

const KEEP = 3 * 60 * 60 * 1000; // 이보다 오래된 게임은 이어 하지 않는다

export default {
  id: 'liar', name: '라이어 게임', desc: '라이어 / 바보 라이어', color: '#ff6b6b',
  hint: '“바보 라이어”, “주제 뽑기”, “넘겨”, “정답”',
  mount(root) {
    let mode = store.get('liar-mode', 'normal');
    let state = {}, hiddenAt = 0;
    const show = (screen, ...nodes) => { state.screen = screen; root.replaceChildren(...nodes.filter(Boolean)); window.scrollTo(0, 0); };
    // 실수로 나가도 이어지게 저장한다. 정답을 공개했거나 새로 시작하면 지운다
    const save = () => store.set('liar-game', { mode, state, count: players(), at: Date.now() });
    const forget = () => store.set('liar-game', null);

    function setMode(m) { mode = m; store.set('liar-mode', m); setup(); }
    function setup() {
      forget(); state = {};
      const option = (m, title, sub) => h('button', { class: 'btn choice' + (mode === m ? ' on' : ''), 'aria-pressed': String(mode === m), onclick: () => setMode(m) }, title, h('small', {}, sub));
      show('setup',
        h('h1', {}, '라이어 게임'), art('liar', 170),
        h('div', { class: 'row' }, option('normal', '라이어', '라이어라고 알려줌'), option('fool', '바보 라이어', '다른 제시어를 줌')),
        h('p', { class: 'center' }, `${players()}명 중 라이어 1명`),
        button('주제 뽑기', draw, 'red'));
    }
    function draw() {
      const topic = pick(TOPICS);
      const [word, fake] = [...topic.words].sort(() => Math.random() - 0.5);
      state = { topic: topic.name, word, fake, liar: rand(1, players()), turn: 1, total: players() };
      topicCard();
    }
    function topicCard() {
      show('topic',
        h('p', { class: 'muted center push' }, '이번 주제'),
        h('div', { class: 'huge accent' }, state.topic),
        button('1번부터 확인하기', cover, 'lime'));
      save();
    }
    function cover() {
      const { turn, total } = state;
      show('cover', h('button', { class: 'cover', onclick: reveal },
        h('span', { class: 'cover-no' }, turn + '번'),
        h('span', { class: 'muted' }, `전체 ${total}명 중 ${turn}번째`),
        h('span', {}, `${turn}번만 보고, 화면을 눌러 확인`)));
      save();
    }
    function reveal() {
      // 넘기기를 두 번 눌러 다음 사람 것이 열리는 것을 막는다
      if (Date.now() - hiddenAt < 700) return;
      const { turn, total, liar, word, fake, topic } = state;
      const secret = turn !== liar ? word : mode === 'fool' ? fake : '당신은 라이어!';
      show('show',
        h('div', { class: 'card secret' }, h('div', { class: 'muted' }, `${turn}번 · 주제: ${topic}`), h('div', { class: 'huge' }, secret)),
        button(turn < total ? `가리고 ${turn + 1}번에게 넘기기` : '가리고 게임 시작', next, 'lime tall'));
    }
    function next() {
      hiddenAt = Date.now();
      if (state.turn < state.total) { state.turn += 1; cover(); } else talk();
    }
    function talk() {
      const answer = h('div', { class: 'card center', hidden: true },
        h('div', {}, '라이어는 ', h('b', { class: 'red-text' }, state.liar + '번')),
        h('div', {}, '제시어: ', h('b', { class: 'accent' }, state.word)),
        mode === 'fool' && h('div', { class: 'muted' }, '바보 라이어의 제시어: ' + state.fake));
      const penalty = penaltyButton(true);
      state.answer = () => { forget(); answer.hidden = penalty.hidden = false; sound.beep(880, 0, 0.3); };
      show('talk',
        h('h1', { class: 'center push' }, '모두 확인 완료!'),
        h('p', { class: 'muted center' }, '1번부터 돌아가며 한 마디씩 설명하고 라이어를 지목하세요.'),
        answer,
        button('정답 공개', () => state.answer(), 'red'),
        penalty,
        button('한 판 더', setup, 'dark'));
      save();
    }
    /** 하던 게임으로 돌아간다. 제시어를 보던 중이었어도 가린 화면부터 연다 */
    function resume(old) {
      ({ mode, state } = old);
      ({ topic: topicCard, talk }[state.screen] || cover)();
      if (state.screen !== 'talk') root.append(button('이 게임 그만두고 새로 시작', setup, 'dark'));
    }
    const old = store.get('liar-game', null);
    if (old && old.count === players() && Date.now() - old.at < KEEP) resume(old); else setup();
    return {
      command({ has }) {
        const s = state.screen;
        if (s === 'setup') {
          if (has('바보')) setMode('fool');
          else if (has('주제', '뽑', '시작')) draw();
          else if (has('라이어')) setMode('normal');
        } else if (s === 'topic') { if (has('확인', '시작')) cover(); }
        // 제시어 확인(cover)은 훔쳐보기를 막기 위해 손으로만 연다
        else if (s === 'show') { if (has('넘겨', '넘기', '다음', '가려')) next(); }
        else if (s === 'talk') { if (has('정답')) state.answer(); else if (has('한판', '다시')) setup(); }
      }
    };
  }
};

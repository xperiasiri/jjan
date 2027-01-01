import { h, button, store } from './core.js';

/** 벌칙을 적는 두 곳. 서로의 목록을 불러올 수 있다 */
export const LISTS = {
  penalties: { name: '벌칙 룰렛', first: ['원샷', '반샷', '노래 한 소절', '애교', '물 마시기'] },
  'drop-slots': { name: '구슬 떨구기', first: ['통과', '한 잔', '옆 사람', '반 잔', '다 같이 건배', '두 잔', '한 명 지목', '원샷'] }
};
const MAX = 12;
export const LENGTH = 30;

/**
 * 벌칙 목록과 고치는 칸. fields 는 입력칸 그대로(빈칸 포함), items 는 실제로 쓰는 것(빈칸 제외).
 * onchange 는 목록이 바뀔 때마다 불린다
 */
export function penaltyList({ key, title = '벌칙', note, onchange }) {
  const other = Object.keys(LISTS).find((k) => k !== key);
  const el = h('div', { class: 'panel' });
  let fields = store.get(key, LISTS[key].first), before = null;
  const list = {
    el,
    get items() { return fields.filter(Boolean); },
    /** 쓰는 것 가운데 index 번째를 바꾼다 */
    replace(index, text) {
      let at = -1;
      update(fields.map((x) => (x && ++at === index ? text.slice(0, LENGTH) : x)));
      before = null; draw();
    }
  };
  function update(next) { fields = next; store.set(key, next); onchange?.(); }
  /** 한꺼번에 바꾼다. 바로 되돌릴 수 있다 */
  function swap(next) { before = fields; update(next); draw(); }
  function count(d) {
    const n = fields.length + d;
    if (n < 2 || n > MAX) return;
    update(d > 0 ? [...fields, ''] : fields.slice(0, -1));
    before = null; draw();
  }
  function draw() {
    const clear = button('전체 초기화', () => swap(fields.map(() => '')), 'dark');
    const undo = button('되돌리기', () => { const old = before; before = null; update(old); draw(); }, 'lime');
    const tidy = () => { undo.hidden = !before; clear.disabled = !list.items.length; };
    tidy();
    el.replaceChildren(
      h('div', { class: 'stepper' },
        h('button', { type: 'button', 'aria-label': title + ' 줄이기', onclick: () => count(-1) }, '−'),
        h('span', {}, `${title} ${fields.length}개`),
        h('button', { type: 'button', 'aria-label': title + ' 늘리기', onclick: () => count(1) }, '+')),
      button(`${LISTS[other].name} 목록 불러오기`, () => swap(store.get(other, LISTS[other].first)), 'dark'),
      clear, undo,
      h('p', { class: 'muted' }, note),
      ...fields.map((value, i) => h('input', {
        class: 'text', 'aria-label': `${title} ${i + 1}`, value, maxlength: LENGTH, placeholder: `${title} ${i + 1}`,
        // 글자를 칠 때마다 저장한다. 다 지우면 빈칸으로 남는다
        oninput: (e) => { update(fields.map((x, j) => (j === i ? e.target.value.trim() : x))); before = null; tidy(); }
      })));
  }
  draw();
  return list;
}

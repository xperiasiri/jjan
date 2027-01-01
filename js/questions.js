import { store } from './core.js';

/** 1.25.0에서 더한 질문. 목록을 고쳐 쓰던 휴대폰에도 한 번 넣어 준다 */
const SPICY = [
  '썸을 동시에 여러 명과 탈 것 같은 사람', '키스를 제일 잘할 것 같은 사람', '스킨십을 제일 밝힐 것 같은 사람', '낮과 밤이 제일 다를 것 같은 사람', '특이한 취향을 숨기고 있을 것 같은 사람',
  '집에 야한 물건을 숨겨 뒀을 것 같은 사람', '경험이 제일 많을 것 같은 사람', '지금 이 순간에도 야한 생각을 하고 있을 것 같은 사람', '은근히 변태일 것 같은 사람', '명령하는 걸 좋아할 것 같은 사람',
  '명령받는 걸 좋아할 것 같은 사람', '야한 말을 들으면 더 흥분할 것 같은 사람', '페티시가 제일 확실할 것 같은 사람', '애무를 제일 정성껏 할 것 같은 사람', '하루에 제일 여러 번 할 것 같은 사람',
  '실전은 약할 것 같은 사람', '소리를 제일 못 참을 것 같은 사람', '컴퓨터에 야동을 제일 많이 보관해 놓았을 것 같은 사람', '술번개에서 번호를 제일 많이 따였을 것 같은 사람'
];

/** 첫인상 질문. 랭킹 게임에서 쓰고, 이미지 게임도 여기서 뽑는다. 사용자가 고친 목록은 휴대폰에만 저장된다 */
export const QUESTIONS = [
  ...SPICY,
  '술이 제일 셀 것 같은 사람', '첫인상이 제일 좋았던 사람', '연애를 제일 많이 해 봤을 것 같은 사람', '바람둥이일 것 같은 사람', '돈을 제일 많이 모았을 것 같은 사람',
  '학교 다닐 때 공부를 제일 잘했을 것 같은 사람', '학교 다닐 때 제일 많이 놀았을 것 같은 사람', '화나면 제일 무서울 것 같은 사람', '애교가 제일 많을 것 같은 사람', '결혼을 제일 먼저 할 것 같은 사람',
  '결혼을 제일 늦게 할 것 같은 사람', '질투가 제일 심할 것 같은 사람', '거짓말을 제일 잘할 것 같은 사람', '오늘 제일 먼저 취할 것 같은 사람', '술 마시고 전 애인에게 연락할 것 같은 사람',
  '잠수를 제일 잘 탈 것 같은 사람', '무인도에서 끝까지 살아남을 것 같은 사람', '나중에 제일 유명해질 것 같은 사람', '제일 잘 안 씻을 것 같은 사람', '노래를 제일 잘할 것 같은 사람',
  '운동을 제일 잘할 것 같은 사람', '눈물이 제일 많을 것 같은 사람', '소개팅에서 인기가 제일 많을 것 같은 사람', '애인에게 제일 잘해 줄 것 같은 사람', '비밀이 제일 많을 것 같은 사람',
  '잠버릇이 제일 심할 것 같은 사람', '복권에 당첨되면 말 안 할 것 같은 사람', '지각을 제일 많이 할 것 같은 사람', '첫눈에 잘 반할 것 같은 사람', '내 비밀을 제일 잘 지켜 줄 것 같은 사람'
];
export function questions() {
  const mine = store.get('rank-questions', null);
  if (!store.get('rank-spicy', false)) {
    store.set('rank-spicy', true);
    if (mine) saveQuestions([...SPICY.filter((q) => !mine.includes(q)), ...mine]);
  }
  return store.get('rank-questions', QUESTIONS);
}
export const saveQuestions = (list) => store.set('rank-questions', list);

/** 모든 질문이 한 번씩 나올 때까지 같은 질문은 다시 나오지 않는다 */
export function drawQuestion() {
  const all = questions();
  let used = store.get('rank-used', []).filter((q) => all.includes(q));
  if (used.length >= all.length) used = used.slice(-1);
  const pool = all.length > 1 ? all.filter((q) => !used.includes(q)) : all, pick = pool[Math.floor(Math.random() * pool.length)];
  store.set('rank-used', [...used.filter((q) => q !== pick), pick]);
  return pick;
}

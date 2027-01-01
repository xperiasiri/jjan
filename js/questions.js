import { store } from './core.js';

/** 첫인상 질문. 랭킹 게임에서 쓰고, 이미지 게임도 여기서 뽑는다. 사용자가 고친 목록은 휴대폰에만 저장된다 */
export const QUESTIONS = [
  '술이 제일 셀 것 같은 사람', '첫인상이 제일 좋았던 사람', '연애를 제일 많이 해 봤을 것 같은 사람', '바람둥이일 것 같은 사람', '돈을 제일 많이 모았을 것 같은 사람',
  '학교 다닐 때 공부를 제일 잘했을 것 같은 사람', '학교 다닐 때 제일 많이 놀았을 것 같은 사람', '화나면 제일 무서울 것 같은 사람', '애교가 제일 많을 것 같은 사람', '결혼을 제일 먼저 할 것 같은 사람',
  '결혼을 제일 늦게 할 것 같은 사람', '질투가 제일 심할 것 같은 사람', '거짓말을 제일 잘할 것 같은 사람', '오늘 제일 먼저 취할 것 같은 사람', '술 마시고 전 애인에게 연락할 것 같은 사람',
  '잠수를 제일 잘 탈 것 같은 사람', '무인도에서 끝까지 살아남을 것 같은 사람', '나중에 제일 유명해질 것 같은 사람', '제일 잘 안 씻을 것 같은 사람', '노래를 제일 잘할 것 같은 사람',
  '운동을 제일 잘할 것 같은 사람', '눈물이 제일 많을 것 같은 사람', '소개팅에서 인기가 제일 많을 것 같은 사람', '애인에게 제일 잘해 줄 것 같은 사람', '비밀이 제일 많을 것 같은 사람',
  '잠버릇이 제일 심할 것 같은 사람', '복권에 당첨되면 말 안 할 것 같은 사람', '지각을 제일 많이 할 것 같은 사람', '첫눈에 잘 반할 것 같은 사람', '내 비밀을 제일 잘 지켜 줄 것 같은 사람'
];
export const questions = () => store.get('rank-questions', QUESTIONS);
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

// 두벌식 한글 조합. 화면과 상관없는 계산만 한다
const CHO = [...'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ'], JUNG = [...'ㅏㅐㅑㅒㅓㅔㅕㅖㅗㅘㅙㅚㅛㅜㅝㅞㅟㅠㅡㅢㅣ'], JONG = ['', ...'ㄱㄲㄳㄴㄵㄶㄷㄹㄺㄻㄼㄽㄾㄿㅀㅁㅂㅄㅅㅆㅇㅈㅊㅋㅌㅍㅎ'];
const JOIN = { ㅗㅏ: 'ㅘ', ㅗㅐ: 'ㅙ', ㅗㅣ: 'ㅚ', ㅜㅓ: 'ㅝ', ㅜㅔ: 'ㅞ', ㅜㅣ: 'ㅟ', ㅡㅣ: 'ㅢ', ㄱㅅ: 'ㄳ', ㄴㅈ: 'ㄵ', ㄴㅎ: 'ㄶ', ㄹㄱ: 'ㄺ', ㄹㅁ: 'ㄻ', ㄹㅂ: 'ㄼ', ㄹㅅ: 'ㄽ', ㄹㅌ: 'ㄾ', ㄹㅍ: 'ㄿ', ㄹㅎ: 'ㅀ', ㅂㅅ: 'ㅄ' };
const SPLIT = Object.fromEntries(Object.entries(JOIN).map(([pair, one]) => [one, [...pair]]));

export const EMPTY = { c: '', v: '', j: '' };
/** 조합 중인 글자의 모습 */
export const shape = ({ c, v, j }) => (c && v ? String.fromCharCode(0xac00 + (CHO.indexOf(c) * 21 + JUNG.indexOf(v)) * 28 + JONG.indexOf(j)) : c || v);
export const isJamo = (key) => CHO.includes(key) || JUNG.includes(key);

/** 자모 하나를 더한다. done: 다 끝난 글자, now: 계속 조합 중인 글자 */
export function addJamo(now, key) {
  const { c, v, j } = now, next = (state) => ({ done: shape(now), now: { ...EMPTY, ...state } }), keep = (state) => ({ done: '', now: { ...now, ...state } });
  if (JUNG.includes(key)) {
    if (j) { // 받침이 다음 글자의 첫소리로 넘어간다
      const [stay, move] = SPLIT[j] || ['', j];
      return { done: shape({ c, v, j: stay }), now: { c: move, v: key, j: '' } };
    }
    if (!v) return keep({ v: key });
    return JOIN[v + key] ? keep({ v: JOIN[v + key] }) : next({ v: key });
  }
  if (!c && !v) return keep({ c: key });
  if (!c || !v) return next({ c: key });
  if (!j) return JONG.includes(key) ? keep({ j: key }) : next({ c: key });
  return JOIN[j + key] ? keep({ j: JOIN[j + key] }) : next({ c: key });
}
/** 조합 중인 글자에서 마지막 자모 하나를 지운다 */
export function dropJamo({ c, v, j }) {
  if (j) return { c, v, j: SPLIT[j]?.[0] || '' };
  if (v) return { c, v: SPLIT[v]?.[0] || '', j };
  return EMPTY;
}

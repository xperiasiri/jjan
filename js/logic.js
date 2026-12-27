// 화면과 무관한 판정 로직. test/logic.test.mjs 에서 검사한다.
export const rand = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
export const pick = (list) => list[rand(0, list.length - 1)];

const DIGIT = { 일: 1, 이: 2, 삼: 3, 사: 4, 오: 5, 육: 6, 륙: 6, 칠: 7, 팔: 8, 구: 9 };

/** "57", "오십칠", "백" 처럼 말한 숫자를 읽는다. 숫자가 아니면 null */
export function toNumber(text) {
  const t = text.replace(/[\s!.,?]/g, '').replace(/(번|요)+$/, '');
  if (/^\d+$/.test(t)) return Number(t);
  if (t === '백') return 100;
  const m = t.match(/^(?:([이삼사오육륙칠팔구])?(십))?([일이삼사오육륙칠팔구])?$/);
  if (!t || !m) return null;
  return (m[2] ? (m[1] ? DIGIT[m[1]] : 1) * 10 : 0) + (m[3] ? DIGIT[m[3]] : 0);
}

const ALIAS = { 이수: '총신대입구', 당고개: '불암산', 뚝섬유원지: '자양' };

export const normStation = (v) => v
  .replace(/\(.*?\)/g, '')
  .replace(/[\s.,·!?]/g, '')
  .replace(/삼가$/, '3가').replace(/사가$/, '4가').replace(/오가$/, '5가')
  .replace(/역$/, '');

/** 음성 후보들 중 노선에 있는 역을 찾는다. 없으면 undefined */
export function findStation(list, heard) {
  const match = (h) => list.find((n) => normStation(n) === h || n.split('·').some((p) => normStation(p) === h));
  for (const raw of heard) {
    const h = normStation(raw);
    const found = match(h) || (ALIAS[h] && match(normStation(ALIAS[h])));
    if (found) return found;
  }
}

/** 지하철 게임 첫 화면의 체크 항목. groups 는 lines.js 의 group 값 */
const CAPITAL = ['서울', '광역철도', '인천', '경전철'];
export const CATEGORIES = [
  { id: 'seoul', name: '서울 지하철', groups: ['서울'] },
  { id: 'capital', name: '수도권 전체', groups: CAPITAL },
  { id: 'wide', name: '광역철도', groups: ['광역철도'] },
  { id: 'incheon', name: '인천 지하철', groups: ['인천'] },
  { id: 'light', name: '경전철', groups: ['경전철'] },
  { id: 'busan', name: '부산 지하철', groups: ['부산'] },
  { id: 'daegu', name: '대구 지하철', groups: ['대구'] },
  { id: 'daejeon', name: '대전 지하철', groups: ['대전'] },
  { id: 'gwangju', name: '광주 지하철', groups: ['광주'] }
];

/** 체크 상태는 묶음(group) 목록으로 저장한다. 항목의 묶음이 모두 들어 있으면 체크 */
export const isChecked = (groups, category) => category.groups.every((g) => groups.includes(g));
export function toggleCategory(groups, category) {
  return isChecked(groups, category)
    ? groups.filter((g) => !category.groups.includes(g))
    : [...new Set([...groups, ...category.groups])];
}
export const linesIn = (lines, groups) => lines.filter((l) => groups.includes(l.group));

/** 룰렛: index 칸이 위쪽 바늘에 오도록 하는 다음 회전 각도 */
export function spinTo(current, index, size, direction = 1) {
  const want = -(index + 0.5) * 360 / size;
  const delta = ((((want - current) * direction) % 360) + 360) % 360;
  return current + direction * (1440 + delta);
}

export const textOn = (hex) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  return r * 0.299 + g * 0.587 + b * 0.114 > 120 ? '#15132b' : '#ffffff';
};

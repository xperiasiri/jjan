// 조건 지하철: 호선 대신 "세 글자 역", "환승역" 같은 조건에 맞는 역을 댄다
import { LINES } from './lines.js';

const CAPITAL = ['서울', '광역철도', '인천', '경전철'];
/** 서울시 안에 있는 구간. [첫 역, 마지막 역], 한 역뿐이면 한 개. 적지 않은 노선은 서울을 지나지 않는다 */
const IN_SEOUL = {
  '1호선': [['도봉산', '금천구청'], ['구일', '온수']], '2호선': [['시청', '까치산']], '3호선': [['구파발', '오금']], '4호선': [['불암산', '남태령']],
  '5호선': [['방화', '강일'], ['둔촌동', '마천']], '6호선': [['응암', '신내']], '7호선': [['도봉산', '가산디지털단지'], ['천왕', '온수']],
  '8호선': [['암사역사공원', '복정']], '9호선': [['개화', '중앙보훈병원']], 경의중앙선: [['수색', '양원'], ['신촌', '서울역']],
  수인분당선: [['청량리', '복정']], 신분당선: [['신사', '청계산입구']], 공항철도: [['서울역', '김포공항']], 경춘선: [['광운대', '신내']],
  서해선: [['김포공항']], 김포골드라인: [['김포공항']], 우이신설선: [['북한산우이', '신설동']], 신림선: [['샛강', '관악산']], 'GTX-A': [['연신내', '서울역'], ['수서']]
};
const only = (groups) => (l) => (groups.includes(l.group) ? l.list : []);
const inSeoul = (l) => (IN_SEOUL[l.name] || []).flatMap(([from, to = from]) => l.list.slice(l.list.indexOf(from), l.list.lastIndexOf(to) + 1));

export const AREAS = [
  { id: 'seoul', name: '서울 시내', groups: CAPITAL, part: inSeoul },
  { id: 'capital', name: '수도권 전체', groups: CAPITAL, part: only(CAPITAL) },
  { id: 'busan', name: '부산', groups: ['부산'], part: only(['부산']) },
  { id: 'daegu', name: '대구', groups: ['대구'], part: only(['대구']) },
  { id: 'daejeon', name: '대전', groups: ['대전'], part: only(['대전']) },
  { id: 'gwangju', name: '광주', groups: ['광주'], part: only(['광주']) }
];

const NOT_TRANSFER = ['양평', '신촌']; // 이름만 같고 떨어져 있는 다른 역
const TRANSFER = ['이수', '총신대입구']; // 이름은 달라도 갈아타는 역
/** 그 지역에서 이 역을 지나는 노선 수 */
function crossing(name, groups) {
  if (NOT_TRANSFER.includes(name) && groups === CAPITAL) return 1;
  if (TRANSFER.includes(name)) return 2;
  return LINES.filter((l) => groups.includes(l.group) && l.list.includes(name)).length;
}
const letters = (n) => n.replace(/[^가-힣\d]/g, '').length;
const batchim = (c) => (c.charCodeAt(0) - 0xac00) % 28 > 0;
const hangul = (n) => /^[가-힣]+$/.test(n);

export const CONDITIONS = [
  { id: 'three', name: '세 글자 역', fits: (n) => letters(n) === 3 },
  { id: 'four', name: '네 글자 역', fits: (n) => letters(n) === 4 },
  { id: 'five', name: '다섯 글자가 넘는 역', note: '다섯 글자도 돼요', fits: (n) => letters(n) >= 5 },
  { id: 'open', name: '받침이 하나도 없는 역', fits: (n) => hangul(n) && ![...n].some(batchim) },
  { id: 'closed', name: '글자마다 받침이 있는 역', fits: (n) => hangul(n) && [...n].every(batchim) },
  { id: 'change', name: '환승역', fits: (n, lines) => lines >= 2 },
  { id: 'change3', name: '3개 이상 노선이 만나는 환승역', fits: (n, lines) => lines >= 3 },
  { id: 'san', name: '“산”으로 끝나는 역', fits: (n) => /산$/.test(n) },
  { id: 'dong', name: '“동”으로 끝나는 역', fits: (n) => /동$/.test(n) },
  { id: 'sin', name: '“신”으로 시작하는 역', fits: (n) => /^신/.test(n) },
  { id: 'dae', name: '“대”나 “대입구”로 끝나는 역', fits: (n) => /대(입구)?$/.test(n) },
  { id: 'office', name: '“구청”이나 “시청”으로 끝나는 역', fits: (n) => /(구청|시청)$/.test(n) },
  { id: 'park', name: '“공원”이 들어가는 역', fits: (n) => /공원/.test(n) },
  { id: 'gu', name: '“구”가 들어가는 역', fits: (n) => /구/.test(n) },
  { id: 'river', name: '“강”이나 “천”이 들어가는 역', fits: (n) => /[강천]/.test(n) }
];

/** 고른 지역에서 조건에 맞는 역 이름들 */
export function stationsFor(condition, areas) {
  const names = AREAS.filter((a) => areas.includes(a.id)).flatMap((a) => LINES.flatMap(a.part).filter((n) => condition.fits(n, crossing(n, a.groups))));
  return [...new Set(names)];
}
/** 맞는 역의 수로 정한다 */
export const levelOf = (count) => (count >= 50 ? 'easy' : count >= 25 ? 'normal' : 'hard');
export const LEVELS = [['mix', '섞어서'], ['easy', '쉬움'], ['normal', '보통'], ['hard', '어려움']];
/** 낼 수 있는 문제. 맞는 역이 너무 적으면 금방 끝나서 뺀다 */
const LEAST = 15;
export function questions(areas, level, count) {
  return CONDITIONS.map((c) => ({ ...c, list: stationsFor(c, areas) })).filter((q) => q.list.length >= Math.max(LEAST, count + 3) && (level === 'mix' || levelOf(q.list.length) === level));
}

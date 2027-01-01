// 폰 없이 말과 손으로 하는 술게임. 랜덤 게임이 뽑으면 조건을 정해서 음성으로 불러 준다
// draw(people, tool) → facts: 화면의 조건, say: 읽어 줄 말, how: 하는 법, title: 이름이 바뀔 때만
import { readNo } from './logic.js';

/** 사람이 많으면 한 바퀴에 접는 손가락도 많아서 더 들고 시작한다 */
export const fingersFor = (people) => (people < 5 ? [3, 5] : people < 9 ? [4, 7] : [5, 10]);

const WAYS = ['시계', '반시계'];

export const TALKS = [
  { id: 'br31', name: '배스킨라빈스', draw: (people, { rand, first }) => {
    const end = rand(20, 50), same = rand(0, 1) === 1;
    return { facts: [['끝 숫자', end], ['개수 중복', same ? '허용' : '금지'], ['시작', first + '번']],
      say: `배스킨라빈스! 오늘 숫자는 ${end}! 개수 중복은 ${same ? '허용' : '금지'}! ${readNo(first + '번')}부터 시작!`,
      how: ['1부터 이어서 한 번에 1~3개씩 말해요.', same ? '앞사람과 같은 개수를 말해도 돼요.' : '앞사람과 같은 개수로 말하면 안 돼요. 앞사람이 2개면 1개나 3개!', `끝 숫자 ${end}, 말하는 사람이 당첨!`] };
  } },
  { id: 'g369', name: '369', draw: (people, { rand, first, mix }) => {
    const nums = mix([1, 2, 3, 4, 5, 6, 7, 8, 9]).slice(0, 3).sort();
    return { title: `${nums.join('·')} 게임`, facts: [['짝 숫자', nums.join(' · ')], ['시작', first + '번']],
      say: `숫자 바꾼 삼육구! 오늘 박수 칠 숫자는 ${nums.join(', ')}! ${readNo(first + '번')}부터 시작!`,
      how: ['1부터 한 명씩 숫자를 말해요.', `${nums.join(', ')} 중 하나라도 들어간 숫자는 말하지 말고 박수!`, `두 개 들어가면 박수 두 번. 예: ${nums[0]}${nums[1]} → 짝짝!`] };
  } },
  { id: 'son', name: '손병호 게임', draw: (people, { rand, first }) => {
    const n = rand(...fingersFor(people));
    return { facts: [['손가락', n + '개'], ['시작', first + '번']],
      say: `손병호 게임! 손가락 ${n}개 펴세요! ${readNo(first + '번')}부터 시작!`,
      how: ['차례대로 “○○한 사람 접어!”라고 말해요.', '해당하는 사람은 손가락을 하나 접어요.', `${n}개를 가장 먼저 다 접은 사람이 당첨!`] };
  } },
  { id: 'death', name: '더 게임 오브 데스', draw: (people, { rand, first }) => {
    const both = rand(0, 1) === 1, n = rand(7, 30), chant = '“신난다 재미난다 더 게임 오브 데스!”를 외치고';
    return both
      ? { title: '더 게임 오브 데스 양손', facts: [['손', '양손'], ['숫자', '없음'], ['시작', first + '번']],
        say: `더 게임 오브 데스! 이번엔 양손! ${readNo(first + '번')}부터 시작! 신난다, 재미난다, 더 게임 오브 데스!`,
        how: [chant + ' 양손으로 가리켜요.', '숫자는 앱이 정하지 않아요. 평소 하던 대로 진행하세요.'] }
      : { title: '더 게임 오브 데스 한 손', facts: [['손', '한 손'], ['숫자', n], ['시작', first + '번']],
        say: `더 게임 오브 데스! 이번엔 한 손! 숫자는 ${n}! ${readNo(first + '번')}부터 시작! 신난다, 재미난다, 더 게임 오브 데스!`,
        how: [chant + ' 한 손으로 한 명을 가리켜요.', '시작한 사람부터 가리킨 쪽을 따라가며 1부터 세요.', `${n}에 걸린 사람이 당첨!`] };
  } },
  { id: 'g007', name: '007빵', draw: (people, { rand, first }) => (rand(0, 1)
    ? { title: '침묵의 007빵', facts: [['소리', '금지'], ['시작', first + '번']],
      say: `침묵의 공공칠빵! 지금부터 소리 내면 벌칙! ${readNo(first + '번')}부터 시작!`,
      how: ['공 → 공 → 칠 → 빵을 소리 없이 손으로만 가리켜요.', '빵 맞은 사람은 가만히, 양옆 사람은 소리 없이 두 손을 들어요.', '소리를 내거나 틀리면 당첨!'] }
    : { title: '007빵', facts: [['소리', '크게!'], ['시작', first + '번']],
      say: `공공칠빵! ${readNo(first + '번')}부터 시작!`,
      how: ['공 → 공 → 칠 → 빵 순서로 한 명씩 가리켜요.', '빵 맞은 사람은 가만히, 양옆 사람이 “으악!” 하며 두 손을 들어요.', '틀리거나 늦으면 당첨!'] }) },
  { id: 'bunny', name: '바니바니', fixed: true, draw: () => ({
    facts: [['시작', '돌린 사람']],
    say: `바니바니! 돌린 사람부터 시작! 하늘에서 내려온 토끼가 하는 말! 바니바니 바니바니!`,
    how: ['“바니바니” 하면서 다른 사람을 가리켜 넘겨요.', '받은 사람은 “바니바니”, 그 양옆 사람은 “당근당근”!', '박자를 놓치거나 틀리면 당첨!'] }) },
  { id: 'nunchi', name: '눈치게임', count: true, draw: (people) => ({
    facts: [['마지막 숫자', people]],
    say: '눈치게임!',
    how: ['1부터 눈치껏 일어나며 숫자를 외쳐요.', '같은 숫자를 동시에 외친 사람들이 당첨!', `아무도 안 겹치면 마지막 ${people}번째 사람이 당첨!`] }) },
  // ---- 아래는 술자리에서 흔히 하는 다른 게임들 ----
  { id: 'image', name: '이미지 게임', draw: (people, { question }) => {
    const q = question();
    return { facts: [['질문', q]], say: `이미지 게임! ${q}! 하나, 둘, 셋!`, how: ['“하나, 둘, 셋!”에 맞춰 떠오르는 사람을 가리켜요.', '가장 많이 지목받은 사람이 당첨!'] };
  } },
  { id: 'market', name: '시장에 가면', draw: (people, { any }) => {
    const way = any(WAYS);
    return {
    facts: [['시작', '돌린 사람'], ['방향', way]], say: `시장에 가면! 돌린 사람부터 ${way} 방향으로 시작!`,
    how: ['“시장에 가면 사과도 있고”처럼 하나씩 덧붙여요.', '앞사람들이 말한 것을 순서대로 다 말하고 하나를 더해요.', '빼먹거나 순서가 틀리면 당첨!'] };
  } },
  { id: 'dumpling', name: '만두 게임', draw: (people, { rand, first }) => (rand(0, 1)
    ? { title: '바보 만두', facts: [['종류', '바보 만두'], ['시작', first + '번']], say: `만두 게임! 이번엔 바보 만두! ${readNo(first + '번')}부터 시작!`,
      how: ['이번 판은 바보 만두예요. 평소 하던 규칙대로 진행하세요.'] }
    : { title: '만두 게임', facts: [['종류', '그냥 만두'], ['시작', first + '번']], say: `만두 게임! 이번엔 그냥 만두! ${readNo(first + '번')}부터 시작!`,
      how: ['모두 양손을 주먹 쥐거나 펴요. 편 손 하나가 5예요.', '차례인 사람이 “만두만두 삼십!”처럼 합계를 외치며 동시에 손을 내요.', '합계를 맞히면 빠지고, 마지막까지 남으면 당첨!'] }) },
  { id: 'mountain', name: '산 넘어 산', draw: (people, { any }) => {
    const way = any(WAYS);
    return {
    facts: [['시작', '돌린 사람'], ['방향', way]], say: `산 넘어 산! 돌린 사람부터 ${way} 방향으로 시작!`,
    how: ['첫 사람이 옆 사람에게 가벼운 행동을 하나 해요.', '받은 사람은 다음 사람에게 그 행동을 똑같이 하고 하나를 더해요.', '순서를 틀리거나 못 하겠다고 하면 당첨!'] };
  } },
  { id: 'seat', name: '자리 바꾸기', seats: true, draw: (people, { mix }) => {
    const all = Array.from({ length: people }, (_, i) => i + 1);
    let to = mix(all);
    while (to.some((seat, i) => seat === i + 1)) to = mix(all); // 모두 자리를 옮긴다
    return { facts: all.map((n, i) => [`${n}번은`, `${to[i]}번 자리`]), say: '자리 바꾸기! 자기 번호를 찾아서, 화면에 나온 자리로 옮기세요!', how: ['지금 앉은 순서가 1번부터 차례대로 자리 번호예요.'] };
  } }
];

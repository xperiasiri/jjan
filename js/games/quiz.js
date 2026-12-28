import { h } from '../core.js';
import { judgeQuiz, quizKey, saysAnswer, shuffle } from '../logic.js';
import { QUIZ } from '../quiz.js';
import { spokenGame } from '../spoken.js';

const ALL = QUIZ.flatMap(([, ...answers]) => answers).filter((a) => typeof a === 'number' || a.length > 1);

export default {
  id: 'quiz', name: '정답? 오답!', desc: '시키는 대로 답해라!', color: '#8ff0b4',
  hint: '화면에 뜬 문제에 말로 답하세요',
  mount(root, voice) {
    let deck = [], truth = true, previous = '', before = ''; // previous: 앞사람이 한 오답
    return spokenGame(root, voice, {
      id: 'quiz', name: '정답? 오답!', seconds: [3, 2, 10],
      intro: '“정답!”이 뜨면 맞는 답을, “오답!”이 뜨면 일부러 틀린 답을 말하세요. 앞사람의 오답을 따라 해도 걸려요.',
      why: { wrong: '정답을 말해야 했어요', truth: '정답을 말해 버렸어요!', copy: '앞사람과 같은 답이에요!' },
      begin() { previous = before = ''; },
      ask() {
        if (!deck.length) deck = shuffle(QUIZ);
        const [question, ...answers] = deck.pop(), order = (truth = Math.random() < 0.5) ? '정답!' : '오답!';
        return { yes: truth, order, body: h('div', { class: 'card quiz-ask' }, question), was: `${order} ${question}`, right: truth ? String(answers[0]) : '', judge: (list) => judgeQuiz(list, answers, truth, previous) };
      },
      passed(said) { before = previous; previous = truth ? '' : quizKey(said); },
      undo() { previous = before; },
      known: (list) => saysAnswer(list[0], ALL)
    });
  }
};

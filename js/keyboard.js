// 앱 안의 쿼티 키보드. 웹앱은 휴대폰 키보드의 종류를 바꿀 수 없어서, 휴대폰 키보드를 숨기고 이것을 대신 띄운다
import { h, store } from './core.js';
import { EMPTY, shape, isJamo, addJamo, dropJamo } from './hangul.js';

const ROWS = {
  ko: ['ㅂㅈㄷㄱㅅㅛㅕㅑㅐㅔ', 'ㅁㄴㅇㄹㅎㅗㅓㅏㅣ', 'ㅋㅌㅊㅍㅠㅜㅡ'],
  koUp: ['ㅃㅉㄸㄲㅆㅛㅕㅑㅒㅖ', 'ㅁㄴㅇㄹㅎㅗㅓㅏㅣ', 'ㅋㅌㅊㅍㅠㅜㅡ'],
  en: ['qwertyuiop', 'asdfghjkl', 'zxcvbnm'],
  enUp: ['QWERTYUIOP', 'ASDFGHJKL', 'ZXCVBNM'],
  mark: ['!?~.,:;\'"…', '@#%&*()-+', '/_=<>♥★']
};

export function setupKeyboard(toggle) {
  let mode = store.get('keyboard', 'qwerty'), field = null, page = 'ko', up = false, now = EMPTY, writing = false, hold = 0;
  const pad = h('div', { class: 'kb', hidden: true, 'aria-label': '쿼티 키보드' });
  document.body.append(pad);

  const usable = (el) => el?.matches?.('input.text, textarea.text') && !el.readOnly;
  const label = () => { toggle.textContent = mode === 'qwerty' ? '⌨ 쿼티' : '⌨ 내 폰'; toggle.setAttribute('aria-label', mode === 'qwerty' ? '지금은 쿼티 키보드. 누르면 내 휴대폰 키보드로' : '지금은 내 휴대폰 키보드. 누르면 쿼티 키보드로'); };
  /** 포커스가 가기 전에 불러야 휴대폰 키보드가 안 뜬다 */
  const prepare = (el) => { if (mode === 'qwerty') el.inputMode = 'none'; else el.removeAttribute('inputmode'); };

  /** 커서 앞 remove 글자를 지우고 text 를 넣는다. 글자 수 제한에 걸리면 false */
  function write(remove, text) {
    const end = field.selectionEnd, from = Math.max(0, (field.selectionStart ?? field.value.length) - remove);
    if (field.maxLength > 0 && field.value.length - (end - from) + text.length > field.maxLength && text.length > end - from) return false;
    writing = true;
    field.setRangeText(text, from, end, 'end');
    field.dispatchEvent(new InputEvent('input', { bubbles: true }));
    writing = false;
    return true;
  }
  function press(key) {
    if (!field) return;
    navigator.vibrate?.(6);
    if (key === '⇧') { up = !up; draw(); return; }
    if (key === '한/영') { now = EMPTY; up = false; page = page === 'ko' ? 'en' : 'ko'; draw(); return; }
    if (key === '!#') { now = EMPTY; up = false; page = page === 'mark' ? 'ko' : 'mark'; draw(); return; }
    if (key === '완료') { const el = field; if (el.form) el.form.requestSubmit(); el.blur(); close(); return; }
    if (key === '⌫') {
      if (shape(now) && field.selectionStart === field.selectionEnd) { now = dropJamo(now); write(1, shape(now)); return; }
      now = EMPTY;
      // 그림 문자는 두 칸이라 한꺼번에 지운다
      const before = field.value.slice(0, field.selectionStart);
      write(field.selectionStart === field.selectionEnd ? ([...before].at(-1) || '').length : 0, '');
      return;
    }
    if (isJamo(key)) {
      if (field.selectionStart !== field.selectionEnd) now = EMPTY;
      const made = addJamo(now, key);
      if (write(shape(now).length, made.done + shape(made.now))) now = made.now;
    } else { now = EMPTY; write(0, key); }
    if (up) { up = false; draw(); }
  }
  function draw() {
    const rows = ROWS[page === 'mark' ? 'mark' : page + (up ? 'Up' : '')];
    const key = (k, cls = '', name = k) => h('button', { type: 'button', class: 'key ' + cls, 'data-key': k, 'aria-label': name }, ({ ' ': '띄어쓰기', '\n': '↵' })[k] || k);
    pad.replaceChildren(
      h('div', { class: 'kb-row' }, [...'1234567890'].map((k) => key(k, 'num'))),
      h('div', { class: 'kb-row' }, [...rows[0]].map((k) => key(k))),
      h('div', { class: 'kb-row mid' }, [...rows[1]].map((k) => key(k))),
      h('div', { class: 'kb-row' }, key('⇧', 'fn wide' + (up ? ' on' : ''), '쌍자음, 대문자'), ...[...rows[2]].map((k) => key(k)), key('⌫', 'fn wide', '지우기')),
      h('div', { class: 'kb-row' }, key('!#', 'fn wide', '기호'), key('한/영', 'fn wide'), key(' ', 'space', '띄어쓰기'), ...(field?.tagName === 'TEXTAREA' ? [key('\n', 'fn wide', '줄 바꿈')] : []), key('완료', 'ok')));
  }
  function show(el) {
    if (field !== el) { now = EMPTY; up = false; }
    field = el; draw();
    pad.hidden = false; document.body.classList.add('kb-open');
    const over = el.getBoundingClientRect().bottom + 16 - (innerHeight - pad.offsetHeight);
    if (over > 0) window.scrollBy(0, over);
  }
  function close() { pad.hidden = true; field = null; now = EMPTY; clearInterval(hold); clearTimeout(hold); document.body.classList.remove('kb-open'); }

  // 키를 눌러도 글 쓰는 칸이 포커스를 잃지 않게 한다
  pad.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    const el = e.target.closest('[data-key]');
    if (!el) return;
    const key = el.dataset.key;
    el.classList.add('down'); setTimeout(() => el.classList.remove('down'), 110);
    press(key);
    clearTimeout(hold); clearInterval(hold);
    if (key === '⌫') hold = setTimeout(() => { hold = setInterval(() => press('⌫'), 70); }, 420);
  });
  pad.addEventListener('mousedown', (e) => e.preventDefault());
  for (const name of ['pointerup', 'pointercancel']) document.addEventListener(name, () => { clearTimeout(hold); clearInterval(hold); });

  document.addEventListener('pointerdown', (e) => { if (usable(e.target)) { prepare(e.target); if (e.target === field) now = EMPTY; } }, true);
  document.addEventListener('focusin', (e) => { if (!usable(e.target)) return; prepare(e.target); if (mode === 'qwerty') show(e.target); });
  document.addEventListener('focusout', (e) => { if (e.target === field) setTimeout(() => { if (document.activeElement !== field) close(); }); });
  // 컴퓨터 키보드나 붙여넣기로 바뀌면 조합을 새로 시작한다
  document.addEventListener('input', () => { if (!writing) now = EMPTY; }, true);

  toggle.addEventListener('pointerdown', (e) => e.preventDefault()); // 글을 쓰던 중에도 바꿀 수 있게
  toggle.addEventListener('mousedown', (e) => e.preventDefault());
  toggle.onclick = () => {
    const el = field || (usable(document.activeElement) ? document.activeElement : null);
    mode = mode === 'qwerty' ? 'phone' : 'qwerty';
    store.set('keyboard', mode); label(); close();
    if (el) { el.blur(); prepare(el); el.focus(); }
  };
  label();
}

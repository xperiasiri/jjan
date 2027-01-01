// 소리, 음성인식, 저장, 화면 요소 도우미

import { freshSpeech } from './logic.js';
import { CLIPS, clipsFor } from './clips.js';

/** h('button', {class:'btn', onclick}, '글자') */
export function h(tag, props = {}, ...children) {
  const el = document.createElement(tag);
  for (const [key, value] of Object.entries(props || {})) {
    if (key.startsWith('on')) el[key] = value;
    else if (key === 'style') el.style.cssText = value;
    else if (value !== false && value != null) el.setAttribute(key, value === true ? '' : value);
  }
  el.append(...children.flat().filter((c) => c != null && c !== false));
  return el;
}

export const store = {
  get(key, fallback) {
    try {
      const v = JSON.parse(localStorage.getItem('jjan-' + key));
      return v ?? fallback;
    } catch { return fallback; }
  },
  set(key, value) {
    try { localStorage.setItem('jjan-' + key, JSON.stringify(value)); } catch { /* 저장 못 해도 게임은 계속 */ }
  }
};

// 로시니 "윌리엄 텔 서곡" 피날레(1829, 저작권 만료). [음 높이, 길이(16분음표 수)]
const B = 494, E = 659, F = 740, G = 831, D = 622, A = 880, HB = 988;
const GALLOP = [
  [B, 2], [B, 1], [B, 1], [B, 2], [B, 1], [B, 1], [E, 2], [F, 2], [G, 2], [B, 1], [B, 1],
  [B, 2], [B, 1], [B, 1], [B, 2], [E, 1], [G, 1], [G, 2], [F, 2], [D, 2], [B, 1], [B, 1],
  [B, 2], [B, 1], [B, 1], [B, 2], [B, 1], [B, 1], [E, 2], [F, 2], [G, 2], [E, 1], [G, 1],
  [HB, 5], [A, 1], [G, 1], [F, 1], [E, 2], [G, 2], [E, 2], [B, 1], [B, 1]
];

let ac, male = null, maleSource = null, talkUntil = 0, sayTurn = 0, talkOver = false, speaking = null;
export const sound = {
  unlock() {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ac ||= new AC();
    if (ac.state === 'suspended') ac.resume();
    this.loadMale();
  },
  beep(freq, delay = 0, dur = 0.2, type = 'sine') {
    this.unlock();
    if (!ac) return;
    const o = ac.createOscillator();
    const g = ac.createGain();
    const t = ac.currentTime + delay;
    o.type = type;
    o.frequency.value = freq;
    g.gain.setValueAtTime(0.3, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g); g.connect(ac.destination);
    o.start(t); o.stop(t + dur);
  },
  // 폰 스피커는 저음을 거의 못 내므로 거친 파형의 중음으로 "삐-삐-" 를 낸다
  buzz() {
    this.beep(440, 0, 0.3, 'square');
    this.beep(330, 0.35, 0.7, 'square');
    navigator.vibrate?.(400);
  },
  /** 음이 미끄러지는 소리. 올라가면 업, 내려가면 다운 */
  slide(from, to, dur = 0.35) {
    this.unlock();
    if (!ac) return;
    const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime;
    o.type = 'triangle';
    o.frequency.setValueAtTime(from, t);
    o.frequency.exponentialRampToValueAtTime(to, t + dur);
    g.gain.setValueAtTime(0.4, t);
    g.gain.setValueAtTime(0.4, t + dur * 0.7);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g); g.connect(ac.destination);
    o.start(t); o.stop(t + dur);
  },
  /** 바람 새는 소리 */
  puff(dur = 0.3) {
    this.unlock();
    if (!ac) return;
    const length = Math.floor(ac.sampleRate * dur), buffer = ac.createBuffer(1, length, ac.sampleRate), data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) data[i] = (Math.random() * 2 - 1) * Math.sin(Math.PI * i / length) * 0.5;
    const source = ac.createBufferSource(), filter = ac.createBiquadFilter();
    filter.type = 'highpass'; filter.frequency.value = 2200;
    source.buffer = buffer;
    source.connect(filter); filter.connect(ac.destination);
    source.start();
  },
  /** 손뼉 소리: 짧은 잡음 */
  clap(delay = 0, out = null) {
    this.unlock();
    if (!ac) return;
    const length = Math.floor(ac.sampleRate * 0.12);
    const buffer = ac.createBuffer(1, length, ac.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / length) ** 3;
    const source = ac.createBufferSource();
    const filter = ac.createBiquadFilter();
    filter.type = 'bandpass'; filter.frequency.value = 1500; filter.Q.value = 0.8;
    source.buffer = buffer;
    source.connect(filter); filter.connect(out || ac.destination);
    source.start(ac.currentTime + delay);
  },
  /** 경주 음악. 한 바퀴 돌 때마다 조금씩 빨라진다. 돌려주는 함수를 부르면 멈춘다 */
  gallop() {
    this.unlock();
    if (!ac) return () => {};
    const out = ac.createGain();
    out.connect(ac.destination);
    const mute = () => { out.gain.value = document.hidden ? 0 : 0.5; };
    mute();
    document.addEventListener('visibilitychange', mute);
    const note = (freq, at, dur, type, volume) => {
      const o = ac.createOscillator(), g = ac.createGain();
      o.type = type; o.frequency.value = freq;
      g.gain.setValueAtTime(volume, at);
      g.gain.exponentialRampToValueAtTime(0.001, at + dur);
      o.connect(g); g.connect(out);
      o.start(at); o.stop(at + dur);
    };
    let i = 0, step = 0, unit = 0.105, at = ac.currentTime + 0.05;
    const fill = () => {
      if (at < ac.currentTime) at = ac.currentTime + 0.05;
      while (at < ac.currentTime + 0.4) {
        const [freq, length] = GALLOP[i];
        note(freq, at, unit * length * 0.95, 'square', 0.16);
        // 말발굽처럼 8분음표마다 받쳐 주는 반주
        for (let s = 0; s < length; s++, step++) {
          if (step % 2 === 0) note(step % 4 ? 415 : 330, at + s * unit, 0.07, 'triangle', 0.4);
        }
        at += unit * length;
        if (++i === GALLOP.length) { i = 0; unit *= 0.92; }
      }
    };
    fill();
    const timer = setInterval(fill, 100);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', mute);
      out.disconnect();
    };
  },
  koreanVoices() {
    return (window.speechSynthesis?.getVoices() || []).filter((v) => v.lang.replace('_', '-').startsWith('ko'));
  },
  /** 남자 목소리 파일을 미리 받아 둔다 */
  loadMale() {
    if (store.get('voice', 'basic') !== 'male') return null;
    male ||= Promise.all(['male', 'male2'].map((name) => fetch(`sound/${name}.m4a`).then((r) => { if (!r.ok) throw new Error('소리 파일 없음'); return r.arrayBuffer(); }).then((data) => ac.decodeAudioData(data)))).catch(() => { male = null; return null; });
    return male;
  },
  /** 앱이 말하는 중인가. 그 소리를 사람 말로 듣지 않으려고 본다 */
  get talking() { return !!window.speechSynthesis?.speaking || Date.now() < talkUntil; },
  /** 지금 들린 말을 앱 목소리로 보고 버려야 하나 */
  get deaf() { return this.talking && !talkOver; },
  /** 읽어 준다. 다 읽거나 멈추면 끝나는 약속을 돌려준다. over: 읽는 동안에도 사람 말을 듣는다 */
  async say(text, over = false) {
    talkOver = over;
    const mine = ++sayTurn;
    this.unlock();
    // 남자 목소리를 골랐으면 없는 말은 읽지 않는다. 기본 목소리로 대신 읽으면 두 목소리가 섞인다
    if (ac && store.get('voice', 'basic') === 'male') {
      const clips = clipsFor(text);
      if (!clips.length) return;
      const buffers = await this.loadMale();
      if (mine !== sayTurn) return; // 기다리는 사이에 다른 말이 시작됐거나 멈췄다
      if (!buffers) return;
      const out = maleSource = ac.createGain();
      out.connect(ac.destination);
      let at = ac.currentTime;
      for (const [start, length, file = 0] of clips) {
        const source = ac.createBufferSource();
        source.buffer = buffers[file]; source.connect(out);
        source.start(at, start, length);
        at += length + 0.12;
      }
      const long = (at - ac.currentTime) * 1000;
      talkUntil = Date.now() + long + (over ? 0 : 300);
      return new Promise((done) => { setTimeout(done, long); });
    }
    if (!window.speechSynthesis) return;
    const u = new SpeechSynthesisUtterance(text);
    u.lang = 'ko-KR'; u.rate = 1.1;
    const voices = this.koreanVoices(), voice = voices.find((v) => /natural|neural|google/i.test(v.name)) || voices[0];
    if (voice) u.voice = voice;
    speaking = u; // 붙잡아 두지 않으면 읽는 도중에 지워져 끝난 것을 알 수 없다
    return new Promise((done) => {
      // 끝났다고 알려 주지 않는 휴대폰도 있어서 글자 수만큼만 기다린다
      const limit = setTimeout(done, 1500 + text.length * 220);
      u.onend = u.onerror = () => { clearTimeout(limit); if (speaking === u) speaking = null; done(); };
      speechSynthesis.speak(u);
    });
  },
  /**
   * "아파트" 구호 박자. unit(초)은 8분음표 길이. 준비 네 번 뒤에 "아·파·트·쉬고"를 times 번 친다.
   * 소리 장치의 시계로 한꺼번에 예약해서 화면이 바빠도 박자가 밀리지 않는다. 돌려주는 함수를 부르면 멈춘다
   */
  aptBeat(unit, times, lead) {
    this.unlock();
    if (!ac) return () => {};
    const out = ac.createGain(), t0 = ac.currentTime + lead;
    out.connect(ac.destination);
    const hit = (at, freq, dur, volume, type = 'triangle', drop = 1) => {
      const o = ac.createOscillator(), g = ac.createGain();
      o.type = type;
      o.frequency.setValueAtTime(freq, at); o.frequency.exponentialRampToValueAtTime(freq * drop, at + dur);
      g.gain.setValueAtTime(volume, at); g.gain.exponentialRampToValueAtTime(0.001, at + dur);
      o.connect(g); g.connect(out); o.start(at); o.stop(at + dur);
    };
    for (let i = 0; i < 4; i++) hit(t0 + i * 2 * unit, i === 3 ? 1400 : 1050, 0.07, 0.3, 'square');
    for (let n = 0; n < times; n++) {
      const at = t0 + (8 + n * 4) * unit;
      hit(at, 190, 0.16, 0.8, 'triangle', 0.45); // 쿵: "아"
      this.clap(at - ac.currentTime + 2 * unit, out); // 짝: "트"
      for (const k of [0, 1, 2]) hit(at + k * unit, k === 2 ? 880 : 660, 0.06, 0.22); // 글자마다 똑
    }
    return () => out.disconnect();
  },
  hush() { sayTurn++; talkUntil = 0; maleSource?.disconnect(); maleSource = null; window.speechSynthesis?.cancel(); }
};

/**
 * 켜 두면 계속 듣는 음성인식. onReady(true) 일 때만 마이크가 실제로 듣고 있다.
 * onHearing(list): 말하는 도중에도 불린다
 * isAnswer(list): 이미 답이 다 된 말이면 true. 말이 끝났는지 오래 기다리지 않는다. 숫자를 돌려주면 그만큼(ms)만 기다린다
 */
/** 들은 말 기록. 휴대폰마다 말을 보내는 방식이 달라서, 안 될 때 설정에서 복사해 본다. 앱을 닫으면 사라진다 */
export const voiceLog = [];
const note = (text) => { voiceLog.push(`${(performance.now() / 1000).toFixed(2)} ${text}`); if (voiceLog.length > 250) voiceLog.shift(); };

/**
 * onResult 가 false 를 돌려주면 "못 알아들은 말"이다. 그 말은 써 버리지 않고 두어, 뒤에 이어지거나 고쳐진 말까지 합쳐 다시 듣는다.
 * tokens 는 같은 말을 연달아 하는 게임에서 말을 낱말로 나누는 함수를 돌려준다
 */
export function createVoice(onResult, onState, onReady = () => {}, isAnswer = () => false, onHearing = () => {}, tokens = () => null) {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  let rec = null, wanted = false, ready = false, latest = '', timer = null, quick = 0, began = 0;
  let last = '', told = '';
  let held = 0, pending = null, settle = null, at = -1, used = -1, raw = '', spent = '', spentAt = 0, sure = false, own = -1;

  function spend(list, confident) {
    clearTimeout(settle);
    pending = null;
    const before = [used, spent, spentAt, sure], text = raw;
    used = at; spent = text; spentAt = Date.now(); sure = confident;
    // 앱이 읽어 주는 소리와, 마이크가 다시 켜지자마자 또 온 같은 말은 버린다
    if (sound.deaf || (text === last && Date.now() - began < 600)) return note('  버림: ' + list[0]);
    last = text;
    const understood = onResult(list) !== false;
    note(`  ${understood ? '사용' : '모르는 말'}: ${list[0]}`);
    if (!understood && spent === text) { [used, spent, spentAt, sure] = before; told = text; }
  }
  const flush = () => { if (pending) spend(pending, false); };
  function stop(message = '') {
    wanted = false;
    clearTimeout(timer); clearTimeout(settle);
    pending = null;
    if (rec) { rec.onstart = rec.onresult = rec.onerror = rec.onend = null; rec.abort(); rec = null; }
    onReady(ready = false);
    onState(false, message);
  }
  function run() {
    if (!wanted) return;
    // 읽어 주는 중에 마이크를 켜면 휴대폰이 그 소리를 끊는다. 다 읽은 뒤에 켠다(12초 넘게는 기다리지 않는다)
    if (sound.talking && (held += 60) < 12000) { timer = setTimeout(run, 60); return; }
    held = 0;
    began = Date.now();
    at = used = own = -1; spent = latest = told = '';
    rec = new SR();
    rec.lang = 'ko-KR';
    rec.continuous = true;
    rec.interimResults = true;
    rec.maxAlternatives = 5;
    rec.onstart = () => { note('마이크 켜짐'); onReady(ready = true); };
    rec.onresult = (e) => {
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const heard = Array.from(e.results[i]).map((a) => a.transcript.trim()).filter(Boolean);
        if (!heard.length || i < used) continue;
        const confident = e.results[i].isFinal && e.results[i][0].confidence > 0; // 안드로이드는 말하는 도중의 결과도 확신도 0 인 '확정'으로 보낸다
        note(`[${i}${confident ? ' 확정' : ''}] ${heard.join(' / ')}`);
        if (i >= at) latest = heard[0];
        if (i > at && pending) {
          // 한 글자씩 새 칸으로 보내는 휴대폰도 있다. 낱말이 자란 것이면 앞 칸은 버리고, 아니면 앞 칸의 말을 먼저 쓴다
          if (heard[0] !== raw && heard[0].startsWith(raw) && !/^\s/.test(heard[0].slice(raw.length))) { pending = null; clearTimeout(settle); if (own === at) own = i; }
          else flush();
        }
        // 앞말보다 짧게 시작한 새 칸은 앞말을 다시 보낸 것이 아니라 처음부터 새 말이다
        if (i !== used && heard[0].length < spent.length) own = i;
        let elapsed = Date.now() - spentAt;
        if (own === i) elapsed = Infinity;
        else if (confident && !sure && elapsed < 2500) elapsed = 0; // 미리 쓴 말이 나중에 확정되어 한 번 더 온 것
        const list = freshSpeech(heard, spent, i === used, elapsed, isAnswer, tokens());
        if (!list) continue; // 이미 써 버린 말
        at = i; raw = heard[0];
        if (raw === told) continue; // 이미 물어봤는데 모르는 말
        onHearing(list);
        if (confident) { spend(list, true); continue; }
        // 짧은 말은 확정 없이 끝나기도 해서, 말이 멈추면 마지막으로 들은 것을 쓴다
        pending = list;
        clearTimeout(settle);
        const answer = isAnswer(list);
        settle = setTimeout(flush, answer > 1 ? answer : answer ? 400 : 1000);
      }
    };
    rec.onerror = (e) => {
      if (['not-allowed', 'service-not-allowed'].includes(e.error)) stop('마이크 권한을 허용해 주세요.');
      else if (e.error === 'audio-capture') stop('마이크를 찾을 수 없어요.');
      else if (e.error === 'network') stop('음성인식은 인터넷 연결이 필요해요.');
    };
    rec.onend = () => {
      onReady(ready = false);
      flush();
      if (!wanted) return;
      quick = Date.now() - began < 300 ? quick + 1 : 0;
      if (quick > 4) return stop('음성인식을 시작하지 못했어요.');
      timer = setTimeout(run, quick ? 250 : 0); // 마이크가 꺼진 동안 한 말은 못 듣는다. 바로 다시 켠다
    };
    try { rec.start(); } catch { stop('음성인식을 시작하지 못했어요.'); }
  }
  return {
    get on() { return wanted; },
    /** 마이크가 실제로 듣고 있나 */
    get ready() { return ready; },
    /** 지금까지 들린 말은 모두 지나간 말로 친다. 다음 사람 차례가 시작될 때 부른다 */
    mark() {
      clearTimeout(settle); pending = null; told = '';
      if (at >= 0) { used = at; spent = raw = latest; spentAt = 0; sure = true; } // 0: 앞사람과 같은 답도 새 말로 듣는다
    },
    start() {
      if (!SR) return onState(false, '이 브라우저는 음성인식을 지원하지 않아요. Chrome에서 열어 주세요.');
      wanted = true; quick = 0;
      onState(true, '');
      run();
    },
    stop
  };
}

export const players = () => store.get('players', 5);

/**
 * 하던 판을 저장해 두어, 나갔다 오거나 앱을 껐다 켜도 이어지게 한다. 끝난 판은 게임이 clear 로 지운다.
 * 인원이 바뀌었거나 minutes 보다 오래된 판은 없는 것으로 친다
 */
export const keeper = (id, minutes = 180) => ({
  save: (data) => store.set('keep-' + id, { data, count: players(), at: Date.now() }),
  clear: () => store.set('keep-' + id, null),
  load() {
    const kept = store.get('keep-' + id, null);
    return kept && kept.count === players() && Date.now() - kept.at < minutes * 60000 ? kept.data : null;
  }
});

/** 숫자를 ▼▲ 로 바꾸는 막대 */
export function stepper({ value, min, max, unit = '', label, onchange }) {
  const shown = h('div', { class: 'big-label', role: 'status' }, value + unit);
  const change = (d) => { value = Math.min(max, Math.max(min, value + d)); shown.textContent = value + unit; onchange(value); };
  return h('div', { class: 'stepper' },
    h('button', { type: 'button', 'aria-label': label + ' 줄이기', onclick: () => change(-1) }, '▼'), shown,
    h('button', { type: 'button', 'aria-label': label + ' 늘리기', onclick: () => change(1) }, '▲'));
}

/** 인원 조절 막대 */
export function playerStepper() {
  const label = h('div', { class: 'big-label' });
  const draw = () => { label.textContent = players() + '명이 게임해요'; };
  const set = (n) => {
    store.set('players', Math.min(12, Math.max(3, n)));
    draw();
  };
  const el = h('div', { class: 'stepper' },
    h('button', { 'aria-label': '인원 줄이기', onclick: () => set(players() - 1) }, '−'),
    label,
    h('button', { 'aria-label': '인원 늘리기', onclick: () => set(players() + 1) }, '+'));
  draw();
  return { el, set };
}
export const art = (name, size = 150) => h('img', { class: 'art', src: `img/${name}.jpg`, alt: '', width: size, height: size });
/** 벌칙자가 나온 화면에 붙이는 버튼. app.js 가 룰렛을 열고, 닫으면 하던 게임으로 돌아온다 */
export const penaltyButton = (hidden = false) => {
  const el = button('벌칙 룰렛 돌리기', () => document.dispatchEvent(new Event('open-wheel')), 'purple');
  el.hidden = hidden;
  return el;
};
export const button = (label, onclick, cls = '') => h('button', { class: 'btn ' + cls, type: 'button', onclick }, label);

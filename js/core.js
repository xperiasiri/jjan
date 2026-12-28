// 소리, 음성인식, 저장, 화면 요소 도우미

import { freshSpeech, pick } from './logic.js';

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

/** 읽어 주는 목소리: [이름, 높이, 빠르기] */
export const VOICES = { normal: ['기본', 1, 1.1], high: ['높고 발랄하게', 1.7, 1.2], low: ['굵고 낮게', 0.4, 0.95], fast: ['빠르게', 1.2, 1.7], slow: ['느릿느릿', 0.8, 0.65] };

let ac;
export const sound = {
  unlock() {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ac ||= new AC();
    if (ac.state === 'suspended') ac.resume();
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
  /** 휴대폰은 목소리를 골라도 하나로만 읽는 일이 많아서, 높낮이와 빠르기로 다르게 들리게 한다 */
  say(text, style = store.get('voice-style', 'normal')) {
    if (!window.speechSynthesis) return;
    const u = new SpeechSynthesisUtterance(text), [, pitch, rate] = VOICES[style === 'random' ? pick(Object.keys(VOICES)) : style] || VOICES.normal;
    u.lang = 'ko-KR'; u.pitch = pitch; u.rate = rate;
    const voices = this.koreanVoices(), voice = voices.find((v) => /natural|neural|google/i.test(v.name)) || voices[0];
    if (voice) u.voice = voice;
    speechSynthesis.speak(u);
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
  hush() { window.speechSynthesis?.cancel(); }
};

/**
 * 켜 두면 계속 듣는 음성인식. onReady(true) 일 때만 마이크가 실제로 듣고 있다.
 * onHearing(list): 말하는 도중에도 불린다
 * isAnswer(list): 이미 답이 다 된 말이면 true. 말이 끝났는지 오래 기다리지 않는다
 */
export function createVoice(onResult, onState, onReady = () => {}, isAnswer = () => false, onHearing = () => {}) {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  let rec = null, wanted = false, ready = false, latest = '', timer = null, quick = 0;
  let last = { text: '', at: 0 };
  let pending = null, settle = null, at = -1, used = -1, raw = '', spent = '', spentAt = 0;

  function deliver(list, added) {
    clearTimeout(settle);
    pending = null;
    // 앱이 읽어 주는 소리와, 안드로이드의 중복 결과는 버린다
    if (!list.length || window.speechSynthesis?.speaking) return;
    if (!added && Date.now() - last.at < 1500 && list[0] === last.text) return;
    last = { text: list[0], at: Date.now() };
    onResult(list);
  }
  // 앞말에 이어 붙어 온 말은 같은 말이어도 새로 한 말이다("전진 전진")
  const spend = (list) => { const added = list[0] !== raw; used = at; spent = raw; spentAt = Date.now(); deliver(list, added); };
  const flush = () => { if (pending) spend(pending); };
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
    const began = Date.now();
    at = used = -1; spent = latest = '';
    rec = new SR();
    rec.lang = 'ko-KR';
    rec.continuous = true;
    rec.interimResults = true;
    rec.maxAlternatives = 5;
    rec.onstart = () => onReady(ready = true);
    rec.onresult = (e) => {
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const heard = Array.from(e.results[i]).map((a) => a.transcript.trim()).filter(Boolean);
        if (!heard.length || i < used) continue;
        if (i >= at) latest = heard[0];
        const list = freshSpeech(heard, spent, i === used, Date.now() - spentAt);
        if (!list) continue; // 이미 써 버린 말
        if (i > at) flush(); // 앞 칸에 아직 안 쓴 말이 있으면 먼저 쓴다
        at = i; raw = heard[0];
        onHearing(list);
        // 안드로이드는 말하는 도중의 결과도 확신도 0 인 '확정'으로 보낸다
        if (e.results[i].isFinal && e.results[i][0].confidence > 0) { spend(list); continue; }
        // 짧은 말은 확정 없이 끝나기도 해서, 말이 멈추면 마지막으로 들은 것을 쓴다
        pending = list;
        clearTimeout(settle);
        settle = setTimeout(flush, isAnswer(list) ? 400 : 1000);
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
      timer = setTimeout(run, quick ? 250 : 30);
    };
    try { rec.start(); } catch { stop('음성인식을 시작하지 못했어요.'); }
  }
  return {
    get on() { return wanted; },
    /** 마이크가 실제로 듣고 있나 */
    get ready() { return ready; },
    /** 지금까지 들린 말은 모두 지나간 말로 친다. 다음 사람 차례가 시작될 때 부른다 */
    mark() {
      clearTimeout(settle); pending = null;
      if (at >= 0) { used = at; spent = raw = latest; spentAt = 0; } // 0: 앞사람과 같은 답도 새 말로 듣는다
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

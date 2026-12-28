import { h, art, button, penaltyButton, sound, players } from '../core.js';
import { rand } from '../logic.js';

// 직접 녹음한 구호는 이 휴대폰 안(IndexedDB)에만 저장한다
function recordings(mode, action) {
  return new Promise((resolve, reject) => {
    const open = indexedDB.open('jjan', 1);
    open.onupgradeneeded = () => open.result.createObjectStore('rec');
    open.onerror = () => reject(open.error);
    open.onsuccess = () => {
      const tx = open.result.transaction('rec', mode);
      const request = action(tx.objectStore('rec'));
      tx.oncomplete = () => { open.result.close(); resolve(request.result); };
      tx.onerror = () => { open.result.close(); reject(tx.error); };
    };
  });
}

export default {
  id: 'apt', name: '아파트 게임', desc: '박자 후 층수 공개', color: '#ffc94d',
  hint: '“시작”',
  mount(root) {
    let timers = [], voice = null, silence = null, turn = 0, chant = null, player = null, recorder = null, stream = null, alive = true;
    const floor = h('div', { class: 'floor' }, '준비');
    const range = h('p', { class: 'muted center' });
    const status = h('p', { class: 'muted center', role: 'status' });
    const penalty = penaltyButton(true);
    const record = button('내 목소리로 구호 녹음', () => (recorder ? finish() : begin()), 'dark');
    const remove = button('녹음 지우기', async () => {
      await recordings('readwrite', (s) => s.delete('apt')).catch(() => {});
      chant = null; refresh();
    }, 'dark');
    const update = () => { range.textContent = `1 ~ ${players() * 2}층 (한 사람이 두 손)`; };
    const refresh = () => {
      remove.hidden = !chant;
      status.textContent = chant ? '녹음한 구호로 재생해요.' : '박자에 맞춰 다 같이 외치세요. 구호를 녹음해 둘 수도 있어요.';
    };
    const later = (fn, ms) => timers.push(setTimeout(fn, ms));
    const stop = () => {
      turn++;
      timers.forEach(clearTimeout); timers = [];
      silence?.(); silence = null;
      sound.hush();
      if (player) { player.onended = null; player.pause(); URL.revokeObjectURL(player.src); player = null; }
    };
    /** 층수만 알려 준다. 세는 건 사람들이 직접 한다 */
    function reveal() {
      const f = rand(1, players() * 2);
      sound.beep(880, 0, 0.5);
      navigator.vibrate?.(200);
      floor.textContent = f + '층!';
      floor.classList.add('result');
      status.textContent = '손을 쌓으면서 같이 세세요!';
      penalty.hidden = false;
    }
    function syllables(text) {
      floor.classList.remove('result');
      floor.textContent = text;
    }
    // AI로 만든 구호. 목소리와 손뼉이 함께 들어 있다
    const loading = fetch('sound/apt.wav').then((r) => (r.ok ? r.arrayBuffer() : null)).then((data) => { voice = data; }).catch(() => {});
    async function start() {
      if (recorder) return;
      stop();
      penalty.hidden = true;
      sound.unlock();
      if (chant) {
        syllables('아파트 아파트!');
        player = new Audio(URL.createObjectURL(chant));
        player.onended = reveal;
        player.play().catch(reveal);
        return;
      }
      // 사람이 직접 외치는 빠르기: "아파트" 한 번에 1초씩 네 번
      status.textContent = '다 같이 “아파트” 네 번!';
      const shout = 1000, mine = turn;
      await loading;
      const off = voice && await sound.play(voice).catch(() => null);
      if (mine !== turn) return off?.(); // 기다리는 사이에 다시 눌렀거나 나갔다
      silence = off;
      for (let i = 0; i < 4; i++) {
        ['아', '아파', '아파트'].forEach((text, k) => later(() => syllables(text), i * shout + k * 250));
        if (off) continue;
        later(() => sound.clap(), i * shout);
        later(() => sound.clap(), i * shout + 500);
      }
      later(reveal, shout * 4 + 300);
    }
    async function begin() {
      stop();
      try { stream = await navigator.mediaDevices.getUserMedia({ audio: true }); } catch {
        status.textContent = '마이크 권한을 허용해 주세요. 음성 켜기 상태라면 끄고 다시 눌러 주세요.';
        return;
      }
      if (!alive) return stream.getTracks().forEach((t) => t.stop());
      const chunks = [];
      recorder = new MediaRecorder(stream);
      recorder.ondataavailable = (e) => chunks.push(e.data);
      recorder.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        const type = recorder.mimeType;
        recorder = null;
        record.textContent = '내 목소리로 구호 녹음';
        if (!alive) return;
        chant = new Blob(chunks, { type });
        await recordings('readwrite', (s) => s.put(chant, 'apt')).catch(() => {});
        refresh();
      };
      recorder.start();
      record.textContent = '녹음 끝내기';
      status.textContent = '녹음 중… “아파트 아파트” 구호를 외쳐 주세요. (최대 8초)';
      later(finish, 8000);
    }
    function finish() { if (recorder?.state === 'recording') recorder.stop(); }

    update(); refresh();
    recordings('readonly', (s) => s.get('apt')).then((blob) => { chant = blob || null; refresh(); }).catch(() => {});
    root.append(h('h1', {}, '아파트 게임'), art('apt', 150), range, floor,
      penalty, button('아파트~ 시작!', start, 'yellow'), record, remove, status);
    return {
      command({ has }) { if (has('시작')) start(); },
      unmount() { alive = false; finish(); stop(); }
    };
  }
};

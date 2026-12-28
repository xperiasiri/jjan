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
    let hushMusic = () => {};
    let timers = [], chant = null, player = null, recorder = null, stream = null, alive = true;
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
      status.textContent = chant ? '녹음한 구호로 재생해요.' : '우리 목소리로 녹음하면 더 신나요!';
    };
    const later = (fn, ms) => timers.push(setTimeout(fn, ms));
    const stop = () => {
      timers.forEach(clearTimeout); timers = [];
      sound.hush();
      hushMusic(); hushMusic = () => {};
      if (player) { player.onended = null; player.pause(); URL.revokeObjectURL(player.src); player = null; }
    };
    function reveal() {
      const f = rand(1, players() * 2);
      sound.beep(880, 0, 0.5);
      sound.say(f + '층');
      floor.textContent = f + '층';
      floor.classList.add('result');
      penalty.hidden = false;
    }
    function syllables(text) {
      floor.classList.remove('result');
      floor.textContent = text;
    }
    function start() {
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
      // 한 구절은 두 마디: "아-파-트-(짝) 아-파-트-(짝)". 네 구절을 낮고 높은 목소리로 주고받는다
      const beat = 180, phrase = beat * 8, shouts = [1.05, 1.5, 1.05, 1.7];
      const shout = (n, onstart) => sound.say('아파트 아파트!', { pitch: shouts[n], rate: 1.35, onstart });
      const asked = performance.now();
      let begun = false;
      const go = () => {
        if (begun || !alive) return;
        begun = true;
        // 목소리는 부르고 나서 조금 늦게 나오므로, 처음 걸린 시간만큼 다음부터 미리 부른다
        const lag = Math.min(400, performance.now() - asked);
        hushMusic = sound.party(beat / 1000);
        for (let n = 0; n < 4; n++) {
          if (n) later(() => shout(n), n * phrase - lag);
          for (let bar = 0; bar < 2; bar++) {
            ['아', '아 파', '아 파 트'].forEach((text, k) => later(() => syllables(text + (k === 2 ? '!' : '')), n * phrase + (bar * 4 + k) * beat));
          }
        }
        later(() => syllables('두구두구…'), phrase * 4);
        later(reveal, phrase * 4 + beat * 4);
      };
      syllables('아파트~');
      shout(0, go);
      later(go, 700); // 목소리가 없는 휴대폰에서도 반주는 나온다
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

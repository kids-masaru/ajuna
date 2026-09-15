(function () {
  'use strict';

  var titleScreen = document.getElementById('title-screen');
  var stageSelect = document.getElementById('stage-select');
  var playScreen = document.getElementById('play-screen');
  var resultScreen = document.getElementById('result');
  var room = document.getElementById('room');
  var girl = document.getElementById('girl');
  var guide = document.getElementById('picture-guide');
  var meter = document.getElementById('balance-meter');
  var balanceBall = document.getElementById('balance-ball');
  var catchLayer = document.getElementById('catch-layer');
  var phaseMark = document.getElementById('phase-mark');
  var shieldMark = document.getElementById('shield-mark');
  var progressDots = Array.prototype.slice.call(document.querySelectorAll('.progress-dot'));

  var phase = 0;
  var theme = 'toy';
  var pointerId = null;
  var playerX = 50;
  var targetX = 50;
  var phaseStartedAt = 0;
  var animationId = 0;
  var timers = [];
  var audioContext = null;
  var safetyLocked = false;
  var pausedAt = 0;

  function schedule(callback, delay) {
    var timer = window.setTimeout(callback, delay);
    timers.push(timer);
    return timer;
  }

  function clearTimers() {
    timers.forEach(function (timer) { window.clearTimeout(timer); });
    timers = [];
  }

  function getAudioContext() {
    try {
      if (!audioContext) {
        var AudioCtor = window.AudioContext || window.webkitAudioContext;
        if (AudioCtor) audioContext = new AudioCtor();
      }
      if (audioContext && audioContext.state === 'suspended') {
        audioContext.resume().catch(function (error) {
          // 音の再開に失敗しても、画面の動きと操作だけで遊びを続ける。
          console.warn('ゲームの効果音を再開できませんでした。', error);
        });
      }
    } catch (error) {
      // 音が使えない端末でも、光と動きだけで最後まで遊べるようにする。
      console.warn('ゲームの効果音を準備できませんでした。', error);
      audioContext = null;
    }
    return audioContext;
  }

  function playTone(frequency, duration, type, volume, delay) {
    var context = getAudioContext();
    if (!context) return;
    try {
      var start = context.currentTime + (delay || 0);
      var oscillator = context.createOscillator();
      var gain = context.createGain();
      oscillator.type = type || 'sine';
      oscillator.frequency.setValueAtTime(frequency, start);
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(volume || 0.08, start + 0.025);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
      oscillator.connect(gain);
      gain.connect(context.destination);
      oscillator.start(start);
      oscillator.stop(start + duration + 0.04);
    } catch (error) {
      // 効果音の失敗はゲーム進行を止めない。
      console.warn('ゲームの効果音を再生できませんでした。', error);
    }
  }

  function speak(message) {
    if (!('speechSynthesis' in window)) return;
    try {
      window.speechSynthesis.cancel();
      var voice = new SpeechSynthesisUtterance(message);
      voice.lang = 'ja-JP';
      voice.rate = 0.88;
      voice.pitch = 1.18;
      window.speechSynthesis.speak(voice);
    } catch (error) {
      console.warn('ゲームの案内音声を再生できませんでした。', error);
    }
  }

  // 動作ごとの4コマ素材を切り替え、手足が欠けない連続モーションとして見せる。
  function setGirlMotion(motion, frame, animate) {
    girl.className = 'motion-' + motion + ' frame-' + frame;
    if (animate) girl.classList.add('sprite-animate');
    if (pointerId !== null) girl.classList.add('dragging');
  }

  function setProgress(index) {
    progressDots.forEach(function (dot, dotIndex) {
      dot.classList.toggle('done', dotIndex < index);
      dot.classList.toggle('now', dotIndex === index);
    });
  }

  function showMark(next) {
    phaseMark.hidden = false;
    playTone(660, 0.16, 'sine', 0.07);
    playTone(880, 0.22, 'sine', 0.07, 0.1);
    schedule(function () {
      phaseMark.hidden = true;
      next();
    }, 720);
  }

  function resetInput() {
    pointerId = null;
    girl.classList.remove('dragging');
  }

  function beginGame(selectedTheme) {
    clearTimers();
    window.cancelAnimationFrame(animationId);
    theme = selectedTheme || theme;
    phase = 0;
    playerX = 50;
    targetX = 50;
    safetyLocked = false;
    pausedAt = 0;
    resetInput();
    catchLayer.replaceChildren();
    shieldMark.classList.remove('show');
    room.className = 'theme-' + theme;
    document.documentElement.style.setProperty('--girl-x', '50%');
    document.documentElement.style.setProperty('--room-x', '0px');
    document.documentElement.style.setProperty('--room-tilt', '0deg');
    titleScreen.hidden = true;
    stageSelect.hidden = true;
    resultScreen.hidden = true;
    playScreen.hidden = false;
    playScreen.classList.remove('safety-phase');
    startBalance();
  }

  // 場面1: 指で左右へ支え、揺れの中心へ女の子を戻す。
  function startBalance() {
    phase = 0;
    phaseStartedAt = performance.now();
    setProgress(0);
    setGirlMotion('balance', 0, true);
    guide.className = '';
    guide.hidden = false;
    meter.hidden = false;
    speak('ゆらゆらするよ。ゆびで やさしく ささえてね');
    animationId = window.requestAnimationFrame(updateBalance);
  }

  function updateBalance(now) {
    if (phase !== 0) return;
    var elapsed = (now - phaseStartedAt) / 1000;
    var wobble = Math.sin(elapsed * 3.2) * 5.4 + Math.sin(elapsed * 5.7) * 1.8;
    targetX = 50 - wobble * 1.45;
    if (pointerId === null) playerX += (targetX - playerX) * 0.035;
    playerX = Math.max(18, Math.min(82, playerX));
    var error = playerX - targetX;
    var tilt = Math.max(-3.2, Math.min(3.2, wobble * 0.42 + error * 0.035));
    document.documentElement.style.setProperty('--girl-x', playerX + '%');
    document.documentElement.style.setProperty('--room-x', (wobble * 1.6) + 'px');
    document.documentElement.style.setProperty('--room-tilt', (wobble * 0.16) + 'deg');
    balanceBall.style.left = Math.max(4, Math.min(96, 50 + error)) + '%';
    girl.style.transform = 'translateX(-50%) rotate(' + tilt + 'deg)';
    if (elapsed >= 7) {
      phase = -1;
      resetInput();
      girl.style.transform = '';
      showMark(startCatch);
      return;
    }
    animationId = window.requestAnimationFrame(updateBalance);
  }

  // 場面2: 取り逃しても仲間が受け止め、必ず次へ進める。
  function startCatch() {
    phase = 1;
    setProgress(1);
    meter.hidden = true;
    guide.className = 'tap';
    guide.hidden = false;
    playerX = 50;
    document.documentElement.style.setProperty('--girl-x', '50%');
    document.documentElement.style.setProperty('--room-x', '0px');
    document.documentElement.style.setProperty('--room-tilt', '0deg');
    setGirlMotion('catch', 0, true);
    speak('おもちゃを タッチして うけとめよう');
    spawnFallingItem(0);
  }

  function spawnFallingItem(index) {
    if (phase !== 1) return;
    if (index >= 3) {
      showMark(startSafety);
      return;
    }
    var item = document.createElement('button');
    var itemKind = (index * 2 + (theme === 'sweets' ? 1 : theme === 'animal' ? 2 : 0)) % 6;
    item.type = 'button';
    item.className = 'falling-item item-' + itemKind;
    item.style.left = (14 + ((index * 29 + (theme === 'animal' ? 11 : 0)) % 58)) + '%';
    item.style.setProperty('--fall-time', (2.65 + index * 0.12) + 's');
    item.setAttribute('aria-label', 'おもちゃを うけとめる');
    item.addEventListener('pointerdown', function (event) {
      event.preventDefault();
      catchItem(item, true, index);
    }, { once: true });
    item.addEventListener('animationend', function (event) {
      if (event.animationName === 'item-fall') catchItem(item, false, index);
    }, { once: true });
    catchLayer.appendChild(item);
  }

  function catchItem(item, caught, index) {
    if (item.dataset.finished === 'yes' || phase !== 1) return;
    item.dataset.finished = 'yes';
    if (caught) {
      item.classList.add('caught');
      setGirlMotion('catch', 2, true);
      playTone(740, 0.15, 'sine', 0.07);
      playTone(980, 0.2, 'sine', 0.06, 0.09);
    } else {
      item.remove();
      var helper = document.createElement('span');
      helper.className = 'helper ' + (index % 2 ? 'right' : 'left');
      catchLayer.appendChild(helper);
      playTone(520, 0.19, 'triangle', 0.055);
      speak('だいじょうぶ。おともだちが うけとめたよ');
      schedule(function () { helper.remove(); }, 900);
    }
    schedule(function () {
      item.remove();
      spawnFallingItem(index + 1);
    }, caught ? 680 : 940);
  }

  // 場面3: 光る机の下へ動かすと、低い姿勢で頭を守る。
  function startSafety() {
    phase = 2;
    setProgress(2);
    guide.className = '';
    guide.hidden = false;
    playScreen.classList.add('safety-phase');
    playerX = 33;
    document.documentElement.style.setProperty('--girl-x', playerX + '%');
    setGirlMotion('safety', 0, true);
    speak('ひくくなって、つくえのしたへ。あたまを まもろう');
  }

  function lockSafetyPose() {
    if (safetyLocked || phase !== 2) return;
    safetyLocked = true;
    resetInput();
    guide.hidden = true;
    document.documentElement.style.setProperty('--girl-x', '69%');
    girl.style.bottom = '11%';
    setGirlMotion('safety', 3, false);
    shieldMark.classList.add('show');
    speak('そのまま まってね。あたまを まもれて じょうずだよ');
    playTone(620, 0.18, 'sine', 0.065);
    phaseStartedAt = performance.now();
    animationId = window.requestAnimationFrame(updateSafetyWait);
  }

  function updateSafetyWait(now) {
    if (phase !== 2 || !safetyLocked) return;
    var elapsed = (now - phaseStartedAt) / 1000;
    var strength = Math.max(0, 1 - elapsed / 3.4);
    var wobble = Math.sin(elapsed * 7.2) * 3.4 * strength;
    document.documentElement.style.setProperty('--room-x', wobble + 'px');
    document.documentElement.style.setProperty('--room-tilt', (wobble * 0.06) + 'deg');
    if (elapsed >= 3.5) {
      phase = -1;
      document.documentElement.style.setProperty('--room-x', '0px');
      document.documentElement.style.setProperty('--room-tilt', '0deg');
      showMark(finishGame);
      return;
    }
    animationId = window.requestAnimationFrame(updateSafetyWait);
  }

  function finishGame() {
    playScreen.hidden = true;
    resultScreen.hidden = false;
    girl.style.bottom = '';
    playScreen.classList.remove('safety-phase');
    speak('じょうずに あたまを まもれたね');
    playTone(660, 0.18, 'sine', 0.06);
    playTone(825, 0.18, 'sine', 0.06, 0.12);
    playTone(990, 0.28, 'sine', 0.06, 0.24);
  }

  function pointerPercentX(event) {
    var rect = playScreen.getBoundingClientRect();
    return ((event.clientX - rect.left) / Math.max(1, rect.width)) * 100;
  }

  playScreen.addEventListener('pointerdown', function (event) {
    if (phase !== 0 && phase !== 2) return;
    event.preventDefault();
    pointerId = event.pointerId;
    try {
      playScreen.setPointerCapture(event.pointerId);
    } catch (error) {
      // 指の捕捉に非対応でも、画面内の移動イベントだけで操作を続ける。
      console.warn('指の動きを画面内に保持できませんでした。', error);
    }
    playerX = Math.max(18, Math.min(82, pointerPercentX(event)));
    girl.classList.add('dragging');
    getAudioContext();
    if (phase === 2) setGirlMotion('safety', 0, true);
  });

  playScreen.addEventListener('pointermove', function (event) {
    if (pointerId !== event.pointerId || safetyLocked) return;
    event.preventDefault();
    playerX = Math.max(18, Math.min(82, pointerPercentX(event)));
    document.documentElement.style.setProperty('--girl-x', playerX + '%');
    if (phase === 2 && playerX >= 61) lockSafetyPose();
  });

  function releasePointer(event) {
    if (pointerId !== event.pointerId) return;
    resetInput();
  }

  playScreen.addEventListener('pointerup', releasePointer);
  playScreen.addEventListener('pointercancel', releasePointer);
  playScreen.addEventListener('lostpointercapture', function () { resetInput(); });

  document.getElementById('open-stages').addEventListener('click', function () {
    getAudioContext();
    titleScreen.hidden = true;
    stageSelect.hidden = false;
    speak('すきな おへやを えらんでね');
  });

  document.querySelectorAll('.stage-card').forEach(function (button) {
    button.addEventListener('click', function () { beginGame(button.dataset.theme); });
  });

  document.getElementById('again-button').addEventListener('click', function () { beginGame(theme); });
  document.getElementById('stages-button').addEventListener('click', function () {
    resultScreen.hidden = true;
    stageSelect.hidden = false;
    speak('すきな おへやを えらんでね');
  });

  document.addEventListener('visibilitychange', function () {
    if (document.hidden) {
      pausedAt = performance.now();
      window.cancelAnimationFrame(animationId);
      resetInput();
      if ('speechSynthesis' in window) window.speechSynthesis.cancel();
      return;
    }
    if (!pausedAt) return;
    // 中断していた時間を進行時間へ含めず、戻った直後に場面が飛ばないようにする。
    phaseStartedAt += performance.now() - pausedAt;
    pausedAt = 0;
    if (phase === 0) animationId = window.requestAnimationFrame(updateBalance);
    if (phase === 2 && safetyLocked) animationId = window.requestAnimationFrame(updateSafetyWait);
    if (phase === 0 || phase === 2) speak('つづきから あそべるよ');
  });

  // ローカル画面確認だけで各場面を直接表示できるようにする。本番URLでは動作しない。
  var previewPhase = new URLSearchParams(window.location.search).get('preview');
  if ((window.location.hostname === '127.0.0.1' || window.location.hostname === 'localhost') && previewPhase) {
    if (previewPhase === 'select') {
      titleScreen.hidden = true;
      stageSelect.hidden = false;
    } else {
      beginGame(new URLSearchParams(window.location.search).get('theme') || 'toy');
    }
    if (previewPhase !== 'balance' && previewPhase !== 'select') {
      window.cancelAnimationFrame(animationId);
      phase = -1;
      if (previewPhase === 'catch') startCatch();
      if (previewPhase === 'safety') startSafety();
      if (previewPhase === 'protected') {
        startSafety();
        lockSafetyPose();
      }
      if (previewPhase === 'result') finishGame();
    }
  }
}());

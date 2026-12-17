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
  var lastFrameAt = 0;
  var animationId = 0;
  var timers = [];
  var audioContext = null;
  var pausedAt = 0;
  var balanceStrength = 0.82;
  var balanceTouched = false;
  var balanceFailures = 0;
  var activeCatch = null;
  var catchFailures = 0;
  var catchGirlPose = -1;
  var safetyLocked = false;
  var roomEntry = new URLSearchParams(location.search);
  var fromGirlRoom = roomEntry.get('from') === 'girl-room' && parent !== window;
  var roomMuted = fromGirlRoom && roomEntry.get('quiet') === '1';
  if (fromGirlRoom) {
    var home = document.getElementById('yurayura-home');
    // 絵の入口を押して来たときは、タイトルを繰り返さず部屋を選べるようにする。
    titleScreen.hidden = true;
    stageSelect.hidden = false;
    home.setAttribute('aria-label', 'おへやにもどる');
    home.addEventListener('click', function (event) {
      event.preventDefault();
      if ('speechSynthesis' in window) window.speechSynthesis.cancel();
      window.parent.postMessage('close-wobble', location.origin);
    });
    window.addEventListener('message', function (event) {
      if (event.origin !== location.origin || event.source !== parent || event.data?.type !== 'girl-room-sound') return;
      roomMuted = Boolean(event.data.muted);
      if (roomMuted && 'speechSynthesis' in window) window.speechSynthesis.cancel();
      if (!audioContext) return;
      if (roomMuted) audioContext.suspend().catch(function () {});
      else audioContext.resume().catch(function () {});
    });
  }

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
    if (roomMuted) return null;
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
    if (roomMuted || !('speechSynthesis' in window)) return;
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

  // 動作ごとの4コマ素材を切り替え、場面に不要な姿勢を混ぜない。
  function setGirlMotion(motion, frame, animationClass) {
    girl.className = 'motion-' + motion + ' frame-' + frame;
    if (animationClass) girl.classList.add(animationClass);
    if (pointerId !== null) girl.classList.add('dragging');
  }

  function setProgress(index) {
    progressDots.forEach(function (dot, dotIndex) {
      dot.classList.toggle('done', dotIndex < index);
      dot.classList.toggle('now', dotIndex === index);
    });
  }

  function showMark(next, retry, duration) {
    phaseMark.className = retry ? 'retry' : '';
    phaseMark.hidden = false;
    if (retry) {
      playTone(360, 0.17, 'triangle', 0.055);
    } else {
      playTone(660, 0.16, 'sine', 0.07);
      playTone(880, 0.22, 'sine', 0.07, 0.1);
    }
    schedule(function () {
      phaseMark.hidden = true;
      phaseMark.className = '';
      next();
    }, duration || 720);
  }

  function resetInput() {
    pointerId = null;
    girl.classList.remove('dragging');
  }

  function setPlayerX(value) {
    playerX = Math.max(18, Math.min(82, value));
    document.documentElement.style.setProperty('--girl-x', playerX + '%');
  }

  function beginGame(selectedTheme) {
    clearTimers();
    window.cancelAnimationFrame(animationId);
    theme = selectedTheme || theme;
    phase = 0;
    playerX = 50;
    targetX = 50;
    balanceFailures = 0;
    catchFailures = 0;
    activeCatch = null;
    safetyLocked = false;
    pausedAt = 0;
    lastFrameAt = 0;
    resetInput();
    catchLayer.replaceChildren();
    shieldMark.classList.remove('show');
    room.className = 'theme-' + theme;
    document.documentElement.style.setProperty('--girl-x', '50%');
    document.documentElement.style.setProperty('--room-x', '0px');
    document.documentElement.style.setProperty('--room-tilt', '0deg');
    girl.style.bottom = '';
    girl.style.transform = '';
    titleScreen.hidden = true;
    stageSelect.hidden = true;
    resultScreen.hidden = true;
    playScreen.hidden = false;
    playScreen.classList.remove('safety-phase');
    startBalance();
  }

  // 場面1: 触らないと安定度が下がり、転んでから同じ場面をやり直す。
  function startBalance() {
    phase = 0;
    phaseStartedAt = performance.now();
    lastFrameAt = 0;
    balanceStrength = balanceFailures >= 2 ? 1 : 0.82;
    balanceTouched = false;
    setPlayerX(50);
    setProgress(0);
    setGirlMotion('balance', 0, 'sprite-animate');
    guide.className = '';
    guide.hidden = false;
    meter.hidden = false;
    balanceBall.style.backgroundColor = '#f8b94e';
    speak('ゆらゆらするよ。ゆびで まんなかに ささえてね');
    animationId = window.requestAnimationFrame(updateBalance);
  }

  function updateBalance(now) {
    if (phase !== 0) return;
    var elapsed = (now - phaseStartedAt) / 1000;
    var delta = lastFrameAt ? Math.min(0.05, (now - lastFrameAt) / 1000) : 0;
    var helpScale = balanceFailures >= 2 ? 0.82 : 1;
    var wobble = (Math.sin(elapsed * 3.05) * 6.1 + Math.sin(elapsed * 5.4) * 2.1) * helpScale;
    targetX = 50 - wobble * 1.65;
    var error = playerX - targetX;

    if (elapsed > 0.7) {
      if (pointerId !== null && Math.abs(error) <= 13.5) {
        balanceStrength += delta * 0.34;
      } else {
        balanceStrength -= delta * (pointerId === null ? 0.38 : 0.62);
      }
    }
    balanceStrength = Math.max(0, Math.min(1, balanceStrength));

    var tilt = Math.max(-8, Math.min(8, wobble * 0.52 + error * 0.13));
    document.documentElement.style.setProperty('--room-x', (wobble * 1.5) + 'px');
    document.documentElement.style.setProperty('--room-tilt', (wobble * 0.15) + 'deg');
    balanceBall.style.left = Math.max(4, Math.min(96, 50 + error * 1.35)) + '%';
    balanceBall.style.backgroundColor = balanceStrength < 0.27 ? '#f08b73' : '#f8b94e';
    girl.style.transform = 'translateX(-50%) rotate(' + tilt + 'deg)';

    if (balanceStrength <= 0 && elapsed > 1.2) {
      failBalance();
      return;
    }
    var goalTime = balanceFailures >= 2 ? 5.5 : 6.4;
    if (elapsed >= goalTime && balanceTouched) {
      phase = -1;
      resetInput();
      girl.style.transform = '';
      document.documentElement.style.setProperty('--room-x', '0px');
      document.documentElement.style.setProperty('--room-tilt', '0deg');
      showMark(startCatch, false, 760);
      return;
    }
    lastFrameAt = now;
    animationId = window.requestAnimationFrame(updateBalance);
  }

  function failBalance() {
    if (phase !== 0) return;
    phase = -1;
    balanceFailures += 1;
    window.cancelAnimationFrame(animationId);
    resetInput();
    girl.style.transform = '';
    document.documentElement.style.setProperty('--room-x', '0px');
    document.documentElement.style.setProperty('--room-tilt', '0deg');
    setGirlMotion('fall', 0, 'sprite-once');
    speak('だいじょうぶ。もういっかい ささえてみよう');
    schedule(function () { showMark(startBalance, true, 720); }, 760);
  }

  function setCatchPose(frame) {
    if (catchGirlPose === frame) return;
    catchGirlPose = frame;
    setGirlMotion('catch', frame, null);
  }

  // 場面2: 落下物ではなく女の子を動かし、光る落下地点で受け止める。
  function startCatch() {
    phase = 1;
    setProgress(1);
    meter.hidden = true;
    guide.className = 'catch-guide';
    guide.hidden = false;
    setPlayerX(50);
    document.documentElement.style.setProperty('--room-x', '0px');
    document.documentElement.style.setProperty('--room-tilt', '0deg');
    catchGirlPose = -1;
    setCatchPose(0);
    speak('ひかる ところへ うごいて、おもちゃを うけとめよう');
    spawnFallingItem(0);
  }

  function catchSequence() {
    if (theme === 'sweets') return [{ blocks: true }, { atlas: 3 }, { atlas: 2 }];
    if (theme === 'animal') return [{ blocks: true }, { atlas: 4 }, { atlas: 0 }];
    return [{ blocks: true }, { atlas: 0 }, { atlas: 4 }];
  }

  function catchPositions() {
    if (theme === 'sweets') return [68, 27, 57];
    if (theme === 'animal') return [35, 70, 23];
    return [24, 71, 43];
  }

  function spawnFallingItem(index) {
    if (phase !== 1) return;
    if (index >= 3) {
      showMark(startSafety, false, 760);
      return;
    }
    // 次のおもちゃが落ちる前に、キャッチ後の喜び姿勢を待ち姿勢へ戻す。
    setCatchPose(0);
    catchLayer.replaceChildren();
    var definition = catchSequence()[index];
    var left = catchPositions()[index];
    var target = document.createElement('span');
    var item = document.createElement('span');
    target.className = 'catch-target';
    target.style.left = left + '%';
    item.className = 'falling-item';
    if (definition.blocks) {
      item.classList.add('blocks');
    } else {
      item.classList.add('item-' + definition.atlas);
    }
    item.style.left = left + '%';
    item.style.top = '-22%';
    item.setAttribute('aria-hidden', 'true');
    catchLayer.appendChild(target);
    catchLayer.appendChild(item);
    activeCatch = {
      index: index,
      item: item,
      target: target,
      left: left,
      startedAt: performance.now(),
      duration: 3500 + Math.min(2, catchFailures) * 450
    };
    lastFrameAt = 0;
    animationId = window.requestAnimationFrame(updateCatch);
  }

  function updateCatch(now) {
    if (phase !== 1 || !activeCatch) return;
    var progress = Math.min(1, (now - activeCatch.startedAt) / activeCatch.duration);
    var top = -22 + progress * 94;
    var distance = Math.abs(playerX - activeCatch.left);
    activeCatch.item.style.top = top + '%';
    activeCatch.item.style.transform = 'translateX(-50%) rotate(' + (progress * 14 - 5) + 'deg)';

    if (pointerId !== null && distance < 18 && progress > 0.43) setCatchPose(2);
    else if (pointerId !== null) setCatchPose(1);
    else setCatchPose(0);

    if (progress >= 0.63 && progress <= 0.96 && distance <= 14.5) {
      finishCatch(true);
      return;
    }
    if (progress >= 1) {
      finishCatch(false);
      return;
    }
    animationId = window.requestAnimationFrame(updateCatch);
  }

  function finishCatch(caught) {
    if (!activeCatch || phase !== 1) return;
    var current = activeCatch;
    activeCatch = null;
    resetInput();
    current.target.remove();
    if (caught) {
      catchFailures = 0;
      current.item.style.left = playerX + '%';
      current.item.classList.add('caught');
      setCatchPose(3);
      playTone(740, 0.15, 'sine', 0.07);
      playTone(980, 0.2, 'sine', 0.06, 0.09);
      speak('キャッチできたね');
      schedule(function () {
        current.item.remove();
        spawnFallingItem(current.index + 1);
      }, 780);
      return;
    }
    catchFailures += 1;
    current.item.classList.add('missed');
    setCatchPose(0);
    speak('おちる ところへ いって、もういっかい');
    showMark(function () {
      current.item.remove();
      spawnFallingItem(current.index);
    }, true, 720);
  }

  function showWorriedIdle() {
    setGirlMotion('worried', 0, 'worried-idle');
  }

  function showWorriedWalk() {
    setGirlMotion('worried', 2, 'worried-walk');
  }

  // 場面3: 移動前は不安な姿勢、机の下へ着いてから初めて頭を守る。
  function startSafety() {
    phase = 2;
    safetyLocked = false;
    setProgress(2);
    guide.className = '';
    guide.hidden = false;
    playScreen.classList.add('safety-phase');
    setPlayerX(28);
    girl.style.bottom = '';
    showWorriedIdle();
    speak('ちょっと こわいね。ゆびで つくえのしたへ いこう');
  }

  function lockSafetyPose() {
    if (safetyLocked || phase !== 2) return;
    safetyLocked = true;
    resetInput();
    guide.hidden = true;
    // 横幅の狭い端末でも、頭を守る姿勢の手足が右端で切れない位置に収める。
    setPlayerX(62);
    girl.style.bottom = '11%';
    setGirlMotion('safety', 2, null);
    speak('あんぜんな ところに ついたよ');
    playTone(620, 0.18, 'sine', 0.065);
    schedule(function () {
      if (phase !== 2 || !safetyLocked) return;
      setGirlMotion('safety', 3, null);
      shieldMark.classList.add('show');
      speak('あたまを まもれたね。よかったね');
      phaseStartedAt = performance.now();
      animationId = window.requestAnimationFrame(updateSafetyWait);
    }, 430);
  }

  function updateSafetyWait(now) {
    if (phase !== 2 || !safetyLocked) return;
    var elapsed = (now - phaseStartedAt) / 1000;
    var strength = Math.max(0, 1 - elapsed / 3.1);
    var wobble = Math.sin(elapsed * 7.2) * 3.1 * strength;
    document.documentElement.style.setProperty('--room-x', wobble + 'px');
    document.documentElement.style.setProperty('--room-tilt', (wobble * 0.06) + 'deg');
    if (elapsed >= 3.2) {
      phase = -1;
      document.documentElement.style.setProperty('--room-x', '0px');
      document.documentElement.style.setProperty('--room-tilt', '0deg');
      showMark(finishGame, false, 760);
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
    if ((phase !== 0 && phase !== 1 && phase !== 2) || safetyLocked || pointerId !== null) return;
    event.preventDefault();
    pointerId = event.pointerId;
    try {
      playScreen.setPointerCapture(event.pointerId);
    } catch (error) {
      // 指の捕捉に非対応でも、画面内の移動イベントだけで操作を続ける。
      console.warn('指の動きを画面内に保持できませんでした。', error);
    }
    setPlayerX(pointerPercentX(event));
    girl.classList.add('dragging');
    getAudioContext();
    if (phase === 0) balanceTouched = true;
    if (phase === 1) setCatchPose(1);
    if (phase === 2) showWorriedWalk();
  });

  playScreen.addEventListener('pointermove', function (event) {
    if (pointerId !== event.pointerId || safetyLocked) return;
    event.preventDefault();
    setPlayerX(pointerPercentX(event));
    if (phase === 0) balanceTouched = true;
    if (phase === 2 && playerX >= 61) lockSafetyPose();
  });

  function releasePointer(event) {
    if (pointerId !== event.pointerId) return;
    resetInput();
    if (phase === 1 && activeCatch) setCatchPose(0);
    if (phase === 2 && !safetyLocked) showWorriedIdle();
  }

  playScreen.addEventListener('pointerup', releasePointer);
  playScreen.addEventListener('pointercancel', releasePointer);
  playScreen.addEventListener('lostpointercapture', function () {
    resetInput();
    if (phase === 1 && activeCatch) setCatchPose(0);
    if (phase === 2 && !safetyLocked) showWorriedIdle();
  });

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
    var pausedDuration = performance.now() - pausedAt;
    phaseStartedAt += pausedDuration;
    if (activeCatch) activeCatch.startedAt += pausedDuration;
    pausedAt = 0;
    lastFrameAt = 0;
    if (phase === 0) animationId = window.requestAnimationFrame(updateBalance);
    if (phase === 1 && activeCatch) animationId = window.requestAnimationFrame(updateCatch);
    if (phase === 2 && safetyLocked && phaseStartedAt) animationId = window.requestAnimationFrame(updateSafetyWait);
    if (phase === 2 && !safetyLocked) showWorriedIdle();
    if (phase === 0 || phase === 1 || phase === 2) speak('つづきから あそべるよ');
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
      if (previewPhase === 'fall') {
        setGirlMotion('fall', 0, 'sprite-once');
        phaseMark.className = 'retry';
        phaseMark.hidden = false;
      }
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

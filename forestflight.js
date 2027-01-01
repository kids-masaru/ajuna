(() => {
  'use strict';

  const canvas = document.getElementById('game-canvas');
  const context = canvas.getContext('2d', { alpha: false });
  const startScreen = document.getElementById('start-screen');
  const playScreen = document.getElementById('play-screen');
  const resultScreen = document.getElementById('result-screen');
  const stageFlash = document.getElementById('stage-flash');
  const startButton = document.getElementById('start-btn');
  const againButton = document.getElementById('again-btn');
  const landscapeButton = document.getElementById('landscape-btn');
  const stageDots = [...document.querySelectorAll('.stage-dot')];
  const seedMarks = [...document.querySelectorAll('.seed-mini')];
  const friendButtons = [...document.querySelectorAll('.friend-face')];

  const images = {
    scenes: loadImage('forestflight_scenes.png', '背景画像'),
    friends: loadImage('forestflight_characters.png', '森の仲間画像'),
    friendStrip: loadImage('forestflight_friends_v2.png', '森の仲間専用画像'),
    girl: loadImage('forestflight_girl_motion_v2.png', '女の子の動き画像'),
    top: loadImage('forestflight_spin_v2.png', 'コマの動き画像'),
    topSpin: loadImage('forestflight_spin_horizontal_v4.webp', 'コマの横回転画像'),
    effects: loadImage('forestflight_effects_v2.png', '演出画像')
  };

  // 飛行の進行に合わせ、森の仲間を1匹ずつ見つけられるようにする。
  const FRIEND_PLAN = [
    { at: .16, column: 0, y: .28, label: 'りすさん' },
    { at: .42, column: 1, y: .68, label: 'とりさん' },
    { at: .67, column: 2, y: .26, label: 'うさぎさん' }
  ];
  // 生成素材は鳥の翼幅が広いため、等分ではなく各キャラクターの実際の範囲を切り出す。
  const FRIEND_CROPS = [
    { x: 0, width: .32 },
    { x: .32, width: .41 },
    { x: .73, width: .27 }
  ];

  // 女の子の各ポーズの「頭のまん中(x)」と「体のいちばん下(y)」。300pxのコマの中での位置。
  // 元の絵はポーズごとに位置がずれているので、ここを基準に描いて、ポーズが変わっても体が飛ばないようにする。
  const GIRL_ANCHORS = [
    [[152.5, 250], [145, 254], [138, 253]],
    [[152.5, 231], [124.5, 238], [126, 225]],
    [[170.5, 219], [137.5, 221], [125, 235]]
  ];
  // 止まっているコマ・よろけるコマの絵の「左右のまん中(x)」と「先っぽ(y)」。
  const STILL_TOP_ANCHORS = [
    [[174.5, 258], [151, 260], [125, 261]],
    [[167.5, 220], [136, 221], [122, 231]]
  ];
  // 回るコマ（v4）は全コマの軸と先っぽをそろえてある。先っぽと、女の子が座る面の高さ（コマの大きさに対する割合）。
  const TOP_TIP = 296 / 300;
  const TOP_SEAT = 152 / 300;
  const TAKEOFF_TIME = 3.1;
  // 確認用：アドレスに ?start=takeoff か ?start=landing を付けると、その場面から始められる。
  const qaStart = new URLSearchParams(window.location.search).get('start');

  // 3つの遊びを1本のアニメーションループでつなぎ、画面遷移時の読み込み待ちをなくす。
  const state = {
    width: 960,
    height: 440,
    ratio: 1,
    phase: 'ready',
    phaseTime: 0,
    lastFrame: 0,
    animationId: 0,
    spinValue: 0,
    spinFailures: 0,
    landingFailures: 0,
    outcome: '',
    pointerId: null,
    pointerHeld: false,
    player: { x: 480, y: 250, targetX: 480, targetY: 250, vx: 0, vy: 0, tilt: 0, radius: 34 },
    topPhase: 0,
    topRate: 11,
    cheerUntil: 0,
    wobbleAt: -9,
    trailAt: 0,
    landingFrom: { x: 0, y: 0 },
    landingAt: { x: 0, y: 0, approach: 0 },
    entities: [],
    particles: [],
    collected: 0,
    spawnAt: 0,
    hazardAt: 0,
    friendIndex: 0,
    shieldUntil: 0,
    flightProgress: 0,
    landingProgress: 0,
    flashUntil: 0,
    audio: null
  };

  function loadImage(source, label) {
    const image = new Image();
    image.src = source;
    image.addEventListener('error', error => {
      console.warn(`${label}を読み込めませんでした。色と図形でゲームを続けます。`, error);
    });
    return image;
  }

  async function forceLandscape() {
    document.body.classList.add('forced-landscape');
    prepareAudio();
    // Androidの全画面終了案内が操作を長時間ふさぐため、全画面APIは使わない。
    // 向き固定が使えないブラウザでも、forced-landscapeのCSS回転で直ちに遊べる。
    try {
      if (screen.orientation && screen.orientation.lock) await screen.orientation.lock('landscape');
    } catch (error) {
      console.warn('端末の向きを固定できないため、画面内で横向きにします。', error);
    }
    setTimeout(resizeCanvas, 350);
  }

  function prepareAudio() {
    if (state.audio) return;
    try {
      const AudioContextClass = window.AudioContext || window.webkitAudioContext;
      if (AudioContextClass) state.audio = new AudioContextClass();
    } catch (error) {
      console.warn('効果音を準備できませんでしたが、ゲームは続けられます。', error);
    }
  }

  function playTone(frequency, duration = .18, type = 'sine', volume = .12) {
    if (!state.audio) return;
    try {
      const oscillator = state.audio.createOscillator();
      const gain = state.audio.createGain();
      oscillator.type = type;
      oscillator.frequency.value = frequency;
      gain.gain.setValueAtTime(.001, state.audio.currentTime);
      gain.gain.exponentialRampToValueAtTime(volume, state.audio.currentTime + .02);
      gain.gain.exponentialRampToValueAtTime(.001, state.audio.currentTime + duration);
      oscillator.connect(gain).connect(state.audio.destination);
      oscillator.start();
      oscillator.stop(state.audio.currentTime + duration + .03);
    } catch (error) {
      console.warn('効果音を鳴らせませんでした。', error);
    }
  }

  function speak(text) {
    if (!('speechSynthesis' in window)) return;
    try {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = 'ja-JP';
      utterance.rate = .9;
      utterance.pitch = 1.12;
      window.speechSynthesis.speak(utterance);
    } catch (error) {
      console.warn('読み上げを開始できませんでした。', error);
    }
  }

  function resizeCanvas() {
    const rect = canvas.getBoundingClientRect();
    state.ratio = Math.min(window.devicePixelRatio || 1, 2);
    // CSSで90度回転した時も、描画座標は回転前の横長サイズを使う。
    state.width = Math.max(1, canvas.clientWidth || rect.width);
    state.height = Math.max(1, canvas.clientHeight || rect.height);
    canvas.width = Math.round(state.width * state.ratio);
    canvas.height = Math.round(state.height * state.ratio);
    context.setTransform(state.ratio, 0, 0, state.ratio, 0, 0);
    if (state.phase === 'flight') clampPlayer();
  }

  function setHud(step) {
    stageDots.forEach((dot, index) => {
      dot.classList.toggle('done', index < step);
      dot.classList.toggle('now', index === step);
    });
    seedMarks.forEach((mark, index) => mark.classList.toggle('got', index < Math.min(3, state.collected)));
  }

  function showFlash(success) {
    stageFlash.classList.toggle('fail', !success);
    stageFlash.hidden = false;
    state.flashUntil = performance.now() + (success ? 680 : 540);
  }

  function hideFlashWhenReady(now) {
    if (!stageFlash.hidden && now >= state.flashUntil) stageFlash.hidden = true;
  }

  function startGame() {
    prepareAudio();
    if (state.audio && state.audio.state === 'suspended') {
      state.audio.resume().catch(error => console.warn('効果音を再開できませんでした。', error));
    }
    startScreen.hidden = true;
    resultScreen.hidden = true;
    playScreen.hidden = false;
    stageFlash.hidden = true;
    resizeCanvas();
    state.spinFailures = 0;
    state.landingFailures = 0;
    state.collected = 0;
    state.lastFrame = 0;
    if (qaStart === 'takeoff') beginTakeoff();
    else if (qaStart === 'landing') { beginFlight(); state.phaseTime = 25.5; state.spawnAt = 99; state.hazardAt = 99; state.friendIndex = 9; }
    else beginSpin();
    cancelAnimationFrame(state.animationId);
    state.animationId = requestAnimationFrame(frame);
  }

  function beginSpin() {
    state.phase = 'spin';
    state.phaseTime = 0;
    state.outcome = '';
    state.spinValue = 0;
    setHud(0);
    speak('ひかる ところで タッチ！');
  }

  function spinWindow() {
    // 2回失敗した後は成功帯を広げ、遊びを止めず自然に先へ進めるようにする。
    return state.spinFailures >= 2 ? { start: .18, end: .84 } : { start: .28, end: .76 };
  }

  function judgeSpin() {
    if (state.phase !== 'spin') return;
    const window = spinWindow();
    state.phase = 'spinResult';
    state.phaseTime = 0;
    if (state.spinValue < window.start) state.outcome = 'weak';
    else if (state.spinValue > window.end) state.outcome = 'strong';
    else state.outcome = 'good';

    if (state.outcome === 'good') {
      showFlash(true);
      playTone(620, .2);
      setTimeout(() => playTone(860, .24), 110);
      speak('いい かいてん！');
      return;
    }
    state.spinFailures += 1;
    showFlash(false);
    playTone(state.outcome === 'weak' ? 210 : 160, .28, 'triangle');
    speak(state.outcome === 'weak' ? 'もう いっかい！' : 'おしい！ もう いっかい！');
  }

  function beginTakeoff() {
    state.phase = 'takeoff';
    state.phaseTime = 0;
    state.outcome = '';
    setHud(1);
    speak('そらへ しゅっぱつ！');
  }

  function beginFlight() {
    state.phase = 'flight';
    state.phaseTime = 0;
    state.flightProgress = 0;
    state.entities = [];
    state.particles = [];
    state.spawnAt = .7;
    state.hazardAt = 1.8;
    state.friendIndex = 0;
    state.shieldUntil = 0;
    // 飛び立った場所からそのまま続けて、ふわっと左の定位置へ流れていく（場面が変わっても、こまが飛ばない）。
    const from = takeoffEnd();
    Object.assign(state.player, { x: from.x, y: from.y, targetX: state.width * .28, targetY: state.height * .52, vx: -60, vy: 0, tilt: 0 });
    state.trailAt = 0;
    state.wobbleAt = -9;
  }

  function beginLanding() {
    state.phase = 'landing';
    state.phaseTime = 0;
    state.landingProgress = 0;
    state.pointerHeld = false;
    state.pointerId = null;
    state.entities = [];
    state.landingFrom = { x: state.player.x, y: state.player.y };
    setHud(2);
    speak('ひかる ところで タッチ！');
  }

  function landingWindow() {
    // 回転と同じ救済を着地にも用意し、失敗の連続で嫌にならない難易度にする。
    return state.landingFailures >= 2 ? .16 : .11;
  }

  function judgeLanding(forcedLate = false) {
    if (state.phase !== 'landing') return;
    const targetProgress = .69;
    const difference = state.landingProgress - targetProgress;
    state.landingAt = landingPose(state.landingProgress);
    state.landingAt.approach = Math.min(1, Math.max(0, state.landingProgress));
    state.phase = 'landingResult';
    state.phaseTime = 0;
    if (!forcedLate && Math.abs(difference) <= landingWindow()) state.outcome = 'good';
    else state.outcome = difference < 0 ? 'early' : 'late';

    if (state.outcome === 'good') {
      showFlash(true);
      playTone(660, .2);
      setTimeout(() => playTone(940, .3), 130);
      speak('ぴったり！');
      return;
    }
    state.landingFailures += 1;
    showFlash(false);
    playTone(state.outcome === 'early' ? 230 : 170, .28, 'triangle');
    speak('おしい！ もう いっかい！');
  }

  function finishGame() {
    state.phase = 'finished';
    playScreen.hidden = true;
    resultScreen.hidden = false;
    speak('ついた！ もりの なかまが まっていたよ！');
  }

  function update(delta, now) {
    state.phaseTime += delta;
    updateParticles(delta);

    if (state.phase === 'spin') {
      // 4歳児が目で追って押せる速さにし、成功帯も十分な幅を持たせる。
      state.spinValue = .5 + Math.sin(state.phaseTime * 2.65 - Math.PI / 2) * .5;
      return;
    }
    if (state.phase === 'spinResult') {
      if (state.phaseTime > (state.outcome === 'good' ? 1.55 : 1.3)) {
        if (state.outcome === 'good') beginTakeoff(); else beginSpin();
      }
      return;
    }
    if (state.phase === 'takeoff') {
      if (state.phaseTime > TAKEOFF_TIME) beginFlight();
      return;
    }
    if (state.phase === 'flight') {
      // 約27秒で景色が進むため、以前のゆっくりした待ち時間を作らずテンポを保つ。
      state.flightProgress = Math.min(1, state.phaseTime / 27);
      updatePlayer(delta);
      updateFlightEntities(delta, now);
      if (state.phaseTime >= state.spawnAt) {
        spawnSeed();
        state.spawnAt += 2.7;
      }
      if (state.phaseTime >= state.hazardAt) {
        spawnCloud();
        state.hazardAt += 3.4;
      }
      while (state.friendIndex < FRIEND_PLAN.length && state.flightProgress >= FRIEND_PLAN[state.friendIndex].at) {
        spawnFriend(FRIEND_PLAN[state.friendIndex]);
        state.friendIndex += 1;
      }
      if (state.flightProgress >= 1) beginLanding();
      return;
    }
    if (state.phase === 'landing') {
      state.landingProgress = Math.min(1.12, state.phaseTime / 3.6);
      if (state.landingProgress >= 1.08) judgeLanding(true);
      return;
    }
    if (state.phase === 'landingResult') {
      // 着地失敗時は飛行をやり直さず、着地場面だけを短く再挑戦できるようにする。
      if (state.outcome === 'good' && state.phaseTime > 2.9) finishGame();
      else if (state.outcome !== 'good' && state.phaseTime > 1.7) { state.player.x = state.width * .2; state.player.y = state.height * .4; beginLanding(); }
    }
  }

  function updatePlayer(delta) {
    const player = state.player;
    // ばねで引っぱられるように指を追う。少し行きすぎて ふわっと戻るので、空に浮かんだこまに乗っている重さが出る。
    const stiffness = state.pointerHeld ? 46 : 13;
    const damping = state.pointerHeld ? 11 : 6.5;
    player.vx += ((player.targetX - player.x) * stiffness - player.vx * damping) * delta;
    player.vy += ((player.targetY - player.y) * stiffness - player.vy * damping) * delta;
    player.x += player.vx * delta;
    player.y += player.vy * delta;
    // 進む向きへ、こまと女の子がいっしょに傾く。
    const lean = Math.max(-.2, Math.min(.2, player.vx / 1500 + player.vy / 5200));
    player.tilt += (lean - player.tilt) * Math.min(1, delta * 7);
    clampPlayer();
    // こまの先から、光のつぶを後ろへ流す。
    if (state.phaseTime >= state.trailAt) {
      state.trailAt = state.phaseTime + .07;
      const size = riderSizes();
      state.particles.push({
        x: player.x - 10 + Math.random() * 20, y: player.y + size.top * .42, vx: -170 - Math.random() * 90, vy: -20 + Math.random() * 40,
        life: .45 + Math.random() * .25, rotation: Math.random() * 6, color: Math.random() < .5 ? '#fff4a8' : '#c9f3b4'
      });
    }
  }

  function clampPlayer() {
    const player = state.player;
    const size = riderSizes();
    // こまの先っぽと女の子の頭が、画面の外へ出ない範囲にとどめる。
    const minX = 80, maxX = state.width - 80, minY = size.girl * .55, maxY = state.height - size.top * .62;
    if (player.x < minX) { player.x = minX; player.vx = Math.max(0, player.vx); }
    if (player.x > maxX) { player.x = maxX; player.vx = Math.min(0, player.vx); }
    if (player.y < minY) { player.y = minY; player.vy = Math.max(0, player.vy); }
    if (player.y > maxY) { player.y = maxY; player.vy = Math.min(0, player.vy); }
  }

  function spawnSeed() {
    state.entities.push({ type: 'seed', x: state.width + 70, y: state.height * (.2 + Math.random() * .57), vx: -(250 + Math.random() * 40), radius: 24, spin: 0 });
  }

  function spawnCloud() {
    state.entities.push({ type: 'cloud', x: state.width + 100, y: state.height * (.18 + Math.random() * .62), vx: -(215 + Math.random() * 35), radius: 46, phase: Math.random() * 6 });
  }

  function spawnFriend(plan) {
    state.entities.push({
      type: 'friend',
      x: state.width + 90,
      y: state.height * plan.y,
      vx: -(92 + plan.column * 7),
      radius: 48,
      phase: Math.random() * 6,
      column: plan.column,
      label: plan.label,
      popUntil: 0
    });
  }

  function updateFlightEntities(delta, now) {
    state.entities.forEach(entity => {
      entity.x += entity.vx * delta;
      entity.spin = (entity.spin || 0) + delta * 3;
      if (entity.type === 'friend') {
        if (entity.x < -130) entity.dead = true;
        return;
      }
      const hitDistance = state.player.radius + entity.radius * (entity.type === 'seed' ? .66 : .78);
      if (Math.hypot(state.player.x - entity.x, state.player.y - entity.y) < hitDistance) {
        if (entity.type === 'seed') collectSeed(entity);
        else hitCloud(entity, now);
      }
      if (entity.x < -130) entity.dead = true;
    });
    state.entities = state.entities.filter(entity => !entity.dead);
  }

  function collectSeed(entity) {
    entity.dead = true;
    state.collected += 1;
    scatter(entity.x, entity.y, '#ffe369', 16);
    setHud(1);
    state.cheerUntil = state.phaseTime + .8;
    playTone(900 + Math.min(state.collected, 6) * 35, .17);
  }

  function hitCloud(entity, now) {
    if (now < state.shieldUntil) return;
    entity.dead = true;
    state.shieldUntil = now + 1700;
    // ぱっと場所を変えず、後ろへ押されて ぐらっと揺れる。
    state.player.vx -= 430;
    state.player.targetX = Math.max(80, state.player.targetX - 90);
    state.wobbleAt = state.phaseTime;
    scatter(state.player.x, state.player.y, '#b9efff', 20);
    playTone(185, .25, 'triangle');
    try {
      if (navigator.vibrate) navigator.vibrate(55);
    } catch (error) {
      console.warn('端末を振動させられませんでしたが、ゲームは続けられます。', error);
    }
  }

  function scatter(x, y, color, count) {
    for (let index = 0; index < count; index += 1) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 55 + Math.random() * 130;
      state.particles.push({ x, y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed, life: .8 + Math.random() * .45, rotation: Math.random() * 6, color });
    }
  }

  function updateParticles(delta) {
    state.particles.forEach(particle => {
      particle.x += particle.vx * delta;
      particle.y += particle.vy * delta;
      particle.vy += 55 * delta;
      particle.rotation += delta * 5;
      particle.life -= delta;
    });
    state.particles = state.particles.filter(particle => particle.life > 0);
  }

  function drawBackground(sceneIndex, focalPoint = .52, cropScale = .94, horizontalPan = 0) {
    if (!images.scenes.complete || !images.scenes.naturalWidth) {
      context.fillStyle = sceneIndex === 1 ? '#6597dc' : '#a9e5ef';
      context.fillRect(0, 0, state.width, state.height);
      return;
    }
    const panelWidth = images.scenes.naturalWidth / 3;
    const desiredAspect = state.width / state.height;
    // アトラス境界を少し内側へ寄せ、隣の場面が細く見えるのを防ぐ。
    const safePanelWidth = panelWidth * cropScale;
    let sourceHeight = Math.min(safePanelWidth / desiredAspect, images.scenes.naturalHeight);
    let sourceWidth = sourceHeight * desiredAspect;
    const horizontalRoom = Math.max(0, panelWidth - sourceWidth);
    const safePan = Math.max(-1, Math.min(1, horizontalPan));
    // パネルの範囲内で切り取り位置を動かし、背景自体が横へ流れるように見せる。
    const sourceX = sceneIndex * panelWidth + horizontalRoom / 2 + horizontalRoom / 2 * safePan;
    const sourceY = (images.scenes.naturalHeight - sourceHeight) * focalPoint;
    context.drawImage(images.scenes, sourceX, sourceY, sourceWidth, sourceHeight, 0, 0, state.width, state.height);
  }

  function drawCell(image, columns, rows, column, row, centerX, centerY, size, rotation = 0, alpha = 1) {
    if (!image.complete || !image.naturalWidth) return;
    const cellWidth = image.naturalWidth / columns;
    const cellHeight = image.naturalHeight / rows;
    context.save();
    context.globalAlpha = alpha;
    context.translate(centerX, centerY);
    context.rotate(rotation);
    context.drawImage(image, column * cellWidth, row * cellHeight, cellWidth, cellHeight, -size / 2, -size / 2, size, size);
    context.restore();
  }

  function clamp01(value) { return Math.max(0, Math.min(1, value)); }
  function ease(value) { const t = clamp01(value); return t * t * (3 - 2 * t); }
  function mix(from, to, amount) { return from + (to - from) * amount; }

  // 女の子を「頭のまん中・体のいちばん下」を基準に描く。size は1コマ（300px）を描く大きさ。
  function drawGirl(column, row, x, bottomY, size, rotation = 0, alpha = 1) {
    const image = images.girl;
    if (!image.complete || !image.naturalWidth) return;
    const cell = image.naturalWidth / 3;
    const scale = size / 300;
    const [anchorX, anchorY] = GIRL_ANCHORS[row][column];
    context.save();
    context.globalAlpha = alpha;
    context.translate(x, bottomY);
    context.rotate(rotation);
    // 下のコマの絵がはみ出している素材があるので、体のいちばん下までだけを切り出す。
    context.drawImage(image, column * cell, row * cell, cell, anchorY * cell / 300, -anchorX * scale, -anchorY * scale, size, anchorY * scale);
    context.restore();
  }

  // 止まっているコマ・よろけるコマを、先っぽを基準に描く。
  function drawStillTop(column, row, x, tipY, size, rotation = 0) {
    const image = images.top;
    if (!image.complete || !image.naturalWidth) return;
    const cellWidth = image.naturalWidth / 3;
    const cellHeight = image.naturalHeight / 2;
    const scale = size / 300;
    const [anchorX, anchorY] = STILL_TOP_ANCHORS[row][column];
    context.save();
    context.translate(x, tipY);
    context.rotate(rotation);
    context.drawImage(image, column * cellWidth, row * cellHeight, cellWidth, cellHeight, -anchorX * scale, -anchorY * scale, size, size);
    context.restore();
  }

  // 回るコマを、先っぽを基準に描く。6枚の絵を前後で重ねながら切り替えるので、かくかくせず なめらかに回って見える。
  function drawSpinTop(x, tipY, size, framesPerSecond = 11, alpha = 1, tilt = 0) {
    state.topRate = framesPerSecond;
    const image = images.topSpin;
    if (!image.complete || !image.naturalWidth) {
      // 新素材だけが読めない場合も、旧素材の直立コマを表示して遊びを続けられるようにする。
      drawStillTop(2, 0, x, tipY, size, tilt);
      return;
    }
    const cell = image.naturalWidth / 6;
    const index = Math.floor(state.topPhase) % 6;
    const blend = clamp01((state.topPhase - Math.floor(state.topPhase) - .35) / .65);
    context.save();
    context.translate(x, tipY);
    context.rotate(tilt);
    context.globalAlpha = alpha;
    context.drawImage(image, index * cell, 0, cell, image.naturalHeight, -size / 2, -size * TOP_TIP, size, size);
    if (blend > 0) {
      context.globalAlpha = alpha * blend;
      context.drawImage(image, ((index + 1) % 6) * cell, 0, cell, image.naturalHeight, -size / 2, -size * TOP_TIP, size, size);
    }
    context.restore();
  }

  // こまの下で回る風のうず。こまが風に乗って浮いていることが伝わる。
  function drawWhirl(x, y, size, strength) {
    const image = images.effects;
    if (strength <= 0 || !image.complete || !image.naturalWidth) return;
    const cellWidth = image.naturalWidth / 3;
    const cellHeight = image.naturalHeight / 2;
    context.save();
    context.globalAlpha = .55 * strength;
    context.translate(x, y);
    context.scale(1, .3);
    context.rotate(-state.phaseTime * 6);
    context.drawImage(image, cellWidth, 0, cellWidth, cellHeight, -size / 2, -size / 2, size, size);
    context.restore();
  }

  function riderSizes() {
    return { top: Math.min(230, state.height * .56), girl: Math.min(196, state.height * .48) };
  }

  // こまに乗った女の子をまとめて描く。x・y は全体のまん中。
  // こまを大きく、女の子をその上に座らせ、同じ傾き・同じゆれで動かすので「乗っている」ように見える。
  function drawRider(x, y, options = {}) {
    const size = riderSizes();
    const tilt = options.tilt || 0;
    const bob = Math.sin(state.phaseTime * 2.7) * 4 * (options.bob === undefined ? 1 : options.bob);
    const seatY = y + size.girl * .12 + bob + (options.dip || 0);
    const tipY = seatY + size.top * (TOP_TIP - TOP_SEAT);
    drawWhirl(x, tipY + 2, size.top * 1.05, options.whirl === undefined ? 1 : options.whirl);
    context.save();
    // こまのおなかのあたりを中心に、全体を傾ける。
    context.translate(x, seatY + size.top * .22);
    context.rotate(tilt);
    context.translate(-x, -(seatY + size.top * .22));
    drawSpinTop(x, tipY, size.top, options.rate || 13);
    const pose = options.pose === 'cheer' ? [2, 1] : options.pose === 'balance' ? [1, 2] : [1, 1];
    // 女の子はこまより少し大きく傾き、少し遅れて上下する（体をあずけている感じ）。
    const girlBob = Math.sin(state.phaseTime * 2.7 - .7) * 1.5 * (options.bob === undefined ? 1 : options.bob);
    drawGirl(pose[0], pose[1], x - size.girl * .05, seatY + size.girl * (pose[1] === 2 ? .1 : .075) + girlBob, size.girl, tilt * .45 + (options.lean || 0));
    context.restore();
  }

  // 飛び立ちの最後に、こまがいる場所（飛行はここから続ける）。
  function takeoffEnd() { return { x: state.width * .5, y: state.height * .4 }; }

  // 着地の場面で、進み具合に対するこまの場所。飛行の最後の場所から、なめらかに着地の道へ入る。
  function landingPose(progress) {
    const groundY = state.height * .72;
    const arc = Math.sin(Math.min(1, progress) * Math.PI);
    const pathX = state.width * (.68 + (progress - .69) * .87);
    const pathY = groundY - state.height * .17 - arc * state.height * .25;
    const join = ease(progress / .34);
    return { x: mix(state.landingFrom.x, pathX, join), y: mix(state.landingFrom.y, pathY, join) };
  }

  function drawSpinScene() {
    drawBackground(0, .66);
    const topX = state.width * .53;
    const groundY = state.height * .69;
    const girlSize = Math.min(230, state.height * .58);
    drawGirl(2, 0, state.width * .27, groundY + girlSize * .083, girlSize);

    const topSize = Math.min(190, state.height * .46);
    const tipY = groundY + topSize * .38;
    if (state.phase === 'spinResult' && state.outcome === 'good') {
      drawSpinTop(topX, tipY, topSize, 10);
    } else {
      let topColumn = 0;
      let topRow = 0;
      if (state.phase === 'spinResult' && state.outcome === 'weak') { topColumn = Math.floor(state.phaseTime * 7) % 2; topRow = 1; }
      if (state.phase === 'spinResult' && state.outcome === 'strong') { topColumn = 2; topRow = 1; }
      drawStillTop(topColumn, topRow, topX, tipY, topSize * 1.13);
    }
    if (state.phase === 'spin') drawTimingMeter(state.spinValue, spinWindow(), false);
  }

  function drawTimingMeter(value, window, landing) {
    const width = Math.min(state.width * .58, 560);
    const height = Math.max(34, Math.min(52, state.height * .11));
    const x = (state.width - width) / 2;
    const y = state.height - height - 18;
    context.save();
    context.fillStyle = 'rgba(255,255,255,.94)';
    roundRect(x - 9, y - 9, width + 18, height + 18, height * .7);
    context.fill();
    const gradient = context.createLinearGradient(x, 0, x + width, 0);
    gradient.addColorStop(0, '#8ed1ef');
    gradient.addColorStop(window.start, '#8ed1ef');
    gradient.addColorStop(window.start + .01, '#66d48e');
    gradient.addColorStop(window.end - .01, '#66d48e');
    gradient.addColorStop(window.end, '#f6ba61');
    gradient.addColorStop(1, '#ef846d');
    context.fillStyle = gradient;
    roundRect(x, y, width, height, height / 2);
    context.fill();
    const markerX = x + value * width;
    context.fillStyle = '#fff';
    context.shadowColor = 'rgba(43,78,59,.45)';
    context.shadowBlur = 9;
    context.beginPath();
    context.arc(markerX, y + height / 2, height * .43, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = landing ? '#29a9b5' : '#e8872e';
    context.beginPath();
    context.arc(markerX, y + height / 2, height * .24, 0, Math.PI * 2);
    context.fill();
    context.restore();
  }

  function roundRect(x, y, width, height, radius) {
    const safeRadius = Math.min(radius, width / 2, height / 2);
    context.beginPath();
    context.roundRect(x, y, width, height, safeRadius);
  }

  function drawTakeoff() {
    // 走る → しゃがむ → とびのる → こまが しずんで うける → いっしょに上がる、を切れ目なくつなぐ。
    const time = state.phaseTime;
    const size = riderSizes();
    const rise = ease((time - 2.05) / (TAKEOFF_TIME - 2.05));
    drawBackground(0, .66 - rise * .1);
    const groundY = state.height * .69;
    const smallTop = Math.min(190, state.height * .46);
    const grow = ease(time / 1.0);
    const topSize = mix(smallTop, size.top, grow);
    const hoverTipY = groundY + smallTop * .38 - grow * state.height * .07;
    const topX = state.width * (.53 + grow * .03);
    const hoverSeatY = hoverTipY - size.top * (TOP_TIP - TOP_SEAT);
    const hoverY = hoverSeatY - size.girl * .12;
    const bigGirl = Math.min(230, state.height * .58);
    const footY = groundY + bigGirl * .083;
    const runEndX = state.width * .41;
    const landTime = 1.85;

    if (time < landTime) {
      drawWhirl(topX, hoverTipY + 2, topSize * 1.05, grow);
      drawSpinTop(topX, hoverTipY, topSize, 11);
      if (time < 1) {
        const step = time * 9;
        const runX = mix(state.width * .27, runEndX, time / 1);
        drawGirl(Math.floor(step) % 2, 0, runX, footY - Math.abs(Math.sin(step * Math.PI)) * 5, bigGirl, .04);
      } else if (time < 1.25) {
        drawGirl(2, 0, runEndX, footY, bigGirl);
      } else {
        const jump = (time - 1.25) / (landTime - 1.25);
        const girlSize = mix(bigGirl, size.girl, ease(jump));
        const toY = hoverSeatY + size.girl * .075;
        const jumpX = mix(runEndX, topX - size.girl * .05, jump);
        const jumpY = mix(footY, toY, jump) - Math.sin(jump * Math.PI) * state.height * .2;
        drawGirl(0, 1, jumpX, jumpY, girlSize, -.18 * (1 - jump));
      }
      return;
    }
    // 乗った瞬間に こまが少ししずんで、ばねのように戻る。
    const since = time - landTime;
    const dip = 15 * Math.exp(-5 * since) * Math.sin(13 * since + .4);
    const end = takeoffEnd();
    if (rise > .15) drawSpeedLines(rise);
    drawRider(mix(topX, end.x, rise), mix(hoverY, end.y, rise), { dip, bob: ease(since / .6), tilt: -.07 * Math.sin(rise * Math.PI), pose: since > .45 ? 'cheer' : 'sit' });
    const fade = clamp01((time - (TAKEOFF_TIME - .32)) / .32);
    if (fade > 0) {
      context.fillStyle = `rgba(255,255,255,${fade * .9})`;
      context.fillRect(0, 0, state.width, state.height);
    }
  }

  function drawFlight(now) {
    const scene = state.flightProgress < .55 ? 1 : 2;
    if (scene === 1) {
      drawBackground(1, .5);
    } else {
      const treeApproach = Math.min(1, Math.max(0, (state.flightProgress - .55) / .45));
      // 木のうろの場面は、横流れと接近ズームを同時に進めて飛行感を出す。
      drawBackground(2, .58 + treeApproach * .04, .94 - treeApproach * .1, -.5 + treeApproach * .8);
    }
    drawParallax();
    drawSpeedLines(.75 + state.flightProgress * .25);
    state.entities.forEach(entity => {
      if (entity.type === 'seed') drawSeed(entity);
      else if (entity.type === 'friend') drawFriend(entity, now);
      else drawCloud(entity);
    });
    drawFlyingPlayer(now);
    // 飛び立ちの白い光から、ふわっと空の景色へ切り替える。
    const fade = 1 - clamp01(state.phaseTime / .45);
    if (fade > 0) {
      context.fillStyle = `rgba(255,255,255,${fade * .9})`;
      context.fillRect(0, 0, state.width, state.height);
    }
  }

  function drawParallax() {
    context.save();
    for (let index = 0; index < 5; index += 1) {
      const x = ((index * 240 - state.phaseTime * (80 + index * 9)) % (state.width + 300)) + 120;
      const y = 55 + (index % 3) * state.height * .27;
      context.fillStyle = `rgba(255,255,255,${.08 + index * .018})`;
      context.beginPath();
      context.ellipse(x, y, 105, 22, -.08, 0, Math.PI * 2);
      context.fill();
    }
    context.restore();
  }

  function drawSpeedLines(strength) {
    context.save();
    context.lineCap = 'round';
    for (let index = 0; index < 18; index += 1) {
      const seed = (index * 83.17) % 997;
      const x = (state.width + 190 - ((state.phaseTime * (430 + seed % 160) + seed * 13) % (state.width + 300)));
      const y = 25 + ((seed * 7) % Math.max(40, state.height - 50));
      const length = 38 + seed % 95;
      context.strokeStyle = `rgba(255,255,255,${.16 + (seed % 20) / 100})`;
      context.lineWidth = 2 + (seed % 4);
      context.beginPath();
      context.moveTo(x, y);
      context.lineTo(x + length * strength, y);
      context.stroke();
    }
    context.restore();
  }

  function drawFlyingPlayer(now) {
    const player = state.player;
    const size = riderSizes();
    if (now < state.shieldUntil) {
      context.save();
      context.strokeStyle = 'rgba(183,249,255,.92)';
      context.lineWidth = 7;
      context.shadowColor = '#c6fbff';
      context.shadowBlur = 20;
      context.beginPath();
      context.arc(player.x, player.y + size.top * .08, size.top * .5 + Math.sin(now / 80) * 4, 0, Math.PI * 2);
      context.stroke();
      context.restore();
    }
    // 雲に当たったあとは、ぐらぐらっと揺れてから落ち着く。
    const sinceHit = state.phaseTime - state.wobbleAt;
    const wobble = sinceHit < 1.2 ? Math.sin(sinceHit * 21) * .2 * Math.exp(-3.6 * sinceHit) : 0;
    drawRider(player.x, player.y, { tilt: player.tilt + wobble, pose: state.phaseTime < state.cheerUntil ? 'cheer' : 'sit' });
  }

  function drawLanding() {
    const approach = Math.min(1, Math.max(0, state.landingProgress));
    // 飛行シーンの最終位置から連続して、木のうろへ近づいていく。
    drawBackground(2, .62 + approach * .04, .84 - approach * .1, .3 + approach * .5);
    const targetX = state.width * .68;
    const groundY = state.height * .72;
    const targetSize = Math.min(180, state.height * .45) * (1 + Math.sin(state.phaseTime * 5) * .05);
    drawCell(images.effects, 3, 2, 2, 1, targetX, groundY, targetSize, 0, .92);
    const pose = landingPose(state.landingProgress);
    const ahead = landingPose(state.landingProgress + .02);
    const tilt = Math.max(-.16, Math.min(.16, (ahead.y - pose.y) / Math.max(1, ahead.x - pose.x) * .3));
    drawRider(pose.x, pose.y, { tilt, pose: state.landingProgress < .45 ? 'cheer' : 'sit' });
    const windowSize = landingWindow();
    drawTimingMeter(state.landingProgress, { start: .69 - windowSize, end: .69 + windowSize }, true);
  }

  function drawLandingResult() {
    const size = riderSizes();
    const time = state.phaseTime;
    // 背景も、押したときの見え方から続けて近づける（景色が飛ばない）。
    const approach = mix(state.landingAt.approach || 0, 1, ease(time / .6));
    drawBackground(2, .62 + approach * .04, .84 - approach * .1, .3 + approach * .5);
    const targetX = state.width * .68;
    const groundY = state.height * .72;
    const groundTipY = groundY + size.top * .2;
    const groundSeatY = groundTipY - size.top * (TOP_TIP - TOP_SEAT);
    const groundCenterY = groundSeatY - size.girl * .12;
    const good = state.outcome === 'good';
    const early = state.outcome === 'early';
    const restX = good ? targetX : targetX + (early ? -state.width * .17 : state.width * .16);
    // 押した場所から着地の場所まで、すっと降りる（場所が ぱっと変わらない）。
    const descend = ease(time / .45);
    const x = mix(state.landingAt.x, restX, descend);
    const y = mix(state.landingAt.y, groundCenterY, descend);
    if (good) {
      drawCell(images.effects, 3, 2, 0, 0, targetX, groundY - 24, Math.min(240, state.height * .62), time * .4, .9 * descend);
      const slow = clamp01((time - .45) / 1.0);
      const rate = 12 * (1 - slow) * (1 - slow);
      if (time < 1.5) {
        // 回転がゆっくりになる間、女の子は手を広げてバランスを取る。
        const sway = Math.sin(time * 9) * .06 * (1 - slow);
        drawRider(x, y, { rate, whirl: 1 - slow, bob: 1 - descend, pose: time < .45 ? 'sit' : 'balance', lean: sway, dip: time < .45 ? 0 : 9 * Math.exp(-6 * (time - .45)) * Math.sin(14 * (time - .45)) });
        return;
      }
      drawSpinTop(targetX, groundTipY, size.top, 0);
      const bigGirl = Math.min(215, state.height * .53);
      const standX = targetX + size.top * .78;
      const standY = groundTipY + 6;
      if (time < 2.0) {
        // ぴょんと こまから とびおりる。
        const hop = (time - 1.5) / .5;
        drawGirl(0, 1, mix(targetX - size.girl * .05, standX, hop), mix(groundSeatY + size.girl * .075, standY, hop) - Math.sin(hop * Math.PI) * state.height * .13, mix(size.girl, bigGirl, hop), .1 * (1 - hop));
      } else {
        const cheer = Math.abs(Math.sin((time - 2.0) * 7)) * 7 * Math.exp(-2 * (time - 2.0));
        drawGirl(2, 2, standX, standY - cheer, bigGirl);
      }
      return;
    }
    if (time < .45) { drawRider(x, y, { bob: 1 - descend, tilt: early ? -.1 : .12 }); return; }
    const since = time - .45;
    if (!early) drawCell(images.effects, 3, 2, 1, 1, restX, groundY, Math.min(210, state.height * .53), 0, .9);
    drawStillTop(early ? Math.floor(since * 7) % 2 : 2, 1, restX, groundTipY, size.top * 1.13);
    drawGirl(1, 2, restX - (early ? 25 : -20), groundSeatY + size.girl * .1 + 8, size.girl, (early ? -.08 : .08) + Math.sin(since * 10) * .04 * Math.exp(-2 * since));
  }

  function drawSeed(entity) {
    drawCell(images.friends, 3, 2, 2, 0, entity.x, entity.y, 72, Math.sin(entity.spin) * .14);
  }

  function drawFriend(entity, now) {
    const bob = Math.sin(state.phaseTime * 3 + entity.phase) * 8;
    const popProgress = Math.max(0, (entity.popUntil - now) / 680);
    const popScale = 1 + Math.sin(popProgress * Math.PI) * .48;
    const baseSize = entity.column === 1 ? 118 : 108;
    if (popProgress > 0) {
      context.save();
      context.globalAlpha = popProgress * .65;
      context.fillStyle = '#fff3a5';
      context.beginPath();
      context.arc(entity.x, entity.y + bob, baseSize * .52 * popScale, 0, Math.PI * 2);
      context.fill();
      context.restore();
    }
    drawFriendSprite(entity.column, entity.x, entity.y + bob, baseSize * popScale, Math.sin(state.phaseTime * 2 + entity.phase) * .045);
  }

  function drawFriendSprite(column, centerX, centerY, height, rotation) {
    if (!images.friendStrip.complete || !images.friendStrip.naturalWidth) return;
    const crop = FRIEND_CROPS[column];
    const sourceX = images.friendStrip.naturalWidth * crop.x;
    const sourceWidth = images.friendStrip.naturalWidth * crop.width;
    const destinationWidth = height * sourceWidth / images.friendStrip.naturalHeight;
    context.save();
    context.translate(centerX, centerY);
    context.rotate(rotation);
    context.drawImage(images.friendStrip, sourceX, 0, sourceWidth, images.friendStrip.naturalHeight, -destinationWidth / 2, -height / 2, destinationWidth, height);
    context.restore();
  }

  function drawCloud(entity) {
    context.save();
    context.translate(entity.x, entity.y + Math.sin(state.phaseTime * 2 + entity.phase) * 5);
    context.fillStyle = 'rgba(247,252,255,.91)';
    context.shadowColor = 'rgba(57,80,118,.18)';
    context.shadowBlur = 12;
    context.beginPath();
    context.arc(-34, 8, entity.radius * .55, 0, Math.PI * 2);
    context.arc(0, -7, entity.radius * .78, 0, Math.PI * 2);
    context.arc(38, 9, entity.radius * .58, 0, Math.PI * 2);
    context.fill();
    context.restore();
  }

  function drawParticles() {
    state.particles.forEach(particle => {
      context.save();
      context.globalAlpha = Math.min(1, particle.life * 1.6);
      context.translate(particle.x, particle.y);
      context.rotate(particle.rotation);
      context.fillStyle = particle.color;
      context.beginPath();
      context.ellipse(0, 0, 9, 4, 0, 0, Math.PI * 2);
      context.fill();
      context.restore();
    });
  }

  function drawScene(now) {
    if (state.phase === 'spin' || state.phase === 'spinResult') drawSpinScene();
    else if (state.phase === 'takeoff') drawTakeoff();
    else if (state.phase === 'flight') drawFlight(now);
    else if (state.phase === 'landing') drawLanding();
    else if (state.phase === 'landingResult') drawLandingResult();
    drawParticles();
  }

  function frame(now) {
    const delta = state.lastFrame ? Math.min(.034, (now - state.lastFrame) / 1000) : 0;
    state.lastFrame = now;
    hideFlashWhenReady(now);
    // いまの場面を画面の部品にも書いておく（自動の確認で使う）。
    if (canvas.dataset.phase !== state.phase) canvas.dataset.phase = state.phase;
    // こまの回転は、場面ごとの速さを足し上げて進める（速さが変わっても絵が飛ばない）。
    state.topPhase += delta * state.topRate;
    update(delta, now);
    drawScene(now);
    if (state.phase !== 'finished') state.animationId = requestAnimationFrame(frame);
  }

  function pointerPosition(event) {
    const rect = canvas.getBoundingClientRect();
    const cssRotated = document.body.classList.contains('forced-landscape')
      && window.matchMedia('(orientation: portrait)').matches;
    if (cssRotated) {
      // 時計回りに90度回した画面座標を、横長ゲーム内の座標へ戻す。
      return {
        x: (event.clientY - rect.top) * state.width / rect.height,
        y: (rect.right - event.clientX) * state.height / rect.width
      };
    }
    return {
      x: (event.clientX - rect.left) * state.width / rect.width,
      y: (event.clientY - rect.top) * state.height / rect.height
    };
  }

  function pointerStart(event) {
    if (!['spin', 'flight', 'landing'].includes(state.phase)) return;
    event.preventDefault();
    prepareAudio();
    if (state.phase === 'spin') { judgeSpin(); return; }
    if (state.phase === 'landing') { judgeLanding(); return; }
    const point = pointerPosition(event);
    if (popFriendAt(point, performance.now())) return;
    state.pointerId = event.pointerId;
    state.pointerHeld = true;
    state.player.targetX = point.x;
    state.player.targetY = point.y;
    try {
      canvas.setPointerCapture(event.pointerId);
    } catch (error) {
      console.warn('指の追跡を固定できないため、通常操作で続けます。', error);
    }
  }

  function pointerMove(event) {
    if (!state.pointerHeld || event.pointerId !== state.pointerId || state.phase !== 'flight') return;
    event.preventDefault();
    const point = pointerPosition(event);
    state.player.targetX = point.x;
    state.player.targetY = point.y;
  }

  function pointerEnd(event) {
    if (state.pointerId !== null && event.pointerId !== state.pointerId) return;
    if (event) event.preventDefault();
    state.pointerHeld = false;
    state.pointerId = null;
  }

  function popFriendAt(point, now) {
    const friend = state.entities.find(entity => entity.type === 'friend' && Math.hypot(point.x - entity.x, point.y - entity.y) <= entity.radius * 1.45);
    if (!friend) return false;
    friend.popUntil = now + 680;
    scatter(friend.x, friend.y, '#fff08a', 12);
    playTone(760 + friend.column * 120, .2);
    speak(friend.label);
    return true;
  }

  landscapeButton.addEventListener('click', forceLandscape);
  startButton.addEventListener('click', startGame);
  againButton.addEventListener('click', startGame);
  friendButtons.forEach((button, index) => {
    button.addEventListener('click', () => {
      prepareAudio();
      button.classList.remove('popped');
      // 連続でタップしても、毎回大きく弾む反応を再生する。
      void button.offsetWidth;
      button.classList.add('popped');
      playTone(760 + index * 120, .2);
      speak(['りすさん', 'とりさん', 'うさぎさん'][index]);
    });
  });
  canvas.addEventListener('pointerdown', pointerStart);
  canvas.addEventListener('pointermove', pointerMove);
  canvas.addEventListener('pointerup', pointerEnd);
  canvas.addEventListener('pointercancel', pointerEnd);
  canvas.addEventListener('lostpointercapture', pointerEnd);
  canvas.addEventListener('contextmenu', event => event.preventDefault());
  window.addEventListener('resize', resizeCanvas);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      state.pointerHeld = false;
      state.pointerId = null;
    }
    state.lastFrame = 0;
  });
})();

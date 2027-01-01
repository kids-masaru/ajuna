// おりょうり：料理をえらぶ → 見本と同じ材料をあつめる → 指でまねをして作る → できあがり。
// 文字が読めなくても遊べるよう、見本の絵・光る目印・声で進める。まちがえても、やさしく戻るだけ。
(function () {
  'use strict';

  var ART = './assets/cooking/';
  // 材料の絵（ing-v1-1 〜 9）。名前は読み上げソフト用。
  var INGREDIENTS = ['にんじん', 'じゃがいも', 'たまねぎ', 'ごはん', 'のり', 'しゃけ', 'たまご', 'ぎゅうにゅう', 'こな'];

  // steps の type：tap＝とんとん押す、stir＝ぐるぐるなぞる、drag＝運んでのせる、flip＝焼けたら押してひっくり返す。
  // base＝はじめの絵、next＝できたあとの絵。
  var RECIPES = [
    {
      id: 'curry', label: 'カレーライス', dish: '../doll_food_1.png', needs: [0, 1, 2],
      steps: [
        { type: 'tap', base: 'curry-v1-1', next: 'curry-v1-2', tool: 'tool-v1-1', count: 6, voice: 'トントン きろう' },
        { type: 'drag', base: 'curry-v1-3', next: 'curry-v1-4', item: 'curry-v1-2', voice: 'おなべに いれよう' },
        { type: 'stir', base: 'curry-v1-4', next: 'curry-v1-5', tool: 'tool-v1-2', voice: 'ぐるぐる まぜよう' }
      ]
    },
    {
      id: 'onigiri', label: 'おにぎり', dish: '../doll_food_2.png', needs: [3, 4, 5],
      steps: [
        { type: 'drag', base: 'onigiri-v1-1', next: 'onigiri-v1-2', item: 'ing-v1-6', voice: 'しゃけを のせよう' },
        { type: 'tap', base: 'onigiri-v1-2', next: 'onigiri-v1-3', count: 6, squeeze: true, voice: 'ぎゅっぎゅっ にぎろう' },
        { type: 'drag', base: 'onigiri-v1-3', next: 'onigiri-v1-4', item: 'ing-v1-5', voice: 'のりを まこう' }
      ]
    },
    {
      id: 'pancake', label: 'パンケーキ', dish: '../doll_food_3.png', needs: [6, 7, 8],
      steps: [
        { type: 'stir', base: 'pancake-v1-1', next: 'pancake-v1-2', tool: 'tool-v1-3', voice: 'ぐるぐる まぜよう' },
        { type: 'drag', base: 'pancake-v1-3', next: 'pancake-v1-4', item: 'pancake-v1-2', voice: 'フライパンに いれよう' },
        { type: 'flip', base: 'pancake-v1-4', next: 'pancake-v1-5', tool: 'tool-v1-4', voice: 'ひっくりかえそう' }
      ]
    }
  ];

  function art(name) { return ART + name + '.webp'; }

  window.createRoomCooking = function (options) {
    var screen = document.getElementById('cooking-screen');
    var backButton = document.getElementById('cooking-back');
    var picker = document.getElementById('cook-picker');
    var gather = document.getElementById('cook-gather');
    var sampleDish = document.getElementById('cook-sample-dish');
    var needs = document.getElementById('cook-needs');
    var shelf = document.getElementById('cook-shelf');
    var make = document.getElementById('cook-make');
    var stepDots = document.getElementById('cook-steps');
    var stage = document.getElementById('cook-stage');
    var target = document.getElementById('cook-target');
    var baseImage = document.getElementById('cook-base');
    var nextImage = document.getElementById('cook-next');
    var source = document.getElementById('cook-source');
    var tool = document.getElementById('cook-tool');
    var hint = document.getElementById('cook-hint');
    var done = document.getElementById('cook-done');
    var doneDish = document.getElementById('cook-dish');
    var timers = [];
    var recipe = null;
    var stepIndex = 0;
    var step = null;
    var busy = false;
    var found = 0;
    var taps = 0;
    var stirDistance = 0;
    var stirGoal = 1;
    var pointerId = null;
    var lastPoint = null;
    var dragItem = null;

    function later(callback, delay) { timers.push(window.setTimeout(callback, delay)); }
    function clearTimers() {
      timers.forEach(function (timer) { window.clearTimeout(timer); });
      timers.length = 0;
    }
    function show(section) {
      [picker, gather, make, done].forEach(function (part) { part.hidden = part !== section; });
    }
    function shuffle(list) {
      for (var i = list.length - 1; i > 0; i -= 1) {
        var j = Math.floor(Math.random() * (i + 1));
        var keep = list[i]; list[i] = list[j]; list[j] = keep;
      }
      return list;
    }
    function inside(element, x, y, margin) {
      var rect = element.getBoundingClientRect();
      return x >= rect.left - margin && x <= rect.right + margin && y >= rect.top - margin && y <= rect.bottom + margin;
    }

    // ---- 1. 料理をえらぶ ----
    function showPicker() {
      clearTimers();
      resetStep();
      recipe = null;
      picker.replaceChildren();
      RECIPES.forEach(function (item) {
        var button = document.createElement('button');
        var picture = document.createElement('img');
        button.type = 'button';
        button.className = 'cook-card';
        button.setAttribute('aria-label', item.label);
        picture.src = item.dish;
        picture.alt = '';
        picture.draggable = false;
        button.appendChild(picture);
        button.addEventListener('click', function () { showGather(item); });
        picker.appendChild(button);
        // 作る途中の絵は、選ぶ画面のうちに読んでおく。
        item.steps.forEach(function (one) {
          [one.base, one.next, one.item, one.tool].forEach(function (name) { if (name) new Image().src = art(name); });
        });
      });
      show(picker);
      options.say('なにを つくる？');
    }

    // ---- 2. 見本と同じ材料をあつめる ----
    function showGather(item) {
      recipe = item;
      found = 0;
      busy = false;
      sampleDish.src = item.dish;
      needs.replaceChildren();
      item.needs.forEach(function (index) {
        var slot = document.createElement('span');
        slot.className = 'cook-need';
        slot.dataset.ingredient = String(index);
        slot.style.backgroundImage = 'url("' + art('ing-v1-' + (index + 1)) + '")';
        needs.appendChild(slot);
      });
      var others = shuffle(INGREDIENTS.map(function (name, index) { return index; }).filter(function (index) {
        return item.needs.indexOf(index) === -1;
      })).slice(0, 3);
      shelf.replaceChildren();
      shuffle(item.needs.concat(others)).forEach(function (index) {
        var button = document.createElement('button');
        button.type = 'button';
        button.className = 'cook-item';
        button.setAttribute('aria-label', INGREDIENTS[index]);
        button.style.backgroundImage = 'url("' + art('ing-v1-' + (index + 1)) + '")';
        button.addEventListener('click', function () { pickIngredient(button, index); });
        shelf.appendChild(button);
      });
      show(gather);
      options.playPop();
      options.say('おなじ ざいりょうを えらんでね');
    }

    function pickIngredient(button, index) {
      if (busy || button.disabled) return;
      var slot = needs.querySelector('[data-ingredient="' + index + '"]');
      if (!slot) {
        // ちがう材料は、ぷるぷるっと揺れて元のまま。
        button.classList.remove('is-wrong');
        void button.offsetWidth;
        button.classList.add('is-wrong');
        options.playTone(330, 0.14, 0);
        return;
      }
      button.disabled = true;
      button.classList.add('is-taken');
      slot.classList.add('is-found');
      found += 1;
      options.playTone(640 + found * 90, 0.12, 0);
      if (found < recipe.needs.length) return;
      busy = true;
      options.playPop();
      later(function () { startStep(0); }, 900);
    }

    // ---- 3. 指でまねをして作る ----
    function resetStep() {
      pointerId = null;
      lastPoint = null;
      taps = 0;
      stirDistance = 0;
      if (dragItem) { dragItem.remove(); dragItem = null; }
      source.hidden = true;
      source.classList.remove('is-empty');
      tool.hidden = true;
      tool.className = 'cook-tool';
      tool.style.left = '';
      tool.style.top = '';
      hint.hidden = true;
      hint.className = 'cook-hint';
      target.className = 'cook-target';
      nextImage.style.opacity = '0';
      stage.querySelectorAll('.cook-spark').forEach(function (spark) { spark.remove(); });
    }

    function startStep(index) {
      resetStep();
      stepIndex = index;
      step = recipe.steps[index];
      busy = false;
      baseImage.src = art(step.base);
      nextImage.src = art(step.next);
      stepDots.querySelectorAll('span').forEach(function (dot, order) {
        dot.classList.toggle('is-filled', order < index);
        dot.classList.toggle('is-now', order === index);
      });
      show(make);
      target.classList.add('is-enter');
      if (step.tool) {
        tool.style.backgroundImage = 'url("' + art(step.tool) + '")';
        tool.hidden = false;
      }
      if (step.type === 'drag') {
        source.style.backgroundImage = 'url("' + art(step.item) + '")';
        source.hidden = false;
      }
      if (step.type === 'flip') {
        // 焼けるまで少し待つ。じゅーじゅー音がして、フライ返しが出てきたら押す。
        busy = true;
        tool.hidden = true;
        target.classList.add('is-sizzling');
        [0, 1, 2, 3].forEach(function (beat) { later(function () { options.playTone(180 + beat * 20, 0.16, 0); }, 250 + beat * 330); });
        later(function () {
          busy = false;
          tool.hidden = false;
          tool.classList.add('is-ready');
          showHint();
          options.say(step.voice);
        }, 1700);
      } else {
        showHint();
        options.say(step.voice);
      }
      options.playPop();
    }

    function showHint() {
      hint.className = 'cook-hint hint-' + (step.type === 'flip' ? 'tap' : step.type);
      hint.hidden = false;
    }

    function stagePoint(event) {
      var rect = stage.getBoundingClientRect();
      return { x: event.clientX - rect.left, y: event.clientY - rect.top };
    }

    function placeTool(event, hitting) {
      var point = stagePoint(event);
      // 道具の先（左上）が指の位置に来るように置く。
      tool.style.left = (point.x - tool.offsetWidth * 0.2) + 'px';
      tool.style.top = (point.y - tool.offsetHeight * 0.2) + 'px';
      if (!hitting) return;
      tool.classList.remove('is-hit');
      void tool.offsetWidth;
      tool.classList.add('is-hit');
    }

    function spark(event) {
      var point = stagePoint(event);
      var star = document.createElement('span');
      star.className = 'cook-spark';
      star.style.left = point.x + 'px';
      star.style.top = point.y + 'px';
      stage.appendChild(star);
      window.setTimeout(function () { star.remove(); }, 520);
    }

    function stagePress(event) {
      if (busy || !step || !event.isPrimary) return;
      if (step.type === 'drag') {
        if (!inside(source, event.clientX, event.clientY, 14)) return;
        event.preventDefault();
        hint.hidden = true;
        pointerId = event.pointerId;
        dragItem = document.createElement('span');
        dragItem.className = 'cook-drag';
        dragItem.style.backgroundImage = 'url("' + art(step.item) + '")';
        stage.appendChild(dragItem);
        source.classList.add('is-empty');
        target.classList.add('is-waiting');
        moveDrag(event);
        options.playTone(620, 0.08, 0);
        return;
      }
      if (!inside(target, event.clientX, event.clientY, 24)) return;
      event.preventDefault();
      hint.hidden = true;
      if (step.type === 'stir') {
        pointerId = event.pointerId;
        lastPoint = stagePoint(event);
        stirGoal = target.getBoundingClientRect().width * 5;
        tool.classList.add('is-held');
        placeTool(event, false);
        return;
      }
      // tap・flip：押すたびに進む。
      taps += 1;
      if (step.tool) placeTool(event, true);
      spark(event);
      if (step.type === 'flip') { finishFlip(); return; }
      target.classList.remove('is-bump', 'is-squeeze');
      void target.offsetWidth;
      target.classList.add(step.squeeze ? 'is-squeeze' : 'is-bump');
      options.playTone(step.squeeze ? 300 + taps * 40 : 520 + (taps % 2) * 90, 0.09, 0);
      // まな板は半分たたいたところで切れた絵に変わり、残りは細かく切るまね。にぎるのは最後に形が決まる。
      if (!step.squeeze && taps >= step.count / 2) nextImage.style.opacity = '1';
      if (taps >= step.count) finishStep();
    }

    function moveDrag(event) {
      var point = stagePoint(event);
      dragItem.style.left = point.x + 'px';
      dragItem.style.top = point.y + 'px';
    }

    function stageMove(event) {
      if (pointerId === null || event.pointerId !== pointerId || busy) return;
      event.preventDefault();
      if (dragItem) { moveDrag(event); return; }
      if (step.type !== 'stir') return;
      var point = stagePoint(event);
      placeTool(event, false);
      if (inside(target, event.clientX, event.clientY, 24)) {
        stirDistance += Math.hypot(point.x - lastPoint.x, point.y - lastPoint.y);
        // まぜた分だけ、少しずつ色が変わっていく。
        var progress = Math.min(1, stirDistance / stirGoal);
        nextImage.style.opacity = String(progress);
        if (Math.floor(stirDistance / 90) !== Math.floor((stirDistance - 12) / 90)) options.playTone(420 + progress * 260, 0.06, 0);
        if (progress >= 1) { pointerId = null; tool.classList.remove('is-held'); finishStep(); }
      }
      lastPoint = point;
    }

    function stageRelease(event) {
      if (pointerId === null || event.pointerId !== pointerId) return;
      pointerId = null;
      lastPoint = null;
      tool.classList.remove('is-held');
      if (!dragItem) return;
      var item = dragItem;
      dragItem = null;
      target.classList.remove('is-waiting');
      if (event.type === 'pointerup' && inside(target, event.clientX, event.clientY, 18)) {
        item.classList.add('is-dropped');
        window.setTimeout(function () { item.remove(); }, 260);
        source.hidden = true;
        nextImage.style.opacity = '1';
        finishStep();
        return;
      }
      // 的の外で離したら、元の場所へ戻る。
      var home = source.getBoundingClientRect();
      var rect = stage.getBoundingClientRect();
      item.classList.add('is-returning');
      item.style.left = (home.left + home.width / 2 - rect.left) + 'px';
      item.style.top = (home.top + home.height / 2 - rect.top) + 'px';
      options.playTone(400, 0.12, 0);
      window.setTimeout(function () { item.remove(); source.classList.remove('is-empty'); }, 280);
    }

    function finishFlip() {
      busy = true;
      target.classList.remove('is-sizzling');
      target.classList.add('is-flipping');
      options.playTone(700, 0.1, 0);
      // くるっと回るまん中で、焼けた面の絵に入れ替える。
      later(function () { nextImage.style.opacity = '1'; }, 260);
      later(function () { busy = false; finishStep(); }, 560);
    }

    function finishStep() {
      if (busy) return;
      busy = true;
      hint.hidden = true;
      nextImage.style.opacity = '1';
      tool.hidden = true;
      target.classList.remove('is-bump', 'is-squeeze', 'is-waiting', 'is-enter');
      void target.offsetWidth;
      target.classList.add('is-done');
      stepDots.querySelectorAll('span')[stepIndex].classList.add('is-filled');
      options.playTone(660, 0.12, 0);
      options.playTone(880, 0.16, 0.1);
      later(function () {
        if (stepIndex + 1 < recipe.steps.length) startStep(stepIndex + 1);
        else showDone();
      }, 1100);
    }

    // ---- 4. できあがり → メルちゃんが食べる ----
    function showDone() {
      resetStep();
      doneDish.src = recipe.dish;
      show(done);
      options.say('できあがり');
      options.playTone(660, 0.14, 0);
      options.playTone(820, 0.16, 0.11);
      options.playTone(1040, 0.23, 0.23);
      var index = RECIPES.indexOf(recipe);
      later(function () {
        screen.classList.remove('is-active');
        options.onServe(index);
      }, 2300);
    }

    function handleBack() {
      if (!done.hidden) return;
      options.playTone(480, 0.11, 0);
      if (picker.hidden) { showPicker(); return; }
      close();
      options.onExit();
    }

    function close() {
      clearTimers();
      resetStep();
      busy = false;
      recipe = null;
      step = null;
      screen.classList.remove('is-active');
    }

    backButton.addEventListener('click', handleBack);
    stage.addEventListener('pointerdown', stagePress);
    document.addEventListener('pointermove', stageMove, { passive: false });
    document.addEventListener('pointerup', stageRelease);
    document.addEventListener('pointercancel', stageRelease);

    return {
      open: function () {
        screen.classList.add('is-active');
        showPicker();
      },
      close: close
    };
  };
})();

(function () {
  'use strict';

  var titleScreen = document.getElementById('title-screen');
  var roomScreen = document.getElementById('room-screen');
  var startButton = document.getElementById('start-button');
  var homeButton = document.getElementById('room-home-button');
  var girlButton = document.getElementById('girl-button');
  var reactionMark = document.getElementById('reaction-mark');
  var choicePanel = document.getElementById('choice-panel');
  var choiceClose = document.getElementById('choice-close');
  var choiceGrid = document.getElementById('choice-grid');
  var choiceTemplate = document.getElementById('choice-template');
  var careShortcuts = document.getElementById('care-shortcuts');
  var roomGirl = document.querySelector('.room-girl');
  var titleGirl = document.querySelector('.title-girl');
  var activityScreen = document.getElementById('activity-screen');
  var activityBackButton = document.getElementById('activity-back-button');
  var activityCharacter = document.getElementById('activity-character');
  var activityOptions = document.getElementById('activity-options');
  var activityDoneButton = document.getElementById('activity-done-button');
  var careProgress = document.getElementById('care-progress');
  var foodTarget = document.getElementById('food-target');
  var mouthTarget = document.getElementById('mouth-target');
  var bathSponge = document.getElementById('bath-sponge');
  var activityStage = document.getElementById('activity-stage');
  var sleepStars = document.getElementById('sleep-stars');
  var sleepZzz = document.getElementById('sleep-zzz');
  var sleepScene = document.getElementById('sleep-scene');
  var colorPicker = document.getElementById('color-picker');
  var sleepBed = document.getElementById('sleep-bed');
  var sleepCover = document.getElementById('sleep-cover');
  var sleepEdgeLine = document.getElementById('sleep-edge');
  var sleepHint = document.getElementById('sleep-hint');
  var sleepWalker = document.getElementById('sleep-walker');
  var finishBanner = document.getElementById('finish-banner');
  var finishText = document.getElementById('finish-text');
  var shoppingScreen = document.getElementById('shopping-screen');
  var shoppingBackButton = document.getElementById('shopping-back-button');
  var shopPicker = document.getElementById('shop-picker');
  var shopScene = document.getElementById('shop-scene');
  var shopProducts = document.getElementById('shop-products');
  var shopGirl = document.getElementById('shop-girl');
  var shoppingBasket = document.getElementById('shopping-basket');
  var basketItems = document.getElementById('basket-items');
  var checkoutButton = document.getElementById('checkout-button');
  var checkoutPanel = document.getElementById('checkout-panel');
  var registerItems = document.getElementById('register-items');
  var registerBubble = document.getElementById('register-bubble');
  var registerBag = document.getElementById('register-bag');
  var registerHeart = document.getElementById('register-heart');
  var paymentSample = document.getElementById('payment-sample');
  var paymentOptions = document.getElementById('payment-options');
  var payTray = document.getElementById('pay-tray');
  var payDrag = null;
  var checkoutExit = document.getElementById('checkout-exit');
  var audioContext = null;
  var reactionTimer = 0;
  var activityTimers = [];
  var shopTimers = [];
  var checkoutBusy = false;
  var transitionLocked = false;
  var activityBusy = false;
  var spongeDragging = false;
  var spongePointerId = null;
  var spongeLastPoint = null;
  var washDistance = 0;
  var foodDragItem = null;
  var foodDragPointerId = null;
  var foodDragData = null;

  var HAIR_STYLES = ['long', 'braids', 'halfup'];
  // 0〜2は色ちがいの靴、3は「はだし」。
  var SHOE_FILTERS = ['none', 'hue-rotate(88deg) saturate(1.7) brightness(1.32)', 'hue-rotate(-66deg)', 'none'];
  var BAREFOOT = 3;
  // 服の6番目はパジャマ。くつは はかず、いつも はだし。
  var PAJAMA = 5;
  var CARE_ASSETS = {
    food: './assets/character/care/eating-v2.webp',
    bath: './assets/character/care/bath-tub-v1.webp',
    sleep: './assets/character/care/sleep-v2.webp',
    futon: './assets/character/care/sleep-futon-v1.webp'
  };
  var EAT_NAMES = ['curry', 'onigiri', 'pancake', 'apple'];
  var TEETH_ART = './assets/character/care/teeth-v1.webp';
  var HANDS_ART = './assets/character/care/hands-v1.webp';
  var TOOTHBRUSH_ART = './assets/icons/toothbrush-v2.webp';
  var BLANKET_ART = './assets/icons/blanket-v2.webp';

  // 保存機能は使わず、開いている間だけ状態を保持する。
  var state = {
    currentScreen: 'title',
    selectedOutfit: 0,
    // 服の形ごとに、えらんだ色をおぼえておく（はじめは、もとの色）。
    outfitColors: window.GirlColor.natural.slice(),
    selectedHair: 0,
    selectedShoes: 0,
    currentActivity: null,
    careCount: 0,
    currentShop: null,
    basket: [],
    paymentToken: 'circle'
  };

  var menuDefinitions = {
    care: [
      { id: 'dress', label: 'おきがえ' },
      { id: 'hair', label: 'かみがた' },
      { id: 'shoes', label: 'くつ' },
      { id: 'food', label: 'ごはん' },
      { id: 'bath', label: 'おふろ' },
      { id: 'hands', label: 'てあらい' },
      { id: 'teeth', label: 'はみがき' },
      { id: 'sleep', label: 'おやすみ' }
    ],
    play: [
      { id: 'park', label: 'こうえん', color: '#dff5cf', picture: '#79bd72' },
      { id: 'wobble', label: 'ゆらゆら', color: '#ffe0d6', picture: '#eb8d78' }
    ],
    shopkeeper: [
      { id: 'shopping', label: 'おかいもの', color: '#fff0c6', picture: '#e8aa58' }
    ],
    cooking: [
      { id: 'cooking', label: 'おりょうり', color: '#ffe3d2', picture: '#e0805a' }
    ]
  };

  var choiceImages = {
    dress: '../ui_menu_clothes_256.png',
    hair: '../ui_menu_hair_256.png',
    shoes: '../ui_menu_shoes_256.png',
    food: '../ui_menu_food_256.png',
    bath: '../ui_menu_bath_256.png',
    hands: './assets/icons/hands-menu-v1.webp',
    teeth: TOOTHBRUSH_ART,
    sleep: '../ui_menu_sleep_256.png',
    shopping: '../ui_shop_basket_256.png',
    park: '../ui_location_park_256.png',
    wobble: '../thumb_yurayura.png',
    clerk: '../ui_location_shop_256.png'
  };

  var shopDefinitions = {
    bakery: {
      background: './assets/backgrounds/shops/shop-bakery-768-v1.webp',
      products: ['まるいパン', 'クロワッサン', 'ながいパン', 'いちごケーキ', 'ドーナツ', 'カップケーキ']
    },
    toy: {
      background: './assets/backgrounds/shops/shop-toy-768-v1.webp',
      products: ['くまのぬいぐるみ', 'サーカスのテント', 'えのぐ', 'ヨーヨー', 'パズル', 'メリーゴーランド']
    },
    candy: {
      background: './assets/backgrounds/shops/shop-candy-768-v1.webp',
      products: ['ピンクのキャンディ', 'うずまきキャンディ', 'チョコレート', 'クッキー', 'いちごカップケーキ', 'さんしょくだんご']
    },
    flower: {
      background: './assets/backgrounds/shops/shop-flower-768-v1.webp',
      products: ['さくら', 'あかいバラ', 'ひまわり', 'チューリップ', 'はなたば', 'ハイビスカス']
    }
  };

  var adventure = window.createRoomAdventure({
    productArt: productArt,
    shops: shopDefinitions,
    playTone: playTone,
    playPop: playPop,
    dressGirl: setLook,
    // いまの髪型と服（公園の遊びで同じ姿の絵を使うための名前）。
    // パジャマの公園の絵は無いので、公園ではピンクの服の絵を使う。
    lookKey: function () { return HAIR_STYLES[state.selectedHair] + '-' + (state.selectedOutfit === PAJAMA ? 0 : state.selectedOutfit); },
    lookColor: function () { return state.selectedOutfit === PAJAMA ? 0 : state.outfitColors[state.selectedOutfit]; },
    returnToRoom: function () {
      roomScreen.classList.add('is-active');
      state.currentScreen = 'room';
    }
  });

  // おりょうり：作り終わったら、そのままメルちゃんが食べる場面へつなぐ。
  var cooking = window.createRoomCooking({
    say: say,
    playTone: playTone,
    playPop: playPop,
    onExit: function () {
      roomScreen.classList.add('is-active');
      state.currentScreen = 'room';
    },
    onServe: serveCooked
  });

  function later(list, callback, delay) {
    list.push(window.setTimeout(callback, delay));
  }

  function clearTimers(list) {
    list.forEach(function (timer) { window.clearTimeout(timer); });
    list.length = 0;
  }

  // 文字が読めなくても伝わるよう、短いことばを声でも伝える。使えない端末では絵と音だけで進む。
  // 録音した声（assets/voice/voices.json に「せりふ → ファイル名」の表がある）を優先して流す。
  // 表やファイルが無いせりふは、端末の読み上げで代わりに話す。
  // スマホは、指でさわった瞬間以外に音を出し始めることを止める。そこで、効果音と同じ音の出口
  // （AudioContext：最初にさわったときに開く）から流し、時間がたってから話すせりふも録音の声にする。
  var voiceFiles = {};
  var voiceBuffers = {};
  var voiceSource = null;
  var voiceTurn = 0;
  fetch('./assets/voice/voices.json').then(function (response) {
    return response.ok ? response.json() : {};
  }).then(function (table) {
    voiceFiles = table || {};
  }).catch(function () {
    voiceFiles = {};
  });

  function loadVoice(context, file) {
    if (!voiceBuffers[file]) {
      voiceBuffers[file] = fetch('./assets/voice/' + file).then(function (response) {
        if (!response.ok) throw new Error('音声ファイルがありません: ' + file);
        return response.arrayBuffer();
      }).then(function (data) {
        return new Promise(function (resolve, reject) { context.decodeAudioData(data, resolve, reject); });
      });
      voiceBuffers[file].catch(function () { delete voiceBuffers[file]; });
    }
    return voiceBuffers[file];
  }

  function stopVoice() {
    voiceTurn += 1;
    if (voiceSource) {
      try { voiceSource.stop(); } catch (error) { /* もう終わっている */ }
      voiceSource = null;
    }
    if ('speechSynthesis' in window) window.speechSynthesis.cancel();
  }

  function say(text) {
    stopVoice();
    var file = voiceFiles[text];
    var context = file ? ensureAudio() : null;
    if (!context) { speakWithDevice(text); return; }
    var mine = voiceTurn;
    // 音の出口が開ききるのを少しだけ待つ（さわった直後は、まだ開いている途中のことがある）。
    var opened = context.state === 'running' ? Promise.resolve() : Promise.race([
      context.resume().catch(function () {}),
      new Promise(function (resolve) { setTimeout(resolve, 800); })
    ]);
    Promise.all([loadVoice(context, file), opened]).then(function (results) {
      var buffer = results[0];
      if (mine !== voiceTurn) return;
      if (context.state !== 'running') { speakWithDevice(text); return; }
      var source = context.createBufferSource();
      source.buffer = buffer;
      source.connect(context.destination);
      source.onended = function () { if (voiceSource === source) voiceSource = null; };
      voiceSource = source;
      source.start();
    }).catch(function () {
      if (mine === voiceTurn) speakWithDevice(text);
    });
  }

  function speakWithDevice(text) {
    if (!('speechSynthesis' in window)) return;
    try {
      window.speechSynthesis.cancel();
      var voice = new SpeechSynthesisUtterance(text);
      voice.lang = 'ja-JP';
      voice.rate = 0.95;
      voice.pitch = 1.25;
      window.speechSynthesis.speak(voice);
    } catch (error) {
      console.warn('声を出せませんでしたが、ゲームは続けられます。', error);
    }
  }

  function ensureAudio() {
    try {
      if (!audioContext) audioContext = new (window.AudioContext || window.webkitAudioContext)();
      if (audioContext.state === 'suspended') {
        audioContext.resume().catch(function (error) {
          console.warn('音を再開できませんでしたが、ゲームは続けられます。', error);
        });
      }
      return audioContext;
    } catch (error) {
      console.warn('音を準備できませんでしたが、ゲームは続けられます。', error);
      return null;
    }
  }

  function playTone(frequency, duration, delay) {
    var context = ensureAudio();
    if (!context) return;
    try {
      var start = context.currentTime + (delay || 0);
      var oscillator = context.createOscillator();
      var gain = context.createGain();
      oscillator.type = 'sine';
      oscillator.frequency.setValueAtTime(frequency, start);
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(0.06, start + 0.025);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
      oscillator.connect(gain).connect(context.destination);
      oscillator.start(start);
      oscillator.stop(start + duration + 0.04);
    } catch (error) {
      console.warn('効果音を再生できませんでした。', error);
    }
  }

  function playPop() {
    playTone(620, 0.11, 0);
    playTone(860, 0.15, 0.08);
  }

  function showRoom() {
    if (transitionLocked) return;
    transitionLocked = true;
    titleScreen.classList.remove('is-active');
    roomScreen.classList.add('is-active');
    updateRoomAppearance();
    state.currentScreen = 'room';
    playPop();
    window.setTimeout(function () { transitionLocked = false; }, 280);
  }

  function showTitle() {
    if (transitionLocked) return;
    transitionLocked = true;
    closeChoicePanel();
    roomScreen.classList.remove('is-active');
    titleScreen.classList.add('is-active');
    state.currentScreen = 'title';
    playTone(520, 0.14, 0);
    window.setTimeout(function () { transitionLocked = false; }, 280);
  }

  function showRoomFromActivity() {
    resetActivity();
    activityScreen.classList.remove('is-active');
    roomScreen.classList.add('is-active');
    state.currentScreen = 'room';
    state.currentActivity = null;
    playTone(540, 0.13, 0);
  }

  function showRoomFromShopping() {
    resetShopping();
    shoppingScreen.classList.remove('is-active');
    roomScreen.classList.add('is-active');
    state.currentScreen = 'room';
    playTone(540, 0.13, 0);
  }

  function closeChoicePanel() {
    choicePanel.hidden = true;
    choiceGrid.replaceChildren();
  }

  function showChoicePanel(menuName) {
    var definitions = menuDefinitions[menuName];
    if (!definitions) return;
    // 行き先が1つだけのメニューは、選ぶ画面を出さずにそのまま開く。
    if (definitions.length === 1) { openChoice(definitions[0].id); return; }
    choiceGrid.replaceChildren();
    definitions.forEach(function (definition) {
      var fragment = choiceTemplate.content.cloneNode(true);
      var button = fragment.querySelector('.choice-card');
      var picture = fragment.querySelector('.choice-card__picture');
      var label = fragment.querySelector('.choice-card__label');
      button.dataset.choice = definition.id;
      button.setAttribute('aria-label', definition.label);
      button.style.setProperty('--card-color', definition.color);
      button.style.setProperty('--card-shadow', definition.picture);
      picture.src = choiceImages[definition.id];
      label.textContent = definition.label;
      button.addEventListener('click', handleChoice);
      choiceGrid.appendChild(fragment);
    });
    choicePanel.hidden = false;
    playPop();
  }

  function handleChoice(event) {
    openChoice(event.currentTarget.dataset.choice);
  }

  function openChoice(choice) {
    if (menuDefinitions.care.some(function (item) { return item.id === choice; })) {
      openActivity(choice);
    } else if (choice === 'shopping') {
      openShopping();
    } else if (choice === 'cooking') {
      openCooking();
    } else {
      openAdventure(choice);
    }
  }

  function openAdventure(choice) {
    if (!adventure.open(choice)) return;
    closeChoicePanel();
    roomScreen.classList.remove('is-active');
    state.currentScreen = 'adventure';
    playPop();
  }

  function openCooking() {
    closeChoicePanel();
    roomScreen.classList.remove('is-active');
    state.currentScreen = 'cooking';
    cooking.open();
    playPop();
  }

  // 作った料理（0＝カレー、1＝おにぎり、2＝パンケーキ）を「いただきます」と食べて、部屋へ戻る。
  function serveCooked(index) {
    openActivity('food');
    activityOptions.replaceChildren();
    careProgress.hidden = true;
    activityBusy = true;
    say('いただきます');
    later(activityTimers, function () {
      eatFood({ eatArt: './assets/character/care/eat-' + EAT_NAMES[index] + '-v1.webp' }, true);
    }, 1300);
  }

  function openShopping() {
    closeChoicePanel();
    resetShopping();
    roomScreen.classList.remove('is-active');
    shoppingScreen.classList.add('is-active');
    shopPicker.hidden = false;
    shopScene.hidden = true;
    state.currentScreen = 'shopping';
    playPop();
  }

  // お店を開くまで大きな背景を指定せず、最初の起動を軽く保つ。
  function resetShopping() {
    clearTimers(shopTimers);
    state.currentShop = null;
    state.basket = [];
    shopProducts.replaceChildren();
    basketItems.replaceChildren();
    shopScene.querySelectorAll('.shop-drag-preview').forEach(function (item) { item.remove(); });
    checkoutButton.disabled = true;
    checkoutBusy = false;
    shopScene.inert = false;
    shopScene.classList.remove('is-leaving');
    hideRegister();
    checkoutExit.hidden = true;
    checkoutExit.className = 'checkout-exit';
    shopPicker.hidden = false;
    shopScene.hidden = true;
  }

  function hideRegister() {
    checkoutPanel.hidden = true;
    registerItems.replaceChildren();
    registerItems.classList.remove('is-packing');
    registerBubble.hidden = true;
    registerBag.hidden = true;
    registerBag.className = 'register-bag';
    registerHeart.hidden = true;
    paymentOptions.hidden = true;
    payTray.hidden = true;
    payTray.className = 'pay-tray';
    payTray.replaceChildren();
    if (payDrag) { payDrag.item.remove(); payDrag = null; }
  }

  // 横スワイプを使わず、6個の商品を固定棚へ毎回同じ位置で並べる。
  function showShop(shopId) {
    // レジへ歩く絵を先に読んでおく（読み込みが遅いと、かごだけが歩いて見える）。
    new Image().src = './assets/character/motion/girl-walk-right-v3.webp';
    var shop = shopDefinitions[shopId];
    if (!shop) return;
    state.currentShop = shopId;
    state.basket = [];
    basketItems.replaceChildren();
    checkoutButton.disabled = true;
    shopProducts.replaceChildren();
    shopScene.style.backgroundImage = 'url("' + shop.background + '")';
    setLook(shopGirl);
    shop.products.forEach(function (productName, index) {
      var button = document.createElement('button');
      button.type = 'button';
      button.className = 'shop-product';
      button.setAttribute('aria-label', productName);
      button.appendChild(productArt(shopId, index));
      button.addEventListener('click', function () { addProductToBasket(button, index); });
      enableProductDrag(button, index);
      shopProducts.appendChild(button);
    });
    shopPicker.hidden = true;
    shopScene.hidden = false;
    playPop();
  }

  function productArt(shopId, index) {
    var picture = document.createElement('span');
    picture.className = 'shop-item-art';
    picture.style.backgroundImage = 'url("../shop_items_' + shopId + '_atlas_768.png")';
    picture.style.backgroundPosition = (index % 3 * 50) + '% ' + (index >= 3 ? 100 : 0) + '%';
    picture.setAttribute('aria-hidden', 'true');
    return picture;
  }

  function enableProductDrag(button, index) {
    var start = null;
    var preview = null;
    var skipClick = false;
    button.addEventListener('pointerdown', function (event) {
      if (!event.isPrimary || checkoutBusy) return;
      start = { id: event.pointerId, x: event.clientX, y: event.clientY };
      skipClick = false;
      button.setPointerCapture(event.pointerId);
    });
    button.addEventListener('pointermove', function (event) {
      if (!start || event.pointerId !== start.id) return;
      if (!preview && Math.hypot(event.clientX - start.x, event.clientY - start.y) > 13) {
        preview = productArt(state.currentShop, index);
        preview.classList.add('shop-drag-preview');
        shopScene.appendChild(preview);
        skipClick = true;
      }
      if (preview) {
        preview.style.left = event.clientX + 'px';
        preview.style.top = event.clientY + 'px';
      }
    });
    function end(event) {
      if (!start || event.pointerId !== start.id) return;
      start = null;
      if (!preview) return;
      preview.remove();
      preview = null;
      if (event.type !== 'pointerup') return;
      var basket = shoppingBasket.getBoundingClientRect();
      if (event.clientX >= basket.left - 12 && event.clientX <= basket.right + 12 &&
          event.clientY >= basket.top - 12 && event.clientY <= basket.bottom + 12) {
        addProductToBasket(button, index);
      }
    }
    button.addEventListener('pointerup', end);
    button.addEventListener('pointercancel', end);
    button.addEventListener('lostpointercapture', end);
    // ドラッグ後に発生するクリックで、かごの外から商品が入ることを防ぐ。
    button.addEventListener('click', function (event) {
      if (skipClick && event.detail > 0) event.stopImmediatePropagation();
      skipClick = false;
    }, true);
  }

  function addProductToBasket(button, index) {
    if (button.disabled || state.basket.length >= 6) return;
    button.disabled = true;
    state.basket.push(index);
    var basketItem = productArt(state.currentShop, index);
    basketItem.classList.add('basket-item');
    basketItems.appendChild(basketItem);
    button.classList.add('is-picked');
    checkoutButton.disabled = false;
    playTone(650 + state.basket.length * 45, 0.11, 0);
    window.setTimeout(function () { button.classList.remove('is-picked'); }, 430);
  }

  function handleShoppingBack() {
    if (checkoutBusy) return;
    if (!checkoutPanel.hidden) {
      // レジから棚へ戻る。かごの中身はそのまま。
      hideRegister();
      shopScene.inert = false;
      playTone(480, 0.11, 0);
      return;
    }
    if (!shopScene.hidden) {
      resetShopping();
      playTone(480, 0.11, 0);
      return;
    }
    showRoomFromShopping();
  }

  // レジボタンを押すと、女の子がかごを持って歩き、レジの場面へ切り替わる。
  function openCheckout() {
    if (!state.basket.length || checkoutBusy || !checkoutPanel.hidden) return;
    checkoutBusy = true;
    shopScene.inert = true;
    shopScene.classList.add('is-leaving');
    checkoutExit.hidden = false;
    checkoutExit.className = 'checkout-exit has-basket is-walking';
    playPop();
    later(shopTimers, showRegister, 1250);
  }

  function showRegister() {
    var tokens = ['circle', 'star', 'heart'];
    checkoutExit.hidden = true;
    checkoutExit.className = 'checkout-exit';
    shopScene.classList.remove('is-leaving');
    hideRegister();
    checkoutPanel.hidden = false;
    state.paymentToken = tokens[Math.floor(Math.random() * tokens.length)];
    paymentSample.className = 'payment-token payment-token--' + state.paymentToken;
    // かごの商品を1つずつカウンターへ置き、「ピッ」と読み取る。
    state.basket.forEach(function (index, order) {
      later(shopTimers, function () {
        var item = productArt(state.currentShop, index);
        item.classList.add('register-item');
        registerItems.appendChild(item);
        playTone(1180, 0.07, 0);
      }, 450 + order * 380);
    });
    later(shopTimers, function () {
      registerBubble.hidden = false;
      paymentOptions.hidden = false;
      payTray.hidden = false;
      checkoutBusy = false;
      playPop();
    }, 650 + state.basket.length * 380);
  }

  // 数字の計算ではなく、店員さんが見せたお金と同じ絵を、おさいふからトレーへ運べば会計できる。
  function startPayDrag(event) {
    if (checkoutBusy || checkoutPanel.hidden || payDrag || !event.isPrimary) return;
    event.preventDefault();
    var button = event.currentTarget;
    var item = document.createElement('span');
    item.className = 'payment-token payment-token--' + button.dataset.token + ' pay-drag-item';
    checkoutPanel.appendChild(item);
    payDrag = { item: item, button: button, pointerId: event.pointerId, token: button.dataset.token };
    button.classList.add('is-empty');
    payTray.classList.add('is-waiting');
    positionPayDrag(event.clientX, event.clientY);
    playTone(620, 0.08, 0);
  }

  function positionPayDrag(x, y) {
    var panel = checkoutPanel.getBoundingClientRect();
    payDrag.item.style.left = (x - panel.left) + 'px';
    payDrag.item.style.top = (y - panel.top - 18) + 'px';
  }

  function movePayDrag(event) {
    if (!payDrag || event.pointerId !== payDrag.pointerId) return;
    event.preventDefault();
    positionPayDrag(event.clientX, event.clientY);
  }

  function stopPayDrag(event) {
    if (!payDrag || event.pointerId !== payDrag.pointerId) return;
    var drag = payDrag;
    var tray = payTray.getBoundingClientRect();
    var margin = 26;
    var onTray = event.type !== 'pointercancel' && event.clientX >= tray.left - margin && event.clientX <= tray.right + margin && event.clientY >= tray.top - margin && event.clientY <= tray.bottom + margin;
    payDrag = null;
    payTray.classList.remove('is-waiting');
    if (onTray && drag.token === state.paymentToken) {
      drag.item.remove();
      finishPayment(drag.token);
      return;
    }
    // ちがうお金・トレーの外は、おさいふへ戻る。
    var home = drag.button.getBoundingClientRect();
    var panel = checkoutPanel.getBoundingClientRect();
    drag.item.classList.add('is-returning');
    drag.item.style.left = (home.left + home.width / 2 - panel.left) + 'px';
    drag.item.style.top = (home.top + home.height / 2 - panel.top) + 'px';
    if (onTray) {
      drag.button.classList.remove('is-wrong');
      void drag.button.offsetWidth;
      drag.button.classList.add('is-wrong');
    }
    playTone(onTray ? 330 : 400, 0.14, 0);
    window.setTimeout(function () {
      drag.item.remove();
      drag.button.classList.remove('is-empty');
    }, 280);
  }

  // お金がトレーにのったら、店員さんが袋に入れて渡してくれる。
  function finishPayment(token) {
    var coin = document.createElement('span');
    coin.className = 'payment-token payment-token--' + token;
    checkoutBusy = true;
    payTray.replaceChildren(coin);
    payTray.classList.add('is-paid');
    registerBubble.hidden = true;
    playTone(660, 0.12, 0);
    playTone(850, 0.16, 0.1);
    later(shopTimers, function () {
      paymentOptions.hidden = true;
      registerBag.hidden = false;
      registerItems.classList.add('is-packing');
      playTone(1180, 0.07, 0);
    }, 700);
    later(shopTimers, function () {
      registerItems.replaceChildren();
      registerItems.classList.remove('is-packing');
      registerBag.classList.add('is-handed');
      registerHeart.hidden = false;
      playTone(1040, 0.22, 0);
      say('ありがとうございました');
    }, 1500);
    later(shopTimers, function () {
      hideRegister();
      shopScene.classList.add('is-leaving');
      checkoutExit.hidden = false;
      checkoutExit.className = 'checkout-exit is-walking';
    }, 3200);
    later(shopTimers, showRoomFromShopping, 4650);
  }

  function setCharacterImage(asset, kind, frame) {
    activityCharacter.className = 'activity-character ' + kind + ' ' + frame;
    activityCharacter.style.backgroundImage = 'url("' + asset + '")';
  }

  function lookAsset(hair, outfit, barefoot) {
    if (outfit === PAJAMA) return './assets/character/outfits/look-' + HAIR_STYLES[hair] + '-5-v1.webp';
    return './assets/character/outfits/look-' + HAIR_STYLES[hair] + '-' + outfit + (barefoot ? '-bare-v1.webp' : '-v3.webp');
  }

  // 服の色を変えた絵を作ってから、部品に表示する。色かえの絵がまだ無い間は、前の絵のまま待つ。
  function showTinted(element, url, outfit, color, apply) {
    var name = url + '|' + color;
    var ready = window.GirlColor.ready(url, outfit, color, true);
    element.dataset.lookArt = name;
    if (ready) { apply(ready); return; }
    if (!element.style.backgroundImage) apply(url);
    window.GirlColor.tint(url, outfit, color, true).then(function (made) {
      if (element.dataset.lookArt === name) apply(made);
    });
  }

  // はだしのときは、靴の重ね絵を使わず、足を描いた別の絵に切り替える。
  function setLook(element) {
    var barefoot = state.selectedShoes === BAREFOOT || state.selectedOutfit === PAJAMA;
    var shoes = element.querySelector('.shoe-art');
    element.style.setProperty('--shoe-filter', SHOE_FILTERS[state.selectedShoes]);
    showTinted(element, lookAsset(state.selectedHair, state.selectedOutfit, barefoot), state.selectedOutfit, state.outfitColors[state.selectedOutfit], function (made) {
      var art = 'url("' + made + '")';
      element.style.backgroundImage = art;
      shoes.style.backgroundImage = barefoot ? 'none' : art;
    });
  }

  function updateRoomAppearance() {
    setLook(roomGirl);
    setLook(titleGirl);
  }

  function showCurrentOutfitOnActivity() {
    activityCharacter.className = 'activity-character is-outfit';
    setLook(activityCharacter);
  }

  function setProgress(count) {
    state.careCount = count;
    careProgress.querySelectorAll('span').forEach(function (dot, index) {
      dot.classList.toggle('is-filled', index < count);
    });
  }

  function makeOption(label, pictureClass, color, shadow) {
    var button = document.createElement('button');
    var picture = document.createElement('span');
    button.type = 'button';
    button.className = 'activity-option';
    button.setAttribute('aria-label', label);
    button.style.setProperty('--option-color', color);
    button.style.setProperty('--option-shadow', shadow);
    picture.className = 'activity-option__picture ' + pictureClass;
    picture.setAttribute('aria-hidden', 'true');
    button.appendChild(picture);
    return button;
  }

  function buildDressOptions() {
    var outfits = [
      { label: 'ピンクのふく', picture: 'dress-chip', color: '#ffd2e1', shadow: '#df86a8', dress: '#f49abb' },
      { label: 'きいろのふく', picture: 'dress-chip dress-chip--dots', color: '#fff0a9', shadow: '#dcaa43', dress: '#f4c83e' },
      { label: 'むらさきのふく', picture: 'dress-chip dress-chip--overalls', color: '#e5d8ff', shadow: '#9b80cc', dress: '#b99be7' },
      { label: 'みどりのふく', picture: 'dress-chip', color: '#d8f7e8', shadow: '#65b995', dress: '#78d2ae' },
      { label: 'そらいろのふく', picture: 'dress-chip dress-chip--sailor', color: '#d8efff', shadow: '#6da7cd', dress: '#83bee6' },
      { label: 'パジャマ', picture: 'dress-chip', color: '#ffe3ee', shadow: '#e08fb0', dress: '#f7a8c4' }
    ];
    activityOptions.className = 'activity-options is-five is-six';
    outfits.forEach(function (outfit, index) {
      var button = makeOption(outfit.label, outfit.picture, outfit.color, outfit.shadow);
      setOptionPhoto(button, lookAsset(state.selectedHair, index), 'look-preview');
      button.dataset.outfit = String(index);
      tintOptionPhoto(button, index);
      button.classList.toggle('is-selected', index === state.selectedOutfit);
      button.addEventListener('click', function () {
        chooseOutfit(index, button);
      });
      activityOptions.appendChild(button);
    });
  }

  // 服の形のボタンの絵を、その形でえらんである色にする。
  function tintOptionPhoto(button, outfit) {
    var photo = button.firstElementChild;
    showTinted(photo, lookAsset(state.selectedHair, outfit), outfit, state.outfitColors[outfit], function (made) {
      photo.style.backgroundImage = 'url("' + made + '")';
    });
  }

  // 色のボタン（6色）。いま着ている服の形の色を変える。
  function buildColorPicker() {
    colorPicker.replaceChildren();
    window.GirlColor.swatches.forEach(function (swatch, index) {
      var button = document.createElement('button');
      button.type = 'button';
      button.className = 'color-chip';
      button.style.setProperty('--chip', swatch);
      button.setAttribute('aria-label', window.GirlColor.names[index]);
      button.addEventListener('click', function () { chooseColor(index); });
      colorPicker.appendChild(button);
    });
    colorPicker.hidden = false;
    markColor();
  }

  function markColor() {
    var now = state.outfitColors[state.selectedOutfit];
    colorPicker.querySelectorAll('.color-chip').forEach(function (chip, index) {
      chip.classList.toggle('is-selected', index === now);
    });
  }

  function chooseColor(index) {
    state.outfitColors[state.selectedOutfit] = index;
    showCurrentOutfitOnActivity();
    updateRoomAppearance();
    markColor();
    var button = activityOptions.querySelector('[data-outfit="' + state.selectedOutfit + '"]');
    if (button) tintOptionPhoto(button, state.selectedOutfit);
    activityCharacter.classList.add('is-celebrating');
    window.setTimeout(function () { activityCharacter.classList.remove('is-celebrating'); }, 760);
    playTone(560 + index * 70, 0.1, 0);
    playTone(760 + index * 70, 0.12, 0.08);
  }

  function chooseOutfit(index, button) {
    state.selectedOutfit = index;
    markColor();
    showCurrentOutfitOnActivity();
    updateRoomAppearance();
    activityOptions.querySelectorAll('.activity-option').forEach(function (option) {
      option.classList.toggle('is-selected', option === button);
    });
    activityCharacter.classList.add('is-celebrating');
    window.setTimeout(function () { activityCharacter.classList.remove('is-celebrating'); }, 760);
    playPop();
  }

  function buildHairOptions() {
    var styles = [
      { label: 'ながいかみ', picture: 'hair-chip hair-chip--long', color: '#f3ded3', shadow: '#a66b53' },
      { label: 'みつあみ', picture: 'hair-chip hair-chip--braids', color: '#f7e7d5', shadow: '#a66b53' },
      { label: 'ハーフアップ', picture: 'hair-chip hair-chip--halfup', color: '#efe0f8', shadow: '#9a70b0' }
    ];
    activityOptions.className = 'activity-options is-three';
    styles.forEach(function (style, index) {
      var button = makeOption(style.label, style.picture, style.color, style.shadow);
      setOptionPhoto(button, './assets/character/outfits/portrait-' + HAIR_STYLES[index] + '-v3.webp', 'hair-preview');
      button.classList.toggle('is-selected', index === state.selectedHair);
      button.addEventListener('click', function () {
        state.selectedHair = index;
        showCurrentOutfitOnActivity();
        updateRoomAppearance();
        activityOptions.querySelectorAll('.activity-option').forEach(function (option) {
          option.classList.toggle('is-selected', option === button);
        });
        activityCharacter.classList.add('is-celebrating');
        window.setTimeout(function () { activityCharacter.classList.remove('is-celebrating'); }, 760);
        playPop();
      });
      activityOptions.appendChild(button);
    });
  }

  function buildShoeOptions() {
    var shoes = [
      { label: 'ピンクのくつ', color: '#ffd3e1', shadow: '#d97b9d', shoe: '#f08bac' },
      { label: 'きいろのくつ', color: '#fff0ae', shadow: '#d7a941', shoe: '#f2c547' },
      { label: 'むらさきのくつ', color: '#e5dcff', shadow: '#8e78c4', shoe: '#a48bd8' },
      { label: 'はだし', color: '#ffe9dc', shadow: '#d9a184' }
    ];
    activityOptions.className = 'activity-options is-four';
    shoes.forEach(function (shoe, index) {
      var button = makeOption(shoe.label, 'shoe-chip', shoe.color, shoe.shadow);
      if (index === BAREFOOT) {
        setOptionPhoto(button, lookAsset(state.selectedHair, state.selectedOutfit, true), 'barefoot-preview');
      } else {
        setOptionPhoto(button, '../ui_menu_shoes_256.png', 'shoe-preview');
        button.firstElementChild.style.filter = SHOE_FILTERS[index];
      }
      button.classList.toggle('is-selected', index === state.selectedShoes);
      button.addEventListener('click', function () {
        state.selectedShoes = index;
        showCurrentOutfitOnActivity();
        updateRoomAppearance();
        activityOptions.querySelectorAll('.activity-option').forEach(function (option) {
          option.classList.toggle('is-selected', option === button);
        });
        activityCharacter.classList.add('is-celebrating');
        window.setTimeout(function () { activityCharacter.classList.remove('is-celebrating'); }, 760);
        playPop();
      });
      activityOptions.appendChild(button);
    });
  }

  function buildFoodOptions() {
    var foods = [
      { label: 'カレーライス', color: '#ffd9df', shadow: '#df7d8d' },
      { label: 'おにぎり', color: '#ffe1c2', shadow: '#df9554' },
      { label: 'パンケーキ', color: '#f8e4e8', shadow: '#cc8c99' },
      { label: 'りんご', color: '#fff1b6', shadow: '#d7aa3e' }
    ];
    activityOptions.className = 'activity-options';
    foods.forEach(function (food, index) {
      var button = makeOption(food.label, 'food-preview', food.color, food.shadow);
      food.art = '../doll_food_' + (index + 1) + '.png';
      // 食べ物ごとの「食べる姿」（左＝あーん、右＝もぐもぐ の2コマ）。先に読んでおく。
      food.eatArt = './assets/character/care/eat-' + EAT_NAMES[index] + '-v1.webp';
      new Image().src = food.eatArt;
      setOptionPhoto(button, food.art, 'food-preview');
      button.addEventListener('pointerdown', function (event) { startFoodDrag(event, food, button); });
      activityOptions.appendChild(button);
    });
  }

  function setOptionPhoto(button, src, kind) {
    var photo = button.firstElementChild;
    photo.className = 'activity-option__picture ' + kind;
    photo.style.backgroundImage = 'url("' + src + '")';
  }

  function startFoodDrag(event, food, button) {
    if (activityBusy || foodDragItem || state.careCount >= 3) return;
    event.preventDefault();
    var sourceRect = button.getBoundingClientRect();
    foodDragPointerId = event.pointerId;
    foodDragData = { sourceRect: sourceRect, food: food };
    foodDragItem = document.createElement('div');
    foodDragItem.className = 'food-drag-item';
    foodDragItem.style.backgroundImage = 'url("' + food.art + '")';
    foodDragItem.setAttribute('aria-hidden', 'true');
    activityScreen.appendChild(foodDragItem);
    positionFoodDrag(event.clientX, event.clientY);
    foodTarget.hidden = false;
    playTone(620, 0.08, 0);
    try { button.setPointerCapture(event.pointerId); } catch (error) {
      console.warn('食べ物のドラッグを固定できませんでしたが、操作は続けられます。', error);
    }
  }

  function positionFoodDrag(x, y) {
    if (!foodDragItem) return;
    foodDragItem.style.left = (x - 42) + 'px';
    foodDragItem.style.top = (y - 42) + 'px';
  }

  function moveFoodDrag(event) {
    if (!foodDragItem || event.pointerId !== foodDragPointerId) return;
    event.preventDefault();
    positionFoodDrag(event.clientX, event.clientY);
  }

  function stopFoodDrag(event) {
    if (!foodDragItem || event.pointerId !== foodDragPointerId) return;
    var targetRect = foodTarget.getBoundingClientRect();
    var insideTarget = event.type !== 'pointercancel' && event.clientX >= targetRect.left - 18 && event.clientX <= targetRect.right + 18 && event.clientY >= targetRect.top - 18 && event.clientY <= targetRect.bottom + 18;
    foodTarget.hidden = true;
    if (insideTarget) {
      acceptFoodDrag(targetRect);
    } else {
      returnFoodDrag();
    }
    foodDragPointerId = null;
  }

  function acceptFoodDrag(targetRect) {
    var item = foodDragItem;
    var food = foodDragData.food;
    activityBusy = true;
    item.style.transition = 'left .24s ease-in, top .24s ease-in, transform .24s ease-in, opacity .24s ease-in';
    item.style.left = (targetRect.left + targetRect.width / 2 - 42) + 'px';
    item.style.top = (targetRect.top + targetRect.height / 2 - 42) + 'px';
    item.style.transform = 'scale(.6)';
    item.style.opacity = '0';
    playTone(720, 0.1, 0);
    later(activityTimers, function () {
      item.remove();
      foodDragItem = null;
      foodDragData = null;
      eatFood(food);
    }, 260);
  }

  // 渡した食べ物を食べる絵に切り替え、「あーん」と「もぐもぐ」を3回くり返す。
  // whole＝料理を作ったあとの食事。1回食べたら「ごちそうさま」で終わる。
  function eatFood(food, whole) {
    setCharacterImage(food.eatArt, 'is-care', 'care-eat');
    [0, 1, 2].forEach(function (step) {
      later(activityTimers, function () {
        activityCharacter.classList.remove('eat-chew');
        playTone(430 + step * 60, 0.07, 0);
      }, step * 620);
      later(activityTimers, function () {
        activityCharacter.classList.add('eat-chew');
        playTone(560 + step * 60, 0.07, 0);
      }, step * 620 + 300);
    });
    later(activityTimers, function () {
      if (whole) { playPop(); finishActivity('ごちそうさまでした'); return; }
      setProgress(state.careCount + 1);
      playPop();
      activityBusy = false;
      if (state.careCount >= 3) {
        activityBusy = true;
        later(activityTimers, function () { finishActivity('ごちそうさまでした'); }, 350);
      }
    }, 1950);
  }

  function returnFoodDrag() {
    var item = foodDragItem;
    var sourceRect = foodDragData.sourceRect;
    item.style.transition = 'left .25s ease-out, top .25s ease-out, transform .25s ease-out, opacity .25s ease-out';
    item.style.left = (sourceRect.left + sourceRect.width / 2 - 42) + 'px';
    item.style.top = (sourceRect.top + sourceRect.height / 2 - 42) + 'px';
    item.style.transform = 'scale(.55)';
    item.style.opacity = '.2';
    playTone(360, 0.12, 0);
    later(activityTimers, function () {
      item.remove();
      foodDragItem = null;
      foodDragData = null;
    }, 260);
  }

  // ---- おやすみ：パジャマでお部屋に入る → ベッドに入る → 下からふとんを引き上げてかける → ねむる ----
  var SLEEP_FOLD = 80;   // ふとんが たたんである所（ベッドの上からの％）
  var SLEEP_CHIN = 40;   // ここまで引き上げたら「かけられた」
  var sleepEdge = 100;
  var sleepPointerId = null;
  var sleepReady = false;

  function bedArt(frame) {
    return 'url("./assets/character/care/bed-' + HAIR_STYLES[state.selectedHair] + '-v1-' + frame + '.webp")';
  }

  function setSleepEdge(percent, smooth) {
    sleepEdge = percent;
    sleepCover.classList.toggle('is-smooth', !!smooth);
    sleepEdgeLine.classList.toggle('is-smooth', !!smooth);
    sleepCover.style.clipPath = 'inset(' + percent + '% 0 0 0)';
    sleepEdgeLine.style.top = percent + '%';
  }

  function startSleepScene() {
    var pajama = 'url("' + lookAsset(state.selectedHair, PAJAMA) + '")';
    [1, 2, 3].forEach(function (frame) { new Image().src = bedArt(frame).slice(5, -2); });
    sleepScene.hidden = false;
    sleepBed.className = 'sleep-bed';
    sleepBed.style.backgroundImage = bedArt(1);
    sleepCover.style.backgroundImage = bedArt(3);
    setSleepEdge(100, false);
    sleepWalker.style.backgroundImage = pajama;
    sleepWalker.className = 'sleep-walker is-walking';
    sleepWalker.hidden = false;
    activityBusy = true;
    // とことこ歩いてきて、ぴょんとベッドに入る。
    [0, 1, 2, 3, 4].forEach(function (step) {
      later(activityTimers, function () { playTone(420 + (step % 2) * 90, 0.06, 0); }, 250 + step * 330);
    });
    later(activityTimers, function () {
      sleepWalker.className = 'sleep-walker is-hopping';
      playTone(620, 0.1, 0);
      playTone(820, 0.12, 0.12);
    }, 1900);
    later(activityTimers, function () {
      sleepWalker.hidden = true;
      sleepBed.style.backgroundImage = bedArt(2);
      sleepBed.classList.add('is-landed');
      playPop();
    }, 2350);
    later(activityTimers, function () {
      activityBusy = false;
      sleepReady = true;
      sleepHint.hidden = false;
      say('ふとんを かけてね');
    }, 2900);
  }

  function sleepPercent(event) {
    var rect = sleepBed.getBoundingClientRect();
    return (event.clientY - rect.top) / rect.height * 100;
  }

  // たたんであるふとんのあたり（ベッドの下のほう）をつかんで、上へ引っぱる。
  function pressBlanket(event) {
    if (!sleepReady || activityBusy || sleepPointerId !== null || !event.isPrimary) return;
    if (sleepPercent(event) < SLEEP_FOLD - 22) return;
    event.preventDefault();
    sleepPointerId = event.pointerId;
    sleepHint.hidden = true;
    sleepEdgeLine.hidden = false;
    setSleepEdge(Math.min(SLEEP_FOLD, Math.max(30, sleepPercent(event))), false);
    playTone(520, 0.08, 0);
  }

  function pullBlanket(event) {
    if (sleepPointerId === null || event.pointerId !== sleepPointerId) return;
    event.preventDefault();
    var before = sleepEdge;
    setSleepEdge(Math.min(SLEEP_FOLD, Math.max(30, sleepPercent(event))), false);
    if (Math.floor(before / 8) !== Math.floor(sleepEdge / 8)) playTone(880 - sleepEdge * 5, 0.05, 0);
  }

  function releaseBlanket(event) {
    if (sleepPointerId === null || event.pointerId !== sleepPointerId) return;
    sleepPointerId = null;
    sleepEdgeLine.hidden = true;
    if (event.type === 'pointerup' && sleepEdge <= SLEEP_CHIN) {
      sleepReady = false;
      setSleepEdge(0, true);
      fallAsleep();
      return;
    }
    // とちゅうで はなしたら、ふとんは足もとへ戻る。
    setSleepEdge(100, true);
    sleepHint.hidden = false;
    playTone(360, 0.12, 0);
  }

  // ふとんをかけたら、部屋が暗くなって眠り、朝になったら部屋へ戻る。
  function fallAsleep() {
    activityBusy = true;
    sleepBed.classList.add('is-tucked');
    playPop();
    later(activityTimers, function () {
      activityScreen.classList.add('is-night');
      sleepStars.hidden = false;
      sleepZzz.hidden = false;
      say('おやすみなさい');
      playTone(520, 0.4, 0);
      playTone(440, 0.4, 0.45);
      playTone(390, 0.6, 0.9);
    }, 900);
    later(activityTimers, function () {
      activityScreen.classList.remove('is-night');
      sleepStars.hidden = true;
      sleepZzz.hidden = true;
      playTone(660, 0.12, 0);
      playTone(880, 0.18, 0.11);
      finishActivity('おはよう');
    }, 4900);
  }

  function showLookOnActivity() {
    showCurrentOutfitOnActivity();
    activityDoneButton.hidden = false;
    careProgress.hidden = true;
  }

  function openActivity(activity) {
    closeChoicePanel();
    resetActivity();
    state.currentActivity = activity;
    state.currentScreen = 'activity';
    roomScreen.classList.remove('is-active');
    activityScreen.className = 'screen activity-screen is-active mode-' + activity;
    document.getElementById('activity-badge').style.background = '#fff url("' + choiceImages[activity] + '") center / 78% auto no-repeat';
    activityOptions.replaceChildren();
    activityOptions.className = 'activity-options';
    careProgress.hidden = true;

    if (activity === 'dress') {
      showLookOnActivity();
      buildDressOptions();
      buildColorPicker();
    } else if (activity === 'hair') {
      showLookOnActivity();
      buildHairOptions();
    } else if (activity === 'shoes') {
      showLookOnActivity();
      buildShoeOptions();
    } else if (activity === 'food') {
      careProgress.hidden = false;
      setCharacterImage(CARE_ASSETS.food, 'is-care', 'care-0');
      buildFoodOptions();
    } else if (activity === 'bath') {
      careProgress.hidden = false;
      setCharacterImage(CARE_ASSETS.bath, 'is-care', 'care-tub');
      bathSponge.className = 'bath-sponge tool-soap';
      bathSponge.setAttribute('aria-label', 'せっけんであらう');
      bathSponge.hidden = false;
    } else if (activity === 'hands') {
      careProgress.hidden = false;
      // よごれた手を、せっけんでこする（3コマ：よごれ・あわ・ぴかぴか）。
      setCharacterImage(HANDS_ART, 'is-care', 'care-hands');
      mouthTarget.hidden = false;
      bathSponge.className = 'bath-sponge tool-soap';
      bathSponge.setAttribute('aria-label', 'せっけんでてをあらう');
      bathSponge.hidden = false;
    } else if (activity === 'teeth') {
      careProgress.hidden = false;
      // パジャマで「いー」と歯を見せた絵。口元を歯ブラシでみがく（3コマ：はじめ・あわ・ぴかぴか）。
      setCharacterImage(TEETH_ART, 'is-care', 'care-teeth');
      mouthTarget.hidden = false;
      bathSponge.className = 'bath-sponge tool-brush';
      bathSponge.setAttribute('aria-label', 'はぶらしでみがく');
      bathSponge.hidden = false;
    } else if (activity === 'sleep') {
      startSleepScene();
    }
    playPop();
  }

  // 着替えは「できた」でそのまま部屋へ戻る。
  function completeActivity() {
    if (!state.currentActivity) return;
    showRoomFromActivity();
    playPop();
  }

  // 遊びの終わりに短いことばと絵を見せ、閉じたら部屋へ戻る。
  function finishActivity(text) {
    if (!state.currentActivity) return;
    activityBusy = true;
    finishText.textContent = text;
    finishBanner.hidden = false;
    say(text);
    playTone(660, 0.14, 0);
    playTone(820, 0.16, 0.11);
    playTone(1040, 0.23, 0.23);
    later(activityTimers, showRoomFromActivity, 2300);
  }

  function resetActivity() {
    clearTimers(activityTimers);
    activityBusy = false;
    spongeDragging = false;
    spongePointerId = null;
    spongeLastPoint = null;
    washDistance = 0;
    foodDragPointerId = null;
    foodDragData = null;
    if (foodDragItem) foodDragItem.remove();
    foodDragItem = null;
    foodTarget.hidden = true;
    mouthTarget.hidden = true;
    mouthTarget.classList.remove('is-quiet');
    setProgress(0);
    bathSponge.hidden = true;
    bathSponge.classList.remove('is-dragging');
    bathSponge.style.left = '';
    bathSponge.style.top = '';
    bathSponge.style.bottom = '';
    sleepStars.hidden = true;
    sleepZzz.hidden = true;
    sleepScene.hidden = true;
    colorPicker.hidden = true;
    sleepWalker.hidden = true;
    sleepHint.hidden = true;
    sleepEdgeLine.hidden = true;
    sleepPointerId = null;
    sleepReady = false;
    finishBanner.hidden = true;
    activityDoneButton.hidden = true;
    activityScreen.classList.remove('is-night');
    activityStage.classList.remove('is-sparkling');
    activityCharacter.classList.remove('eat-chew', 'is-tucked', 'is-celebrating');
    activityStage.querySelectorAll('.wash-bubble').forEach(function (bubble) { bubble.remove(); });
    stopVoice();
  }

  function spongePoint(event) {
    var stageRect = activityStage.getBoundingClientRect();
    return {
      x: Math.max(38, Math.min(stageRect.width - 38, event.clientX - stageRect.left)),
      y: Math.max(30, Math.min(stageRect.height - 30, event.clientY - stageRect.top))
    };
  }

  // 歯みがきは口元をこすった分だけ進む。お風呂はどこをこすっても進む。
  function isScrubbing(event) {
    if (state.currentActivity !== 'teeth' && state.currentActivity !== 'hands') return true;
    var mouth = mouthTarget.getBoundingClientRect();
    return event.clientX >= mouth.left - 26 && event.clientX <= mouth.right + 26 &&
      event.clientY >= mouth.top - 26 && event.clientY <= mouth.bottom + 26;
  }

  function moveSponge(event) {
    if (!spongeDragging || event.pointerId !== spongePointerId || activityBusy) return;
    var teeth = state.currentActivity === 'teeth';
    var point = spongePoint(event);
    // 歯ブラシは毛の付いた先（左上）が指の位置に来るように置く。
    bathSponge.style.left = (point.x - bathSponge.offsetWidth * (teeth ? 0.26 : 0.5)) + 'px';
    bathSponge.style.top = (point.y - bathSponge.offsetHeight * (teeth ? 0.3 : 0.5)) + 'px';
    bathSponge.style.bottom = 'auto';
    var scrubbing = isScrubbing(event);
    if (spongeLastPoint && scrubbing) {
      washDistance += Math.hypot(point.x - spongeLastPoint.x, point.y - spongeLastPoint.y);
    }
    spongeLastPoint = point;
    if (scrubbing) makeBubble(point.x, point.y);
    // 歯みがき・手洗いは、こする場所（目印）が決まっていて、絵がコマ送りで変わる。
    var framed = teeth || state.currentActivity === 'hands';
    if (washDistance >= (framed ? 150 : 180)) {
      washDistance = 0;
      setProgress(Math.min(3, state.careCount + 1));
      playTone(760 + state.careCount * 70, 0.1, 0);
      if (framed) {
        // こするとあわあわになり、最後にぴかぴかになる。
        // 目印は見えなくするだけ（みがく場所の判定には使い続ける）。
        mouthTarget.classList.add('is-quiet');
        activityCharacter.classList.add(state.careCount >= 3 ? 'step-shine' : 'step-foam');
      }
      if (state.careCount >= 3) {
        activityBusy = true;
        spongeDragging = false;
        bathSponge.classList.remove('is-dragging');
        if (framed) bathSponge.hidden = true;
        activityStage.classList.add('is-sparkling');
        later(activityTimers, function () {
          activityStage.classList.remove('is-sparkling');
          finishActivity('ぴかぴか');
        }, 900);
      }
    }
  }

  function makeBubble(x, y) {
    if (Math.random() > 0.38) return;
    var bubble = document.createElement('span');
    bubble.className = 'wash-bubble';
    bubble.style.left = (x - 12 + Math.random() * 18 - 9) + 'px';
    bubble.style.top = (y - 12 + Math.random() * 18 - 9) + 'px';
    activityStage.appendChild(bubble);
    window.setTimeout(function () { bubble.remove(); }, 750);
  }

  function startSponge(event) {
    if (['bath', 'teeth', 'hands'].indexOf(state.currentActivity) === -1 || activityBusy) return;
    spongeDragging = true;
    spongePointerId = event.pointerId;
    spongeLastPoint = spongePoint(event);
    bathSponge.classList.add('is-dragging');
    try { bathSponge.setPointerCapture(event.pointerId); } catch (error) {
      console.warn('スポンジ操作を固定できませんでしたが、洗う操作は続けられます。', error);
    }
  }

  function stopSponge(event) {
    if (event.pointerId !== spongePointerId) return;
    spongeDragging = false;
    spongePointerId = null;
    spongeLastPoint = null;
    bathSponge.classList.remove('is-dragging');
  }

  function reactGirl() {
    window.clearTimeout(reactionTimer);
    girlButton.classList.remove('is-happy', 'is-turning');
    void girlButton.offsetWidth;
    girlButton.classList.add(Math.random() > 0.5 ? 'is-happy' : 'is-turning');
    reactionMark.hidden = false;
    playTone(720, 0.12, 0);
    playTone(940, 0.18, 0.1);
    reactionTimer = window.setTimeout(function () {
      reactionMark.hidden = true;
      girlButton.classList.remove('is-happy', 'is-turning');
    }, 900);
  }

  startButton.addEventListener('click', showRoom);
  homeButton.addEventListener('click', showTitle);
  girlButton.addEventListener('click', reactGirl);
  choiceClose.addEventListener('click', closeChoicePanel);
  activityBackButton.addEventListener('click', showRoomFromActivity);
  shoppingBackButton.addEventListener('click', handleShoppingBack);
  checkoutButton.addEventListener('click', openCheckout);
  activityDoneButton.addEventListener('click', completeActivity);
  bathSponge.addEventListener('pointerdown', startSponge);
  bathSponge.addEventListener('pointermove', moveSponge);
  bathSponge.addEventListener('pointerup', stopSponge);
  bathSponge.addEventListener('pointercancel', stopSponge);
  document.addEventListener('pointermove', moveFoodDrag, { passive: false });
  document.addEventListener('pointerup', stopFoodDrag);
  document.addEventListener('pointercancel', stopFoodDrag);

  // 口元の目印は顔の絵といっしょに動くよう、女の子の絵の中へ入れる。
  activityCharacter.appendChild(mouthTarget);
  updateRoomAppearance();

  sleepScene.addEventListener('pointerdown', pressBlanket);
  document.addEventListener('pointermove', pullBlanket, { passive: false });
  document.addEventListener('pointerup', releaseBlanket);
  document.addEventListener('pointercancel', releaseBlanket);

  document.querySelectorAll('[data-menu]').forEach(function (button) {
    button.addEventListener('click', function () { showChoicePanel(button.dataset.menu); });
  });

  menuDefinitions.care.forEach(function (definition) {
    var button = document.createElement('button');
    var picture = document.createElement('img');
    button.type = 'button';
    button.dataset.choice = definition.id;
    button.setAttribute('aria-label', definition.label);
    picture.src = choiceImages[definition.id];
    picture.alt = '';
    picture.draggable = false;
    button.appendChild(picture);
    button.addEventListener('click', handleChoice);
    careShortcuts.appendChild(button);
  });

  document.querySelectorAll('[data-shop]').forEach(function (button) {
    button.addEventListener('click', function () { showShop(button.dataset.shop); });
  });

  paymentOptions.querySelectorAll('[data-token]').forEach(function (button) {
    button.addEventListener('pointerdown', startPayDrag);
  });
  document.addEventListener('pointermove', movePayDrag, { passive: false });
  document.addEventListener('pointerup', stopPayDrag);
  document.addEventListener('pointercancel', stopPayDrag);

  document.addEventListener('contextmenu', function (event) { event.preventDefault(); });
  document.addEventListener('visibilitychange', function () {
    if (document.hidden) {
      transitionLocked = false;
      girlButton.classList.remove('is-happy', 'is-turning');
    }
  });

  if ('serviceWorker' in navigator) {
    window.addEventListener('load', function () {
      navigator.serviceWorker.register('./sw.js', { updateViaCache: 'none' }).catch(function (error) {
        console.warn('オフライン機能を準備できませんでしたが、オンラインでは遊べます。', error);
      });
    });
  }
})();

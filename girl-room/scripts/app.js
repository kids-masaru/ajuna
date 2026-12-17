(function () {
  'use strict';

  var titleScreen = document.getElementById('title-screen');
  var roomScreen = document.getElementById('room-screen');
  var startButton = document.getElementById('start-button');
  var homeButton = document.getElementById('room-home-button');
  var soundButton = document.getElementById('sound-button');
  var girlButton = document.getElementById('girl-button');
  var reactionMark = document.getElementById('reaction-mark');
  var choicePanel = document.getElementById('choice-panel');
  var choiceClose = document.getElementById('choice-close');
  var choiceGrid = document.getElementById('choice-grid');
  var choiceTemplate = document.getElementById('choice-template');
  var careShortcuts = document.getElementById('care-shortcuts');
  var roomGirl = document.querySelector('.room-girl');
  var activityScreen = document.getElementById('activity-screen');
  var activityBackButton = document.getElementById('activity-back-button');
  var activitySoundButton = document.getElementById('activity-sound-button');
  var activityCharacter = document.getElementById('activity-character');
  var activityOptions = document.getElementById('activity-options');
  var activityDoneButton = document.getElementById('activity-done-button');
  var careProgress = document.getElementById('care-progress');
  var foodTarget = document.getElementById('food-target');
  var foodFly = document.getElementById('food-fly');
  var bathSponge = document.getElementById('bath-sponge');
  var activityStage = document.getElementById('activity-stage');
  var sleepStars = document.getElementById('sleep-stars');
  var successPanel = document.getElementById('success-panel');
  var successRoomButton = document.getElementById('success-room-button');
  var successRetryButton = document.getElementById('success-retry-button');
  var shoppingScreen = document.getElementById('shopping-screen');
  var shoppingBackButton = document.getElementById('shopping-back-button');
  var shoppingSoundButton = document.getElementById('shopping-sound-button');
  var shopPicker = document.getElementById('shop-picker');
  var shopScene = document.getElementById('shop-scene');
  var shopProducts = document.getElementById('shop-products');
  var shopGirl = document.getElementById('shop-girl');
  var shoppingBasket = document.getElementById('shopping-basket');
  var basketItems = document.getElementById('basket-items');
  var checkoutButton = document.getElementById('checkout-button');
  var checkoutPanel = document.getElementById('checkout-panel');
  var checkoutBackButton = document.getElementById('checkout-back-button');
  var paymentSample = document.getElementById('payment-sample');
  var paymentOptions = document.getElementById('payment-options');
  var checkoutSuccess = document.getElementById('checkout-success');
  var checkoutExit = document.getElementById('checkout-exit');
  var adventureSound = document.getElementById('adventure-sound');
  var audioContext = null;
  var reactionTimer = 0;
  var activityTimer = 0;
  var foodTimer = 0;
  var checkoutTimer = 0;
  var checkoutExitTimer = 0;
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
  var SHOE_FILTERS = ['none', 'hue-rotate(78deg)', 'hue-rotate(-66deg)'];
  var CARE_ASSETS = {
    food: './assets/character/care/eating-v2.webp',
    bath: './assets/character/care/bath-v2.webp',
    sleep: './assets/character/care/sleep-v2.webp'
  };

  // 保存機能は使わず、開いている間だけ状態を保持する。
  var state = {
    muted: false,
    currentScreen: 'title',
    selectedOutfit: 0,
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
      { id: 'dress', label: 'おきがえ', color: '#ffd5e3', picture: '#ef8fb2' },
      { id: 'hair', label: 'かみがた', color: '#f4dccb', picture: '#98604b' },
      { id: 'shoes', label: 'くつ', color: '#e6ddff', picture: '#9d83db' },
      { id: 'food', label: 'ごはん', color: '#fff0bd', picture: '#eda45f' },
      { id: 'bath', label: 'おふろ', color: '#d6f4ff', picture: '#69c5e6' },
      { id: 'sleep', label: 'おやすみ', color: '#dedfff', picture: '#858bd1' }
    ],
    outing: [
      { id: 'shopping', label: 'おかいもの', color: '#fff0c6', picture: '#e8aa58' },
      { id: 'park', label: 'こうえん', color: '#dff5cf', picture: '#79bd72' }
    ],
    play: [
      { id: 'wobble', label: 'ゆらゆら', color: '#ffe0d6', picture: '#eb8d78' },
      { id: 'swing', label: 'ぶらんこ', color: '#daf3ea', picture: '#58b596' },
      { id: 'slide', label: 'すべりだい', color: '#dceaff', picture: '#6e9fdf' }
    ],
    shopkeeper: [
      { id: 'bakery-clerk', label: 'パンやさん', color: '#ffe7c8', picture: '#d99555' },
      { id: 'toy-clerk', label: 'おもちゃやさん', color: '#e2ecff', picture: '#7598de' },
      { id: 'candy-clerk', label: 'おかしやさん', color: '#ffe0ec', picture: '#e477a0' },
      { id: 'flower-clerk', label: 'おはなやさん', color: '#e2f5d6', picture: '#7fbd72' }
    ]
  };

  var choiceImages = {
    dress: '../ui_menu_clothes_256.png',
    hair: '../ui_menu_hair_256.png',
    shoes: '../ui_menu_shoes_256.png',
    food: '../ui_menu_food_256.png',
    bath: '../ui_menu_bath_256.png',
    sleep: '../ui_menu_sleep_256.png',
    shopping: '../ui_shop_basket_256.png',
    park: '../ui_location_park_256.png',
    wobble: '../thumb_yurayura.png',
    swing: '../park_swing_icon_v2_512.png',
    slide: '../park_slide_icon_512.png',
    'bakery-clerk': '../shop_icon_bakery.png',
    'toy-clerk': '../shop_icon_toy.png',
    'candy-clerk': '../shop_icon_candy.png',
    'flower-clerk': '../shop_icon_flower.png'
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
    isMuted: function () { return state.muted; },
    returnToRoom: function () {
      roomScreen.classList.add('is-active');
      state.currentScreen = 'room';
    }
  });

  function ensureAudio() {
    if (state.muted) return null;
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
    var button = event.currentTarget;
    var choice = button.dataset.choice;
    if (choice === 'dress' || choice === 'hair' || choice === 'shoes' || choice === 'food' || choice === 'bath' || choice === 'sleep') {
      openActivity(choice);
    } else if (choice === 'shopping') {
      openShopping();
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
    window.clearTimeout(checkoutTimer);
    window.clearTimeout(checkoutExitTimer);
    state.currentShop = null;
    state.basket = [];
    shopProducts.replaceChildren();
    basketItems.replaceChildren();
    shopScene.querySelectorAll('.shop-drag-preview').forEach(function (item) { item.remove(); });
    checkoutButton.disabled = true;
    checkoutBusy = false;
    checkoutBackButton.disabled = false;
    shopScene.inert = false;
    checkoutPanel.hidden = true;
    checkoutExit.hidden = true;
    checkoutExit.classList.remove('is-walking');
    checkoutSuccess.hidden = true;
    paymentOptions.hidden = false;
    shopPicker.hidden = false;
    shopScene.hidden = true;
  }

  // 横スワイプを使わず、6個の商品を固定棚へ毎回同じ位置で並べる。
  function showShop(shopId) {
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
      checkoutPanel.hidden = true;
      shopScene.inert = false;
      paymentOptions.hidden = false;
      checkoutSuccess.hidden = true;
      checkoutButton.focus();
      return;
    }
    if (!shopScene.hidden) {
      resetShopping();
      playTone(480, 0.11, 0);
      return;
    }
    showRoomFromShopping();
  }

  function openCheckout() {
    if (!state.basket.length || checkoutBusy || !checkoutPanel.hidden) return;
    var tokens = ['circle', 'star', 'heart'];
    state.paymentToken = tokens[Math.floor(Math.random() * tokens.length)];
    paymentSample.className = 'payment-token payment-token--' + state.paymentToken;
    paymentOptions.hidden = false;
    checkoutSuccess.hidden = true;
    checkoutPanel.hidden = false;
    shopScene.inert = true;
    checkoutBackButton.focus();
    playPop();
  }

  // 数字の計算ではなく、見本と同じ形を選べば会計できるようにする。
  function choosePayment(event) {
    if (checkoutBusy || checkoutPanel.hidden) return;
    var button = event.currentTarget;
    if (button.dataset.token !== state.paymentToken) {
      button.classList.remove('is-wrong');
      void button.offsetWidth;
      button.classList.add('is-wrong');
      playTone(330, 0.14, 0);
      return;
    }
    checkoutBusy = true;
    checkoutBackButton.disabled = true;
    paymentOptions.hidden = true;
    checkoutSuccess.hidden = false;
    playTone(660, 0.12, 0);
    playTone(850, 0.16, 0.1);
    playTone(1040, 0.22, 0.22);
    checkoutTimer = window.setTimeout(function () {
      checkoutPanel.hidden = true;
      shopScene.classList.add('is-leaving');
      checkoutExit.hidden = false;
      checkoutExit.classList.add('is-walking');
    }, 760);
    checkoutExitTimer = window.setTimeout(function () {
      resetShopping();
      shopScene.classList.remove('is-leaving');
    }, 2200);
  }

  function setCharacterImage(asset, kind, frame) {
    activityCharacter.className = 'activity-character ' + kind + ' ' + frame;
    activityCharacter.style.backgroundImage = 'url("' + asset + '")';
  }

  function lookAsset(hair, outfit) {
    return './assets/character/outfits/look-' + HAIR_STYLES[hair] + '-' + outfit + '-v3.webp';
  }

  function setLook(element) {
    var art = 'url("' + lookAsset(state.selectedHair, state.selectedOutfit) + '")';
    element.style.backgroundImage = art;
    element.querySelector('.shoe-art').style.backgroundImage = art;
    element.style.setProperty('--shoe-filter', SHOE_FILTERS[state.selectedShoes]);
  }

  function updateRoomAppearance() {
    setLook(roomGirl);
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
      { label: 'そらいろのふく', picture: 'dress-chip dress-chip--sailor', color: '#d8efff', shadow: '#6da7cd', dress: '#83bee6' }
    ];
    activityOptions.className = 'activity-options is-five';
    outfits.forEach(function (outfit, index) {
      var button = makeOption(outfit.label, outfit.picture, outfit.color, outfit.shadow);
      setOptionPhoto(button, lookAsset(state.selectedHair, index), 'look-preview');
      button.classList.toggle('is-selected', index === state.selectedOutfit);
      button.addEventListener('click', function () {
        chooseOutfit(index, button);
      });
      activityOptions.appendChild(button);
    });
  }

  function chooseOutfit(index, button) {
    state.selectedOutfit = index;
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
      { label: 'むらさきのくつ', color: '#e5dcff', shadow: '#8e78c4', shoe: '#a48bd8' }
    ];
    activityOptions.className = 'activity-options is-three';
    shoes.forEach(function (shoe, index) {
      var button = makeOption(shoe.label, 'shoe-chip', shoe.color, shoe.shadow);
      setOptionPhoto(button, '../ui_menu_shoes_256.png', 'shoe-preview');
      button.firstElementChild.style.filter = SHOE_FILTERS[index];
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
    activityBusy = true;
    item.style.transition = 'left .24s ease-in, top .24s ease-in, transform .24s ease-in, opacity .24s ease-in';
    item.style.left = (targetRect.left + targetRect.width / 2 - 42) + 'px';
    item.style.top = (targetRect.top + targetRect.height / 2 - 42) + 'px';
    item.style.transform = 'scale(.3)';
    item.style.opacity = '0';
    playTone(720, 0.1, 0);
    foodTimer = window.setTimeout(function () {
      item.remove();
      foodDragItem = null;
      foodDragData = null;
      setProgress(state.careCount + 1);
      activityCharacter.classList.add('is-celebrating');
      playPop();
      window.setTimeout(function () { activityCharacter.classList.remove('is-celebrating'); }, 720);
      activityBusy = false;
      if (state.careCount >= 3) activityTimer = window.setTimeout(completeActivity, 450);
    }, 260);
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
    foodTimer = window.setTimeout(function () {
      item.remove();
      foodDragItem = null;
      foodDragData = null;
    }, 260);
  }

  function buildSleepOption() {
    activityOptions.className = 'activity-options is-one';
    var button = makeOption('でんきをけす', 'sleep-switch', '#7d89d0', '#5361a6');
    button.addEventListener('click', startSleep);
    activityOptions.appendChild(button);
  }

  function startSleep() {
    if (activityBusy) return;
    activityBusy = true;
    setCharacterImage(CARE_ASSETS.sleep, 'is-care', 'care-2');
    activityScreen.classList.add('is-night');
    sleepStars.hidden = false;
    activityOptions.querySelector('button').disabled = true;
    playTone(520, 0.28, 0);
    playTone(390, 0.36, 0.18);
    activityTimer = window.setTimeout(showWakeOption, 1400);
  }

  function showWakeOption() {
    activityOptions.replaceChildren();
    var button = makeOption('あさにする', 'sun-switch', '#ffe6a2', '#d7a947');
    button.addEventListener('click', wakeGirl);
    activityOptions.appendChild(button);
    activityBusy = false;
    playTone(610, 0.16, 0);
  }

  function wakeGirl() {
    if (activityBusy) return;
    activityBusy = true;
    activityScreen.classList.remove('is-night');
    sleepStars.hidden = true;
    showCurrentOutfitOnActivity();
    activityCharacter.classList.add('is-celebrating');
    playTone(660, 0.12, 0);
    playTone(880, 0.18, 0.11);
    activityTimer = window.setTimeout(function () {
      activityCharacter.classList.remove('is-celebrating');
      completeActivity();
    }, 800);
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

    if (activity === 'dress') {
      careProgress.hidden = true;
      activityDoneButton.hidden = false;
      showCurrentOutfitOnActivity();
      buildDressOptions();
    } else if (activity === 'hair') {
      careProgress.hidden = true;
      activityDoneButton.hidden = false;
      showCurrentOutfitOnActivity();
      buildHairOptions();
    } else if (activity === 'shoes') {
      careProgress.hidden = true;
      activityDoneButton.hidden = false;
      showCurrentOutfitOnActivity();
      buildShoeOptions();
    } else if (activity === 'food') {
      careProgress.hidden = false;
      setCharacterImage(CARE_ASSETS.food, 'is-care', 'care-0');
      buildFoodOptions();
    } else if (activity === 'bath') {
      careProgress.hidden = false;
      setCharacterImage(CARE_ASSETS.bath, 'is-care', 'care-1');
      activityOptions.className = 'activity-options';
      bathSponge.hidden = false;
    } else if (activity === 'sleep') {
      careProgress.hidden = true;
      showCurrentOutfitOnActivity();
      buildSleepOption();
    }
    playPop();
  }

  function completeActivity() {
    if (!state.currentActivity) return;
    activityBusy = true;
    successPanel.hidden = false;
    playTone(660, 0.14, 0);
    playTone(820, 0.16, 0.11);
    playTone(1040, 0.23, 0.23);
  }

  function resetActivity() {
    window.clearTimeout(activityTimer);
    window.clearTimeout(foodTimer);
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
    setProgress(0);
    foodFly.hidden = true;
    bathSponge.hidden = true;
    bathSponge.style.left = '';
    bathSponge.style.top = '';
    bathSponge.style.bottom = '';
    sleepStars.hidden = true;
    successPanel.hidden = true;
    activityDoneButton.hidden = true;
    activityScreen.classList.remove('is-night');
    activityStage.querySelectorAll('.wash-bubble').forEach(function (bubble) { bubble.remove(); });
  }

  function retryActivity() {
    var activity = state.currentActivity;
    if (!activity) return;
    openActivity(activity);
  }

  function spongePoint(event) {
    var stageRect = activityStage.getBoundingClientRect();
    return {
      x: Math.max(38, Math.min(stageRect.width - 38, event.clientX - stageRect.left)),
      y: Math.max(30, Math.min(stageRect.height - 30, event.clientY - stageRect.top))
    };
  }

  function moveSponge(event) {
    if (!spongeDragging || event.pointerId !== spongePointerId || activityBusy) return;
    var point = spongePoint(event);
    bathSponge.style.left = (point.x - 41) + 'px';
    bathSponge.style.top = (point.y - 31) + 'px';
    bathSponge.style.bottom = 'auto';
    if (spongeLastPoint) {
      washDistance += Math.hypot(point.x - spongeLastPoint.x, point.y - spongeLastPoint.y);
    }
    spongeLastPoint = point;
    makeBubble(point.x, point.y);
    if (washDistance >= 180) {
      washDistance = 0;
      setProgress(Math.min(3, state.careCount + 1));
      playTone(760 + state.careCount * 70, 0.1, 0);
      if (state.careCount >= 3) {
        activityBusy = true;
        spongeDragging = false;
        bathSponge.classList.remove('is-dragging');
        activityTimer = window.setTimeout(completeActivity, 500);
      }
    }
  }

  function makeBubble(x, y) {
    if (Math.random() > 0.32) return;
    var bubble = document.createElement('span');
    bubble.className = 'wash-bubble';
    bubble.style.left = (x - 12 + Math.random() * 18 - 9) + 'px';
    bubble.style.top = (y - 12 + Math.random() * 18 - 9) + 'px';
    activityStage.appendChild(bubble);
    window.setTimeout(function () { bubble.remove(); }, 750);
  }

  function startSponge(event) {
    if (state.currentActivity !== 'bath' || activityBusy) return;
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

  function toggleSound() {
    state.muted = !state.muted;
    adventure.setMuted(state.muted);
    [soundButton, activitySoundButton, shoppingSoundButton, adventureSound].forEach(function (button) {
      button.classList.toggle('is-muted', state.muted);
      button.setAttribute('aria-pressed', String(state.muted));
      button.setAttribute('aria-label', state.muted ? 'おとをだす' : 'おとをけす');
    });
    if (!state.muted) playPop();
  }

  startButton.addEventListener('click', showRoom);
  homeButton.addEventListener('click', showTitle);
  soundButton.addEventListener('click', toggleSound);
  activitySoundButton.addEventListener('click', toggleSound);
  shoppingSoundButton.addEventListener('click', toggleSound);
  adventureSound.addEventListener('click', toggleSound);
  girlButton.addEventListener('click', reactGirl);
  choiceClose.addEventListener('click', closeChoicePanel);
  activityBackButton.addEventListener('click', showRoomFromActivity);
  shoppingBackButton.addEventListener('click', handleShoppingBack);
  checkoutButton.addEventListener('click', openCheckout);
  checkoutBackButton.addEventListener('click', handleShoppingBack);
  activityDoneButton.addEventListener('click', completeActivity);
  successRoomButton.addEventListener('click', showRoomFromActivity);
  successRetryButton.addEventListener('click', retryActivity);
  bathSponge.addEventListener('pointerdown', startSponge);
  bathSponge.addEventListener('pointermove', moveSponge);
  bathSponge.addEventListener('pointerup', stopSponge);
  bathSponge.addEventListener('pointercancel', stopSponge);
  document.addEventListener('pointermove', moveFoodDrag, { passive: false });
  document.addEventListener('pointerup', stopFoodDrag);
  document.addEventListener('pointercancel', stopFoodDrag);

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
    button.addEventListener('click', choosePayment);
  });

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

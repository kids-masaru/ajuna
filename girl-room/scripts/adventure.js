(function () {
  'use strict';

  var clerkShops = ['bakery', 'toy', 'candy', 'flower'];
  var classicGames = {
    swing: { file: 'swing.html', label: 'ぶらんこ', close: 'close-swing' },
    slide: { file: 'slide.html', label: 'すべりだい', close: 'close-slide' },
    wobble: { file: 'yurayura.html', label: 'ゆらゆら おへやチャレンジ', close: 'close-wobble' }
  };

  window.createRoomAdventure = function (game) {
    var screen = document.getElementById('adventure-screen');
    var stage = document.getElementById('adventure-stage');
    var back = document.getElementById('adventure-back');
    var backAction;
    var abort;
    var activeFrame = null;
    var closeMessage = '';

    function button(label, classes, action, parent) {
      var key = document.createElement('button');
      key.type = 'button';
      key.className = classes;
      key.setAttribute('aria-label', label);
      key.addEventListener('click', action);
      parent.appendChild(key);
      return key;
    }

    function block(classes, parent) {
      var element = document.createElement('div');
      element.className = classes;
      parent.appendChild(element);
      return element;
    }

    function image(parent, source) {
      var art = document.createElement('img');
      art.src = '../' + source;
      art.alt = '';
      art.draggable = false;
      parent.appendChild(art);
      return art;
    }

    // 場面を離れたら操作待ちとアニメーションを止める。戻るを連打しても別の場面を書き換えない。
    function scene(kind, label, previous, previousLabel) {
      if (abort) abort.abort();
      abort = new AbortController();
      stage.replaceChildren();
      stage.className = 'adventure-stage adventure-stage--' + kind;
      delete stage.dataset.wobblePhase;
      screen.classList.add('is-active');
      screen.setAttribute('aria-label', label);
      backAction = previous;
      back.setAttribute('aria-label', previousLabel || 'おへやにもどる');
      return abort.signal;
    }

    function after(signal, delay, callback) {
      var timer = window.setTimeout(function () {
        if (signal.aborted) return;
        signal.removeEventListener('abort', stop);
        callback();
      }, delay);
      function stop() { window.clearTimeout(timer); }
      signal.addEventListener('abort', stop, { once: true });
    }


    function leave() {
      if (abort) abort.abort();
      stage.replaceChildren();
      screen.classList.remove('is-active');
      game.returnToRoom();
    }

    function tile(grid, label, asset, action) {
      var key = button(label, 'adventure-tile', action, grid);
      image(key, asset);
      var caption = document.createElement('span');
      caption.textContent = label;
      key.appendChild(caption);
      return key;
    }

    function clear(label, retry, previous, previousLabel) {
      scene('clear', label, previous, previousLabel);
      var panel = block('adventure-clear-card', stage);
      var seal = block('adventure-seal', panel);
      game.playTone(660, .14, 0);
      game.playTone(880, .2, .12);
      game.playTone(1080, .24, .26);
      block('check-mark', seal);
      var actions = block('adventure-actions', panel);
      button('もういちど', 'success-action success-action--retry', retry, actions);
      var returnKey = button(previousLabel, 'success-action adventure-return', previous, actions);
      image(returnKey, previousLabel === 'こうえんにもどる' ? 'ui_location_park_256.png' : 'ui_location_room_256.png');
    }

    function park() {
      scene('park', 'こうえん', leave);
      // 公園にも女の子を立たせ、いま着ている服と髪型をそのまま見せる。
      var girl = block('park-girl', stage);
      block('shoe-art', girl);
      game.dressGirl(girl);
      var grid = block('adventure-tile-grid park-tiles', stage);
      tile(grid, 'ぶらんこ', 'park_swing_icon_v2_512.png', function () { openClassic('swing'); });
      tile(grid, 'すべりだい', 'park_slide_icon_512.png', function () { openClassic('slide'); });
    }

    function stars(parent) {
      var row = block('adventure-stars', parent);
      var icons = [0, 1, 2].map(function () { return image(row, 'ui_sparkle_128.png'); });
      return function (count) {
        icons.forEach(function (icon, index) { icon.classList.toggle('is-earned', index < count); });
        row.setAttribute('aria-label', 'できたかず ' + count + ' / 3');
      };
    }

    // 元のゲームを部屋の中で開く。ステージを離れるとゲームも閉じる。
    function openClassic(key) {
      var entry = classicGames[key];
      var isPark = key !== 'wobble';
      scene('embedded', entry.label, isPark ? park : leave, isPark ? 'こうえんにもどる' : 'おへやにもどる');
      var frame = document.createElement('iframe');
      var url = new URL('../' + entry.file, window.location.href);
      url.searchParams.set('from', 'girl-room');
      url.searchParams.set('v', '19');
      // 着替えた髪型と服のまま遊べるよう、いまの姿を元のゲームへ伝える。
      if (isPark) url.searchParams.set('look', game.lookKey());
      if (isPark) url.searchParams.set('color', String(game.lookColor()));
      frame.className = 'adventure-game-frame';
      frame.title = entry.label;
      frame.src = url.href;
      frame.allow = 'autoplay';
      stage.appendChild(frame);
      activeFrame = frame;
      closeMessage = entry.close;
      abort.signal.addEventListener('abort', function () { activeFrame = null; closeMessage = ''; }, { once: true });
    }

    function clerkPicker() {
      scene('clerk-picker', 'おみせやさんをえらぶ', leave);
      var grid = block('adventure-tile-grid clerk-tiles', stage);
      var names = ['パンやさん', 'おもちゃやさん', 'おかしやさん', 'おはなやさん'];
      clerkShops.forEach(function (shop, index) {
        tile(grid, names[index], 'shop_icon_' + shop + '.png', function () { clerk(shop); });
      });
    }

    function clerk(shop) {
      var signal = scene('clerk', 'おみせやさんごっこ', clerkPicker, 'おみせをえらびなおす');
      var products = game.shops[shop].products;
      var orders = [0, 2, 4].map(function (offset) { return (offset + clerkShops.indexOf(shop)) % products.length; });
      var count = 0;
      var mistakes = 0;
      var board = block('clerk-board', stage);
      board.style.backgroundImage = 'url("' + game.shops[shop].background + '")';
      var progress = stars(board);
      var order = block('clerk-order', board);
      var selection = block('clerk-products', board);
      var service = block('clerk-actions', board);
      var customer = block('clerk-customer', board);
      var girl = block('clerk-girl', board);
      block('shoe-art', girl);
      game.dressGirl(girl);

      function orderNext() {
        mistakes = 0;
        customer.className = 'clerk-customer customer-' + count;
        var wanted = orders[count];
        order.replaceChildren(game.productArt(shop, wanted));
        order.setAttribute('aria-label', products[wanted] + 'をください');
        selection.replaceChildren();
        selection.hidden = false;
        service.hidden = true;
        products.forEach(function (name, index) {
          var key = button(name, 'shop-product', function () {
            if (index === wanted) {
              prepareGoods(wanted);
              return;
            }
            game.playTone(340, .13, 0);
            key.classList.add('clerk-wrong');
            after(signal, 350, function () { key.classList.remove('clerk-wrong'); });
            if (++mistakes >= 2) selection.children[wanted].classList.add('clerk-hint');
          }, selection);
          key.appendChild(game.productArt(shop, index));
        });
      }

      function step(label, art, next) {
        service.replaceChildren();
        var key = button(label, 'adventure-tile clerk-step', next, service);
        key.appendChild(art);
        key.focus({ preventScroll: true });
        game.playPop();
      }

      function prepareGoods(wanted) {
        selection.hidden = true;
        service.hidden = false;
        step('レジにもっていく', game.productArt(shop, wanted), function () {
          step('レジでピッとする', block('register-picture', document.createDocumentFragment()), acceptMoney);
        });
      }

      function acceptMoney() {
        service.replaceChildren();
        var shapes = ['circle', 'star', 'heart'];
        var expected = shapes[count];
        var sample = block('payment-token payment-token--' + expected, document.createDocumentFragment());
        order.replaceChildren(sample);
        order.setAttribute('aria-label', 'おなじおかねをうけとる');
        shapes.forEach(function (shape, index) {
          var names = ['みどりのおさつ', 'ほしのコイン', 'ピンクのおさつ'];
          var key = button(names[index], 'adventure-tile clerk-money', function () {
            if (shape !== expected) {
              game.playTone(340, .13, 0);
              key.classList.add('clerk-wrong');
              after(signal, 350, function () { key.classList.remove('clerk-wrong'); });
              return;
            }
            step('ふくろにいれてわたす', block('clerk-bag', document.createDocumentFragment()), serve);
          }, service);
          block('payment-token payment-token--' + shape, key);
        });
      }

      function serve() {
        service.querySelector('button').disabled = true;
        count++;
        progress(count);
        customer.classList.add('is-happy');
        girl.classList.add('is-happy');
        game.playPop();
        after(signal, 550, function () {
          customer.classList.remove('is-happy');
          girl.classList.remove('is-happy');
          if (count === 3) {
            clear('おみせやさん できた', function () { clerk(shop); }, clerkPicker, 'おみせをえらびなおす');
          } else {
            orderNext();
          }
        });
      }
      progress(0);
      orderNext();
    }

    back.addEventListener('click', function () { if (backAction) backAction(); });
    window.addEventListener('message', function (event) {
      if (!activeFrame || event.origin !== window.location.origin || event.source !== activeFrame.contentWindow) return;
      if (event.data === closeMessage) backAction();
    });
    return {
      open: function (choice) {
        if (choice === 'park') {
          park();
          return true;
        }
        if (choice === 'clerk') {
          clerkPicker();
          return true;
        }
        if (Object.hasOwn(classicGames, choice)) {
          openClassic(choice);
          return true;
        }
        var shop = choice.replace(/-clerk$/, '');
        if (shop !== choice && clerkShops.indexOf(shop) !== -1) {
          clerk(shop);
          return true;
        }
        return false;
      }
    };
  };
})();
